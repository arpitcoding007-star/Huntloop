/**
 * `advance_enrollments` — move every due enrollment one step along.
 *
 * ── The shape, and why it is a sweeper like `schedule_scans` ─────────────
 *
 * `enrollments.next_action_at` is the schedule, exactly as `next_scan_at` is
 * for sources, and for the same reason: enrollments are user data that appears
 * and disappears constantly, and a per-enrollment timer would be a second
 * system that can disagree with the rows.
 *
 * ── What "one step" means, and what it refuses to do ─────────────────────
 *
 * A step is either a wait — advance the pointer, set the next time, done — or
 * an email, which becomes a `messages` row and, at the right autonomy level, a
 * `send_message` job. This handler never sends. It decides *what should be
 * sent*, and §46's autonomy ladder decides whether a human sees it first:
 *
 *   level 0–1   drafted and left for approval. `scheduled_at` stays null.
 *   level 2     the same until a person approves one; follow-ups then queue.
 *   level 3+    drafted and queued to send.
 *
 * Splitting drafting from sending is what makes the approval queue possible at
 * all. A design that generated and sent in one step would have no state in
 * which a message exists and has not gone.
 *
 * ── The four things that stop a sequence dead ────────────────────────────
 *
 * A reply, an unsubscribe, a suppression, and running out of steps. The first
 * three are checked here rather than at send time as well, because an
 * enrollment that keeps drafting messages nobody will send is a bill and a
 * queue of drafts a person has to dismiss.
 */
import { must, mustSave, optional, ReadFailed, SaveFailed, trySave } from "@huntloop/db/read";
import {
  competitorMayBeNamed,
  personalizeMessage,
  type MessageCompetitor,
  type MessageEvidence,
} from "@huntloop/ai";
import { parseOrgProfile, senderGuidance, voiceGuidance, type SenderProfile } from "@huntloop/db/org-profile";
import { asGuidance, asReference, type Resolved } from "@huntloop/db/preferences";
import { fillTemplate, readStepTemplate, versionFor, TEMPLATE_VARIABLES, type StepTemplate } from "@huntloop/db/message-template";
import { resolveAiContext, type MemoryMode } from "@huntloop/db/ai-context";
import { differenceLine, productLines } from "@huntloop/db/business";
import { memoryHoldout } from "../experiments.ts";
import { isSendableEmail, isVerifiedEmail } from "@huntloop/db/contact";
import { evaluateCondition, readStepCondition } from "@huntloop/db/step-condition";
import { AiUnavailable, runForOrg } from "../ai.ts";
import { pickMailbox } from "../mailbox/index.ts";
import { isMissingFunction } from "./send-message.ts";
import { APPROVE_FIRST, openingApproved } from "../opening.ts";
import { checkCrmStanding } from "../crm-standing.ts";
import { enqueue } from "../queue.ts";
import { OrgScope } from "../scope.ts";
import { CAMPAIGN_NOT_RUNNING } from "../enrollment-reasons.ts";
import type { JobContext, JobOutcome } from "../registry.ts";
import { refusesExchange } from "../firewall.ts";

/* OUT-002. Each enrollment is a model call, inside one 60 s function; 25
   meant the job was killed most runs and the rest of the batch never ran.
   Five fits, and the sweep comes back next tick for the rest. */
const MAX_PER_TICK = 5;

/** How much evidence a drafting run may cite. Newest first. */
const MAX_EVIDENCE = 12;

/** CRM evidence rows an opportunity can hold (stage, standing), read past so they cost no evidence its place. */
const CRM_FIELDS = 4;

/** How long an enrollment holding for an unapproved draft waits before looking again. */
export const APPROVAL_RECHECK_MS = 24 * 3600_000;

/** How long a contact search is given before the enrollment looks again. */
const CONTACT_SEARCH_MS = 3600_000;

/** HubSpot was busy or down when asked about a company; ask again after this. */
const CRM_RECHECK_MS = 15 * 60_000;

export async function advanceEnrollments(ctx: JobContext): Promise<JobOutcome> {
  /* The cross-tenant read, immediately fanned out per org — the same pattern
     and the same justification as `schedule_scans`. */
  const db = OrgScope.global();

  /* JOB-202 (0056): workspaces take turns. Five a tick, oldest-first across
     everyone, meant one workspace with a large campaign held the whole
     platform's sequences. The fair read gives each workspace with due work
     its oldest enrollment before anyone gets a second. */
  let { data, error } = await db.rpc("due_enrollments_fair", {
    p_now: ctx.now.toISOString(),
    p_limit: MAX_PER_TICK,
  });
  if (error && isMissingFunction(error)) {
    // Before 0056 is applied: the old oldest-first read, so sequences still move.
    ({ data, error } = await db
      .from("enrollments")
      .select("id, org_id")
      .eq("status", "active")
      .is("deleted_at", null)
      .not("next_action_at", "is", null)
      .lte("next_action_at", ctx.now.toISOString())
      .order("next_action_at", { ascending: true })
      .limit(MAX_PER_TICK));
  }

  if (error) return { ok: false, error: `advance_enrollments: ${error.message}` };

  const due = data ?? [];
  let drafted = 0;
  let queued = 0;
  let stopped = 0;
  let waited = 0;
  const problems: string[] = [];

  for (const row of due) {
    const scope = new OrgScope(String(row.org_id));
    try {
      const outcome = await advanceOne(scope, String(row.id));
      if (outcome === "drafted") drafted++;
      else if (outcome === "queued") queued++;
      else if (outcome === "stopped") stopped++;
      else waited++;
    } catch (e) {
      /* A read or save that did not go through says nothing about this sequence. It stays
         due and is asked again next run; parked, it would wait for a person. */
      if (e instanceof ReadFailed || e instanceof SaveFailed) {
        waited++;
        problems.push(`${row.id}: ${e.message}`);
        continue;
      }
      /* One enrollment failing is not the sweep failing. It is parked with the
         reason on the row, which is where the person looking at that campaign
         will find it — an error only in the job log is invisible from the
         screen where the enrollment is. */
      const reason = e instanceof Error ? e.message : String(e);
      problems.push(`${row.id}: ${reason}`);
      await trySave(
        scope
          .update("enrollments", {
            status: "parked",
            parked_reason: reason.slice(0, 500),
            next_action_at: null,
          })
          .eq("id", row.id),
        "why a sequence was parked",
      );
    }
  }

  return {
    ok: true,
    result: { due: due.length, drafted, queued, stopped, waited, problems: problems.slice(0, 5) },
  };
}

