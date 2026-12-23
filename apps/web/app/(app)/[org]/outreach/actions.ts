"use server";

import { optional } from "@huntloop/db";
import { DEFAULT_FRESH_DAYS } from "@huntloop/db/step-condition";
import { revalidatePath } from "next/cache";
import { TEMPLATE_VARIABLES, unknownVariables, type MessageMode, type TemplateVersion } from "@huntloop/db/message-template";
import { CAMPAIGN_NOT_RUNNING } from "@huntloop/jobs";
import { fail, mutate, ok, requireOrgId, type ActionResult } from "../../../../lib/data/org";
import { recordAudit } from "../../../../lib/data/audit";
import { canAdmin, currentViewer } from "../../../../lib/data/membership";
import { resolveDataSource } from "../../../../lib/data/source";
import { withdrawQueuedMail } from "../../../../lib/data/withdraw-mail";
import {
  campaignSchema,
  parseForm,
  sequenceStepSchema,
  uuidSchema,
} from "../../../../lib/validation";
import { projectForWriteFor } from "../../../../lib/data/projects";

/**
 * Outreach writes — master context §46, and `0004`.
 *
 * ── The autonomy level is the only field here that can hurt somebody ─────
 *
 * Everything else on a campaign is a label. `autonomy_level` decides whether
 * messages leave without a human reading them, so it is bounded twice — by
 * `campaignSchema` here and by the check constraint in `0004` — and the form
 * states what each level means rather than rendering a 0–5 slider whose
 * meaning lives in a spec nobody editing a campaign has open.
 *
 * A campaign is created at 0 and at `draft`. Not because the schema defaults
 * that way (it does), but because a create action that accepted an autonomy
 * level from its first request would let a campaign be created already
 * sending — and "we never enabled that" is not a thing anyone should have to
 * work out afterwards from `ai_runs`.
 */

export interface CampaignInput {
  id?: string;
  name: string;
  icpId: string;
  productId: string;
  autonomyLevel: number;
  status: "draft" | "active" | "paused" | "archived";
}

