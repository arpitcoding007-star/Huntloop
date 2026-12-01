/**
 * The learning loop's statistics (`src/experiments.ts`), without a database.
 *
 * What these protect is the part of the loop that can be wrong silently: a
 * verdict computed from the wrong arms, a threshold that lets daily peeking
 * call noise "significant", an assignment that moves a company between arms
 * on a rescore. Each would keep producing plausible-looking verdicts.
 *
 *   npm run test:experiments --workspace @huntloop/db
 */
import {
  LEARNING_DEFAULTS,
  armFor,
  armsCompared,
  bucket,
  findingPriority,
  judge,
  ledgerGuidance,
  normalCdf,
  parseLearningSettings,
  predictionFor,
  twoProportionTest,
  wilson,
  type ArmCounts,
} from "../src/experiments.ts";
import { applyRules, type ScoringRule } from "../src/rules.ts";

let checks = 0;
let failures = 0;
const check = (name: string, pass: boolean, detail: unknown = "") => {
  checks++;
  if (pass) console.log(`  ✓ ${name}`);
  else {
    failures++;
    console.error(`  ✗ ${name}\n      ${JSON.stringify(detail)}`);
  }
};
const near = (a: number, b: number, tolerance = 1e-3) => Math.abs(a - b) <= tolerance;

console.log("\nAssignment");
{
  const exp = "6f1c2a3b-0000-4000-8000-000000000001";
  check("a bucket is stable for the same pair", bucket(exp, "company-1") === bucket(exp, "company-1"));
  check("and within 0–99", Array.from({ length: 500 }, (_, i) => bucket(exp, `c${i}`)).every((b) => b >= 0 && b < 100));
  const controls = Array.from({ length: 10_000 }, (_, i) => armFor(exp, `company-${i}`, 20)).filter((a) => a === "control").length;
  check("a 20% holdout holds back about 20% of units", controls > 1_800 && controls < 2_200, controls);
  const other = "6f1c2a3b-0000-4000-8000-000000000002";
  const same = Array.from({ length: 2_000 }, (_, i) => armFor(exp, `c${i}`, 50) === armFor(other, `c${i}`, 50)).filter(Boolean).length;
  check("two experiments assign independently (no unit is always control)", same > 850 && same < 1_150, same);
}

console.log("\nStatistics");
{
  check("the normal CDF is right at 0, 1.96 and -1.96", near(normalCdf(0), 0.5) && near(normalCdf(1.96), 0.975) && near(normalCdf(-1.96), 0.025));
  const w = wilson(10, 100);
  check("Wilson 10/100 is about 5.5%–17.4%", near(w.low, 0.0552, 2e-3) && near(w.high, 0.1744, 2e-3), w);
  check("Wilson with no data is the whole range", JSON.stringify(wilson(0, 0)) === JSON.stringify({ low: 0, high: 1 }));
  const t = twoProportionTest(30, 100, 15, 100);
  check("30/100 against 15/100 is significant at 5%", t.p < 0.05 && t.p > 0.005, t);
  check("and its difference interval excludes zero", t.differenceLow > 0 && t.differenceHigh > t.difference, t);
  const tie = twoProportionTest(10, 100, 10, 100);
  check("equal rates give p = 1", near(tie.p, 1), tie);
  check("an empty arm gives p = 1, not a division by zero", twoProportionTest(0, 0, 5, 10).p === 1);
}

console.log("\nPredictions");
{
  const boost = predictionFor({ type: "scoring_rule", rule: { name: "Fintech", effect: "adjust", weight: 10 } });
  const penalty = predictionFor({ type: "scoring_rule", rule: { name: "Tiny", effect: "adjust", weight: -10 } });
  const veto = predictionFor({ type: "scoring_rule", rule: { name: "Agencies", effect: "veto", weight: null } });
  const floor = predictionFor({ type: "scoring_rule", rule: { name: "Raised", effect: "floor", weight: null } });
  check("a boost predicts the segment converts better", boost.direction === "up" && boost.design === "segment");
  check("a penalty and a veto predict worse", penalty.direction === "down" && veto.direction === "down");
  check("a floor predicts better", floor.direction === "up");
  const note = predictionFor({ type: "memory", content: "Keep it under 90 words." });
  check("a writing note is an A/B test on replies", note.design === "ab" && note.metric === "reply" && note.direction === "up");
  check("a segment compares the held-out segment with the rest, never treatment with control", JSON.stringify(armsCompared("segment")) === JSON.stringify(["control", "baseline"]));
  check("an A/B compares treatment with control", JSON.stringify(armsCompared("ab")) === JSON.stringify(["treatment", "control"]));
}

console.log("\nVerdicts");
{
  const start = new Date("2026-01-01T00:00:00Z");
  const day = (n: number) => new Date(start.getTime() + n * 86_400_000);
  const s = { ...LEARNING_DEFAULTS };
  const counts = (a: [number, number], b: [number, number]): ArmCounts[] => [
    { arm: "control", exposed: a[0], converted: a[1], pending: 0 },
    { arm: "baseline", exposed: b[0], converted: b[1], pending: 0 },
  ];
  const v = (c: ArmCounts[], n: number, direction: "up" | "down" = "up") =>
    judge({ design: "segment", direction, counts: c, startedAt: start, now: day(n), settings: s });

  check("too few units: still collecting", v(counts([10, 5], [10, 1]), 30).verdict === "collecting");
  check("too few units at the deadline: inconclusive, saying why", (() => {
    const j = v(counts([10, 5], [10, 1]), 130);
    return j.verdict === "inconclusive" && /enough data/.test(j.reason);
  })());
  check("a clear win in the predicted direction is supported", v(counts([200, 60], [200, 20]), 60).verdict === "supported");
  check("the same difference against the prediction is harmful", v(counts([200, 60], [200, 20]), 60, "down").verdict === "harmful");
  // p ≈ 0.03: significant at 5%, not at the 1% interim threshold.
  const borderline = counts([150, 30], [150, 16]);
  check("a borderline result is not called early (interim threshold)", v(borderline, 60).verdict === "collecting", v(borderline, 60));
  check("but counts at the final look", v(borderline, 121).verdict === "supported", v(borderline, 121));
  check("no difference at the deadline is inconclusive", v(counts([200, 20], [200, 21]), 121).verdict === "inconclusive");
  check("a verdict cites the rates", /10\.0%/.test(v(counts([200, 20], [200, 21]), 121).reason));
}

