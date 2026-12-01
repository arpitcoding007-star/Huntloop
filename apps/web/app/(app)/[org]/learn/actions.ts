"use server";

import { revalidatePath } from "next/cache";
import type { FindingProposal } from "@huntloop/ai";
import { InvalidRuleError, validateRule } from "@huntloop/db/rules";
import { parseLearningSettings, predictionFor, type LearningSettings } from "@huntloop/db/experiments";
import { z } from "zod";
import {
  currentUserId,
  fail,
  mutate,
  ok,
  type ActionResult,
} from "../../../../lib/data/org";
import { uuidSchema } from "../../../../lib/validation";
import { engineReadiness } from "../../../../lib/data/engine";
import { recordAudit } from "../../../../lib/data/audit";

/**
 * Learning — requesting an analysis, and deciding on what it found.
 *
 * ── Why requesting is a row and not a job ────────────────────────────────
 *
 * `enqueue()` writes through the service-role client, and calling it from a
 * Server Action would put the RLS bypass on a public POST endpoint — the whole
 * argument in `packages/db/src/admin.ts`. So this writes a `learning_runs` row
 * in state `requested` and `schedule_learning` turns it into a job on the next
 * tick. Same seam `sources.next_scan_at` already uses, and the same property:
 * exactly one writer to `job_executions`.
 *
 * ── Why approval is one finding at a time ────────────────────────────────
 *
 * There is no "approve all", and the absence is the feature.
 *
 * The reference system Huntloop is a second draft of stored an analysis as one
 * row of free-text arrays with a single Approve button that bulk-inserted every
 * proposed rule as immediately active. A report with one good idea and four bad
 * ones offered a choice between all five and none, and since the good idea was
 * usually in there, the answer was always all five. That is not a review; it is
 * a confirmation dialog with extra reading.
 *
 * ── What approving actually does ─────────────────────────────────────────
 *
 * Exactly one thing, and it is visible before you press it: a scoring rule
 * lands in `scoring_rules` **inactive**, or a note lands in `memories` with
 * `source = 'derived'`. Nothing else changes. A finding with no proposal can
 * still be approved — that records that somebody read it and agreed, which is
 * worth keeping — and it writes nothing anywhere.
 */

/** Ask for an analysis. The sweeper picks it up on the next tick. */
export async function requestAnalysisAction(
  org: string,
  windowDays = 90,
): Promise<ActionResult<{ runId: string }>> {
  const days = Math.max(7, Math.min(365, Math.round(Number(windowDays) || 90)));

  return mutate(org, "requestAnalysis", async ({ db, orgId }) => {
    /* The screen disables the button in this state; the action refuses too,
       because a request nothing will pick up reports success forever. */
    if (!(await engineReadiness(db, orgId)).driven) {
      return fail(
        "Nothing is running the engine for this workspace yet, so an analysis would never start.",
      );
    }

    const userId = await currentUserId(db);
    const end = new Date();
    const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);

    const { data, error } = await db
      .from("learning_runs")
      .insert({
        org_id: orgId,
        status: "requested",
        trigger: "manual",
        triggered_by: userId,
        window_start: start.toISOString(),
        window_end: end.toISOString(),
      })
      .select("id")
      .single();

    if (error) {
      /* 23505 is `learning_runs_one_open_per_org`. A double-submit is the
         common cause and it is exactly what that index exists to catch: two
         clicks a second apart both pass any read-then-write guard, and each
         one costs an Opus call over three hundred records. */
      if (error.code === "23505") {
        return fail(
          "An analysis is already running for this organisation. It will appear here when it finishes.",
        );
      }
      return fail(`That analysis could not be started: ${error.message}`);
    }

    revalidatePath(`/${org}/learn`);
    return ok(
      { runId: String(data.id) },
      "Analysis requested. It starts within an hour while the engine is running, then takes a minute or two.",
    );
  });
}

/** What approving one finding produced, if anything. */
type Applied = { applied: "scoring_rule" | "memory" | null };