type Outcome = "drafted" | "queued" | "stopped" | "waited";

/** Exported for `verify-jobs.ts`; the sweep above is the only production caller. */
export async function advanceOne(scope: OrgScope, enrollmentId: string): Promise<Outcome> {
  const { data: enrollment } = await must<any>(
    scope
      .select(
        "enrollments",
        `id, status, campaign_id, opportunity_id, current_step, mailbox_id, created_at,
         campaigns!inner(id, name, status, autonomy_level, product_id),
         opportunities!inner(id, origin, company_id, primary_person_id, contacts_sought_at, outreach_angle, status, priority, owner_id, deleted_at, companies(origin))`,
      )
      .eq("id", enrollmentId)
      .maybeSingle(),
    "this sequence",
  );

  if (!enrollment) return "stopped";
  /* The sweep read its list before this one's turn came. A person may have
     stopped it since, or a CRM hold on a sibling enrollment parked it. */
  if (enrollment.status && enrollment.status !== "active") return "stopped";

  /* eslint-disable @typescript-eslint/no-explicit-any --
     Embedded-row typing comes from a generated schema this package lacks. */
  const campaign = one((enrollment as any).campaigns);
  const opportunity = one((enrollment as any).opportunities);
  /* eslint-enable @typescript-eslint/no-explicit-any */

  /* Firewall (0059). The trigger refuses the enrollment row itself; this is
     the backstop for a database without 0059, and it stops before a draft is
     written. An Exchange buyer is talked to inside their intro thread only. */
  if (
    refusesExchange("advance_enrollments", opportunity, "opportunity") ||
    /* 0066: the same buyer, met through another opportunity of their company. */
    refusesExchange("advance_enrollments", one(opportunity?.companies), "company")
  ) {
    await stop(scope, enrollmentId, "You met this company through the Exchange, so it is never put in a sequence.");
    return "stopped";
  }

  /* Parked, with a reason `saveCampaignAction` looks for: starting or
     resuming the campaign sets these back to active (PANEL-301). Before that
     existed, nothing reversed this, so enrolling into a draft campaign and
     then starting it drafted nothing, ever. */
  if (!campaign || campaign.status !== "active") {
    await park(scope, enrollmentId, CAMPAIGN_NOT_RUNNING);
    return "stopped";
  }

  /* §78 and the whole point of the inbox: a person who answered is not still
     in a sequence. Checked from the opportunity's own status, which the reply
     handler moves — rather than from a second flag that could disagree. */
  if (["replied", "meeting", "proposal", "won", "lost"].includes(String(opportunity?.status))) {
    await stop(scope, enrollmentId, "They replied. Sequences stop when somebody answers.");
    return "stopped";
  }
  /* OS-2: the company, not only the person. Somebody else at the same company
     answering another opportunity (a colleague, another product) means a
     conversation is open there; a second cold sequence into that company now
     reads as not listening. A "lost" elsewhere does not stop this one: no to
     one product is not no to all. */
  if (opportunity?.company_id) {
    const { data: answered } = await must<any>(
      scope
        .select("opportunities", "id, status")
        .eq("company_id", String(opportunity.company_id))
        .neq("id", String(opportunity.id))
        .in("status", ["replied", "meeting", "proposal", "won"])
        .is("deleted_at", null)
        .limit(1),
      "this company’s other opportunities",
    );
    if (Array.isArray(answered) ? answered.length > 0 : Boolean(answered)) {
      await stop(scope, enrollmentId, "Someone else at this company replied, so sequences into the company stop while that conversation is open.");
      return "stopped";
    }
  }
  /* Closed by a person — "Not a fit" archives the opportunity (0037). A
     sequence that kept writing to a company somebody had just ruled out would
     be the product overruling the one judgement it most needs to respect. */
  /* SEC-101: removed — directly, with its company, or in a merge. 0049 stops
     these in the database; this is the backstop for a database without it. */
  if ((opportunity as { deleted_at?: string | null } | null)?.deleted_at) {
    await stop(scope, enrollmentId, "The opportunity was removed.");
    return "stopped";
  }
  if (opportunity?.status === "archived") {
    await stop(scope, enrollmentId, "The opportunity was closed as not a fit.");
    return "stopped";
  }

  const step = await nextStep(scope, String(enrollment.campaign_id), Number(enrollment.current_step));
  if (!step) {
    /* OUT-201: `send_message` refuses mail whose enrollment is no longer
       active, so the last step must have left before the sequence counts as
       finished. An approved message still waiting (business hours, the daily
       cap) holds the enrollment open. */
    const { data: pending } = await must<any>(
      scope
        .select("messages", "id")
        .eq("enrollment_id", enrollmentId)
        .eq("direction", "outbound")
        .not("scheduled_at", "is", null)
        .is("sent_at", null)
        .is("error", null)
        .is("deleted_at", null)
        .limit(1)
        .maybeSingle(),
      "the messages still to send",
    );
    if (pending) {
      await mustSave(
        scope
          .update("enrollments", { next_action_at: new Date(Date.now() + APPROVAL_RECHECK_MS).toISOString() })
          .eq("id", enrollmentId),
        "when to look again",
      );
      return "waited";
    }
    await stop(scope, enrollmentId, "The sequence finished.");
    return "stopped";
  }

  /* A wait is not a step that does nothing — it is the step that makes the
     gap between two emails a property of the sequence rather than of when the
     scheduler happened to run. */
  /* A condition step is a gate: checked when the enrollment reaches it, it
     either lets the sequence continue (after the step's delay, like a wait)
     or stops it with the reason on the enrollment. Empty conditions are a
     plain wait, which is all a condition step did before 21 Dec 2026. */
  const condition = step.kind === "condition" ? readStepCondition(step.conditions) : null;
  if (condition) {
    const result = evaluateCondition(
      condition,
      {
        newestSignalAt: condition.check === "fresh_evidence" ? await newestSignalAt(scope, opportunity?.company_id ?? null) : null,
        priority: opportunity?.priority ? String(opportunity.priority) : null,
        recipientVerified:
          condition.check === "address_verified"
            ? await recipientVerified(scope, String(opportunity?.company_id), opportunity?.primary_person_id)
            : null,
      },
      new Date(),
    );
    if (!result.holds) {
      await stop(scope, enrollmentId, result.reason);
      return "stopped";
    }
  }

  if (step.kind === "wait" || step.kind === "condition") {
    await mustSave(
      scope
        .update("enrollments", {
          current_step: step.position + 1,
          last_step_at: new Date().toISOString(),
          next_action_at: new Date(Date.now() + step.delayHours * 3600_000).toISOString(),
        })
        .eq("id", enrollmentId),
      "the sequence’s place",
    );
    return "waited";
  }

  /* Approval gates the sequence, not just the send. At autonomy 0–1 a draft
     waits for a person; drafting the next step on top of it would produce a
     follow-up to an email that never left, and a queue of drafts that grows
     by one every delay while nobody is looking. So an enrollment with an
     unapproved, unsent draft holds here and looks again in a day. A draft a
     person rejected is soft-deleted and parks the enrollment from the Inbox,
     so it never reaches this check. */
  const { data: awaiting } = await must<any>(
    scope
      .select("messages", "id")
      .eq("enrollment_id", enrollmentId)
      .eq("direction", "outbound")
      .is("scheduled_at", null)
      .is("sent_at", null)
      .is("deleted_at", null)
      .limit(1)
      .maybeSingle(),
    "the drafts waiting for approval",
  );
  if (awaiting) {
    await mustSave(
      scope
        .update("enrollments", {
          next_action_at: new Date(Date.now() + APPROVAL_RECHECK_MS).toISOString(),
        })
        .eq("id", enrollmentId),
      "when to look again",
    );
    return "waited";
  }

  const level = Number(campaign.autonomy_level ?? 0);
  const autonomous =
    level > APPROVE_FIRST || (level === APPROVE_FIRST && (await openingApproved(scope, enrollmentId)));
  /* At level 2 the opening is held to the same address rule as the follow-ups
     it starts, or they would go to somebody else or park. */
  const verifiedOnly = level >= APPROVE_FIRST;

  /* Before the opening, and before paying to find a contact: does the
     customer's own CRM already have this company as a customer or in a deal? */
  const { data: written } = await must<any>(scope.select("messages", "id").eq("enrollment_id", enrollmentId).limit(1).maybeSingle(), "this sequence’s messages");
  if (!written && opportunity?.company_id) {
    const standing = await checkCrmStanding(scope, {
      enrolledAt: enrollment.created_at ? String(enrollment.created_at) : null,
      opportunityId: String(opportunity.id),
      companyId: String(opportunity.company_id),
    });
    if (standing.state === "held") return "stopped";
    if (standing.state === "later") {
      await mustSave(
        scope
          .update("enrollments", { next_action_at: new Date(Date.now() + CRM_RECHECK_MS).toISOString() })
          .eq("id", enrollmentId),
        "when to look again",
      );
      return "waited";
    }
  }

  /* P0-3. Unattended sends go only to verified addresses. At autonomy 0–1 a
     person approves the draft and the screen tells them the address is
     unverified; at 2+ some mail goes unread, and an unverified address is how a list
     bounces a mailbox into the spam folder. */
  const recipient = await resolveRecipient(
    scope,
    String(opportunity?.company_id),
    opportunity?.primary_person_id,
    verifiedOnly,
  );
  if (!recipient && !opportunity?.contacts_sought_at) {
    /* Nobody has looked for a person here yet. The sweep does that for hot and
       warm opportunities only, so a company added from a plain list parked at
       once. Putting it in a campaign is the request: look once, then come back. */
    await mustSave(
      scope.update("opportunities", { contacts_sought_at: new Date().toISOString() }).eq("id", String(opportunity?.id)),
      "that a contact is being looked for",
    );
    await enqueue({
      orgId: scope.orgId,
      name: "rank_contacts",
      payload: { opportunityId: String(opportunity?.id), discover: true },
      idempotencyKey: `contacts:${opportunity?.id}`,
    });
    await mustSave(
      scope
        .update("enrollments", { next_action_at: new Date(Date.now() + CONTACT_SEARCH_MS).toISOString() })
        .eq("id", enrollmentId),
      "when to look again",
    );
    return "waited";
  }
  if (!recipient) {
    await park(
      scope,
      enrollmentId,
      verifiedOnly
        ? "No verified email address for anyone at this company, and this campaign sends email without review. Verify a contact or lower the campaign's autonomy."
        : "No verified email address for anyone at this company. Enrich or add a contact.",
    );
    return "stopped";
  }

  /* Suppression, before drafting rather than only before sending. An
     enrollment that keeps producing messages nobody will send is a bill and a
     queue of drafts somebody has to dismiss one at a time. */
  const { data: suppressed, error: suppressedError } = await scope.rpc("is_suppressed", {
    p_org: scope.orgId,
    p_email: recipient.email,
  });
  if (suppressedError) throw new ReadFailed("the do-not-contact list", suppressedError);
  if (suppressed === true) {
    await stop(scope, enrollmentId, `${recipient.email} is on this organisation's suppression list.`);
    return "stopped";
  }

  const mailboxId = enrollment.mailbox_id ?? (await pickMailbox(scope));

  /* OUT-002. A run that drafted this step and died before advancing left it
     due again. Its message is reused rather than drafted twice — and found
     before the model call, so a retry does not pay for a draft it discards.
     0035 makes a second message for the step impossible either way. */
  const { data: existing } = await must<any>(
    scope
      .select("messages", "id")
      .eq("enrollment_id", enrollmentId)
      .eq("step_id", step.id)
      .eq("direction", "outbound")
      .is("deleted_at", null)
      .maybeSingle(),
    "this step’s draft",
  );
  if (existing) {
    /* The run that wrote it may have stopped before spending the note, which
       would then steer the next step's draft too. */
    await mustSave(scope.update("enrollments", { redraft_note: null }).eq("id", enrollmentId), "that the redraft note was used");
    return advanceStep(scope, enrollmentId, step, mailboxId, autonomous, String(existing.id));
  }

  const redraftNote = await readRedraftNote(scope, enrollmentId);
  const draft = await draftMessage(scope, {
    opportunity,
    campaign,
    step,
    recipient,
    redraftNote,
  });

  const row = {
      enrollment_id: enrollmentId,
      step_id: step.id,
      mailbox_id: mailboxId,
      /* 0018's attribution column. Without it a draft has no way back to its
         opportunity until it is sent and threaded — so the approval queue
         could not say who it was for, and the timeline could not show it. */
      opportunity_id: opportunity?.id ?? enrollment.opportunity_id ?? null,
      direction: "outbound",
      subject: draft.subject,
      body_text: draft.body,
      ai_generated: draft.aiGenerated,
      applied_memory_ids: draft.appliedMemoryIds,
      // §62 rule 9, as a column. A message whose evidence_ids do not cover its
      // claims fails review; one that cites nothing is a generic email, which
      // is a different and lesser thing but still honest about itself.
      evidence_ids: draft.citedEvidenceIds,
      to_email: recipient.email,
      // Null until approved. This column is what distinguishes a draft
      // awaiting a human from a message on its way out, and §46's ladder is
      // the only thing that sets it.
      scheduled_at: autonomous ? new Date().toISOString() : null,
  };
  let { data: message, error: messageError } = await scope.insert("messages", row).select("id").maybeSingle();
  if (messageError?.code === "42703") {
    /* Before 0044 there is no `applied_memory_ids`; the draft matters more
       than the record of what it was written with. */
    const { applied_memory_ids: _applied, ...legacy } = row;
    void _applied;
    ({ data: message, error: messageError } = await scope.insert("messages", legacy).select("id").maybeSingle());
  }
  /* The note was for this draft; once it exists, it is spent. */
  if (redraftNote && message) {
    await mustSave(scope.update("enrollments", { redraft_note: null }).eq("id", enrollmentId), "that the redraft note was used");
  }

  if (messageError?.code === "23505") {
    // Another run drafted this step between the check above and here.
    const { data: winner } = await must<any>(
      scope
        .select("messages", "id")
        .eq("enrollment_id", enrollmentId)
        .eq("step_id", step.id)
        .eq("direction", "outbound")
        .is("deleted_at", null)
        .maybeSingle(),
      "the draft another run wrote",
    );
    if (!winner) throw new Error("the step was drafted twice and neither draft can be read");
    return advanceStep(scope, enrollmentId, step, mailboxId, autonomous, String(winner.id));
  }
  if (messageError || !message) {
    throw new Error(`the message could not be stored: ${messageError?.message ?? "no row"}`);
  }

  return advanceStep(scope, enrollmentId, step, mailboxId, autonomous, String(message.id));
}

