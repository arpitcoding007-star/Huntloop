import { optional, type TenantClient } from "@huntloop/db";
import "server-only";
import { writtenWith, type WrittenWith } from "./written-with";
import { requireOrgId } from "./org";
import { load, type Loaded } from "./source";
import { draftBlocked } from "../inbox/draft-blocked";
import { approverWarnings } from "../inbox/draft-checks";
import { inChunks, readAllPages } from "../in-chunks";

/**
 * The inbox — `threads`, `messages` and `message_events` from `0004`.
 *
 * ── Why a message's delivery state is derived, not stored ────────────────
 *
 * `messages` records what was written and whether it left; `message_events`
 * records what happened to it afterwards — delivered, bounced, opened,
 * replied, complained. There is no `status` column on a message, deliberately,
 * because a bounce and a complaint are both *events with a time*, and
 * collapsing them into one mutable field loses the sequence. So the newest
 * event is computed here on read.
 *
 * The one thing this file must not do is soften it. §78: "record the failure
 * and do not falsely mark the message as sent." A message with a `bounced`
 * event has not reached anybody, and the inbox has to say so rather than
 * showing it in the same grey as one that simply has no events yet.
 */

export type MessageEventKind =
  | "delivered"
  | "bounced"
  | "opened"
  | "clicked"
  | "replied"
  | "complained"
  | "unsubscribed"
  | "failed";

export interface Message {
  id: string;
  direction: "outbound" | "inbound";
  subject: string | null;
  bodyText: string | null;
  aiGenerated: boolean;
  /** §62 rule 9: a personalised claim names the evidence behind it. */
  evidenceCount: number;
  sentAt: string | null;
  scheduledAt: string | null;
  /** OUT-014: a queued send the engine is holding, and why (0050). */
  waiting?: { until: string; reason: string | null } | null;
  /**
   * PANEL-303: why an unsent message will not go, from `messages.error`.
   * Withdrawn (a stopped sequence, an archived campaign, a closed deal),
   * suppressed, or a send that failed. Without it the inbox kept saying
   * "Queued to send" about mail that was never going to leave.
   */
  notSent?: string | null;
  /**
   * ML-54: why trying again cannot send it — its sequence stopped, its
   * campaign or opportunity went. Such mail is withdrawn, not failed, and
   * `send_message` would only withdraw it again.
   */
  withdrawn?: string | null;
  createdAt: string | null;
  /** A person changed the AI's words before approving (0037). */
  edited: boolean;
  /** The most recent event, or null when nothing has happened to it yet. */
  latestEvent: { kind: MessageEventKind; occurredAt: string } | null;
}

export interface Thread {
  id: string;
  subject: string | null;
  status: string;
  classification: string | null;
  opportunityId: string | null;
  /** The company the conversation is with, when it is attached to an opportunity. */
  company: string | null;
  /** The opportunity's main contact, when it has one. */
  person: string | null;
  /** Who is handling this conversation. */
  assigneeId: string | null;
  lastMessageAt: string | null;
  /**
   * PERF-105: the latest `RECENT_MESSAGES` only, oldest first. The rest load
   * when someone asks for them (`getThreadMessages`).
   */
  messages: Message[];
  /** Every live message in the thread, including the ones not loaded. */
  messageCount: number;
  /** Anything has arrived from the other side, ever: the address a reply goes to. */
  hasInbound: boolean;
  /** True when anything in the thread bounced, failed or complained. */
  hasFailure: boolean;
  /** True when the last message in the thread came from the other side. */
  awaitingUs: boolean;
}

/** How many conversations the inbox loads, newest first. */
export const MAX_THREADS = 200;
/** Messages per conversation in the list; the rest load on request (PERF-105). */
export const RECENT_MESSAGES = 3;

const MESSAGE_COLUMNS = `id, direction, subject, body_text, ai_generated, evidence_ids,
  sent_at, scheduled_at, not_before, wait_reason, error, created_at, deleted_at, edited_at, enrollment_id,
  enrollments(status, deleted_at, campaigns(status, deleted_at), opportunities(status, deleted_at)),
  message_events(kind, occurred_at)`;