/**
 * Approve one finding, applying its proposal if it has one.
 *
 * The order is: write the thing, then mark the finding. On a crash between
 * them the finding stays `pending` and the rule or memory exists — so a second
 * approval would create a duplicate, which is visible and fixable. The other
 * order loses the proposal entirely with the finding marked done, which is
 * neither.
 */
export async function approveFindingAction(
  org: string,
  id: string,
): Promise<ActionResult<Applied>> {
  const parsed = uuidSchema.safeParse(id);
  if (!parsed.success) return fail("That finding reference isn't valid.");

  return mutate<Applied>(org, "approveFinding", async ({ db, orgId }) => {
    const userId = await currentUserId(db);

    const { data: finding, error } = await db
      .from("learning_findings")
      .select("id, status, proposal, headline")
      .eq("id", parsed.data)
      .eq("org_id", orgId)
      .maybeSingle();

    if (error) return fail(`That finding could not be read: ${error.message}`);
    if (!finding) return fail("That finding no longer exists.");
    if (finding.status !== "pending") {
      /* Not an error. Two people reviewing the same list is normal, and the
         second one should be told what happened rather than shown a failure. */
      return ok<Applied>({ applied: null }, "That finding has already been decided.");
    }

    /* 0081: every applied change is tested, and only so many at once — two
       changes running together on overlapping companies cannot be told apart,
       so a fourth would make all four unreadable. Checked before anything is
       claimed, so a refusal leaves the finding exactly as it was. */
    const applies = Boolean((finding.proposal as FindingProposal | null)?.type);
    const settings = await learningSettings(db, orgId);
    if (applies) {
      const open = await openExperiments(db, orgId);
      if (open !== null && open >= settings.maxConcurrent) {
        return fail(
          `${open} learned changes are already being tested, which is this workspace's limit. ` +
            "Decide one of them under Experiments first, so each result stays attributable to one change.",
        );
      }
    }

    /* PANEL-312: claimed before anything is created. Two people approving at
       once used to create the rule or memory twice and only then find out. A
       failure below gives the claim back. */
    const { data: claimed, error: claimError } = await db
      .from("learning_findings")
      .update({ status: "approved", decided_by: userId, decided_at: new Date().toISOString() })
      .eq("id", parsed.data)
      .eq("org_id", orgId)
      .eq("status", "pending")
      .select("id");
    if (claimError) return fail(`That finding could not be marked: ${claimError.message}`);
    if (!claimed?.length) return ok<Applied>({ applied: null }, "That finding has already been decided.");
    const giveBack = () =>
      db
        .from("learning_findings")
        .update({ status: "pending", decided_by: null, decided_at: null })
        .eq("id", parsed.data)
        .eq("org_id", orgId);

    const proposal = (finding.proposal ?? null) as FindingProposal | null;
    let appliedType: "scoring_rule" | "memory" | null = null;
    let appliedId: string | null = null;

    if (proposal?.type === "scoring_rule") {
      /* Re-validated on the way out, even though `parse()` validated it on the
         way in. The row has been sitting in jsonb since, and the language may
         have moved on — a stored proposal that no longer parses must fail here
         with a reason rather than become a rule the engine silently skips. */
      try {
        validateRule({
          ...proposal,
          weight: proposal.effect === "adjust" ? proposal.weight : null,
          floorPriority: proposal.effect === "floor" ? proposal.floorPriority : null,
        });
      } catch (e) {
        if (e instanceof InvalidRuleError) {
          await giveBack();
          return fail(
            `That proposal can no longer be turned into a rule: ${e.message} ` +
              `You can still write the rule by hand under Settings → Scoring.`,
          );
        }
        throw e;
      }

      const { data: rule, error: ruleError } = await db
        .from("scoring_rules")
        .insert({
          org_id: orgId,
          name: proposal.name,
          expression: proposal.expression,
          effect: proposal.effect,
          weight: proposal.effect === "adjust" ? proposal.weight : null,
          floor_priority: proposal.effect === "floor" ? proposal.floorPriority : null,
          intent: proposal.intent,
          rationale: finding.headline,
          origin: "learned",
          /* Inactive. Approving a *finding* means "this conclusion is sound";
             activating a *rule* means "start applying it to every company".
             They are different decisions and the second one is made on the
             scoring screen, where the rule can be tested against real
             opportunities first. */
          is_active: false,
          proposed_at: new Date().toISOString(),
        })
        .select("id")
        .single();

      if (ruleError) await giveBack();
      if (ruleError) return fail(`That rule could not be created: ${ruleError.message}`);
      appliedType = "scoring_rule";
      appliedId = String(rule.id);
    }

    if (proposal?.type === "memory") {
      const { data: memory, error: memoryError } = await db
        .from("memories")
        .insert({
          org_id: orgId,
          scope: "organization",
          scope_id: null,
          kind: "durable",
          key: proposal.key,
          content: proposal.content,
          /* `derived`, not `user`. §7 applied to our own memory: a conclusion
             the product drew must not become indistinguishable from something
             a person wrote down, and the memory screen renders the two apart. */
          source: "derived",
          source_type: "text",
        })
        .select("id")
        .single();

      if (memoryError) await giveBack();
      if (memoryError) return fail(`That note could not be saved: ${memoryError.message}`);
      appliedType = "memory";
      appliedId = String(memory.id);
    }

    const { error: markError } = await db
      .from("learning_findings")
      .update({ applied_type: appliedType, applied_id: appliedId })
      .eq("id", parsed.data)
      .eq("org_id", orgId);

    if (markError) return fail(`That finding could not be marked: ${markError.message}`);

    /* 0081: the change becomes a tested hypothesis. A rule's experiment waits
       for the rule to be activated (the trigger starts it); a note is live
       the moment it is saved, so its experiment starts now. */
    let tested = false;
    if (appliedType && appliedId && proposal) {
      tested = await startExperiment(db, orgId, userId, parsed.data, appliedType, appliedId, proposal, settings);
    }
    const testing = tested
      ? ` It is tested against a held-out ${settings.holdoutPct}% of companies, and you'll be told when the data says whether it works.`
      : "";

    revalidatePath(`/${org}/learn`);
    if (appliedType === "scoring_rule") {
      revalidatePath(`/${org}/settings/scoring`);
      return ok<Applied>(
        { applied: appliedType },
        "Approved. The rule is waiting under Settings → Scoring, and is not applying to anything until you activate it there." +
          testing,
      );
    }
    if (appliedType === "memory") {
      revalidatePath(`/${org}/memory`);
      return ok<Applied>(
        { applied: appliedType },
        "Approved, and added to Memory. Everything Huntloop writes from now on reads it." + testing,
      );
    }
    return ok<Applied>({ applied: null }, "Approved. Nothing to apply — this one was for you to read.");
  });
}

