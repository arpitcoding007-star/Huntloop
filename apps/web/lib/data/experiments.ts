import "server-only";
import {
  METRIC_LABEL,
  parseLearningSettings,
  type ExperimentMetric,
  type ExperimentStatus,
  type LearningSettings,
} from "@huntloop/db/experiments";
import { requireOrgId } from "./org";
import { load, type Loaded } from "./source";

/**
 * Learning experiments (0081): what is being tested, what has been measured,
 * and what was decided. The Learn screen's ledger.
 *
 * Read through the caller's session, so RLS scopes every row to their own
 * workspace. A database without 0081 shows an empty ledger rather than an
 * error: the rest of the screen still works.
 */

export interface ArmView {
  arm: "treatment" | "control" | "baseline";
  exposed: number;
  converted: number;
  pending: number;
}

export interface GuardrailView {
  breached: boolean;
  reason: string;
  rateTreatment: number;
  rateControl: number;
  arms: { arm: string; contacted: number; incidents: number; bounced: number; unsubscribed: number; complained: number }[];
}

export interface ExperimentView {
  id: string;
  subjectType: "scoring_rule" | "memory" | "habit";
  /** The rule or note row; null for a habit, which is named by its key. */
  subjectId: string | null;
  /** Where the test came from: an approved finding, a person, or a learned habit (0082). */
  origin: "finding" | "manual" | "habit";
  name: string;
  hypothesis: string;
  metric: ExperimentMetric;
  metricLabel: string;
  direction: "up" | "down";
  design: "segment" | "ab";
  holdoutPct: number;
  minPerArm: number;
  maxDays: number;
  status: ExperimentStatus;
  startedAt: string | null;
  decidedAt: string | null;
  decidedByEngine: boolean;
  decisionNote: string | null;
  result: {
    verdict: string;
    reason: string;
    rateA: number;
    rateB: number;
    difference: number;
    differenceLow: number;
    differenceHigh: number;
    p: number;
    daysRunning: number;
    arms: ArmView[];
    evaluatedAt: string | null;
    /** Bounces, unsubscribes and complaints by arm (0082). */
    guardrail: GuardrailView | null;
    /** People a kept habit clearly hurt, whose own copy was paused (0082). */
    exceptions: number;
  } | null;
  createdAt: string;
}

export interface ExperimentsData {
  experiments: ExperimentView[];
  settings: LearningSettings;
}

/** Statuses waiting on a person. */
export const AWAITING: readonly ExperimentStatus[] = ["supported", "harmful", "inconclusive"];
/** Statuses still collecting. */
export const LIVE: readonly ExperimentStatus[] = ["pending", "running"];