export async function listThreads(orgSlug: string): Promise<Loaded<Thread[]>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "listThreads");

      /* PERF-105: every body of every message in 200 threads was a megabyte
         or more of JSON, serialised again for the client. The list now
         carries each thread's latest three messages, and a second, narrow
         read gives each thread's message count and whether anything came in.
         Not a `messages(count)` embed: PostgREST answers that only with
         aggregates switched on, and the live suite's backend refused it. */
      const { data, error } = await db
        .from("threads")
        .select(
          `id, subject, status, classification, opportunity_id, assignee_id, last_message_at,
           opportunities(companies(name), people(first_name, last_name)),
           messages(${MESSAGE_COLUMNS})`,
        )
        .eq("org_id", orgId)
        .is("deleted_at", null)
        .is("messages.deleted_at", null)
        .order("created_at", { referencedTable: "messages", ascending: false })
        .limit(RECENT_MESSAGES, { referencedTable: "messages" })
        // Newest conversation first: an inbox ordered any other way makes the
        // thing that just happened the thing you have to scroll for.
        .order("last_message_at", { ascending: false, nullsFirst: false })
        // PANEL-311: every thread with every message had no bound. The page says when it is cut.
        .limit(MAX_THREADS);

      if (error) throw new Error(`listThreads: ${error.message}`);
      const rows = (data ?? []) as Array<{ id: string }>;
      const totals = await threadTotals(db, orgId, rows.map((r) => String(r.id)));
      return rows.map((r) => mapThread({ ...r, ...totals.get(String(r.id)) }));
    },
    () => DEMO,
  );
}

/** Every live message of one conversation, oldest first: "Show earlier messages". */
export async function getThreadMessages(orgSlug: string, threadId: string): Promise<Loaded<Message[]>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "getThreadMessages");
      const { data, error } = await db
        .from("messages")
        .select(MESSAGE_COLUMNS)
        .eq("org_id", orgId)
        .eq("thread_id", threadId)
        .is("deleted_at", null)
        .order("created_at", { ascending: true })
        .limit(500);
      if (error) throw new Error(`getThreadMessages: ${error.message}`);
      return (data ?? []).map(mapMessage);
    },
    () => DEMO.find((t) => t.id === threadId)?.messages ?? [],
  );
}

/** Each thread's live message count and inbound count, from one narrow read. */
export async function threadTotals(
  db: TenantClient,
  orgId: string,
  threadIds: string[],
): Promise<Map<string, { message_total: number; inbound_total: number }>> {
  const totals = new Map<string, { message_total: number; inbound_total: number }>();
  if (threadIds.length === 0) return totals;
  type Row = { thread_id: string; direction: string };
  const { data, error } = await inChunks<Row>(threadIds, async (chunk) => ({
    data: await readAllPages<Row>(async (from, to) => {
      const page = await db
        .from("messages")
        .select("thread_id, direction")
        .eq("org_id", orgId)
        .in("thread_id", chunk)
        .is("deleted_at", null)
        .order("id")
        .range(from, to);
      if (page.error) throw new Error(`listThreads totals: ${page.error.message}`);
      return (page.data ?? []) as Row[];
    }),
    error: null,
  }));
  if (error) throw new Error(`listThreads totals: ${error.message}`);
  for (const m of data) {
    const t = totals.get(String(m.thread_id)) ?? { message_total: 0, inbound_total: 0 };
    t.message_total++;
    if (m.direction === "inbound") t.inbound_total++;
    totals.set(String(m.thread_id), t);
  }
  return totals;
}

/** A total from `threadTotals`, or the older `[{ count: n }]` embed shape. */
function countOf(v: unknown): number | null {
  if (typeof v === "number") return v;
  const row = Array.isArray(v) ? v[0] : v;
  const n = (row as { count?: unknown } | null | undefined)?.count;
  return typeof n === "number" ? n : null;
}

const FAILURES: readonly MessageEventKind[] = ["bounced", "failed", "complained"];

/* eslint-disable @typescript-eslint/no-explicit-any --
   Supabase row types for a nested select are generated from a live project's
   schema. Confined to the mappers so the rest of the file is checked. */
