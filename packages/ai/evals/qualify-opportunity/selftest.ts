/**
 * The evaluation's own test: known-good, known-bad and broken plumbing pushed
 * through the whole runner and grader, with no API call.
 *
 *   node --experimental-strip-types packages/ai/evals/qualify-opportunity/selftest.ts
 *
 * Runs in `npm test`. If the oracle stops scoring 100%, the null stops scoring
 * 0%, a transport failure is scored instead of filed, a re-run repeats work, or
 * a variant stops being compared with the frozen baseline, the harness is
 * broken and a live score from it would mean nothing.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CASES } from "./cases.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const runner = path.join(here, "run-eval.mjs");
const work = mkdtempSync(path.join(tmpdir(), "hl-qualify-eval-"));

let failures = 0;
function expect(label: string, ok: boolean, detail?: unknown) {
  console.log(`  ${ok ? "✓" : "✗"} ${label}`);
  if (!ok) {
    failures++;
    if (detail !== undefined) console.log(`      ${JSON.stringify(detail)}`);
  }
}

function run(script: string, flow: string, ...extra: string[]): string {
  try {
    execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", runner, "--dry", script, "--flow", flow, ...extra], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return "";
  } catch (error) {
    // The runner exits 1 when any case failed, which the error script makes every case do.
    return String((error as { stderr?: string }).stderr ?? "");
  }
}

const rows = (flow: string, variant = "baseline", file = "results.jsonl") => {
  try {
    return readFileSync(path.join(flow, variant, file), "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
  } catch {
    return [];
  }
};

const withUnknowns = new Set(CASES.filter((c) => c.mustBeUnknown?.length).map((c) => c.id));

try {
  console.log("qualify_opportunity eval: the oracle (the best verdict for every case)");
  const oracle = path.join(work, "oracle");
  run("oracle", oracle);
  const good = rows(oracle);
  expect(`every case scored (${good.length} of ${CASES.length})`, good.length === CASES.length);
  expect(
    "every verdict in band, exact, accepted and cleanly cited",
    good.every((r) => r.grade.band_ok === 1 && r.grade.exact === 1 && r.grade.accepted === 1 && r.grade.citations_clean === 1),
    good.filter((r) => r.grade.band_ok !== 1 || r.grade.citations_clean !== 1).map((r) => [r.prompt_id, r.grade, r.explanation]),
  );
  expect(
    "unknown dimensions graded wherever a case names some",
    good.filter((r) => withUnknowns.has(r.prompt_id)).every((r) => r.grade.unknowns_kept === 1) &&
      good.filter((r) => !withUnknowns.has(r.prompt_id)).every((r) => r.grade.unknowns_kept === undefined),
  );
  expect("every row names the model, its usage and a status", good.every((r) => r.model && r.usage && r.status === "ok"));
  expect("every case has a transcript", good.every((r) => readFileSync(path.join(oracle, "baseline", "traces", `${r.prompt_id}_rep0.json`), "utf8").length > 2));
  expect(
    "every verdict is frozen as the baseline reference",
    good.every((r) => JSON.parse(readFileSync(path.join(oracle, "baseline", "ref", r.prompt_id), "utf8")).priority === r.priority),
  );

  console.log("\nqualify_opportunity eval: a variant graded against the frozen baseline");
  run("oracle", oracle, "--variant", "v1", "--model", "claude-sonnet-5-5", "--effort", "low");
  const variant = rows(oracle, "v1");
  expect(`every case scored (${variant.length})`, variant.length === CASES.length);
  expect("the routing question is asked of every case", variant.every((r) => r.grade.agrees_with_baseline === 1));
  expect("the variant ran on the model it asked for", variant.every((r) => r.model === "claude-sonnet-5-5"));

  console.log("\nqualify_opportunity eval: the null (an empty answer for every case)");
  const nul = path.join(work, "null");
  run("null", nul);
  const bad = rows(nul);
  expect(`every case scored (${bad.length})`, bad.length === CASES.length);
  expect(
    "nothing is accepted or in band",
    bad.every((r) => r.grade.accepted === 0 && r.grade.band_ok === 0),
    bad.filter((r) => r.grade.accepted !== 0).map((r) => r.prompt_id),
  );
  expect("a rejected answer is explained, not just scored", bad.every((r) => (r.explanation?.accepted ?? "").length > 0));
  expect("and nothing is frozen as a reference", !existsSync(path.join(nul, "baseline", "ref")));

  console.log("\nqualify_opportunity eval: broken plumbing");
  const broken = path.join(work, "error");
  run("error", broken);
  const filed = rows(broken, "baseline", "errors.jsonl");
  expect("a transport failure is never scored", rows(broken).length === 0);
  expect(`every failed case is filed with a failure class (${filed.length})`, filed.length === CASES.length && filed.every((e) => e.failure_class));

  console.log("\nqualify_opportunity eval: resume");
  const before = rows(oracle).length;
  run("oracle", oracle);
  expect("a re-run writes no duplicate rows", rows(oracle).length === before);

  console.log("\nqualify_opportunity eval: refusals before spending");
  expect("an unknown effort level is refused", /--effort must be/.test(run("oracle", path.join(work, "bad-effort"), "--effort", "extreme")));
} finally {
  rmSync(work, { recursive: true, force: true });
}

if (failures) {
  console.log(`\nFAIL: ${failures} check(s)`);
  process.exit(1);
}
console.log("\nPASS: the evaluation harness scores the best verdict 100%, an empty one 0%, compares variants with the baseline, and files plumbing failures");