/** Move the enrollment past `step` and, when autonomous, queue its message. */
async function advanceStep(
  scope: OrgScope,
  enrollmentId: string,
  step: { id: string; position: number; delayHours: number },
  mailboxId: string | null,
  autonomous: boolean,
  messageId: string,
): Promise<"queued" | "drafted"> {
  const { error: advanceError } = await scope
    .update("enrollments", {
      current_step: step.position + 1,
      last_step_at: new Date().toISOString(),
      mailbox_id: mailboxId,
      /* The next action is scheduled from *this* step's delay, not the next
         one's: a step's delay is how long to wait after it, which is the
         reading that makes "send, then wait three days" one step. */
      next_action_at: new Date(
        Date.now() + Math.max(step.delayHours, 24) * 3600_000,
      ).toISOString(),
    })
    .eq("id", enrollmentId);

  /* Checked: an unrecorded advance is the state that used to produce a second
     draft. The message exists, so the next run reuses it rather than repeat. */
  if (advanceError) throw new Error(`the enrollment could not be advanced: ${advanceError.message}`);

  if (autonomous) {
    await enqueue({
      orgId: scope.orgId,
      name: "send_message",
      payload: { messageId },
      idempotencyKey: `send:${messageId}`,
    });
    return "queued";
  }

  return "drafted";
}