export async function listExperiments(orgSlug: string): Promise<Loaded<ExperimentsData>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "listExperiments");
      const columns =
        "id, finding_id, subject_type, subject_id, subject_snapshot, hypothesis, metric, predicted_direction, design, " +
        "holdout_pct, min_per_arm, max_days, status, started_at, decided_at, decided_by, decision_note, result, created_at";
      const read = (cols: string) =>
        db.from("learning_experiments").select(cols).eq("org_id", orgId).order("created_at", { ascending: false }).limit(100);
      const [first, { data: org }] = await Promise.all([
        read(columns),
        db.from("organizations").select("settings").eq("id", orgId).maybeSingle(),
      ]);
      const { data, error } = first;
      const settings = parseLearningSettings((org as { settings?: unknown } | null)?.settings);
      if (error) {
        /* Before 0081 there is no ledger; say nothing rather than fail. */
        if (/learning_experiments/.test(error.message)) return { experiments: [], settings };
        throw new Error(`listExperiments: ${error.message}`);
      }
      /* eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped PostgREST rows, as icp.ts */
      return { experiments: ((data ?? []) as unknown as Record<string, any>[]).map(mapExperiment), settings };
    },
    () => DEMO,
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any -- untyped PostgREST rows */
function mapExperiment(row: any): ExperimentView {
  const snapshot = (row.subject_snapshot ?? {}) as Record<string, unknown>;
  const metric = (["reply", "positive", "meeting", "won"].includes(row.metric) ? row.metric : "positive") as ExperimentMetric;
  const r = row.result as Record<string, any> | null;
  return {
    id: String(row.id),
    subjectType: row.subject_type === "memory" ? "memory" : row.subject_type === "habit" ? "habit" : "scoring_rule",
    subjectId: row.subject_id ? String(row.subject_id) : null,
    origin: row.subject_type === "habit" ? "habit" : row.finding_id ? "finding" : "manual",
    name: String(snapshot.name ?? snapshot.content ?? "A learned change"),
    hypothesis: String(row.hypothesis ?? ""),
    metric,
    metricLabel: METRIC_LABEL[metric],
    direction: row.predicted_direction === "down" ? "down" : "up",
    design: row.design === "ab" ? "ab" : "segment",
    holdoutPct: Number(row.holdout_pct ?? 0),
    minPerArm: Number(row.min_per_arm ?? 0),
    maxDays: Number(row.max_days ?? 0),
    status: row.status as ExperimentStatus,
    startedAt: row.started_at ?? null,
    decidedAt: row.decided_at ?? null,
    decidedByEngine: Boolean(row.decided_at) && !row.decided_by,
    decisionNote: row.decision_note ?? null,
    result: r
      ? {
          verdict: String(r.verdict ?? "collecting"),
          reason: String(r.reason ?? ""),
          rateA: Number(r.rateA ?? 0),
          rateB: Number(r.rateB ?? 0),
          difference: Number(r.difference ?? 0),
          differenceLow: Number(r.differenceLow ?? 0),
          differenceHigh: Number(r.differenceHigh ?? 0),
          p: Number(r.p ?? 1),
          daysRunning: Number(r.daysRunning ?? 0),
          arms: Array.isArray(r.arms)
            ? r.arms.map((a: any) => ({
                arm: a.arm,
                exposed: Number(a.exposed ?? 0),
                converted: Number(a.converted ?? 0),
                pending: Number(a.pending ?? 0),
              }))
            : [],
          evaluatedAt: r.evaluatedAt ?? null,
          exceptions: Array.isArray(r.exceptions) ? r.exceptions.length : 0,
          guardrail: r.guardrail
            ? {
                breached: Boolean(r.guardrail.breached),
                reason: String(r.guardrail.reason ?? ""),
                rateTreatment: Number(r.guardrail.rateTreatment ?? 0),
                rateControl: Number(r.guardrail.rateControl ?? 0),
                arms: Array.isArray(r.guardrail.arms)
                  ? r.guardrail.arms.map((a: any) => ({
                      arm: String(a.arm),
                      contacted: Number(a.contacted ?? 0),
                      incidents: Number(a.incidents ?? 0),
                      bounced: Number(a.bounced ?? 0),
                      unsubscribed: Number(a.unsubscribed ?? 0),
                      complained: Number(a.complained ?? 0),
                    }))
                  : [],
              }
            : null,
        }
      : null,
    createdAt: String(row.created_at ?? ""),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/* ── Demo ────────────────────────────────────────────────────────────────── */

const day = (n: number) => new Date(Date.UTC(2026, 10, 1) - n * 86_400_000).toISOString();

const DEMO: ExperimentsData = {
  settings: parseLearningSettings({}),
  experiments: [
    {
      id: "demo-exp-1",
      subjectType: "scoring_rule",
      subjectId: "demo-rule-1",
      origin: "finding",
      name: "Recently funded fintech",
      hypothesis: 'Companies matching "Recently funded fintech" reach a positive reply more often than companies that do not.',
      metric: "positive",
      metricLabel: METRIC_LABEL.positive,
      direction: "up",
      design: "segment",
      holdoutPct: 20,
      minPerArm: 20,
      maxDays: 120,
      status: "supported",
      startedAt: day(64),
      decidedAt: null,
      decidedByEngine: false,
      decisionNote: null,
      result: {
        verdict: "supported",
        reason: "The data supports it: 31.0% (13 of 42) against 11.3% (24 of 212), p = 0.0011.",
        rateA: 0.31,
        rateB: 0.113,
        difference: 0.197,
        differenceLow: 0.07,
        differenceHigh: 0.34,
        p: 0.0011,
        daysRunning: 64,
        arms: [
          { arm: "treatment", exposed: 168, converted: 49, pending: 22 },
          { arm: "control", exposed: 42, converted: 13, pending: 6 },
          { arm: "baseline", exposed: 212, converted: 24, pending: 31 },
        ],
        evaluatedAt: day(0),
        exceptions: 0,
        guardrail: {
          breached: false,
          reason: "Bounces, unsubscribes and complaints: 2.4% (3 of 126) with the change against 2.9% (1 of 35) without. No clear rise.",
          rateTreatment: 0.024,
          rateControl: 0.029,
          arms: [
            { arm: "treatment", contacted: 126, incidents: 3, bounced: 2, unsubscribed: 1, complained: 0 },
            { arm: "control", contacted: 35, incidents: 1, bounced: 1, unsubscribed: 0, complained: 0 },
          ],
        },
      },
      createdAt: day(66),
    },
    {
      id: "demo-exp-2",
      subjectType: "memory",
      subjectId: "demo-memory-1",
      origin: "finding",
      name: "Open with the trigger, not with us",
      hypothesis: 'Drafts written with "Open with the trigger, not with us" get a higher reply rate than drafts written without it.',
      metric: "reply",
      metricLabel: METRIC_LABEL.reply,
      direction: "up",
      design: "ab",
      holdoutPct: 20,
      minPerArm: 20,
      maxDays: 120,
      status: "running",
      startedAt: day(21),
      decidedAt: null,
      decidedByEngine: false,
      decisionNote: null,
      result: {
        verdict: "collecting",
        reason: "Collecting: a verdict needs 20 matured opportunities in each group; it has 14 and 4.",
        rateA: 0.214,
        rateB: 0.25,
        difference: -0.036,
        differenceLow: -0.4,
        differenceHigh: 0.3,
        p: 1,
        daysRunning: 21,
        arms: [
          { arm: "treatment", exposed: 14, converted: 3, pending: 51 },
          { arm: "control", exposed: 4, converted: 1, pending: 12 },
        ],
        evaluatedAt: day(0),
        guardrail: null,
        exceptions: 0,
      },
      createdAt: day(22),
    },
    {
      id: "demo-exp-3",
      subjectType: "scoring_rule",
      subjectId: "demo-rule-2",
      origin: "manual",
      name: "Penalise companies under 20 people",
      hypothesis: 'Companies matching "Penalise companies under 20 people" reach a positive reply less often than companies that do not.',
      metric: "positive",
      metricLabel: METRIC_LABEL.positive,
      direction: "down",
      design: "segment",
      holdoutPct: 20,
      minPerArm: 20,
      maxDays: 120,
      status: "reverted",
      startedAt: day(110),
      decidedAt: day(48),
      decidedByEngine: true,
      decisionNote: "Reverted automatically. The data contradicts it: 24.1% (14 of 58) against 10.2% (31 of 304), p = 0.0029.",
      result: {
        verdict: "harmful",
        reason: "The data contradicts it: 24.1% (14 of 58) against 10.2% (31 of 304), p = 0.0029.",
        rateA: 0.241,
        rateB: 0.102,
        difference: 0.139,
        differenceLow: 0.03,
        differenceHigh: 0.26,
        p: 0.0029,
        daysRunning: 62,
        arms: [
          { arm: "treatment", exposed: 231, converted: 19, pending: 0 },
          { arm: "control", exposed: 58, converted: 14, pending: 0 },
          { arm: "baseline", exposed: 304, converted: 31, pending: 0 },
        ],
        evaluatedAt: day(48),
        guardrail: null,
        exceptions: 0,
      },
      createdAt: day(112),
    },
    {
      id: "demo-exp-4",
      subjectType: "habit",
      subjectId: null,
      origin: "habit",
      name: "Keeps first emails under 90 words",
      hypothesis:
        'Drafts that follow the learned habit "Keeps first emails under 90 words" get a higher reply rate than drafts that do not, across everyone it was learned for.',
      metric: "reply",
      metricLabel: METRIC_LABEL.reply,
      direction: "up",
      design: "ab",
      holdoutPct: 20,
      minPerArm: 20,
      maxDays: 120,
      status: "kept",
      startedAt: day(95),
      decidedAt: day(9),
      decidedByEngine: true,
      decisionNote: "Kept automatically: the data supports it. The data supports it: 18.9% (31 of 164) against 7.3% (3 of 41), p = 0.0081.",
      result: {
        verdict: "supported",
        reason: "The data supports it: 18.9% (31 of 164) against 7.3% (3 of 41), p = 0.0081.",
        rateA: 0.189,
        rateB: 0.073,
        difference: 0.116,
        differenceLow: 0.01,
        differenceHigh: 0.2,
        p: 0.0081,
        daysRunning: 86,
        arms: [
          { arm: "treatment", exposed: 164, converted: 31, pending: 0 },
          { arm: "control", exposed: 41, converted: 3, pending: 0 },
        ],
        evaluatedAt: day(9),
        guardrail: null,
        exceptions: 1,
      },
      createdAt: day(95),
    },
  ],
};