export async function saveCampaignAction(
  org: string,
  input: CampaignInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = parseForm(campaignSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  const value = parsed.value;

  return mutate(org, "saveCampaign", async ({ db, orgId }) => {
    const row = {
      org_id: orgId,
      name: value.name,
      icp_id: value.icpId || null,
      product_id: value.productId || null,
    };

    if (value.id) {
      /* Read first, so `started_at` can be stamped exactly once.
         It records the first time a campaign went active. Re-stamping it on
         every unpause would make "running since" mean "most recently
         resumed" — the wrong number for the one question it answers, which is
         how long this thing has been emailing people. */
      const { data: existing, error: readError } = await db
        .from("campaigns")
        .select("started_at, status, autonomy_level")
        .eq("id", value.id)
        .eq("org_id", orgId)
        .is("deleted_at", null)
        .maybeSingle();

      if (readError) return fail(`That campaign could not be saved: ${readError.message}`);
      if (!existing) return fail("That campaign no longer exists.");

      /* PANEL-308: from level 2 up, messages leave without a person reading
         them. Raising a campaign to that is an admin's decision. */
      const before = Number(existing.autonomy_level ?? 0);
      if (value.autonomyLevel >= 2 && value.autonomyLevel > before && !canAdmin(await currentViewer(org))) {
        return fail("Sending without approval is an admin's decision. Ask an owner or an admin to raise this campaign's autonomy.");
      }

      const firstStart = value.status === "active" && !existing.started_at;

      const { error } = await db
        .from("campaigns")
        .update({
          ...row,
          autonomy_level: value.autonomyLevel,
          status: value.status,
          ...(firstStart ? { started_at: new Date().toISOString() } : {}),
        })
        .eq("id", value.id)
        .eq("org_id", orgId)
        .is("deleted_at", null);

      if (error) return fail(`That campaign could not be saved: ${error.message}`);

      /* PANEL-301. While a campaign is draft, paused or archived, the engine
         parks each enrollment it reaches with CAMPAIGN_NOT_RUNNING. Nothing
         else reverses that, so starting the campaign has to: without this,
         enrolling first and starting second drafted nothing, ever. Only rows
         parked for that reason are released. A row parked for a rejected
         draft or a missing address still needs a person, and the engine
         re-checks the opportunity (replied, closed) before it drafts. */
      if (before !== value.autonomyLevel) {
        await recordAudit(db, orgId, {
          action: "campaign.autonomy_changed",
          targetType: "campaign",
          targetId: value.id,
          meta: { from: before, to: value.autonomyLevel },
        });
      }
      if (existing.status !== value.status && (value.status === "active" || value.status === "paused")) {
        await recordAudit(db, orgId, {
          action: value.status === "active" ? "campaign.started" : "campaign.paused",
          targetType: "campaign",
          targetId: value.id,
        });
      }

      let resumed = 0;
      if (value.status === "active") {
        const { data: released, error: releaseError } = await db
          .from("enrollments")
          .update({ status: "active", parked_reason: null, next_action_at: new Date().toISOString() })
          .eq("org_id", orgId)
          .eq("campaign_id", value.id)
          .eq("status", "parked")
          .eq("parked_reason", CAMPAIGN_NOT_RUNNING)
          .is("deleted_at", null)
          .select("id");
        if (releaseError) {
          revalidatePath(`/${org}/outreach`);
          return fail(
            `The campaign is running, but its waiting enrollments could not be resumed: ${releaseError.message}. ` +
              "Resume them from the enrollment list.",
          );
        }
        resumed = released?.length ?? 0;
      }

      revalidatePath(`/${org}/outreach`);
      return ok(
        { id: value.id },
        resumed > 0
          ? `Campaign saved. ${resumed} waiting ${resumed === 1 ? "enrollment" : "enrollments"} resumed; drafts follow on the engine's next run.`
          : "Campaign saved.",
      );
    }

    const { data, error } = await db
      .from("campaigns")
      /* An ICP or product names the project; otherwise the one being worked in. */
      .insert({ ...row, ...(row.icp_id || row.product_id ? {} : await projectForWriteFor(db, orgId)), autonomy_level: 0, status: "draft" })
      .select("id")
      .single();

    if (error) return fail(`That campaign could not be created: ${error.message}`);

    revalidatePath(`/${org}/outreach`);
    return ok(
      { id: String(data.id) },
      "Campaign created as a draft at autonomy 0. Nothing sends until you say so.",
    );
  });
}

export async function deleteCampaignAction(
  org: string,
  id: string,
): Promise<ActionResult<undefined>> {
  return mutate(org, "deleteCampaign", async ({ db, orgId }) => {
    const parsed = uuidSchema.safeParse(id);
    if (!parsed.success) return fail("That campaign reference isn't valid.");

    /* Soft delete, and paused in the same statement. `enrollments` and
       `messages` reference this campaign, and a campaign that is only marked
       deleted while still `active` is a campaign a scheduler would go on
       sending from — the row being invisible to the UI is not the same as it
       being stopped. */
    const { data: removed, error } = await db
      .from("campaigns")
      .update({ deleted_at: new Date().toISOString(), status: "archived" })
      .eq("id", parsed.data)
      .eq("org_id", orgId)
      .is("deleted_at", null)
      .select("id, name")
      .maybeSingle();

    if (error) return fail(`That campaign could not be removed: ${error.message}`);
    if (!removed) return fail("That campaign was already removed."); // FLOW-002

    /* ML-53: its enrollments end with it. Left `active`, the engine only
       parked each one when its next step fell due, which for a step waiting
       a week is a week: until then the pipeline card went on showing the
       sequence, the opportunity counted as "in a sequence" (so no quiet-deal
       nudge), and mail already queued read "Waiting to send" in the inbox.
       There is no restore for a campaign, so nothing here needs undoing. */
    const { data: ended } = await optional(
      db
        .from("enrollments")
        .update({ status: "stopped", next_action_at: null, parked_reason: "The campaign was removed." })
        .eq("org_id", orgId)
        .eq("campaign_id", parsed.data)
        .in("status", ["active", "parked", "paused"])
        .is("deleted_at", null)
        .select("id"),
      "stopping a removed campaign’s sequences",
    );
    const endedIds = ((ended ?? []) as Array<{ id: unknown }>).map((e) => String(e.id));
    await withdrawQueuedMail(db, orgId, endedIds, "the campaign was removed.");

    await recordAudit(db, orgId, {
      action: "campaign.removed",
      targetType: "campaign",
      targetId: parsed.data,
      meta: { name: String(removed.name ?? ""), enrollmentsStopped: endedIds.length },
    });

    revalidatePath(`/${org}/inbox`);
    revalidatePath(`/${org}/pipeline`);
    revalidatePath(`/${org}/outreach`);
    return ok(undefined, "Campaign archived and removed from the list.");
  });
}

/**
 * A sequence, created empty so its steps have something to attach to.
 *
 * `version` is left at its default. Versioning a sequence properly means
 * copying it and leaving the old one addressable by the enrollments already
 * part-way through it, and that is a scheduler concern rather than an editor
 * one — nothing runs sequences yet.
 */
export async function createSequenceAction(
  org: string,
  campaignId: string,
  name: string,
): Promise<ActionResult<{ id: string }>> {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 160) {
    return fail("Give the sequence a name of 160 characters or fewer.");
  }

  return mutate(org, "createSequence", async ({ db, orgId }) => {
    const parsed = uuidSchema.safeParse(campaignId);
    if (!parsed.success) return fail("That campaign reference isn't valid.");

    const { data, error } = await db
      .from("sequences")
      .insert({ org_id: orgId, campaign_id: parsed.data, name: trimmed })
      .select("id")
      .single();

    if (error) return fail(`That sequence could not be created: ${error.message}`);

    revalidatePath(`/${org}/outreach`);
    return ok({ id: String(data.id) }, "Sequence added.");
  });
}