/* ── Pieces ──────────────────────────────────────────────────────────────── */

interface Step {
  id: string;
  position: number;
  kind: string;
  delayHours: number;
  /** `sequence_steps.conditions`, read by `readStepCondition` on a condition step. */
  conditions: unknown;
  subject: string | null;
  body: string | null;
  template: StepTemplate;
}

async function nextStep(
  scope: OrgScope,
  campaignId: string,
  position: number,
): Promise<Step | null> {
  const { data } = await must<any>(
    scope
      .select(
        "sequence_steps",
        "id, position, kind, delay_hours, template, conditions, sequences!inner(campaign_id)",
      )
      .eq("sequences.campaign_id", campaignId)
      .gte("position", position)
      .is("deleted_at", null)
      .order("position", { ascending: true })
      .limit(1)
      .maybeSingle(),
    "the sequence’s next step",
  );

  if (!data) return null;
  const template = readStepTemplate(data.template);

  return {
    id: String(data.id),
    position: Number(data.position ?? 0),
    kind: String(data.kind ?? "email"),
    delayHours: Number(data.delay_hours ?? 0),
    conditions: data.conditions ?? null,
    subject: template.subject || null,
    body: template.body || null,
    template,
  };
}

interface Recipient {
  email: string;
  name: string | null;
  title: string | null;
}