/**
 * Reject one finding.
 *
 * Kept rather than deleted. A record of what the product proposed and a person
 * declined is the more useful half of the review: it says what the analysis
 * gets wrong, which is the thing anybody tuning this feature needs and the
 * thing a delete would throw away.
 */
export async function rejectFindingAction(
  org: string,
  id: string,
): Promise<ActionResult<undefined>> {
  const parsed = uuidSchema.safeParse(id);
  if (!parsed.success) return fail("That finding reference isn't valid.");

  return mutate(org, "rejectFinding", async ({ db, orgId }) => {
    const userId = await currentUserId(db);

    const { error } = await db
      .from("learning_findings")
      .update({
        status: "rejected",
        decided_by: userId,
        decided_at: new Date().toISOString(),
      })
      .eq("id", parsed.data)
      .eq("org_id", orgId)
      .eq("status", "pending");

    if (error) return fail(`That finding could not be rejected: ${error.message}`);

    revalidatePath(`/${org}/learn`);
    return ok(undefined, "Rejected. Nothing was applied.");
  });
}

/* ── Experiments (0081) ──────────────────────────────────────────────────── */

type Db = Parameters<Parameters<typeof mutate>[2]>[0]["db"];

async function learningSettings(db: Db, orgId: string): Promise<LearningSettings> {
  const { data } = await db.from("organizations").select("settings").eq("id", orgId).maybeSingle();
  return parseLearningSettings((data as { settings?: unknown } | null)?.settings);
}