export interface StepInput {
  id?: string;
  sequenceId: string;
  position: number;
  kind: "email" | "wait" | "condition";
  delayHours: number;
  condition?: { check: "fresh_evidence" | "still_priority" | "address_verified"; withinDays?: number };
  subject?: string;
  body?: string;
  mode?: MessageMode;
  versions?: TemplateVersion[];
}

export async function saveStepAction(
  org: string,
  input: StepInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = parseForm(sequenceStepSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  const value = parsed.value;

  return mutate(org, "saveStep", async ({ db, orgId }) => {
    const row = {
      org_id: orgId,
      sequence_id: value.sequenceId,
      position: value.position,
      /* A condition step without a check would only wait, so it is stored as
         the wait it is rather than as a promise (`advance-enrollments`). */
      kind: value.kind === "condition" && !value.condition ? "wait" : value.kind,
      conditions:
        value.kind === "condition" && value.condition
          ? value.condition.check === "fresh_evidence"
            ? { check: "fresh_evidence", withinDays: value.condition.withinDays ?? DEFAULT_FRESH_DAYS }
            : { check: value.condition.check }
          : {},
      delay_hours: value.delayHours,
      /* Written under the keys `lib/data/outreach.ts` reads. Same contract
         arrangement as `icps.criteria`, and the same failure mode if the two
         ever disagree: nothing errors, the body is just never there. */
      template:
        value.kind === "email"
          ? { subject: value.subject ?? "", body: value.body ?? "", mode: value.mode ?? "ai", versions: value.versions ?? [] }
          : {},
    };
    if (value.kind === "email" && value.mode === "template") {
      if (!value.subject || !value.body) return fail("A message you write yourself needs a subject and a body.");
      const bad = unknownVariables(value.subject, value.body, ...(value.versions ?? []).flatMap((v) => [v.subject, v.body]));
      if (bad.length) {
        return fail(`Huntloop doesn't know ${bad.join(", ")}. Use one of: ${Object.keys(TEMPLATE_VARIABLES).map((n) => `{{${n}}}`).join(", ")}.`);
      }
    }

    if (value.id) {
      const { data: saved, error } = await db
        .from("sequence_steps")
        .update(row)
        .eq("id", value.id)
        .eq("org_id", orgId)
        .is("deleted_at", null)
        .select("id")
        .maybeSingle();
      if (error) return fail(stepError(error, "saved"));
      if (!saved) return fail("That step no longer exists."); // FLOW-002

      revalidatePath(`/${org}/outreach`);
      return ok({ id: value.id }, "Step saved.");
    }

    const { data, error } = await db
      .from("sequence_steps")
      .insert(row)
      .select("id")
      .single();
    if (error) return fail(stepError(error, "added"));

    revalidatePath(`/${org}/outreach`);
    return ok({ id: String(data.id) }, "Step added.");
  });
}

/**
 * `unique (org_id, sequence_id, position)` said plainly.
 *
 * Two steps at the same position is a real thing to do by accident, and the
 * constraint name tells the user nothing they can act on.
 */
function stepError(error: { code?: string; message: string }, verb: string): string {
  if (error.code === "23505") {
    return "There is already a step at that position in this sequence. Give it a different one.";
  }
  return `That step could not be ${verb}: ${error.message}`;
}

export async function deleteStepAction(
  org: string,
  id: string,
): Promise<ActionResult<undefined>> {
  return mutate(org, "deleteStep", async ({ db, orgId }) => {
    const parsed = uuidSchema.safeParse(id);
    if (!parsed.success) return fail("That step reference isn't valid.");

    const { data: removed, error } = await db
      .from("sequence_steps")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", parsed.data)
      .eq("org_id", orgId)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();

    if (error) return fail(`That step could not be removed: ${error.message}`);
    if (!removed) return fail("That step was already removed."); // FLOW-002

    revalidatePath(`/${org}/outreach`);
    return ok(undefined, "Step removed.");
  });
}

/* ── Mailboxes and enrollments (§14.2 gaps) ──────────────────────────────── */

/**
 * Disconnect a mailbox. The stored tokens are wiped, not merely ignored —
 * "disconnect" should mean the credential leaves this database, as it does for
 * HubSpot. Sends already queued on it fail as "mailbox unavailable" and their
 * enrollments wait for another mailbox. Reconnecting the same address later
 * restores the row.
 */
export async function disconnectMailboxAction(
  org: string,
  mailboxId: string,
): Promise<ActionResult<undefined>> {
  const id = uuidSchema.safeParse(mailboxId);
  if (!id.success) return fail("That mailbox reference isn't valid.");

  return mutate(org, "disconnectMailbox", async ({ db, orgId }) => {
    const { data, error } = await db
      .from("mailboxes")
      .update({
        oauth_token_enc: null,
        refresh_token_enc: null,
        status: "disconnected",
        deleted_at: new Date().toISOString(),
      })
      .eq("id", id.data)
      .eq("org_id", orgId)
      .is("deleted_at", null)
      .select("email")
      .maybeSingle();
    if (error) return fail(`That mailbox could not be disconnected: ${error.message}`);
    if (!data) return fail("That mailbox is no longer connected.");

    await recordAudit(db, orgId, {
      action: "mailbox.disconnected",
      targetType: "mailbox",
      targetId: id.data,
      meta: { email: data.email },
    });
    revalidatePath(`/${org}/outreach`);
    return ok(undefined, `${data.email} is disconnected and its access has been removed.`);
  });
}

export interface EnrollmentRow {
  id: string;
  opportunityId: string;
  company: string;
  status: string;
  currentStep: number;
  nextActionAt: string | null;
  parkedReason: string | null;
}

/** Who is enrolled in a campaign — loaded when the list is opened. */
export async function listEnrollmentsAction(
  org: string,
  campaignId: string,
): Promise<ActionResult<EnrollmentRow[]>> {
  const id = uuidSchema.safeParse(campaignId);
  if (!id.success) return fail("That campaign reference isn't valid.");

  const { db } = await resolveDataSource();
  if (!db) return ok([]);
  const orgId = await requireOrgId(org, "listEnrollments");

  const { data, error } = await db
    .from("enrollments")
    .select("id, opportunity_id, status, current_step, next_action_at, parked_reason, opportunities!inner(companies!inner(name))")
    .eq("org_id", orgId)
    .eq("campaign_id", id.data)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) return fail(`The enrollments could not be read: ${error.message}`);

  /* eslint-disable @typescript-eslint/no-explicit-any -- embedded rows. */
  return ok(
    ((data ?? []) as any[]).map((e) => {
      const opp = Array.isArray(e.opportunities) ? e.opportunities[0] : e.opportunities;
      const company = opp ? (Array.isArray(opp.companies) ? opp.companies[0] : opp.companies) : null;
      return {
        id: String(e.id),
        opportunityId: String(e.opportunity_id),
        company: String(company?.name ?? "An opportunity"),
        status: String(e.status),
        currentStep: Number(e.current_step ?? 0),
        nextActionAt: e.next_action_at ?? null,
        parkedReason: e.parked_reason ?? null,
      };
    }),
  );
  /* eslint-enable @typescript-eslint/no-explicit-any */
}

