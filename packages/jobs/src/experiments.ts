/**
 * The engine's side of learning experiments (0081).
 *
 *   · `recordRuleExposures` — after a score is written, which arm of each
 *     tested rule the opportunity fell in.
 *   · `memoryHoldout` — before a draft is written, which tested notes this
 *     opportunity is held back from, and the exposures that implies.
 *   · `evaluateExperiments` — the daily sweep: measure, judge, and act on
 *     the verdict (notify, or revert a change that hurts).
 *
 * Every write here is best-effort. A scan or a draft must never fail because
 * the measurement around it could not be recorded; a missing exposure makes
 * an experiment slower to decide, never wrong.
 */
import {
  armFor,
  judge,
  parseLearningSettings,
  type ArmCounts,
  type Direction,
  type ExperimentDesign,
} from "@huntloop/db/experiments";
import type { RuleTraceEntry, ScoringRule } from "@huntloop/db/rules";
import { OrgScope } from "./scope.ts";
import type { JobContext, JobOutcome } from "./registry.ts";

/** Statuses in which the change is still held back from the control arm. */
export const HOLDOUT_STATUSES = ["running", "supported", "harmful", "inconclusive"];

/* ── Exposures ───────────────────────────────────────────────────────────── */

export async function recordRuleExposures(
  scope: OrgScope,
  rules: ScoringRule[],
  trace: RuleTraceEntry[],
  opportunityId: string,
): Promise<void> {
  const rows = rules
    .filter((rule) => rule.experiment)
    .map((rule) => {
      const entry = trace.find((t) => t.ruleId === rule.id);
      return {
        experiment_id: rule.experiment!.id,
        opportunity_id: opportunityId,
        arm: !entry ? "baseline" : entry.heldOut ? "control" : "treatment",
      };
    });
  if (!rows.length) return;
  const { error } = await scope.upsert("experiment_exposures", rows, {
    onConflict: "experiment_id,opportunity_id",
    ignoreDuplicates: true,
  });
  if (error) console.error(`experiments: rule exposures were not recorded (${error.message})`);
}

/**
 * Which of these notes are under test, and which this opportunity is held
 * back from. Records the exposure either way.
 */
export async function memoryHoldout(
  scope: OrgScope,
  opportunityId: string | null,
  memoryIds: string[],
): Promise<Set<string>> {
  const heldOut = new Set<string>();
  if (!opportunityId || !memoryIds.length) return heldOut;
  const { data, error } = await scope
    .select("learning_experiments", "id, subject_id, holdout_pct")
    .eq("subject_type", "memory")
    .in("status", HOLDOUT_STATUSES)
    .in("subject_id", memoryIds);
  if (error || !data?.length) return heldOut;

  const rows = (data as { id: string; subject_id: string; holdout_pct: number }[]).map((e) => {
    const arm = armFor(String(e.id), opportunityId, Number(e.holdout_pct));
    if (arm === "control") heldOut.add(String(e.subject_id));
    return { experiment_id: String(e.id), opportunity_id: opportunityId, arm };
  });
  const { error: writeError } = await scope.upsert("experiment_exposures", rows, {
    onConflict: "experiment_id,opportunity_id",
    ignoreDuplicates: true,
  });
  if (writeError) console.error(`experiments: draft exposures were not recorded (${writeError.message})`);
  return heldOut;
}

/* ── The daily verdict ───────────────────────────────────────────────────── */

/** Experiments one sweep evaluates. Each is one indexed RPC; none spends. */
const MAX_PER_SWEEP = 200;

interface LiveExperiment {
  id: string;
  org_id: string;
  subject_type: "scoring_rule" | "memory";
  subject_id: string;
  design: ExperimentDesign;
  predicted_direction: Direction;
  min_per_arm: number;
  max_days: number;
  status: string;
  started_at: string;
}