/**
 * Who this message goes to.
 *
 * Prefers the opportunity's named buyer, then any decision maker at the
 * company, and requires an address that is not known to be undeliverable.
 * `risky` counts as undeliverable here — a catch-all domain accepts mail
 * whether or not the mailbox exists, and a spam trap accepts it and punishes
 * you for sending, so neither is a person to write to.
 */
async function resolveRecipient(
  scope: OrgScope,
  companyId: string,
  personId: string | null | undefined,
  requireVerified = false,
): Promise<Recipient | null> {
  const { data: people } = await must<any>(
    scope
      .select(
        "people",
        "id, first_name, last_name, title, is_decision_maker, contact_points(kind, value, verification_status)",
      )
      .eq("company_id", companyId)
      .is("deleted_at", null),
    "the people at this company",
  );

  /* One annotated boundary, as in `pickMailbox` — the rows arrive untyped from
     PostgREST, and naming their shape once is what lets the chain below infer. */
  const rows = (people ?? []) as Record<string, unknown>[];
  const candidates = rows
    .map((row) => {
      const points = (Array.isArray(row.contact_points) ? row.contact_points : []) as {
        kind: string;
        value: string;
        verification_status: string;
      }[];
      /* One rule for "may we send here", shared with the screen that shows
         the address (TRUST-004), and it refuses provider placeholders such as
         email_not_unlocked@domain.com (PROV-004). */
      const email = points.find(
        (p) =>
          p.kind === "email" &&
          isSendableEmail(p.value, p.verification_status) &&
          (!requireVerified || isVerifiedEmail(p.verification_status)),
      );
      if (!email) return null;
      return {
        id: String(row.id),
        email: String(email.value).toLowerCase(),
        name: [row.first_name, row.last_name].filter(Boolean).join(" ") || null,
        title: (row.title as string | null) ?? null,
        isDecisionMaker: Boolean(row.is_decision_maker),
      };
    })
    .filter((c): c is NonNullable<typeof c> => c !== null);

  if (candidates.length === 0) return null;

  const named = personId ? candidates.find((c) => c.id === personId) : undefined;
  const decisionMaker = candidates.find((c) => c.isDecisionMaker);
  const chosen = named ?? decisionMaker ?? candidates[0]!;

  return { email: chosen.email, name: chosen.name, title: chosen.title };
}

interface Draft {
  subject: string;
  body: string;
  citedEvidenceIds: string[];
  aiGenerated: boolean;
  /** The memories the writer was given (0044), for `messages.applied_memory_ids`. */
  appliedMemoryIds: string[];
}

/**
 * The message itself.
 *
 * Falls back to the sequence step's template when there is no model to run —
 * which is a real and honest outcome, not a degraded one. A template with no
 * personalisation is a worse email and a truthful one; a *fabricated*
 * personalisation would be a better-looking email that is wrong about the
 * recipient, which is the failure this whole task is written against.
 *
 * A step with neither a template nor a model throws, and the enrollment parks
 * with that as its reason.
 */