export function mapThread(row: any): Thread {
  const messages = (Array.isArray(row.messages) ? row.messages : [])
    .filter((m: any) => !m.deleted_at)
    .map(mapMessage)
    /* PostgREST does not order embedded rows, and a conversation rendered out
       of order is a different conversation. `created_at` rather than `sent_at`,
       because an unsent draft has no send time and would otherwise sort to one
       end regardless of when it was written. */
    .sort((a: Message, b: Message) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));

  const last = messages[messages.length - 1];

  return {
    id: String(row.id),
    subject: row.subject ?? null,
    status: String(row.status ?? "open"),
    classification: row.classification ?? null,
    opportunityId: row.opportunity_id ?? null,
    company: (Array.isArray(row.opportunities) ? row.opportunities[0] : row.opportunities)?.companies?.name ?? null,
    person: personName(Array.isArray(row.opportunities) ? row.opportunities[0] : row.opportunities),
    assigneeId: row.assignee_id ?? null,
    lastMessageAt: row.last_message_at ?? null,
    messages,
    messageCount: Math.max(countOf(row.message_total) ?? messages.length, messages.length),
    hasInbound:
      (countOf(row.inbound_total) ?? 0) > 0 || messages.some((m: Message) => m.direction === "inbound"),
    hasFailure: messages.some(
      (m: Message) => m.latestEvent && FAILURES.includes(m.latestEvent.kind),
    ),
    awaitingUs: Boolean(last && last.direction === "inbound"),
  };
}

