/**
 * The Batch API path (plan P1-5), against a stand-in API. No network.
 * Runs in `npm test`.
 *
 *   node --experimental-strip-types packages/ai/scripts/verify-batch.ts
 */
import type Anthropic from "@anthropic-ai/sdk";
import { BATCH_DISCOUNT, collectBatch, prepareBatched, settleBatched, submitBatch, type BatchApi, type BatchResultLike } from "../src/batch.ts";
import { estimateCostCents, ROUTES } from "../src/models.ts";
import type { RunRecorder } from "../src/runs.ts";
import { classifyIntake, type ClassifyIntakeInput } from "../src/tasks/intake-classify.ts";

let failures = 0;
let count = 0;
async function check(label: string, ok: boolean | Promise<boolean>, detail?: unknown) {
  count++;
  if (!(await ok)) {
    failures++;
    console.log(`  ✗ ${label}${detail === undefined ? "" : `\n      ${JSON.stringify(detail)}`}`);
  }
}
async function throws(fn: () => Promise<unknown>, pattern: RegExp): Promise<boolean> {
  try {
    await fn();
    return false;
  } catch (e) {
    return pattern.test(e instanceof Error ? e.message : String(e));
  }
}

const runs: { id: string; status: string; costCents?: number; error?: string }[] = [];
const recorder: RunRecorder = {
  async started() {
    const id = `00000000-0000-4000-8000-00000000000${runs.length}`;
    runs.push({ id, status: "started" });
    return id;
  },
  async succeeded(runId, finish) {
    Object.assign(runs.find((r) => r.id === runId)!, { status: "succeeded", costCents: finish.costCents });
  },
  async failed(runId, error, _latency, spent) {
    Object.assign(runs.find((r) => r.id === runId)!, { status: "failed", error, costCents: spent?.costCents });
  },
};

const usage = { input_tokens: 1000, output_tokens: 200, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
const message = (json: unknown, stop: string = "end_turn") =>
  ({ model: ROUTES.intake_classify.model, stop_reason: stop, usage, content: [{ type: "text", text: JSON.stringify(json) }] }) as unknown as Anthropic.Beta.BetaMessage;

function fakeApi(results: Record<string, BatchResultLike>, status: "in_progress" | "ended" = "ended") {
  const sent: { custom_id: string; params: Record<string, unknown> }[][] = [];
  const api: BatchApi = {
    async create(requests) {
      sent.push(requests as never);
      return { id: "msgbatch_test" };
    },
    async status() {
      return status;
    },
    async *results() {
      for (const [custom_id, result] of Object.entries(results)) yield { custom_id, result };
    },
  };
  return { api, sent };
}

const input: ClassifyIntakeInput = { text: "We need 40 GPUs", categories: [{ id: "c1", path: "Electronics > GPUs" }] };
const answer = { direction: "buy", categoryId: "c1", confidence: "high", summary: "We need 40 GPUs" };

console.log("batch: submitting");
{
  const a = await prepareBatched(classifyIntake, input, { orgId: "org", recorder, fallbackId: "x1" });
  const b = await prepareBatched(classifyIntake, input, { orgId: "org", recorder, fallbackId: "x2" });
  await check("each run is recorded as started before submission", runs.length === 2 && runs.every((r) => r.status === "started"));
  await check("the custom id is the run id, path-safe", a.customId === runs[0]!.id.replace(/-/g, "") || a.customId === runs[0]!.id, a.customId);
  const { api, sent } = fakeApi({});
  const id = await submitBatch(api, [a, b].map((p) => ({ customId: p.customId, request: p.request })));
  await check("returns the batch id", id === "msgbatch_test");
  const params = sent[0]![0]!.params;
  await check("sends the same request the streaming client would: model, cached system, schema", params.model === ROUTES.intake_classify.model && Array.isArray(params.system) && Boolean((params.output_config as Record<string, unknown>)?.format));
  await check("refuses a request that fetches", throws(() => submitBatch(api, [{ customId: "f", request: { ...a.request, fetchDomains: ["x.example"] } }]), /cannot be batched/));
  await check("refuses a duplicate custom id", throws(() => submitBatch(api, [{ customId: "d", request: a.request }, { customId: "d", request: a.request }]), /twice/));
  await check("refuses an unsafe custom id", throws(() => submitBatch(api, [{ customId: "a/b", request: a.request }]), /not a valid/));
  await check("refuses an empty batch", throws(() => submitBatch(api, []), /nothing/));
}

console.log("batch: collecting");
{
  const pending = fakeApi({}, "in_progress");
  await check("a running batch collects nothing yet", (await collectBatch(pending.api, "b")) === null);

  runs.length = 0;
  const ok = await prepareBatched(classifyIntake, input, { orgId: "org", recorder, fallbackId: "ok" });
  const refused = await prepareBatched(classifyIntake, input, { orgId: "org", recorder, fallbackId: "no" });
  const bad = await prepareBatched(classifyIntake, input, { orgId: "org", recorder, fallbackId: "bad" });
  const errored = await prepareBatched(classifyIntake, input, { orgId: "org", recorder, fallbackId: "err" });
  const missing = await prepareBatched(classifyIntake, input, { orgId: "org", recorder, fallbackId: "gone" });
  const { api } = fakeApi({
    [ok.customId]: { type: "succeeded", message: message(answer) },
    [refused.customId]: { type: "succeeded", message: message({}, "refusal") },
    [bad.customId]: { type: "succeeded", message: message({ direction: "steal", categoryId: null, confidence: "high", summary: "x" }) },
    [errored.customId]: { type: "errored", error: { error: { message: "overloaded" } } },
  });
  const results = (await collectBatch(api, "b"))!;
  const t0 = Date.now() - 1000;

  const settled = await settleBatched(classifyIntake, input, { runId: ok.runId, submittedAt: t0 }, results.get(ok.customId), recorder);
  const expected = Math.round(estimateCostCents(ROUTES.intake_classify.model, { inputTokens: 1000, outputTokens: 200, cacheReadTokens: 0, cacheWriteTokens: 0 }) * BATCH_DISCOUNT * 10_000) / 10_000;
  await check("a success goes through the task's own parse", settled.output.categoryId === "c1" && settled.output.direction === "buy");
  await check("and is recorded at half the streaming price", runs[0]!.status === "succeeded" && runs[0]!.costCents === expected, runs[0]);
  await check("a refusal is a failed run, still costed", throws(() => settleBatched(classifyIntake, input, { runId: refused.runId, submittedAt: t0 }, results.get(refused.customId), recorder), /declined/) .then((t) => t && runs[1]!.status === "failed" && (runs[1]!.costCents ?? 0) > 0));
  await check("an answer parse refuses is a failed run", throws(() => settleBatched(classifyIntake, input, { runId: bad.runId, submittedAt: t0 }, results.get(bad.customId), recorder), /.+/).then((t) => t && runs[2]!.status === "failed"));
  await check("an errored request is a failed run with no cost", throws(() => settleBatched(classifyIntake, input, { runId: errored.runId, submittedAt: t0 }, results.get(errored.customId), recorder), /overloaded/).then((t) => t && runs[3]!.status === "failed" && runs[3]!.costCents === undefined));
  await check("a run the batch never answered is failed, not left started", throws(() => settleBatched(classifyIntake, input, { runId: missing.runId, submittedAt: t0 }, results.get(missing.customId), recorder), /no result/).then((t) => t && runs[4]!.status === "failed"));
}

if (failures) {
  console.log(`\nFAIL: ${failures} of ${count} checks`);
  process.exit(1);
}
console.log(`\nPASS: ${count} batch checks`);