/** Experiments still collecting or awaiting a decision. Null before 0081. */
async function openExperiments(db: Db, orgId: string): Promise<number | null> {
  const { count, error } = await db
    .from("learning_experiments")
    .select("id", { count: "exact", head: true })
    .eq("org_id", orgId)
    .in("status", ["pending", "running", "supported", "harmful", "inconclusive"]);
  return error ? null : (count ?? 0);
}

/**
 * The change just applied, as a hypothesis with a prediction. Returns false
 * (and the change stays applied) on a database without 0081, or if the row
 * cannot be written: an untested change is the pre-0081 behaviour, not a
 * reason to undo what the person approved.
 */
async function startExperiment(
  db: Db,
  orgId: string,
  userId: string | null,
  findingId: string,
  subjectType: "scoring_rule" | "memory",
  subjectId: string,
  proposal: FindingProposal,
  settings: LearningSettings,
): Promise<boolean> {
  const prediction =
    proposal.type === "memory"
      ? predictionFor({ type: "memory", content: proposal.content })
      : predictionFor({
          type: "scoring_rule",
          rule: { name: proposal.name, effect: proposal.effect, weight: proposal.effect === "adjust" ? proposal.weight : null },
        });
  const snapshot =
    proposal.type === "memory"
      ? { name: proposal.content.slice(0, 120), content: proposal.content }
      : {
          name: proposal.name,
          effect: proposal.effect,
          weight: proposal.effect === "adjust" ? proposal.weight : null,
          floorPriority: proposal.effect === "floor" ? proposal.floorPriority : null,
          expression: proposal.expression,
          summary: proposal.summary,
        };
  const live = subjectType === "memory";
  const { error } = await db.from("learning_experiments").insert({
    org_id: orgId,
    finding_id: findingId,
    subject_type: subjectType,
    subject_id: subjectId,
    subject_snapshot: snapshot,
    design: prediction.design,
    hypothesis: prediction.hypothesis.slice(0, 600),
    metric: prediction.metric,
    predicted_direction: prediction.direction,
    holdout_pct: settings.holdoutPct,
    min_per_arm: settings.minPerArm,
    observation_days: settings.observationDays,
    max_days: settings.maxDays,
    status: live ? "running" : "pending",
    started_at: live ? new Date().toISOString() : null,
    created_by: userId,
  });
  if (error) console.error(`approveFinding: the experiment was not created (${error.message})`);
  return !error;
}

const decisionSchema = z.object({
  id: uuidSchema,
  decision: z.enum(["keep", "revert"]),
  note: z.string().trim().max(600).optional(),
});

/**
 * Keep or revert a tested change.
 *
 * Keep ends the holdout: the change applies to every company from the next
 * score or draft. Revert switches the rule off or pauses the note, and the
 * ledger keeps the result so the next analysis does not propose it again.
 * Admins only: either answer changes how every company is treated.
 */