export async function evaluateExperiments(ctx: JobContext): Promise<JobOutcome> {
  const db = OrgScope.global();
  const now = ctx.now;

  const { data, error } = await db
    .from("learning_experiments")
    .select("id, org_id, subject_type, subject_id, design, predicted_direction, min_per_arm, max_days, status, started_at")
    .in("status", HOLDOUT_STATUSES)
    .order("evaluated_at", { ascending: true, nullsFirst: true })
    .limit(MAX_PER_SWEEP);
  if (error) {
    /* A database without 0081 has nothing to evaluate. */
    if (error.code === "42P01" || /learning_experiments/.test(error.message)) return { ok: true, result: { skipped: "no experiments table" } };
    return { ok: false, error: `evaluate_experiments: ${error.message}` };
  }

  const settingsByOrg = new Map<string, ReturnType<typeof parseLearningSettings>>();
  const tally = { evaluated: 0, supported: 0, harmful: 0, reverted: 0, inconclusive: 0 };

  for (const e of (data ?? []) as LiveExperiment[]) {
    if (!settingsByOrg.has(e.org_id)) {
      const { data: org } = await db.from("organizations").select("settings").eq("id", e.org_id).maybeSingle();
      settingsByOrg.set(e.org_id, parseLearningSettings(org?.settings));
    }
    const settings = settingsByOrg.get(e.org_id)!;

    const { data: counts, error: countError } = await db.rpc("experiment_counts", {
      p_experiment: e.id,
      p_as_of: now.toISOString(),
    });
    if (countError) {
      console.error(`evaluate_experiments: ${e.id} could not be counted (${countError.message})`);
      continue;
    }

    const judgement = judge({
      design: e.design,
      direction: e.predicted_direction,
      counts: ((counts ?? []) as ArmCounts[]).map((c) => ({
        arm: c.arm,
        exposed: Number(c.exposed),
        converted: Number(c.converted),
        pending: Number(c.pending),
      })),
      startedAt: new Date(e.started_at),
      now,
      settings: { ...settings, minPerArm: e.min_per_arm, maxDays: e.max_days },
    });
    tally.evaluated++;

    const result = {
      verdict: judgement.verdict,
      reason: judgement.reason,
      compared: judgement.arms,
      arms: counts ?? [],
      rateA: judgement.test.rateA,
      rateB: judgement.test.rateB,
      difference: judgement.test.difference,
      differenceLow: judgement.test.differenceLow,
      differenceHigh: judgement.test.differenceHigh,
      p: judgement.test.p,
      threshold: judgement.threshold,
      daysRunning: judgement.daysRunning,
      evaluatedAt: now.toISOString(),
    };

    const scope = new OrgScope(e.org_id);
    const update: Record<string, unknown> = { result, evaluated_at: now.toISOString() };

    if (judgement.verdict === "harmful" && settings.autoRevert) {
      /* The guardrail. The experiment is closed first, so the subject's own
         trigger finds nothing open and does not record a second decision. */
      Object.assign(update, {
        status: "reverted",
        decided_at: now.toISOString(),
        decided_by: null,
        decision_note: `Reverted automatically. ${judgement.reason}`,
      });
      const { error: closeError } = await scope.update("learning_experiments", update).eq("id", e.id);
      if (closeError) {
        console.error(`evaluate_experiments: ${e.id} could not be reverted (${closeError.message})`);
        continue;
      }
      if (e.subject_type === "scoring_rule") {
        await scope.update("scoring_rules", { is_active: false, approved_by: null, approved_at: null }).eq("id", e.subject_id);
      } else {
        await scope.update("memories", { status: "paused" }).eq("id", e.subject_id);
      }
      tally.harmful++;
      tally.reverted++;
      continue;
    }

    /* A verdict waiting on a person keeps its status unless the data has
       turned against the change, which always surfaces. */
    if (judgement.verdict === "harmful") {
      update.status = "harmful";
      tally.harmful++;
    } else if (e.status === "running" && judgement.verdict === "supported") {
      update.status = "supported";
      tally.supported++;
    } else if (e.status === "running" && judgement.verdict === "inconclusive") {
      update.status = "inconclusive";
      tally.inconclusive++;
    }

    const { error: writeError } = await scope.update("learning_experiments", update).eq("id", e.id);
    if (writeError) console.error(`evaluate_experiments: ${e.id} could not be updated (${writeError.message})`);
  }

  return { ok: true, result: tally };
}