console.log("\nSettings");
{
  check("defaults when nothing is set", JSON.stringify(parseLearningSettings({})) === JSON.stringify(LEARNING_DEFAULTS));
  const p = parseLearningSettings({ learning: { holdoutPct: 90, minPerArm: 1, autoRevert: false, maxConcurrent: "4" } });
  check("values are clamped to what the table accepts", p.holdoutPct === 50 && p.minPerArm === 5);
  check("a boolean is read, a string number is ignored", p.autoRevert === false && p.maxConcurrent === LEARNING_DEFAULTS.maxConcurrent);
  const q = parseLearningSettings({ learning: { observationDays: 100, maxDays: 30, interimAlpha: 0.5 } });
  check("a deadline shorter than the observation window is lengthened", q.maxDays > q.observationDays, q);
  check("the interim threshold is never looser than the final one", q.interimAlpha <= q.alpha, q);
}

console.log("\nPrioritising findings");
{
  const base = { kind: "scoring_adjustment", confidence: "high", supportingCount: 30, contradictingCount: 2, hasProposal: true };
  check("more support ranks higher", findingPriority(base) > findingPriority({ ...base, supportingCount: 4 }));
  check("contradiction ranks lower", findingPriority(base) > findingPriority({ ...base, contradictingCount: 30 }));
  check("low confidence ranks lower", findingPriority(base) > findingPriority({ ...base, confidence: "low" }));
  check("something to apply outranks something to read", findingPriority(base) > findingPriority({ ...base, hasProposal: false }));
  check("no support is zero", findingPriority({ ...base, supportingCount: 0 }) === 0);
}

console.log("\nThe ledger the next analysis reads");
{
  const lines = ledgerGuidance([
    { kind: "rejected_finding", subject: "Penalise agencies", hypothesis: "", status: "rejected", evidence: null, decidedAt: null },
    { kind: "experiment", subject: "Boost fintech", hypothesis: "h", status: "reverted", evidence: "4% vs 9%", decidedAt: null },
    { kind: "experiment", subject: "Short emails", hypothesis: "h", status: "kept", evidence: "12% vs 8%", decidedAt: null },
    { kind: "experiment", subject: "Raised recently", hypothesis: "h", status: "inconclusive", evidence: null, decidedAt: null },
    { kind: "experiment", subject: "EU only", hypothesis: "h", status: "running", evidence: null, decidedAt: null },
  ]);
  check("a rejection is never proposed again", /REJECTED.*Do not propose it again/.test(lines[0]!));
  check("a failure is named with its evidence", /FAILED.*4% vs 9%/.test(lines[1]!));
  check("a validated change is built on", /VALIDATED.*Build on it/.test(lines[2]!));
  check("an inconclusive one needs more support", /INCONCLUSIVE.*more support/.test(lines[3]!));
  check("a running one is not overlapped", /UNDER TEST/.test(lines[4]!));
}

console.log("\nRules under test");
{
  const rule = (id: string, experiment: ScoringRule["experiment"]): ScoringRule => ({
    id,
    name: `Rule ${id}`,
    expression: { field: "company.industry", op: "equals", value: "fintech" },
    effect: "adjust",
    weight: 10,
    floorPriority: null,
    intent: null,
    rationale: null,
    basis: null,
    origin: "learned",
    isActive: true,
    experiment,
  });
  const exp = { id: "6f1c2a3b-0000-4000-8000-0000000000aa", holdoutPct: 50 };
  const facts = { "company.industry": "fintech" } as never;
  const verdict = { score: 50, priority: "watch" as const };
  let held = "";
  let applied = "";
  for (let i = 0; i < 200 && (!held || !applied); i++) {
    const unit = `company-${i}`;
    if (armFor(exp.id, unit, exp.holdoutPct) === "control") held ||= unit;
    else applied ||= unit;
  }
  const control = applyRules([rule("r1", exp)], facts, verdict, held);
  const treatment = applyRules([rule("r1", exp)], facts, verdict, applied);
  check("a held-out company is scored without the rule", control.score === 50 && control.trace[0]?.heldOut === true, control);
  check("and the trace still names the rule and its experiment", control.trace[0]?.experimentId === exp.id);
  check("a treated company gets the rule", treatment.score === 60 && !treatment.trace[0]?.heldOut, treatment);
  check("a preview with no unit holds nothing back", applyRules([rule("r1", exp)], facts, verdict).score === 60);
  check("a rule with no experiment is never held back", applyRules([rule("r2", null)], facts, verdict, held).score === 60);
}

console.log(failures ? `\nFAIL — ${failures} of ${checks}` : `\nPASS — ${checks}/${checks} checks passed`);
process.exit(failures ? 1 : 0);
