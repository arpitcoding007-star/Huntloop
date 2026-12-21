/**
 * `send_outbound` — the engine's half of 0108: a signed webhook and a Slack
 * channel told when an opportunity turns hot, and once a day what is new.
 *
 * A cross-tenant sweeper, every tick. The database decides *that* something
 * happened (the trigger on `opportunities`); this claims what is due, reads
 * the opportunity as it is now, posts, and reports back with
 * `finish_outbound_delivery`, which also retries, gives up and switches off
 * an address that keeps failing.
 *
 * ── Where it may post ────────────────────────────────────────────────────
 *
 * The address is checked again here, not only when it was saved: a name
 * that resolved to a public address last week can resolve to 10.0.0.5
 * today. `assertFetchable` checks every address the name has, and
 * `guardedAgent` checks the one actually dialled. Redirects are not
 * followed: a receiver that moved says so with a failure the admin can read.
 *
 * ── What it never says ───────────────────────────────────────────────────
 *
 * The address, in an error: it is the secret. Errors name the host only.
 */
import { decryptSecret } from "@huntloop/db";
import { fetch as undiciFetch } from "undici";
import { assertFetchable, FetchRefused, guardedAgent } from "../fetch.ts";
import {
  signature,
  slackBody,
  webhookBody,
  type OutboundDigest,
  type OutboundEvent,
  type OutboundOpportunity,
  type OutboundSubject,
} from "../outbound.ts";
import { OrgScope } from "../scope.ts";
import type { JobContext, JobOutcome } from "../registry.ts";

const MAX_PER_TICK = 20;
const TIMEOUT_MS = 10_000;
/** A digest is due once the UTC day has started: the first tick after midnight queues it. */
const DIGEST_TOP = 5;

interface Claimed {
  id: string;
  org_id: string;
  kind: "webhook" | "slack";
  event: OutboundEvent;
  opportunity_id: string | null;
  dedupe_key: string;
  attempts: number;
  target_enc: string;
  secret_enc: string | null;
}

interface OrgRow {
  slug: string;
  name: string;
}
type CompanyRow = { name: string | null; canonical_domain: string | null };
interface OppRow {
  id: string;
  priority: string;
  priority_reason: string | null;
  companies: CompanyRow | CompanyRow[] | null;
}

function siteUrl(path: string): string | null {
  const base = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return base ? new URL(path, base).toString() : null;
}

export async function sendOutbound(ctx: JobContext): Promise<JobOutcome> {
  if (!siteUrl("/")) return { ok: true, result: { skipped: "NEXT_PUBLIC_SITE_URL is not set, so links cannot be built" } };
  const db = OrgScope.global();

  const queued = await queueDigests(db, ctx.now);

  const { data, error } = await db.rpc("claim_outbound_deliveries", { p_limit: MAX_PER_TICK });
  if (error) return { ok: false, error: `send_outbound: ${error.message}` };
  const claimed = (data ?? []) as Claimed[];

  let delivered = 0;
  let failed = 0;
  for (const row of claimed) {
    const outcome = await deliver(db, row, ctx.now);
    await db.rpc("finish_outbound_delivery", {
      p_id: row.id,
      p_ok: outcome.ok,
      p_status: outcome.status,
      p_error: outcome.ok ? null : outcome.error,
    });
    if (outcome.ok) delivered++;
    else failed++;
  }
  return { ok: true, result: { claimed: claimed.length, delivered, failed, digestsQueued: queued } };
}

type Sent = { ok: true; status: number } | { ok: false; status: number | null; error: string };