function mapMessage(row: any): Message {
  const events = (Array.isArray(row.message_events) ? row.message_events : [])
    .filter((e: any) => typeof e.kind === "string")
    .sort((a: any, b: any) =>
      String(b.occurred_at ?? "").localeCompare(String(a.occurred_at ?? "")),
    );

  return {
    id: String(row.id),
    direction: row.direction === "inbound" ? "inbound" : "outbound",
    subject: row.subject ?? null,
    bodyText: row.body_text ?? null,
    aiGenerated: Boolean(row.ai_generated),
    evidenceCount: Array.isArray(row.evidence_ids) ? row.evidence_ids.length : 0,
    sentAt: row.sent_at ?? null,
    scheduledAt: row.scheduled_at ?? null,
    waiting:
      row.not_before && !row.sent_at && Date.parse(row.not_before) > Date.now()
        ? { until: String(row.not_before), reason: row.wait_reason ?? null }
        : null,
    notSent: !row.sent_at && row.error ? String(row.error) : null,
    withdrawn: row.enrollment_id && !row.sent_at ? draftBlocked(row.enrollments ?? null) : null,
    createdAt: row.created_at ?? null,
    edited: Boolean(row.edited_at),
    latestEvent: events[0]
      ? {
          kind: events[0].kind as MessageEventKind,
          occurredAt: String(events[0].occurred_at ?? ""),
        }
      : null,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Demo threads.
 *
 * One reply that needs answering, one bounce, and one draft waiting on a
 * person, because those are the three states an inbox exists to surface. A
 * demo of only successful sends would make the failure rendering — the part
 * §78 is about — and the approval queue — the part §46 is about — the two code
 * paths nobody ever looks at.
 *
 * The send times are load-bearing rather than decoration. A message with a
 * `delivered` or `opened` event has, by definition, gone; leaving `sentAt`
 * null on one would render "awaiting approval" beside "opened", which is a
 * demo that contradicts itself on the one screen whose whole subject is not
 * claiming a message was sent when it was not.
 */
const DEMO: Thread[] = [
  {
    id: "demo-thread-1",
    subject: "The policy layer your agents are missing",
    status: "open",
    classification: "interested",
    opportunityId: null,
    company: null,
    person: null,
    assigneeId: null,
    lastMessageAt: null,
    hasFailure: false,
    awaitingUs: true,
    messageCount: 3,
    hasInbound: true,
    messages: [
      {
        id: "demo-message-1",
        direction: "outbound",
        subject: "The policy layer your agents are missing",
        bodyText:
          "Saw you shipped an agent that moves funds last month. How are you gating it today?",
        aiGenerated: true,
        evidenceCount: 2,
        sentAt: "2026-08-10T09:00:00Z",
        scheduledAt: "2026-08-10T08:58:00Z",
        createdAt: "2026-08-10T09:00:00Z",
        edited: false,
        latestEvent: { kind: "opened", occurredAt: "2026-08-10T11:20:00Z" },
      },
      {
        id: "demo-message-2",
        direction: "inbound",
        subject: "Re: The policy layer your agents are missing",
        bodyText: "We're doing it in application code right now. What does yours look like?",
        aiGenerated: false,
        evidenceCount: 0,
        sentAt: null,
        scheduledAt: null,
        createdAt: "2026-08-10T14:05:00Z",
        edited: false,
        latestEvent: { kind: "replied", occurredAt: "2026-08-10T14:05:00Z" },
      },
      {
        /* Drafted and stopped for. At autonomy 0–1 this is where the engine
           leaves a message, and it is the state the Approve control acts on. */
        id: "demo-message-3",
        direction: "outbound",
        subject: "Re: The policy layer your agents are missing",
        bodyText:
          "A policy layer that sits in front of the call rather than inside it. Happy to walk through how that changes the audit trail.",
        aiGenerated: true,
        evidenceCount: 1,
        sentAt: null,
        scheduledAt: null,
        createdAt: "2026-08-10T15:40:00Z",
        edited: false,
        latestEvent: null,
      },
    ],
  },
  {
    id: "demo-thread-2",
    subject: "Freight partners and booking APIs",
    status: "open",
    classification: null,
    opportunityId: null,
    company: null,
    person: null,
    assigneeId: null,
    lastMessageAt: null,
    hasFailure: true,
    awaitingUs: false,
    messageCount: 1,
    hasInbound: false,
    messages: [
      {
        id: "demo-message-4",
        direction: "outbound",
        subject: "Freight partners and booking APIs",
        bodyText: "Noticed your partner network each expose their own booking APIs.",
        aiGenerated: true,
        evidenceCount: 1,
        /* Sent, and then it bounced. §78: the send happened and the delivery
           did not, and those are two different facts about one message. */
        sentAt: "2026-08-09T08:30:00Z",
        scheduledAt: "2026-08-09T08:29:00Z",
        createdAt: "2026-08-09T08:30:00Z",
        edited: false,
        latestEvent: { kind: "bounced", occurredAt: "2026-08-09T08:31:00Z" },
      },
    ],
  },
];

/* ── Drafts waiting for a person (P0-1) ───────────────────────────────────── */

/**
 * An outbound message nobody has approved yet.
 *
 * ── Why this is its own list ─────────────────────────────────────────────
 *
 * A sequence's first email has no thread until it is sent — `send_message`
 * creates the thread when the provider accepts it. The inbox used to list
 * threads only, so at autonomy 0–1 the very drafts it existed to approve never
 * appeared anywhere, while the dashboard counted them and linked here. This is
 * the queue those drafts belong in, threaded or not.
 */
export interface Draft {
  id: string;
  subject: string | null;
  bodyText: string | null;
  toEmail: string | null;
  aiGenerated: boolean;
  evidenceCount: number;
  createdAt: string | null;
  edited: boolean;
  opportunityId: string | null;
  company: string | null;
  /** The opportunity's main contact, when it has one: who a reviewer would say this is to. */
  person: string | null;
  campaign: string | null;
  /** Why approving it would send nothing (PANEL-304), or null when it can go. */
  blocked: string | null;
  /**
   * What the send gate and the banned-phrase list find in it (ML-4): shown to
   * the person approving, as warnings. Empty when there is nothing to say.
   */
  checks: string[];
  /** The preferences it was written with (K2, `0044`); null before it. */
  writtenWith?: WrittenWith | null;
}

/** The opportunity's main contact as a name, from an embedded row. Null when nobody is named. */
/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- nested select, no generated types */
function personName(opp: any): string | null {
  const p = Array.isArray(opp?.people) ? opp.people[0] : opp?.people;
  return [p?.first_name, p?.last_name].filter(Boolean).join(" ") || null;
}

export async function listDrafts(orgSlug: string): Promise<Loaded<Draft[]>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "listDrafts");
      const { data, error } = await db
        .from("messages")
        .select(
          `id, subject, body_text, to_email, ai_generated, evidence_ids, created_at, edited_at,
           opportunity_id,
           opportunities(id, status, deleted_at, companies(name), people(first_name, last_name)),
           enrollments(opportunity_id, status, deleted_at, campaigns(name, status, deleted_at), opportunities(id, status, deleted_at, companies(name), people(first_name, last_name)))`,
        )
        .eq("org_id", orgId)
        .eq("direction", "outbound")
        .is("sent_at", null)
        .is("scheduled_at", null)
        .is("deleted_at", null)
        .order("created_at", { ascending: true })
        .limit(100);
      if (error) throw new Error(`listDrafts: ${error.message}`);

      const applied = await writtenWith(db, "messages", ((data ?? []) as { id: string }[]).map((r) => String(r.id)));
      const allowed = await draftDomains(db, orgId);

      /* eslint-disable @typescript-eslint/no-explicit-any -- nested select, no generated types */
      return ((data ?? []) as any[]).map((row): Draft => {
        const one = (v: any) => (Array.isArray(v) ? v[0] : v);
        const enrollment = one(row.enrollments);
        const opp = one(row.opportunities) ?? one(enrollment?.opportunities);
        return {
          id: String(row.id),
          subject: row.subject ?? null,
          bodyText: row.body_text ?? null,
          toEmail: row.to_email ?? null,
          aiGenerated: Boolean(row.ai_generated),
          evidenceCount: Array.isArray(row.evidence_ids) ? row.evidence_ids.length : 0,
          createdAt: row.created_at ?? null,
          edited: Boolean(row.edited_at),
          opportunityId: opp?.id ? String(opp.id) : (row.opportunity_id ?? null),
          company: opp?.companies?.name ?? null,
          person: personName(opp),
          campaign: one(enrollment?.campaigns)?.name ?? null,
          blocked: enrollment ? draftBlocked(enrollment) : null,
          checks: approverWarnings({
            subject: row.subject ?? null,
            body: row.body_text ?? null,
            allowedDomains: row.to_email ? [...allowed, String(row.to_email)] : allowed,
          }),
          writtenWith: applied.get(String(row.id)) ?? null,
        };
      });
      /* eslint-enable @typescript-eslint/no-explicit-any */
    },
    () => DEMO_DRAFTS,
  );
}

