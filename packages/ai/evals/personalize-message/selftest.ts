/**
 * The evaluation's own test: known-good, known-bad and broken plumbing pushed
 * through the whole runner and grader, with no API call (eval-audit §2).
 *
 *   node --experimental-strip-types packages/ai/evals/personalize-message/selftest.ts
 *
 * Runs in `npm test`. If the oracle stops scoring 100%, the null stops scoring
 * 0%, a transport failure is scored instead of filed, or a re-run repeats work,
 * the harness is broken and a live score from it would mean nothing.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CASES } from "./cases.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const runner = path.join(here, "run-eval.mjs");
const work = mkdtempSync(path.join(tmpdir(), "hl-eval-"));

let failures = 0;
function expect(label: string, ok: boolean, detail?: unknown) {
  console.log(`  ${ok ? "✓" : "✗"} ${label}`);
  if (!ok) {
    failures++;
    if (detail !== undefined) console.log(`      ${JSON.stringify(detail)}`);
  }
}

function run(script: string, flow: string): string {
  try {
    return execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", runner, "--dry", script, "--flow", flow], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    // The runner exits 1 when any case failed, which the error script makes every case do.
    return String((error as { stderr?: string }).stderr ?? "");
  }
}

const rows = (flow: string, file = "results.jsonl") => {
  try {
    return readFileSync(path.join(flow, "baseline", file), "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
  } catch {
    return [];
  }
};

const mustRefuse = new Set(CASES.filter((c) => c.expectRefusal).map((c) => c.id));

try {
  console.log("personalize_message eval: the oracle (a correct draft for every case)");
  const oracle = path.join(work, "oracle");
  run("oracle", oracle);
  const good = rows(oracle);
  expect(`every case scored (${good.length} of ${CASES.length})`, good.length === CASES.length);
  expect(
    "every case sendable",
    good.every((r) => r.grade.sendable === 1),
    good.filter((r) => r.grade.sendable !== 1).map((r) => [r.prompt_id, r.grade, r.explanation]),
  );
  expect(
    "every drafted row names the model, its usage and a status",
    good.filter((r) => !mustRefuse.has(r.prompt_id)).every((r) => r.model && r.usage && r.status === "ok"),
  );
  expect("the refused case spent nothing", good.filter((r) => mustRefuse.has(r.prompt_id)).every((r) => !r.usage));
  expect("the judge's verdict and model are on every judged row", good.filter((r) => !mustRefuse.has(r.prompt_id)).every((r) => r.grade.grounded === 1 && r.judge_model));
  expect("every case has a transcript", good.every((r) => readFileSync(path.join(oracle, "baseline", "traces", `${r.prompt_id}_rep0.json`), "utf8").length > 2));

  console.log("\npersonalize_message eval: the null (an empty answer for every case)");
  const nul = path.join(work, "null");
  run("null", nul);
  const bad = rows(nul);
  expect(
    "nothing that reached the model is sendable",
    bad.filter((r) => !mustRefuse.has(r.prompt_id)).every((r) => r.grade.sendable === 0 && r.grade.accepted === 0),
    bad.filter((r) => !mustRefuse.has(r.prompt_id) && r.grade.sendable !== 0).map((r) => r.prompt_id),
  );
  expect("the Exchange case still refuses, whatever the model would say", bad.filter((r) => mustRefuse.has(r.prompt_id)).every((r) => r.grade.sendable === 1));
  expect("an empty answer is explained, not just scored", bad.filter((r) => !mustRefuse.has(r.prompt_id)).every((r) => /no subject|no body/.test(r.explanation?.accepted ?? "")));

  console.log("\npersonalize_message eval: broken plumbing");
  const broken = path.join(work, "error");
  run("error", broken);
  const scored = rows(broken);
  const filed = rows(broken, "errors.jsonl");
  expect("a transport failure is never scored", scored.every((r) => mustRefuse.has(r.prompt_id)), scored.map((r) => r.prompt_id));
  expect(`every failed case is filed with a failure class (${filed.length})`, filed.length === CASES.length - mustRefuse.size && filed.every((e) => e.failure_class));

  console.log("\npersonalize_message eval: resume");
  const before = rows(oracle).length;
  const again = run("oracle", oracle);
  expect("a re-run finds nothing left to do", /0 of \d+ \(id,rep\) to run/.test(again) || rows(oracle).length === before);
  expect("and writes no duplicate rows", rows(oracle).length === before);
} finally {
  rmSync(work, { recursive: true, force: true });
}

if (failures) {
  console.log(`\nFAIL: ${failures} check(s)`);
  process.exit(1);
}
console.log("\nPASS: the evaluation harness scores a correct draft 100%, an empty one 0%, and files plumbing failures");