async function deliver(db: ReturnType<typeof OrgScope.global>, row: Claimed, now: Date): Promise<Sent> {
  let target: string;
  let secret: string | null = null;
  try {
    target = decryptSecret(row.target_enc);
    if (row.secret_enc) secret = decryptSecret(row.secret_enc);
  } catch {
    return { ok: false, status: null, error: "The saved address could not be read. Save it again." };
  }
  if (row.kind === "webhook" && !secret) {
    return { ok: false, status: null, error: "The webhook has no signing secret. Save it again." };
  }

  const subject = await readSubject(db, row);
  if (!subject) {
    /* Gone, archived or moved into a members-only project since it was
       queued: nothing to say, and nothing to retry. Reported as delivered
       so the endpoint is not counted as failing for it. */
    return { ok: true, status: 0 };
  }

  const body = row.kind === "slack" ? slackBody(subject) : webhookBody(row.id, subject, now);
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "user-agent": "Huntloop-Webhooks/1.0",
  };
  if (row.kind === "webhook") {
    headers["x-huntloop-event"] = row.event;
    headers["x-huntloop-delivery"] = row.id;
    headers["x-huntloop-signature"] = signature(secret!, body, now);
  }

  let host = "the address";
  try {
    const url = await assertFetchable(target);
    host = url.hostname;
    if (url.protocol !== "https:") return { ok: false, status: null, error: `${host} is not https.` };
    const res = await undiciFetch(url, {
      method: "POST",
      headers,
      body,
      redirect: "manual",
      dispatcher: guardedAgent,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    /* The receiver's answer is not read past its status: it is theirs. */
    await res.body?.cancel().catch(() => undefined);
    if (res.status >= 200 && res.status < 300) return { ok: true, status: res.status };
    return { ok: false, status: res.status, error: `${host} answered ${res.status}.` };
  } catch (e) {
    if (e instanceof FetchRefused) {
      const reason = e.message.includes("private network")
        ? "points inside a private network"
        : e.message.includes("resolve")
          ? "does not resolve"
          : "was refused";
      return { ok: false, status: null, error: `The address ${reason}.` };
    }
    const name = (e as { name?: string })?.name;
    if (name === "TimeoutError" || name === "AbortError") return { ok: false, status: null, error: `${host} did not answer within 10 seconds.` };
    return { ok: false, status: null, error: `${host} could not be reached.` };
  }
}

async function readSubject(db: ReturnType<typeof OrgScope.global>, row: Claimed): Promise<OutboundSubject | null> {
  const { data: org } = await db.from("organizations").select("slug, name").eq("id", row.org_id).maybeSingle();
  if (!org) return null;

  if (row.event === "opportunity.hot") {
    if (!row.opportunity_id) return null;
    /* Checked again at send time, as the claim did: members-only, Exchange,
       closed and deleted opportunities are never told. */
    const { data: may } = await db.rpc("may_leave_workspace", { p_opportunity: row.opportunity_id });
    if (may !== true) return null;
    const { data: opp } = await db
      .from("opportunities")
      .select("id, priority, priority_reason, companies!inner(name, canonical_domain)")
      .eq("org_id", row.org_id)
      .eq("id", row.opportunity_id)
      .maybeSingle();
    if (!opp) return null;
    return { event: "opportunity.hot", opportunity: toOpportunity(opp as OppRow, (org as OrgRow).slug) };
  }

  const digest = await readDigest(db, row.org_id, org as OrgRow, row.dedupe_key.replace(/^digest:/, ""));
  return digest ? { event: "digest.daily", digest } : null;
}

function toOpportunity(o: OppRow, slug: string): OutboundOpportunity {
  const co = Array.isArray(o.companies) ? o.companies[0] : o.companies;
  return {
    id: String(o.id),
    company: String(co?.name ?? co?.canonical_domain ?? "A company"),
    domain: co?.canonical_domain ?? null,
    priority: String(o.priority),
    reason: o.priority_reason ?? null,
    url: siteUrl(`/${slug}/opportunities/${o.id}`)!,
  };
}

/** What turned hot or warm in the day before the digest's date. */
async function readDigest(
  db: ReturnType<typeof OrgScope.global>,
  orgId: string,
  org: { slug: string; name: string },
  date: string,
): Promise<OutboundDigest | null> {
  const end = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(end.getTime())) return null;
  const start = new Date(end.getTime() - 24 * 3600_000);
  const { data } = await db
    .from("opportunities")
    .select("id, priority, priority_reason, created_at, origin, status, projects!inner(visibility), companies!inner(name, canonical_domain)")
    .eq("org_id", orgId)
    .is("deleted_at", null)
    .neq("origin", "exchange")
    .not("status", "in", "(won,lost,archived)")
    .eq("projects.visibility", "workspace")
    .in("priority", ["hot", "warm"])
    .gte("created_at", start.toISOString())
    .lt("created_at", end.toISOString())
    .limit(200);
  const rows = (data ?? []) as OppRow[];
  if (rows.length === 0) return null;
  const hot = rows.filter((r) => r.priority === "hot");
  return {
    date,
    workspace: org.name,
    url: siteUrl(`/${org.slug}/opportunities`)!,
    hot: hot.length,
    warm: rows.length - hot.length,
    top: [...hot, ...rows.filter((r) => r.priority !== "hot")].slice(0, DIGEST_TOP).map((r) => toOpportunity(r, org.slug)),
  };
}

/**
 * One digest per endpoint per UTC day, for the day just ended. The dedupe
 * key carries the date, so every tick after the first collapses into it.
 * A day with nothing new is skipped when it is sent, not here.
 */
async function queueDigests(db: ReturnType<typeof OrgScope.global>, now: Date): Promise<number> {
  const date = now.toISOString().slice(0, 10);
  const { data: endpoints } = await db
    .from("outbound_endpoints")
    .select("id, org_id")
    .eq("is_enabled", true)
    .contains("events", ["digest.daily"])
    .limit(500);
  const list = (endpoints ?? []) as { id: string; org_id: string }[];
  if (list.length === 0) return 0;
  const { error } = await db.from("outbound_deliveries").upsert(
    list.map((e) => ({ org_id: e.org_id, endpoint_id: e.id, event: "digest.daily", dedupe_key: `digest:${date}` })),
    { onConflict: "endpoint_id,dedupe_key", ignoreDuplicates: true },
  );
  return error ? 0 : list.length;
}