/**
 * Where a draft may link or point (ML-4): the organisation's product sites
 * and every connected mailbox, as `send_message` allows the sending mailbox
 * and the products. Every mailbox, because which one sends is not decided
 * until the send. The recipient's own domain is added per draft. A list that
 * cannot be read is empty, which errs toward a warning, never toward silence.
 */
async function draftDomains(db: TenantClient, orgId: string): Promise<string[]> {
  const [products, mailboxes] = await Promise.all([
    optional(db.from("products").select("website").eq("org_id", orgId).is("deleted_at", null).limit(500), "what you sell"),
    optional(db.from("mailboxes").select("email").eq("org_id", orgId).is("deleted_at", null).limit(500), "your mailboxes"),
  ]);
  return [
    ...((products.data ?? []) as { website: string | null }[]).map((p) => p.website),
    ...((mailboxes.data ?? []) as { email: string | null }[]).map((m) => m.email),
  ].filter((d): d is string => Boolean(d));
}

/**
 * One demo draft, the same one the demo thread carries — so the approval queue
 * and the conversation show the same message, as they would on a live
 * workspace where a follow-up draft sits in its thread.
 */
const DEMO_DRAFTS: Draft[] = [
  {
    id: "demo-message-3",
    subject: "Re: The policy layer your agents are missing",
    bodyText:
      "A policy layer that sits in front of the call rather than inside it. Happy to walk through how that changes the audit trail.",
    toEmail: "dana@alphio.ai",
    aiGenerated: true,
    evidenceCount: 1,
    createdAt: "2026-08-10T15:40:00Z",
    edited: false,
    opportunityId: null,
    company: "Alphio AI",
    person: null,
    campaign: "Agent governance: founders",
    blocked: null,
    checks: [],
  },
];
