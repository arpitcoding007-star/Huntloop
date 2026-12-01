/**
 * Learning experiments: assignment, measurement and the verdict (0081).
 *
 * Pure. No I/O, no clock: every function takes what it needs, so the job, the
 * Learn screen and the tests compute exactly the same answer from the same
 * numbers.
 *
 * ── The procedure, in one place ─────────────────────────────────────────────
 *
 *   1. A learned change (a scoring rule or a writing note approved from a
 *      finding) becomes an experiment with a hypothesis, a metric, and a
 *      predicted direction (`predictionFor`).
 *   2. While it runs, a stable `holdoutPct` share of the opportunities it
 *      would touch is held back (`armFor`). Assignment hashes the experiment
 *      and the unit, so a rescore never moves a company between arms.
 *   3. Exposures mature once a whole observation window has passed; the
 *      database counts conversions per arm (`experiment_counts`).
 *   4. `judge` compares the two arms that answer the hypothesis (see
 *      `armsCompared`) with a two-proportion test. Before `maxDays` it uses a
 *      stricter threshold, because the evaluator looks every day and repeated
 *      looks at a 5% threshold find a "significant" result far more than 5%
 *      of the time.
 *   5. Supported or inconclusive → a person decides. Harmful → reverted
 *      automatically unless the workspace turned that off.
 */

/* ── Settings ────────────────────────────────────────────────────────────── */

export interface LearningSettings {
  /** Share of matching opportunities a learned change is held back from. */
  holdoutPct: number;
  /** Matured exposures needed in each compared arm before any verdict. */
  minPerArm: number;
  /** Days an exposure is followed for an outcome. */
  observationDays: number;
  /** Days after which an experiment without a clear answer is inconclusive. */
  maxDays: number;
  /** Switch a change off when the data says it hurts, without waiting. */
  autoRevert: boolean;
  /** Experiments that may run at once, so each effect stays attributable. */
  maxConcurrent: number;
  /** Significance threshold at the final look. */
  alpha: number;
  /** Stricter threshold for the daily looks before `maxDays`. */
  interimAlpha: number;
}

export const LEARNING_DEFAULTS: Readonly<LearningSettings> = Object.freeze({
  holdoutPct: 20,
  minPerArm: 20,
  observationDays: 30,
  maxDays: 120,
  autoRevert: true,
  maxConcurrent: 3,
  alpha: 0.05,
  interimAlpha: 0.01,
});

const BOUNDS: Record<keyof Omit<LearningSettings, "autoRevert">, [number, number]> = {
  holdoutPct: [5, 50],
  minPerArm: [5, 1000],
  observationDays: [7, 180],
  maxDays: [14, 365],
  maxConcurrent: [1, 10],
  alpha: [0.001, 0.2],
  interimAlpha: [0.0001, 0.2],
};

/**
 * `organizations.settings.learning`, with every value bounded and every
 * missing or malformed one replaced by its default. Bounds match the
 * database's own checks, so a stored setting can never produce an experiment
 * row the table refuses.
 */
export function parseLearningSettings(settings: unknown): LearningSettings {
  const raw =
    settings && typeof settings === "object" && "learning" in settings
      ? (settings as { learning?: unknown }).learning
      : null;
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: LearningSettings = { ...LEARNING_DEFAULTS };
  for (const key of Object.keys(BOUNDS) as (keyof typeof BOUNDS)[]) {
    const value = source[key];
    if (typeof value !== "number" || !Number.isFinite(value)) continue;
    const [lo, hi] = BOUNDS[key];
    const bounded = Math.min(hi, Math.max(lo, value));
    out[key] = key === "alpha" || key === "interimAlpha" ? bounded : Math.round(bounded);
  }
  if (typeof source.autoRevert === "boolean") out.autoRevert = source.autoRevert;
  if (out.observationDays >= out.maxDays) out.maxDays = Math.min(365, out.observationDays * 2);
  if (out.interimAlpha > out.alpha) out.interimAlpha = out.alpha;
  return out;
}

/* ── Assignment ──────────────────────────────────────────────────────────── */

export type Arm = "treatment" | "control" | "baseline";

/** 0–99, stable for a pair. FNV-1a: tiny, fast and evenly spread. */
export function bucket(experimentId: string, unitId: string): number {
  let hash = 0x811c9dc5;
  const text = `${experimentId}:${unitId}`;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash % 100;
}

/** Whether this unit gets the change or is held back from it. */
export function armFor(experimentId: string, unitId: string, holdoutPct: number): "treatment" | "control" {
  return bucket(experimentId, unitId) < holdoutPct ? "control" : "treatment";
}

/* ── Hypotheses ──────────────────────────────────────────────────────────── */

export type ExperimentDesign = "segment" | "ab";
export type ExperimentMetric = "reply" | "positive" | "meeting" | "won";
export type Direction = "up" | "down";

