/**
 * The engine's side of learning experiments (0081, 0082).
 *
 *   · `recordRuleExposures` — after a score is written, which arm of each
 *     tested rule the opportunity fell in.
 *   · `memoryHoldout` — before a draft is written, which tested notes and
 *     habits this opportunity is held back from, and the exposures that
 *     implies.
 *   · `ensureHabitExperiments` — a learned habit that has never been tested
 *     starts a pooled test (0082); one that failed a test is reported as
 *     blocked so it is not learned again.
 *   · `evaluateExperiments` — the daily sweep: measure, check the guardrails,
 *     judge, and act on the verdict (notify, or revert a change that hurts).
 *
 * Every write here is best-effort. A scan or a draft must never fail because
 * the measurement around it could not be recorded; a missing exposure makes
 * an experiment slower to decide, never wrong.
 */
import { must, trySave } from "@huntloop/db/read";
import {
  armFor,
  judge,
  judgeGuardrail,
  parseLearningSettings,
  predictionFor,
  type ArmCounts,
  type Direction,
  type ExperimentDesign,
  type GuardrailCounts,
  type LearningSettings,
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

/** What `memoryHoldout` needs to know about each preference a draft would use. */
export interface GuidanceItem {
  id: string | null;
  key: string | null;
  origin: string;
  scope: string;
}

/**
 * Which of these notes and habits are under test, and which this opportunity
 * is held back from. Records the exposure either way.
 *
 * A note (0081) is matched by its row. A habit (0082) is matched by its key:
 * the same habit is a different row for each person, and the test is pooled
 * across all of them. Only learned, personal copies are held back; a habit a
 * person stated in their own words always applies.
 */
export async function memoryHoldout(
  scope: OrgScope,
  opportunityId: string | null,
  items: GuidanceItem[],
  /** Whose draft it is. Recorded on a habit's exposure so the pooled test can be read per person. */
  userId: string | null = null,
): Promise<Set<string>> {
  const heldOut = new Set<string>();
  if (!opportunityId || !items.length) return heldOut;
  const memoryIds = items.flatMap((p) => (p.id ? [p.id] : []));
  const habits = items.filter((p) => p.id && p.key && p.origin === "learned" && p.scope === "user");
  const habitKeys = [...new Set(habits.map((p) => String(p.key)))];

  const [notes, pooled] = await Promise.all([
    memoryIds.length
      ? scope
          .select("learning_experiments", "id, subject_id, holdout_pct")
          .eq("subject_type", "memory")
          .in("status", HOLDOUT_STATUSES)
          .in("subject_id", memoryIds)
      : Promise.resolve({ data: [], error: null }),
    habitKeys.length
      ? scope
          .select("learning_experiments", "id, subject_key, holdout_pct")
          .eq("subject_type", "habit")
          .in("status", HOLDOUT_STATUSES)
          .in("subject_key", habitKeys)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const rows: { experiment_id: string; opportunity_id: string; arm: string; user_id?: string }[] = [];
  for (const e of (notes.error ? [] : (notes.data ?? [])) as { id: string; subject_id: string; holdout_pct: number }[]) {
    const arm = armFor(String(e.id), opportunityId, Number(e.holdout_pct));
    if (arm === "control") heldOut.add(String(e.subject_id));
    rows.push({ experiment_id: String(e.id), opportunity_id: opportunityId, arm });
  }
  for (const e of (pooled.error ? [] : (pooled.data ?? [])) as { id: string; subject_key: string; holdout_pct: number }[]) {
    const arm = armFor(String(e.id), opportunityId, Number(e.holdout_pct));
    if (arm === "control") {
      for (const h of habits) if (h.key === e.subject_key && h.id) heldOut.add(h.id);
    }
    rows.push({ experiment_id: String(e.id), opportunity_id: opportunityId, arm, ...(userId ? { user_id: userId } : {}) });
  }
  if (!rows.length) return heldOut;

  const { error: writeError } = await scope.upsert("experiment_exposures", rows, {
    onConflict: "experiment_id,opportunity_id",
    ignoreDuplicates: true,
  });
  if (writeError) console.error(`experiments: draft exposures were not recorded (${writeError.message})`);
  return heldOut;
}

/* ── Habits (0082) ───────────────────────────────────────────────────────── */

/** How long a habit that failed its test stays unlearnable. */
export const HABIT_BLOCK_DAYS = 365;

export interface HabitTests {
  /** Keys whose test found the habit hurts: not learned again. */
  blocked: Set<string>;
  /** Keys with any test, open or decided: not tested twice. */
  tested: Set<string>;
}

/** Every habit test this workspace has run. Empty before 0082. */
export async function habitTests(scope: OrgScope, now: Date): Promise<HabitTests> {
  const out: HabitTests = { blocked: new Set(), tested: new Set() };
  /* Unread is not "never tested": a habit a test found harmful would be learned again. */
  const { data } = await must<any>(
    scope
      .select("learning_experiments", "subject_key, status, result, decided_at")
      .eq("subject_type", "habit")
      .limit(1000),
    "which habits were tested",
  );
  const since = now.getTime() - HABIT_BLOCK_DAYS * 86_400_000;
  for (const row of (data ?? []) as { subject_key: string; status: string; result: { verdict?: string } | null; decided_at: string | null }[]) {
    if (!row.subject_key) continue;
    if (row.status !== "cancelled") out.tested.add(row.subject_key);
    const failed = row.status === "harmful" || (row.status === "reverted" && row.result?.verdict === "harmful");
    if (failed && (!row.decided_at || new Date(row.decided_at).getTime() >= since)) out.blocked.add(row.subject_key);
  }
  return out;
}

/**
 * Start a pooled test for each active learned habit that has never had one.
 * Returns how many started. Best-effort: a habit that could not be put under
 * test keeps applying, as it did before 0082.
 */
export async function ensureHabitExperiments(
  scope: OrgScope,
  habits: { key: string; content: string }[],
  tests: HabitTests,
  settings: LearningSettings,
  now: Date,
): Promise<number> {
  if (!settings.testHabits) return 0;
  let started = 0;
  for (const habit of habits) {
    if (tests.tested.has(habit.key) || tests.blocked.has(habit.key)) continue;
    const prediction = predictionFor({ type: "habit", content: habit.content });
    const { error } = await scope.insert("learning_experiments", {
      subject_type: "habit",
      subject_key: habit.key,
      subject_snapshot: { name: habit.content.slice(0, 120), content: habit.content, key: habit.key },
      design: prediction.design,
      hypothesis: prediction.hypothesis.slice(0, 600),
      metric: prediction.metric,
      predicted_direction: prediction.direction,
      holdout_pct: settings.holdoutPct,
      min_per_arm: settings.minPerArm,
      observation_days: settings.observationDays,
      max_days: settings.maxDays,
      status: "running",
      started_at: now.toISOString(),
    });
    /* A unique violation means another run started it a moment ago. */
    if (!error) started++;
    else if (error.code !== "23505") console.error(`experiments: habit ${habit.key} was not put under test (${error.message})`);
    tests.tested.add(habit.key);
  }
  return started;
}

/* ── The daily verdict ───────────────────────────────────────────────────── */

/** Experiments one sweep evaluates. Each is two indexed RPCs; none spends. */
const MAX_PER_SWEEP = 200;

interface LiveExperiment {
  id: string;
  org_id: string;
  subject_type: "scoring_rule" | "memory" | "habit";
  subject_id: string | null;
  subject_key: string | null;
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

  let { data, error } = await db
    .from("learning_experiments")
    .select("id, org_id, subject_type, subject_id, subject_key, design, predicted_direction, min_per_arm, max_days, status, started_at")
    .in("status", HOLDOUT_STATUSES)
    .order("evaluated_at", { ascending: true, nullsFirst: true })
    .limit(MAX_PER_SWEEP);
  if (error && /subject_key/.test(error.message)) {
    /* Before 0082: the same sweep without habits. */
    ({ data, error } = (await db
      .from("learning_experiments")
      .select("id, org_id, subject_type, subject_id, design, predicted_direction, min_per_arm, max_days, status, started_at")
      .in("status", HOLDOUT_STATUSES)
      .order("evaluated_at", { ascending: true, nullsFirst: true })
      .limit(MAX_PER_SWEEP)) as unknown as { data: typeof data; error: typeof error });
  }
  if (error) {
    /* A database without 0081 has nothing to evaluate. */
    if (error.code === "42P01" || /learning_experiments/.test(error.message)) return { ok: true, result: { skipped: "no experiments table" } };
    return { ok: false, error: `evaluate_experiments: ${error.message}` };
  }

  const settingsByOrg = new Map<string, ReturnType<typeof parseLearningSettings>>();
  const tally = { evaluated: 0, supported: 0, harmful: 0, reverted: 0, inconclusive: 0, guardrail: 0, kept: 0, cancelled: 0, exceptions: 0, unread: 0 };

  for (const e of (data ?? []) as LiveExperiment[]) {
    if (!settingsByOrg.has(e.org_id)) {
      const { data: org, error: settingsError } = await db.from("organizations").select("settings").eq("id", e.org_id).maybeSingle();
      /* Judged on the defaults, a test could be ended by a rule the workspace switched off. */
      if (settingsError) {
        tally.unread++;
        continue;
      }
      settingsByOrg.set(e.org_id, parseLearningSettings(org?.settings));
    }
    const settings = settingsByOrg.get(e.org_id)!;
    const scope = new OrgScope(e.org_id);

    /* A habit nobody has any more cannot be measured: close it. */
    if (e.subject_type === "habit" && !(await habitStillLearned(scope, String(e.subject_key)))) {
      await trySave(
        scope
          .update("learning_experiments", {
            status: "cancelled",
            decided_at: now.toISOString(),
            decided_by: null,
            decision_note: "Nobody has this habit any more, so there is nothing left to test.",
            evaluated_at: now.toISOString(),
          })
          .eq("id", e.id),
        "closing a test of a habit nobody has",
      );
      tally.cancelled++;
      continue;
    }

    const { data: counts, error: countError } = await db.rpc("experiment_counts", {
      p_experiment: e.id,
      p_as_of: now.toISOString(),
    });
    if (countError) {
      console.error(`evaluate_experiments: ${e.id} could not be counted (${countError.message})`);
      continue;
    }

    const terms = { ...settings, minPerArm: e.min_per_arm, maxDays: e.max_days };
    const startedAt = new Date(e.started_at);
    const judgement = judge({
      design: e.design,
      direction: e.predicted_direction,
      counts: ((counts ?? []) as ArmCounts[]).map((c) => ({
        arm: c.arm,
        exposed: Number(c.exposed),
        converted: Number(c.converted),
        pending: Number(c.pending),
      })),
      startedAt,
      now,
      settings: terms,
    });
    tally.evaluated++;

    /* 0082: the guardrails. A change that raises bounces, unsubscribes or
       complaints is harmful whatever its primary metric says. */
    let guardrail: ReturnType<typeof judgeGuardrail> | null = null;
    let guardCounts: GuardrailCounts[] = [];
    if (settings.guardrails) {
      const { data: g, error: gError } = await db.rpc("experiment_guardrails", {
        p_experiment: e.id,
        p_as_of: now.toISOString(),
      });
      /* Unread, the bounces and complaints are unknown, not none: judged another
         day. A database without the function (before 0082) has no such count. */
      if (gError && !["PGRST202", "42883"].includes(String(gError.code))) {
        console.error(`evaluate_experiments: ${e.id} guardrails could not be read (${gError.message})`);
        continue;
      }
      if (!gError) {
        guardCounts = ((g ?? []) as GuardrailCounts[]).map((c) => ({
          arm: c.arm,
          contacted: Number(c.contacted),
          incidents: Number(c.incidents),
          bounced: Number(c.bounced),
          unsubscribed: Number(c.unsubscribed),
          complained: Number(c.complained),
        }));
        guardrail = judgeGuardrail({ counts: guardCounts, startedAt, now, settings: terms });
      }
    }
    const breached = Boolean(guardrail?.breached);
    const verdict = breached ? "harmful" : judgement.verdict;
    const reason = breached ? guardrail!.reason : judgement.reason;
    if (breached) tally.guardrail++;

    const result = {
      verdict,
      reason,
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
      guardrail: guardrail
        ? {
            breached,
            reason: guardrail.reason,
            rateTreatment: guardrail.test.rateA,
            rateControl: guardrail.test.rateB,
            p: guardrail.test.p / 2,
            arms: guardCounts,
          }
        : null,
    };

    const update: Record<string, unknown> = { result, evaluated_at: now.toISOString() };

    if (verdict === "harmful" && settings.autoRevert) {
      /* The guardrail. The experiment is closed first, so the subject's own
         trigger finds nothing open and does not record a second decision. A
         habit's learned copies are paused by 0082's trigger on this update. */
      Object.assign(update, {
        status: "reverted",
        decided_at: now.toISOString(),
        decided_by: null,
        decision_note: `Reverted automatically. ${reason}`,
      });
      const { error: closeError } = await scope.update("learning_experiments", update).eq("id", e.id);
      if (closeError) {
        console.error(`evaluate_experiments: ${e.id} could not be reverted (${closeError.message})`);
        continue;
      }
      const off =
        e.subject_type === "scoring_rule"
          ? await trySave(scope.update("scoring_rules", { is_active: false, approved_by: null, approved_at: null }).eq("id", String(e.subject_id)), "switching off a rule that does harm")
          : e.subject_type === "memory"
            ? await trySave(scope.update("memories", { status: "paused" }).eq("id", String(e.subject_id)), "pausing a note that does harm")
            : null;
      if (off?.error) {
        /* Closed as reverted with the rule still on, nothing would look at it
           again. Reopened, the next run finds the harm and tries again. */
        await trySave(
          scope.update("learning_experiments", { status: e.status, decided_at: null, decision_note: null }).eq("id", e.id),
          "reopening a test whose rule is still on",
        );
        continue;
      }
      tally.harmful++;
      tally.reverted++;
      continue;
    }

    /* A habit was already applying before its test, so a test that finds it
       helps, or finds nothing either way, closes itself: the habit keeps
       applying to everyone, and nobody is asked to decide something they
       never chose. */
    if (e.subject_type === "habit" && (verdict === "supported" || verdict === "inconclusive")) {
      Object.assign(update, {
        status: "kept",
        decided_at: now.toISOString(),
        decided_by: null,
        decision_note:
          verdict === "supported"
            ? `Kept automatically: the data supports it. ${reason}`
            : `Kept as it was: no clear difference. ${reason}`,
      });
      /* Pooled is not uniform: anyone the habit clearly hurts gets their own
         copy paused and is told, while everyone else keeps it. Judged with
         the same test and the same minimum per arm as the pool, so an
         exception is as well founded as the verdict it carves out of. */
      const exceptions = await habitExceptions(db, e, terms, startedAt, now);
      if (exceptions.length) (update.result as Record<string, unknown>).exceptions = exceptions;
      const { error: keepError } = await scope.update("learning_experiments", update).eq("id", e.id);
      if (keepError) {
        console.error(`evaluate_experiments: ${e.id} could not be closed (${keepError.message})`);
        continue;
      }
      tally.kept++;
      for (const x of exceptions) {
        const { error: xError } = await db.rpc("experiment_habit_exception", { p_experiment: e.id, p_user: x.userId, p_reason: x.reason });
        if (xError) console.error(`evaluate_experiments: ${e.id} exception for ${x.userId} was not applied (${xError.message})`);
        else tally.exceptions++;
      }
      continue;
    }

    /* A verdict waiting on a person keeps its status unless the data has
       turned against the change, which always surfaces. */
    if (verdict === "harmful") {
      update.status = "harmful";
      tally.harmful++;
    } else if (e.status === "running" && verdict === "supported") {
      update.status = "supported";
      tally.supported++;
    } else if (e.status === "running" && verdict === "inconclusive") {
      update.status = "inconclusive";
      tally.inconclusive++;
    }

    const { error: writeError } = await scope.update("learning_experiments", update).eq("id", e.id);
    if (writeError) console.error(`evaluate_experiments: ${e.id} could not be updated (${writeError.message})`);
  }

  return { ok: true, result: tally };
}

async function habitStillLearned(scope: OrgScope, key: string): Promise<boolean> {
  const { data, error } = await scope
    .select("memories", "id")
    .eq("key", key)
    .eq("scope", "user")
    .eq("origin", "learned")
    .eq("status", "active")
    .is("deleted_at", null)
    .limit(1);
  /* When unsure, keep testing: closing a live test by mistake loses data. */
  return error ? true : (data ?? []).length > 0;
}

/**
 * The people a kept habit clearly hurts (0082). Each person's own exposures
 * are judged with the pool's test and terms; only a harmful verdict counts.
 * Before 0082's per-person counts exist, nobody is an exception.
 */
async function habitExceptions(
  db: ReturnType<typeof OrgScope.global>,
  e: LiveExperiment,
  terms: Pick<LearningSettings, "minPerArm" | "maxDays" | "alpha" | "interimAlpha">,
  startedAt: Date,
  now: Date,
): Promise<{ userId: string; reason: string }[]> {
  const { data, error } = await db.rpc("experiment_counts_by_user", { p_experiment: e.id, p_as_of: now.toISOString() });
  if (error || !data) return [];
  const byUser = new Map<string, ArmCounts[]>();
  for (const row of data as (ArmCounts & { user_id: string })[]) {
    const list = byUser.get(String(row.user_id)) ?? [];
    list.push({ arm: row.arm, exposed: Number(row.exposed), converted: Number(row.converted), pending: Number(row.pending) });
    byUser.set(String(row.user_id), list);
  }
  const out: { userId: string; reason: string }[] = [];
  for (const [userId, counts] of byUser) {
    const mine = judge({ design: "ab", direction: e.predicted_direction, counts, startedAt, now, settings: terms });
    if (mine.verdict === "harmful") out.push({ userId, reason: `For your own drafts: ${mine.reason.replace(/^The data contradicts it: /, "")}` });
  }
  return out;
}