async function draftMessage(
  scope: OrgScope,
  input: {
    /* eslint-disable-next-line @typescript-eslint/no-explicit-any -- embedded rows */
    opportunity: any;
    /* eslint-disable-next-line @typescript-eslint/no-explicit-any -- embedded rows */
    campaign: any;
    step: Step;
    recipient: Recipient;
    /** "Redraft with a note" — for this draft only (0044). */
    redraftNote?: string | null;
  },
): Promise<Draft> {
  const { data: company } = await must<any>(
    scope
      .select("companies", "name, industry, region, country, description")
      .eq("id", input.opportunity.company_id)
      .maybeSingle(),
    "this company",
  );

  const companyName = String(company?.name ?? "this company");
  const fromTemplate = (): Draft => writeFromTemplate(input.step.template, (company ?? {}) as Record<string, unknown>, companyName, input.recipient);

  /* The words on the step are the message. One note to one draft still goes
     to the model: "redraft this one" asks for something the template isn't. */
  if (input.step.template.mode === "template" && !input.redraftNote) return fromTemplate();

  try {
    const evidence = await loadEvidence(scope, String(input.opportunity.id));
    const product = await loadProduct(scope, input.campaign.product_id);
    const guidance = await loadGuidance(scope, input.opportunity, input.redraftNote ? [input.redraftNote] : []);
    const competitors = await loadCompetitors(scope, String(input.opportunity.company_id));
    /* The evidence behind a competitor relationship is citable like any other
       claim — that is how a named competitor stays traceable. */
    const known = new Set(evidence.map((e) => e.id));
    for (const c of competitors.evidence) {
      if (!known.has(c.id)) evidence.push(c);
    }
    /* FLOW-103: hiring and site evidence is filed on the company, and the
       draft read only the opportunity's — so the freshest reason to write
       never reached the email. Citable the same way. */
    for (const s of await loadCompanySignals(scope, String(input.opportunity.company_id))) {
      if (!known.has(s.id)) {
        known.add(s.id);
        evidence.push(s);
      }
    }

    const run = await runForOrg(scope, personalizeMessage, {
      companyName,
      recipientName: input.recipient.name,
      recipientTitle: input.recipient.title,
      weSell: product.sells,
      angle: String(input.opportunity.outreach_angle ?? "").trim() || "No angle was recorded.",
      step: input.step.position,
      template: { subject: input.step.subject, body: input.step.body },
      evidence,
      guidance: guidance.lines,
      reference: [...product.lines, ...guidance.reference],
      competitors: competitors.list,
      origin: input.opportunity.origin === "exchange" ? "exchange" : input.opportunity.origin === "import" ? "import" : "engine",
    }, /* The writer renders its own guidance; the run records what it was given. */
    { mode: guidance.mode, ids: guidance.memoryIds });

    return {
      subject: run.output.subject,
      body: run.output.body,
      citedEvidenceIds: run.output.citedEvidenceIds,
      aiGenerated: true,
      appliedMemoryIds: guidance.memoryIds,
    };
  } catch (e) {
    if (!(e instanceof AiUnavailable)) throw e;

    if (!input.step.subject || !input.step.body) {
      throw new Error(
        "This step has no template, and AI isn't switched on to write " +
          "one. Add a subject and body to the step.",
      );
    }

    return fromTemplate();
  }
}

/**
 * Filled, not generated: every variable comes from a row, so a template can
 * read a little flatly but never asserts something nobody established. One
 * with nothing to put in a variable is not sent; the enrollment parks and
 * says which, where the person running the campaign looks.
 */
export function writeFromTemplate(
  template: StepTemplate,
  company: Record<string, unknown>,
  companyName: string,
  recipient: { name: string | null; title: string | null },
): Draft {
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const words = versionFor(template, { industry: text(company.industry), description: text(company.description) });
  const values = {
    company: companyName,
    first_name: recipient.name?.split(" ")[0] ?? null,
    name: recipient.name,
    title: recipient.title,
    industry: text(company.industry),
    region: text(company.region),
    country: text(company.country),
  };
  const subject = fillTemplate(words.subject, values);
  const body = fillTemplate(words.body, values);
  const missing = [...new Set([...subject.missing, ...body.missing])];
  if (!subject.text.trim() || !body.text.trim()) throw new Error("This step has no subject or no body. Add both, then resume.");
  if (missing.length) {
    const first = missing[0]!;
    throw new Error(
      `This message needs ${missing.map((m) => TEMPLATE_VARIABLES[m]).join(" and ")}, and nothing is on file for ${companyName}. ` +
        `Add it to the company, or give the step words to use instead, like {{${first}|your team}}. Then resume.`,
    );
  }
  return { subject: subject.text, body: body.text, citedEvidenceIds: [], aiGenerated: false, appliedMemoryIds: [] };
}

async function loadEvidence(scope: OrgScope, opportunityId: string): Promise<MessageEvidence[]> {
  const { data } = await must<any>(
    scope
      .select("evidence", "id, claim, kind, source_url, event_date, field")
      .eq("subject_type", "opportunity")
      .eq("subject_id", opportunityId)
      .is("deleted_at", null)
      .is("superseded_by", null)
      .order("event_date", { ascending: false, nullsFirst: false })
      .limit(MAX_EVIDENCE + CRM_FIELDS),
    "the evidence",
  );

  /* What the customer's own CRM says ("this deal is closed lost") is for the
     seller. It is never material for an email to the prospect. */
  const usable = (data ?? []).filter((row: Record<string, unknown>) => !String(row.field ?? "").startsWith("hubspot_")).slice(0, MAX_EVIDENCE);
  return usable.map((row: Record<string, unknown>) => ({
    id: String(row.id),
    claim: String(row.claim),
    kind: row.kind as MessageEvidence["kind"],
    sourceUrl: (row.source_url as string | null) ?? null,
    eventDate: (row.event_date as string | null) ?? null,
  }));
}

