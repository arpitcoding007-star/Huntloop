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
  /** Revert a change that raises bounces, unsubscribes or complaints (0082). */
  guardrails: boolean;
  /** Test the habits Huntloop learns from each person's edits (0082). */
  testHabits: boolean;
  /** Check whether scores still predict replies, and say when not (0082). */
  driftAlerts: boolean;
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
  guardrails: true,
  testHabits: true,
  driftAlerts: true,
});

type Switch = "autoRevert" | "guardrails" | "testHabits" | "driftAlerts";
const SWITCHES: readonly Switch[] = ["autoRevert", "guardrails", "testHabits", "driftAlerts"];

const BOUNDS: Record<keyof Omit<LearningSettings, Switch>, [number, number]> = {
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
  for (const key of SWITCHES) {
    if (typeof source[key] === "boolean") out[key] = source[key] as boolean;
  }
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
  subject:
    | { type: "scoring_rule"; rule: RuleShape }
    | { type: "memory"; content: string }
    | { type: "habit"; content: string },
): { design: ExperimentDesign; metric: ExperimentMetric; direction: Direction; hypothesis: string } {
  if (subject.type === "habit") {
    const habit = subject.content.length > 200 ? `${subject.content.slice(0, 197)}...` : subject.content;
    return {
      design: "ab",
      metric: "reply",
      direction: "up",
      hypothesis: `Drafts that follow the learned habit "${habit}" get a higher reply rate than drafts that do not, across everyone it was learned for.`,
    };
  }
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

/* ── Guardrails (0082) ───────────────────────────────────────────────────── */

/** Per arm: contacted opportunities, and those with a bounce, unsubscribe or complaint. */
export interface GuardrailCounts {
  arm: Arm;
  contacted: number;
  incidents: number;
  bounced: number;
  unsubscribed: number;
  complained: number;
}

export interface GuardrailJudgement {
  /** True when the change clearly raises incidents. Overrides any primary verdict. */
  breached: boolean;
  /** Treatment's incident rate, then control's. */
  test: ProportionTest;
  nTreatment: number;
  nControl: number;
  threshold: number;
  reason: string;
}

/** Below this many incidents with the change, nothing is called a breach. */
export const MIN_GUARDRAIL_INCIDENTS = 3;

/**
 * Does the change raise bounces, unsubscribes or spam complaints?
 *
 * Always treatment against control, for both designs: the question is what the
 * change itself does to the people it touches, not how a segment differs from
 * the rest. One-sided by intent (only a rise is a breach; a fall is welcome),
 * and judged at the same threshold as the primary metric on the same day, so
 * repeated daily looks are as conservative here as there.
 */
export function judgeGuardrail(input: {
  counts: GuardrailCounts[];
  startedAt: Date;
  now: Date;
  settings: Pick<LearningSettings, "minPerArm" | "maxDays" | "alpha" | "interimAlpha">;
}): GuardrailJudgement {
  const of = (arm: Arm) =>
    input.counts.find((c) => c.arm === arm) ?? { arm, contacted: 0, incidents: 0, bounced: 0, unsubscribed: 0, complained: 0 };
  const t = of("treatment");
  const c = of("control");
  const test = twoProportionTest(t.incidents, t.contacted, c.incidents, c.contacted);
  const daysRunning = Math.max(0, Math.floor((input.now.getTime() - input.startedAt.getTime()) / 86_400_000));
  const threshold = daysRunning >= input.settings.maxDays ? input.settings.alpha : input.settings.interimAlpha;
  const base = { test, nTreatment: t.contacted, nControl: c.contacted, threshold };
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const rates = `${pct(test.rateA)} (${t.incidents} of ${t.contacted}) with the change against ${pct(test.rateB)} (${c.incidents} of ${c.contacted}) without`;

  if (t.contacted < input.settings.minPerArm || c.contacted < input.settings.minPerArm) {
    return { ...base, breached: false, reason: `Bounces, unsubscribes and complaints: not enough contacted yet to compare (${t.contacted} and ${c.contacted}).` };
  }
  /* A one-sided reading of the two-sided test: a rise at half the p-value. */
  const breached = test.difference > 0 && t.incidents >= MIN_GUARDRAIL_INCIDENTS && test.p / 2 < threshold;
  return breached
    ? { ...base, breached, reason: `It raises bounces, unsubscribes or spam complaints: ${rates}, p = ${(test.p / 2).toFixed(4)}.` }
    : { ...base, breached, reason: `Bounces, unsubscribes and complaints: ${rates}. No clear rise.` };
}

/* ── Score drift (0082) ──────────────────────────────────────────────────── */

/** One score value and how many opportunities scored it, and converted. */
export interface ScoreBin {
  score: number;
  total: number;
  converted: number;
}

export interface Auc {
  /** Chance that a converter outscored a non-converter (ties count half). */
  auc: number;
  positives: number;
  negatives: number;
  /** Hanley–McNeil standard error. */
  se: number;
}

/**
 * Area under the ROC curve from a score histogram: how well scores rank the
 * opportunities that converted above the ones that did not. 0.5 is a coin
 * toss; 1 is perfect. Exact for integer scores, ties included.
 */
export function aucFromBins(bins: ScoreBin[]): Auc {
  const sorted = [...bins].filter((b) => b.total > 0).sort((a, b) => a.score - b.score);
  const positives = sorted.reduce((n, b) => n + Math.min(b.converted, b.total), 0);
  const negatives = sorted.reduce((n, b) => n + b.total - Math.min(b.converted, b.total), 0);
  if (positives === 0 || negatives === 0) return { auc: 0.5, positives, negatives, se: 0.5 };
  let negativesBelow = 0;
  let wins = 0;
  for (const b of sorted) {
    const pos = Math.min(b.converted, b.total);
    const neg = b.total - pos;
    wins += pos * (negativesBelow + neg / 2);
    negativesBelow += neg;
  }
  const auc = wins / (positives * negatives);
  const q1 = auc / (2 - auc);
  const q2 = (2 * auc * auc) / (1 + auc);
  const variance =
    (auc * (1 - auc) + (positives - 1) * (q1 - auc * auc) + (negatives - 1) * (q2 - auc * auc)) / (positives * negatives);
  return { auc, positives, negatives, se: Math.sqrt(Math.max(variance, 0)) };
}

export type DriftStatus = "healthy" | "insufficient" | "drifted" | "inverted" | "miscalibrated";

/** Converters and non-converters each window needs before it is read. */
export const MIN_DRIFT_CLASS = 10;
/** The smallest fall in AUC worth telling anyone about. */
export const MIN_DRIFT_DROP = 0.05;
/** A score at or above this counts as "high" for the level check. */
export const HIGH_SCORE = 70;
/** The smallest change in the share scored high worth calling a shift. */
export const MIN_LEVEL_SHIFT = 0.1;
/** Opportunities each compared group needs in both windows. */
export const MIN_LEVEL_GROUP = 20;

/** How scores sit as a whole: what share is high, and how each side converts. */
export interface ScoreLevel {
  highShare: number;
  high: { total: number; converted: number };
  low: { total: number; converted: number };
}

export function scoreLevel(bins: ScoreBin[]): ScoreLevel {
  const high = { total: 0, converted: 0 };
  const low = { total: 0, converted: 0 };
  for (const b of bins) {
    const side = b.score >= HIGH_SCORE ? high : low;
    side.total += b.total;
    side.converted += Math.min(b.converted, b.total);
  }
  const all = high.total + low.total;
  return { highShare: all ? high.total / all : 0, high, low };
}

/**
 * Has the level moved while the ranking held? Two shapes, each needing both
 * halves, because either half alone is normal:
 *
 *   inflated  more opportunities are scored high than before, and high
 *             scores convert clearly less often than they did;
 *   deflated  fewer are scored high, and the ones scored below high convert
 *             clearly more often than they did.
 *
 * A better market raises the share scored high and their conversion with it;
 * that is not a miscalibration, and this does not call it one.
 */
export function judgeLevel(
  recent: ScoreBin[],
  baseline: ScoreBin[],
  alpha = 0.05,
): { shifted: "inflated" | "deflated" | null; recent: ScoreLevel; baseline: ScoreLevel; p: number | null; reason: string | null } {
  const r = scoreLevel(recent);
  const b = scoreLevel(baseline);
  const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
  const rate = (g: { total: number; converted: number }) => (g.total ? g.converted / g.total : 0);
  const shift = r.highShare - b.highShare;
  const share = `${pct(r.highShare)} of opportunities are now scored ${HIGH_SCORE} or more, against ${pct(b.highShare)} before`;
  if (shift >= MIN_LEVEL_SHIFT && r.high.total >= MIN_LEVEL_GROUP && b.high.total >= MIN_LEVEL_GROUP) {
    const t = twoProportionTest(b.high.converted, b.high.total, r.high.converted, r.high.total);
    const p = t.difference > 0 ? t.p / 2 : 1;
    if (p < alpha) {
      return {
        shifted: "inflated",
        recent: r,
        baseline: b,
        p,
        reason: `Scores run higher without more replies: ${share}, and those convert ${pct(rate(r.high))} of the time against ${pct(rate(b.high))} before.`,
      };
    }
  }
  if (-shift >= MIN_LEVEL_SHIFT && r.low.total >= MIN_LEVEL_GROUP && b.low.total >= MIN_LEVEL_GROUP) {
    const t = twoProportionTest(r.low.converted, r.low.total, b.low.converted, b.low.total);
    const p = t.difference > 0 ? t.p / 2 : 1;
    if (p < alpha) {
      return {
        shifted: "deflated",
        recent: r,
        baseline: b,
        p,
        reason: `Scores run lower than the replies justify: ${share}, and those scored below ${HIGH_SCORE} convert ${pct(rate(r.low))} of the time against ${pct(rate(b.low))} before.`,
      };
    }
  }
  return { shifted: null, recent: r, baseline: b, p: null, reason: null };
}

export interface DriftJudgement {
  status: DriftStatus;
  recent: Auc;
  baseline: Auc;
  /** One-sided p for "recent ranks worse than baseline"; null when not tested. */
  p: number | null;
  reason: string;
}

/**
 * Have scores stopped predicting replies?
 *
 *   inverted  recent ranking is clearly worse than chance: higher scores
 *             convert less. Needs no baseline.
 *   drifted   recent ranking is clearly worse than the baseline window's, by
 *             at least `MIN_DRIFT_DROP`.
 *   miscalibrated  the ranking holds, but scores moved up or down as a
 *             whole and replies did not follow (`judgeLevel`).
 *   healthy   none of these, with enough data to say so.
 *   insufficient  too few converters or non-converters in the recent window.
 */
export function judgeDrift(input: { recent: ScoreBin[]; baseline: ScoreBin[]; alpha?: number }): DriftJudgement {
  const alpha = input.alpha ?? 0.05;
  const recent = aucFromBins(input.recent);
  const baseline = aucFromBins(input.baseline);
  const enough = (a: Auc) => a.positives >= MIN_DRIFT_CLASS && a.negatives >= MIN_DRIFT_CLASS;
  const show = (a: Auc) => `${a.auc.toFixed(2)} (${a.positives} replied, ${a.negatives} did not)`;

  if (!enough(recent)) {
    return {
      status: "insufficient",
      recent,
      baseline,
      p: null,
      reason: `Not enough matured outcomes to check yet: it needs ${MIN_DRIFT_CLASS} opportunities that reached a positive reply and ${MIN_DRIFT_CLASS} that did not; it has ${recent.positives} and ${recent.negatives}.`,
    };
  }

  const pInverted = normalCdf((recent.auc - 0.5) / Math.max(recent.se, 1e-9));
  if (recent.auc < 0.5 && pInverted < alpha) {
    return {
      status: "inverted",
      recent,
      baseline,
      p: pInverted,
      reason: `Higher scores now convert less often than lower ones: ranking quality ${show(recent)}, where 0.50 is a coin toss.`,
    };
  }

  if (enough(baseline)) {
    const drop = baseline.auc - recent.auc;
    const p = 1 - normalCdf(drop / Math.max(Math.sqrt(recent.se ** 2 + baseline.se ** 2), 1e-9));
    if (drop >= MIN_DRIFT_DROP && p < alpha) {
      return {
        status: "drifted",
        recent,
        baseline,
        p,
        reason: `Scores rank replies less well than they did: ${show(recent)} recently against ${show(baseline)} before.`,
      };
    }
    const level = judgeLevel(input.recent, input.baseline, alpha);
    if (level.shifted) {
      return { status: "miscalibrated", recent, baseline, p: level.p, reason: `${level.reason} Ranking itself holds at ${show(recent)}.` };
    }
    return {
      status: "healthy",
      recent,
      baseline,
      p,
      reason: `Scores still rank replies about as well as before: ${show(recent)} recently against ${show(baseline)} before.`,
    };
  }

  return {
    status: "healthy",
    recent,
    baseline,
    p: null,
    reason: `Scores rank replies at ${show(recent)}. There is not yet an earlier period to compare with.`,
  };
}

/** What the next analysis is told about score drift, when there is any. */
export function driftGuidance(check: { status: DriftStatus; reason: string } | null): string[] {
  if (!check || !["drifted", "inverted", "miscalibrated"].includes(check.status)) return [];
  return [
    `SCORE DRIFT: ${check.reason} Look for what changed (a new source, a shifted segment, an outdated profile) and propose findings that address it.`,
  ];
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