export const METRIC_LABEL: Record<ExperimentMetric, string> = {
  reply: "reply rate",
  positive: "positive-reply rate",
  meeting: "meeting rate",
  won: "win rate",
};

export interface RuleShape {
  name: string;
  effect: "adjust" | "veto" | "floor";
  weight: number | null;
}

/**
 * What a change predicts. A rule that raises a segment claims the segment
 * converts better than the rest; one that lowers or vetoes it claims worse.
 * A writing note claims more replies.
 */
export function predictionFor(
  subject: { type: "scoring_rule"; rule: RuleShape } | { type: "memory"; content: string },
): { design: ExperimentDesign; metric: ExperimentMetric; direction: Direction; hypothesis: string } {
  if (subject.type === "memory") {
    const note = subject.content.length > 200 ? `${subject.content.slice(0, 197)}...` : subject.content;
    return {
      design: "ab",
      metric: "reply",
      direction: "up",
      hypothesis: `Drafts written with "${note}" get a higher reply rate than drafts written without it.`,
    };
  }
  const { rule } = subject;
  const up = rule.effect === "floor" || (rule.effect === "adjust" && (rule.weight ?? 0) > 0);
  return {
    design: "segment",
    metric: "positive",
    direction: up ? "up" : "down",
    hypothesis: `Companies matching "${rule.name}" reach a positive reply ${up ? "more" : "less"} often than companies that do not.`,
  };
}

/** Which two arms answer the hypothesis, first one predicted to differ. */
export function armsCompared(design: ExperimentDesign): [Arm, Arm] {
  /* A segment's own conversion is read from its held-out arm, which was
     scored without the rule; the treatment arm's conversion is inflated (or
     depressed) by the rule itself and would prove the rule by construction. */
  return design === "segment" ? ["control", "baseline"] : ["treatment", "control"];
}

/* ── Statistics ──────────────────────────────────────────────────────────── */

/** Standard normal CDF (Abramowitz & Stegun 7.1.26; error below 1.5e-7). */
export function normalCdf(x: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-(x * x) / 2);
  return x >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

/** Wilson score interval for k successes in n, 95% by default. */
export function wilson(k: number, n: number, z = 1.96): { low: number; high: number } {
  if (n <= 0) return { low: 0, high: 1 };
  const p = k / n;
  const denom = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom;
  return { low: Math.max(0, centre - half), high: Math.min(1, centre + half) };
}

export interface ProportionTest {
  rateA: number;
  rateB: number;
  /** rateA − rateB. */
  difference: number;
  /** Newcombe's interval for the difference, from the two Wilson intervals. */
  differenceLow: number;
  differenceHigh: number;
  z: number;
  /** Two-sided. 1 when there is nothing to compare. */
  p: number;
}

/** Two-proportion z-test with a pooled standard error. */
export function twoProportionTest(kA: number, nA: number, kB: number, nB: number): ProportionTest {
  const rateA = nA > 0 ? kA / nA : 0;
  const rateB = nB > 0 ? kB / nB : 0;
  const difference = rateA - rateB;
  const a = wilson(kA, nA);
  const b = wilson(kB, nB);
  const differenceLow = difference - Math.sqrt((rateA - a.low) ** 2 + (b.high - rateB) ** 2);
  const differenceHigh = difference + Math.sqrt((a.high - rateA) ** 2 + (rateB - b.low) ** 2);
  if (nA === 0 || nB === 0) return { rateA, rateB, difference, differenceLow, differenceHigh, z: 0, p: 1 };
  const pooled = (kA + kB) / (nA + nB);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / nA + 1 / nB));
  if (se === 0) return { rateA, rateB, difference, differenceLow, differenceHigh, z: 0, p: 1 };
  const z = difference / se;
  return { rateA, rateB, difference, differenceLow, differenceHigh, z, p: 2 * (1 - normalCdf(Math.abs(z))) };
}

/* ── The verdict ─────────────────────────────────────────────────────────── */

export interface ArmCounts {
  arm: Arm;
  exposed: number;
  converted: number;
  /** Exposed but not yet matured. */
  pending: number;
}

export type Verdict = "collecting" | "supported" | "harmful" | "inconclusive";

export interface Judgement {
  verdict: Verdict;
  arms: [Arm, Arm];
  test: ProportionTest;
  nA: number;
  nB: number;
  /** The threshold this look used. */
  threshold: number;
  daysRunning: number;
  /** One sentence a person can read on the Learn screen. */
  reason: string;
}