/** How far back a hiring signal is still news worth opening an email with. */
const SIGNAL_RECENT_DAYS = 90;
const MAX_COMPANY_SIGNALS = 4;

/**
 * Recent hiring postings and the site's own facts, from the company (FLOW-103).
 *
 * Hiring evidence must carry an `event_date` inside the window: a posting
 * with no date cannot be shown to be news, and an old one is not. Site facts
 * are undated by nature — what the homepage says today — and come after.
 */
export async function loadCompanySignals(scope: OrgScope, companyId: string): Promise<MessageEvidence[]> {
  if (!companyId || companyId === "undefined" || companyId === "null") return [];
  const since = new Date(Date.now() - SIGNAL_RECENT_DAYS * 86_400_000).toISOString();

  const { data: hiring } = await must<any>(
    scope
      .select("evidence", "id, claim, kind, source_url, event_date")
      .eq("subject_type", "company")
      .eq("subject_id", companyId)
      .like("field", "hiring_signal%")
      .gte("event_date", since)
      .is("deleted_at", null)
      .is("superseded_by", null)
      .order("event_date", { ascending: false })
      .limit(MAX_COMPANY_SIGNALS),
    "the evidence",
  );

  const { data: site } = await must<any>(
    scope
      .select("evidence", "id, claim, kind, source_url, event_date")
      .eq("subject_type", "company")
      .eq("subject_id", companyId)
      .like("field", "site:%")
      .is("deleted_at", null)
      .is("superseded_by", null)
      .limit(MAX_COMPANY_SIGNALS),
    "the evidence",
  );

  return [...rowsOf(hiring), ...rowsOf(site)].slice(0, MAX_COMPANY_SIGNALS * 2).map((row) => ({
    id: String(row.id),
    claim: String(row.claim),
    kind: row.kind as MessageEvidence["kind"],
    sourceUrl: (row.source_url as string | null) ?? null,
    eventDate: (row.event_date as string | null) ?? null,
  }));
}

function rowsOf(data: unknown): Record<string, unknown>[] {
  return Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
}

/**
 * Competitors on file for the company, with the naming decision made here —
 * by rule, from data — rather than left to the model.
 */
async function loadCompetitors(
  scope: OrgScope,
  companyId: string,
): Promise<{ list: MessageCompetitor[]; evidence: MessageEvidence[] }> {
  const { data } = await must<any>(
    scope
      .select(
        "company_competitor_signals",
        "relationship, evidence_id, competitors!inner(name, tier, status, our_advantage, deleted_at), " +
          "evidence(id, claim, kind, source_url, event_date)",
      )
      .eq("company_id", companyId)
      .limit(20),
    "which competitors this company uses",
  );

  const list: MessageCompetitor[] = [];
  const evidence: MessageEvidence[] = [];
  for (const row of (data ?? []) as Record<string, unknown>[]) {
    const c = one(row.competitors);
    if (!c || c.deleted_at || c.status !== "active") continue;
    const base = {
      name: String(c.name),
      tier: (c.tier ?? null) as MessageCompetitor["tier"],
      relationship: row.relationship as MessageCompetitor["relationship"],
      evidenceId: row.evidence_id ? String(row.evidence_id) : null,
      ourAdvantage: (c.our_advantage as string | null) ?? null,
    };
    list.push({ ...base, mayName: competitorMayBeNamed(base) });
    const ev = one(row.evidence);
    if (ev?.id) {
      evidence.push({
        id: String(ev.id),
        claim: String(ev.claim),
        kind: ev.kind as MessageEvidence["kind"],
        sourceUrl: ev.source_url ?? null,
        eventDate: ev.event_date ?? null,
      });
    }
  }
  return { list, evidence };
}

/** What we sell, in a sentence, and each product as a line the writer may read but not cite. */
async function loadProduct(scope: OrgScope, productId: string | null): Promise<{ sells: string; lines: string[] }> {
  const query = scope.select("products", "description, name, research").is("deleted_at", null);
  const { data } = productId
    ? await query.eq("id", productId).maybeSingle()
    : await query.order("created_at", { ascending: true }).limit(1).maybeSingle();

  const different = differenceLine(data?.research);
  return {
    sells: String(data?.description ?? data?.name ?? "").trim() || "(not recorded)",
    lines: [
      ...productLines(data?.research, 12).map((l) => `One of our products. ${l}`),
      ...(different ? [`What sets us apart. ${different}`] : []),
    ],
  };
}

/**
 * House style, from `memories` — the workspace's, then the sender's own.
 *
 * §37's hierarchy means a user-scoped memory belongs to one salesperson, so
 * the job applies one only for the person this email goes out as: the
 * opportunity's owner, or — in a one-person workspace — its only member.
 * With neither there is no sender to speak for, and only workspace guidance
 * applies; one person's tone rule on a colleague's campaign is the leak the
 * scope column exists to prevent.
 *
 * Selection, fading and precedence are `resolvePreferences`'s (0044).
 */