/**
 * Resume a parked enrollment, or stop one. Parking is the engine saying
 * "this needs a person" (a rejected draft, no address, no mailbox); resuming
 * asks it to try the step again on the next run.
 */
export async function setEnrollmentStatusAction(
  org: string,
  enrollmentId: string,
  next: "active" | "stopped",
): Promise<ActionResult<undefined>> {
  const id = uuidSchema.safeParse(enrollmentId);
  if (!id.success) return fail("That enrollment reference isn't valid.");
  if (next !== "active" && next !== "stopped") return fail("That isn't a status an enrollment can have.");

  return mutate(org, "setEnrollmentStatus", async ({ db, orgId }) => {
    const { data, error } = await db
      .from("enrollments")
      .update(
        next === "active"
          ? { status: "active", parked_reason: null, next_action_at: new Date().toISOString() }
          : { status: "stopped", next_action_at: null },
      )
      .eq("id", id.data)
      .eq("org_id", orgId)
      .in("status", next === "active" ? ["parked", "paused"] : ["active", "parked", "paused"])
      .is("deleted_at", null)
      .select("campaign_id")
      .maybeSingle();
    if (error) return fail(`That could not be changed: ${error.message}`);
    if (!data) return fail("That enrollment has already moved on.");
    if (next === "stopped") {
      await withdrawQueuedMail(db, orgId, [id.data], "the sequence was stopped.");
      revalidatePath(`/${org}/inbox`);
    }
    revalidatePath(`/${org}/outreach`);
    return ok(undefined, next === "active" ? "Resumed. The step is retried on the engine's next run." : "Stopped.");
  });
}