export async function decideExperimentAction(
  org: string,
  input: { id: string; decision: "keep" | "revert"; note?: string },
): Promise<ActionResult<undefined>> {
  const parsed = decisionSchema.safeParse(input);
  if (!parsed.success) return fail("That decision isn't valid.");
  const { id, decision, note } = parsed.data;

  return mutate(
    org,
    "decideExperiment",
    async ({ db, orgId }) => {
      const userId = await currentUserId(db);
      const { data: experiment, error } = await db
        .from("learning_experiments")
        .select("id, status, subject_type, subject_id")
        .eq("id", id)
        .eq("org_id", orgId)
        .maybeSingle();
      if (error) return fail(`That experiment could not be read: ${error.message}`);
      if (!experiment) return fail("That experiment no longer exists.");

      const status = String(experiment.status);
      const decidable =
        decision === "keep"
          ? ["running", "supported", "inconclusive", "harmful"]
          : ["running", "supported", "inconclusive", "harmful", "kept"];
      if (!decidable.includes(status)) return fail("That experiment has already been decided.");

      const { data: updated, error: updateError } = await db
        .from("learning_experiments")
        .update({
          status: decision === "keep" ? "kept" : "reverted",
          decided_at: new Date().toISOString(),
          decided_by: userId,
          decision_note: note || null,
        })
        .eq("id", id)
        .eq("org_id", orgId)
        .eq("status", status)
        .select("id");
      if (updateError) return fail(`That decision could not be saved: ${updateError.message}`);
      if (!updated?.length) return fail("Someone else decided this experiment a moment ago.");

      if (decision === "revert") {
        const { error: undoError } =
          experiment.subject_type === "scoring_rule"
            ? await db
                .from("scoring_rules")
                .update({ is_active: false, approved_by: null, approved_at: null })
                .eq("id", String(experiment.subject_id))
                .eq("org_id", orgId)
            : await db
                .from("memories")
                .update({ status: "paused" })
                .eq("id", String(experiment.subject_id))
                .eq("org_id", orgId);
        if (undoError) {
          return fail(`The decision was saved, but the change could not be switched off: ${undoError.message}`);
        }
      }
      await recordAudit(db, orgId, {
        action: decision === "keep" ? "experiment.kept" : "experiment.reverted",
        targetType: "learning_experiment",
        targetId: id,
        meta: { from: status, subject: String(experiment.subject_type) },
      });

      revalidatePath(`/${org}/learn`);
      revalidatePath(`/${org}/settings/scoring`);
      return ok(
        undefined,
        decision === "keep"
          ? "Kept. It now applies to every company, and the result stays in the ledger."
          : "Reverted. It no longer applies, and the next analysis will not propose it again.",
      );
    },
    { minRole: "admin" },
  );
}

const settingsSchema = z.object({
  holdoutPct: z.number().int().min(5).max(50),
  minPerArm: z.number().int().min(5).max(1000),
  observationDays: z.number().int().min(7).max(180),
  maxDays: z.number().int().min(14).max(365),
  maxConcurrent: z.number().int().min(1).max(10),
  autoRevert: z.boolean(),
});

/**
 * How this workspace tests what it learns. Applies to experiments started
 * after the change; a running experiment keeps the terms it started with, or
 * its result would mean nothing.
 */
export async function saveLearningSettingsAction(
  org: string,
  input: z.infer<typeof settingsSchema>,
): Promise<ActionResult<undefined>> {
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return fail("Those settings are out of range.");
  if (parsed.data.maxDays <= parsed.data.observationDays) {
    return fail("The deadline must be longer than the observation window, or nothing could be measured in time.");
  }

  return mutate(
    org,
    "saveLearningSettings",
    async ({ db, orgId }) => {
      const { data: current, error: readError } = await db
        .from("organizations")
        .select("settings")
        .eq("id", orgId)
        .is("deleted_at", null)
        .maybeSingle();
      if (readError) return fail(`The settings could not be read: ${readError.message}`);
      const settings = { ...((current?.settings as Record<string, unknown> | null) ?? {}) };
      settings.learning = { ...((settings.learning as Record<string, unknown> | undefined) ?? {}), ...parsed.data };
      const { error } = await db.from("organizations").update({ settings }).eq("id", orgId).is("deleted_at", null);
      if (error) return fail(`The settings could not be saved: ${error.message}`);
      await recordAudit(db, orgId, {
        action: "learning_settings.updated",
        targetType: "organization",
        targetId: orgId,
        meta: parsed.data,
      });
      revalidatePath(`/${org}/learn`);
      return ok(undefined, "Saved. New experiments use these terms; running ones keep theirs.");
    },
    { minRole: "admin" },
  );
}