export function judge(input: {
  design: ExperimentDesign;
  direction: Direction;
  counts: ArmCounts[];
  startedAt: Date;
  now: Date;
  settings: Pick<LearningSettings, "minPerArm" | "maxDays" | "alpha" | "interimAlpha">;
}): Judgement {
  const arms = armsCompared(input.design);
  const of = (arm: Arm) => input.counts.find((c) => c.arm === arm) ?? { arm, exposed: 0, converted: 0, pending: 0 };
  const a = of(arms[0]);
  const b = of(arms[1]);
  const test = twoProportionTest(a.converted, a.exposed, b.converted, b.exposed);
  const daysRunning = Math.max(0, Math.floor((input.now.getTime() - input.startedAt.getTime()) / 86_400_000));
  const final = daysRunning >= input.settings.maxDays;
  const threshold = final ? input.settings.alpha : input.settings.interimAlpha;
  const base = { arms, test, nA: a.exposed, nB: b.exposed, threshold, daysRunning };
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const rates = `${pct(test.rateA)} (${a.converted} of ${a.exposed}) against ${pct(test.rateB)} (${b.converted} of ${b.exposed})`;

  if (a.exposed < input.settings.minPerArm || b.exposed < input.settings.minPerArm) {
    const need = `${input.settings.minPerArm} matured opportunities in each group; it has ${a.exposed} and ${b.exposed}`;
    return final
      ? { ...base, verdict: "inconclusive", reason: `Ran ${daysRunning} days without enough data: it needs ${need}.` }
      : { ...base, verdict: "collecting", reason: `Collecting: a verdict needs ${need}.` };
  }

  if (test.p < threshold) {
    const agrees = input.direction === "up" ? test.difference > 0 : test.difference < 0;
    return agrees
      ? { ...base, verdict: "supported", reason: `The data supports it: ${rates}, p = ${test.p.toFixed(4)}.` }
      : { ...base, verdict: "harmful", reason: `The data contradicts it: ${rates}, p = ${test.p.toFixed(4)}.` };
  }

  return final
    ? { ...base, verdict: "inconclusive", reason: `No clear difference after ${daysRunning} days: ${rates}, p = ${test.p.toFixed(3)}.` }
    : { ...base, verdict: "collecting", reason: `No clear difference yet: ${rates}.` };
}

/* ── Prioritising findings ───────────────────────────────────────────────── */

const CONFIDENCE_WEIGHT: Record<string, number> = { high: 1, medium: 0.6, low: 0.3 };
/** How directly approving a kind changes what the engine does. */
const KIND_WEIGHT: Record<string, number> = {
  scoring_adjustment: 1,
  source_performance: 0.8,
  icp_refinement: 0.8,
  style_guidance: 0.7,
  competitive_positioning: 0.5,
  product_demand: 0.4,
};

/**
 * Expected value of reviewing a finding first: how sure it is, how much it
 * rests on, how little contradicts it, and how directly it changes behaviour.
 * A finding with something to apply outranks one that is only to read.
 */
export function findingPriority(finding: {
  kind: string;
  confidence: string | null;
  supportingCount: number;
  contradictingCount: number;
  hasProposal: boolean;
}): number {
  const confidence = CONFIDENCE_WEIGHT[finding.confidence ?? ""] ?? 0.3;
  const support = Math.log2(1 + Math.max(0, finding.supportingCount));
  const total = Math.max(0, finding.supportingCount) + Math.max(0, finding.contradictingCount);
  const agreement = total > 0 ? Math.max(0, finding.supportingCount) / total : 0.5;
  const kind = KIND_WEIGHT[finding.kind] ?? 0.5;
  const actionable = finding.hasProposal ? 1 : 0.6;
  return Math.round(confidence * support * agreement * kind * actionable * 100) / 100;
}

/* ── What the next analysis is told ──────────────────────────────────────── */

export type ExperimentStatus =
  | "pending"
  | "running"
  | "supported"
  | "harmful"
  | "inconclusive"
  | "kept"
  | "reverted"
  | "cancelled";

/** One line of the ledger, as the analysis reads it. */
export interface LedgerEntry {
  kind: "experiment" | "rejected_finding";
  subject: string;
  hypothesis: string;
  status: ExperimentStatus | "rejected";
  /** The measured result in a sentence, when there is one. */
  evidence: string | null;
  decidedAt: string | null;
}

/** Lessons the analysis must not contradict without new evidence. */
export function ledgerGuidance(entries: LedgerEntry[]): string[] {
  const lines: string[] = [];
  for (const e of entries) {
    const evidence = e.evidence ? ` Evidence: ${e.evidence}` : "";
    if (e.status === "rejected") lines.push(`REJECTED by a person: "${e.subject}". Do not propose it again.`);
    else if (e.status === "reverted" || e.status === "harmful")
      lines.push(`FAILED and reverted: "${e.subject}" (${e.hypothesis}).${evidence} Do not propose it or a near copy again.`);
    else if (e.status === "kept" || e.status === "supported")
      lines.push(`VALIDATED: "${e.subject}" (${e.hypothesis}).${evidence} Build on it; do not re-propose it.`);
    else if (e.status === "inconclusive")
      lines.push(`INCONCLUSIVE: "${e.subject}" (${e.hypothesis}).${evidence} Propose it again only with clearly more support.`);
    else if (e.status === "running" || e.status === "pending")
      lines.push(`UNDER TEST now: "${e.subject}". Do not propose it or anything overlapping it until it has a verdict.`);
  }
  return lines;
}