export async function loadGuidance(
  scope: OrgScope,
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any -- embedded rows */
  opportunity: any,
  /** This draft's own instructions; highest precedence, never stored as memory. */
  temporary: string[] = [],
): Promise<{ lines: string[]; reference: string[]; memoryIds: string[]; mode: MemoryMode }> {
  const sender = await senderOf(scope, opportunity?.owner_id ?? null);
  /* The memory mode (0089) decides which scopes are read: the workspace's
     limit for writing emails, and the sender's own choice under it. */
  const context = await resolveAiContext(
    { from: (table: string) => ({ select: (columns: string) => scope.select(table, columns) }) },
    {
      orgId: scope.orgId,
      userId: sender,
      task: "personalize_message",
      accountId: opportunity?.company_id ? String(opportunity.company_id) : null,
      opportunityId: opportunity?.id ? String(opportunity.id) : null,
      temporary,
    },
  );
  const resolved: Resolved = { applied: context.applied, suppressed: context.suppressed };

  /* The org's voice profile goes *first*, so a memory somebody wrote can
     contradict it and win — the task treats later guidance as overriding, and
     a hand-written instruction should always beat a dropdown. `settings` is
     read here rather than passed in because a step that cannot read it should
     write in the default voice rather than fail to send. */
  const { data: org } = await optional<any>(scope.organization("settings").maybeSingle(), "the workspace’s writing voice");

  /* A note (0081) or a learned habit (0082) under test is held back from a
     stable share of opportunities, so its effect on replies can be measured
     against drafts written without it. */
  const heldOut = await memoryHoldout(
    scope,
    opportunity?.id ? String(opportunity.id) : null,
    resolved.applied.map((p) => ({ id: p.id, key: p.key, origin: String(p.origin), scope: String(p.scope) })),
    sender,
  );
  if (heldOut.size) resolved.applied = resolved.applied.filter((p) => !p.id || !heldOut.has(p.id));

  /* Who the email goes out as (0102), first: the workspace's voice and every
     memory come after it and win where they disagree. */
  const voice = [...senderGuidance(await senderProfile(sender)), ...voiceGuidance(parseOrgProfile(org?.settings).voice)];
  const memoryIds = resolved.applied.flatMap((p) => (p.id ? [p.id] : []));
  if (memoryIds.length) {
    await trySave(scope.update("memories", { last_applied_at: new Date().toISOString() }).in("id", memoryIds), "when a memory was last used");
  }
  /* Pages and documents a member added are passed as reference material, not
     as house style: the writer treats house style as overriding its rules,
     and a third party's text must not get that rank (security audit lead 9). */
  return { lines: [...voice, ...asGuidance(resolved)], reference: asReference(resolved), memoryIds, mode: context.mode };
}

/**
 * The note a person left with "Redraft with a note" (0044), read on its own so
 * a database without the column drafts as before rather than not at all.
 */
async function readRedraftNote(scope: OrgScope, enrollmentId: string): Promise<string | null> {
  const { data } = await must<any>(scope.select("enrollments", "redraft_note").eq("id", enrollmentId).maybeSingle(), "the note on this draft");
  const note = (data as { redraft_note?: string | null } | null)?.redraft_note;
  return typeof note === "string" && note.trim() ? note.trim() : null;
}

/** Who an email goes out as: the opportunity's owner, or a sole member. */
async function senderOf(scope: OrgScope, ownerId: string | null): Promise<string | null> {
  if (ownerId) return String(ownerId);
  const { data } = await must<any>(scope.select("memberships", "user_id").limit(2), "who is in this workspace");
  const rows = (data ?? []) as { user_id: string }[];
  return rows.length === 1 ? String(rows[0]!.user_id) : null;
}

/**
 * The sender's job title and seniority (0102). `profiles` has no `org_id`, so
 * it is read through the global client: one row, by primary key, of a person
 * `senderOf` already found in this workspace. A read that fails, or a column
 * an older database lacks, drafts without it rather than not at all.
 */
async function senderProfile(userId: string | null): Promise<SenderProfile | null> {
  if (!userId) return null;
  try {
    const { data, error } = await OrgScope.global()
      .from("profiles")
      .select("job_title, seniority")
      .eq("id", userId)
      .maybeSingle();
    if (error || !data) return null;
    const row = data as { job_title?: string | null; seniority?: string | null };
    return { jobTitle: row.job_title ?? null, seniority: row.seniority ?? null };
  } catch {
    return null;
  }
}

/** The newest live trigger at the company, for a fresh-evidence condition. */
async function newestSignalAt(scope: OrgScope, companyId: string | null): Promise<string | null> {
  if (!companyId) return null;
  const { data } = await must<any>(
    scope
      .select("company_triggers", "event_date")
      .eq("company_id", companyId)
      .is("deleted_at", null)
      .order("event_date", { ascending: false })
      .limit(1)
      .maybeSingle(),
    "this company’s news",
  );
  return data ? String((data as { event_date: string }).event_date) : null;
}

/**
 * Whether the next email would go to a verified address: the same choice of
 * recipient the email step makes, asked twice. Null when nobody has an address.
 */
async function recipientVerified(
  scope: OrgScope,
  companyId: string,
  personId: string | null | undefined,
): Promise<boolean | null> {
  if (await resolveRecipient(scope, companyId, personId, true)) return true;
  return (await resolveRecipient(scope, companyId, personId, false)) ? false : null;
}

async function stop(scope: OrgScope, id: string, reason: string): Promise<void> {
  await mustSave(
    scope
      .update("enrollments", { status: "stopped", parked_reason: reason, next_action_at: null })
      .eq("id", id),
    "the end of the sequence",
  );
}

async function park(scope: OrgScope, id: string, reason: string): Promise<void> {
  await mustSave(
    scope
      .update("enrollments", { status: "parked", parked_reason: reason, next_action_at: null })
      .eq("id", id),
    "the pause of the sequence",
  );
}

/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- embedded rows */
function one(value: any): any {
  return Array.isArray(value) ? value[0] : value;
}
