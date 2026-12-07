/**
 * The Message Batches API path for background work (plan P1-5).
 *
 * A batched request costs half the streaming price and answers within 24
 * hours, usually within minutes. That suits work nobody is waiting on:
 * reading a feed's new articles, re-scoring overnight. It does not suit a
 * screen, and it cannot carry `web_fetch`, because a paused turn needs a
 * follow-up request that a batch cannot send. A task that fetches stays on
 * the streaming client.
 *
 * Two halves, so a job can submit in one run and collect in a later one:
 *
 *   prepareBatched   records the run (`ai_runs`, started) and builds the
 *                    request: the same request `runTask` would send
 *   settleBatched    parses one result with the task's own `parse`, and
 *                    records the run as succeeded or failed, at half price
 *
 * `submitBatch` and `collectBatch` talk to the API through `BatchApi`, which
 * the tests replace with a stand-in. Nothing here has run against the live
 * API yet; it is off until `HUNTLOOP_AI_BATCH=on`.
 */
import Anthropic from "@anthropic-ai/sdk";
import { accumulateUsage, messageParams, ModelRefusalError, parseStructuredOutput, type ModelRequest } from "./client.ts";
import { anthropicApiKey } from "./env.ts";
import { estimateCostCents, pricedModel, routeFor, type ModelId, type TokenUsage } from "./models.ts";
import { inputHash } from "./prompt.ts";
import type { RunRecorder } from "./runs.ts";
import type { LLMTask } from "./task.ts";

/** What the Batch API charges, relative to the streaming price. */
export const BATCH_DISCOUNT = 0.5;

/** The API's own limits are far higher; this keeps one job's payload small. */
export const MAX_BATCH_ITEMS = 50;

/** Whether background jobs should batch (off until measured live). */
export function batchingEnabled(): boolean {
  return process.env.HUNTLOOP_AI_BATCH === "on" && Boolean(process.env.ANTHROPIC_API_KEY);
}

export interface BatchItem {
  /** Unique within the batch: letters, digits, `_` and `-`, at most 64. */
  customId: string;
  request: ModelRequest;
}

export type BatchOutcome =
  | { ok: true; json: unknown; usage: TokenUsage; model: string }
  | { ok: false; error: string; refused?: boolean; usage?: TokenUsage; model?: string };

/** The three calls this needs, so tests can stand in for the API. */
export interface BatchApi {
  create(requests: { custom_id: string; params: Anthropic.Beta.MessageCreateParamsNonStreaming }[]): Promise<{ id: string }>;
  status(batchId: string): Promise<"in_progress" | "canceling" | "ended">;
  results(batchId: string): AsyncIterable<{ custom_id: string; result: BatchResultLike }>;
}

/** The parts of `BetaMessageBatchResult` this reads. */
export type BatchResultLike =
  | { type: "succeeded"; message: Anthropic.Beta.BetaMessage }
  | { type: "errored"; error?: { error?: { message?: string } } }
  | { type: "canceled" }
  | { type: "expired" };

export function anthropicBatchApi(): BatchApi {
  const client = new Anthropic({ apiKey: anthropicApiKey(), maxRetries: 2 });
  return {
    async create(requests) {
      const batch = await client.beta.messages.batches.create({ requests });
      return { id: batch.id };
    },
    async status(batchId) {
      const batch = await client.beta.messages.batches.retrieve(batchId);
      return batch.processing_status;
    },
    async *results(batchId) {
      for await (const row of await client.beta.messages.batches.results(batchId)) {
        yield { custom_id: row.custom_id, result: row.result as BatchResultLike };
      }
    },
  };
}

const CUSTOM_ID = /^[a-zA-Z0-9_-]{1,64}$/;

export async function submitBatch(api: BatchApi, items: BatchItem[]): Promise<string> {
  if (!items.length) throw new Error("submitBatch: nothing to submit.");
  if (items.length > MAX_BATCH_ITEMS) throw new Error(`submitBatch: ${items.length} items, more than ${MAX_BATCH_ITEMS}.`);
  const seen = new Set<string>();
  for (const item of items) {
    if (!CUSTOM_ID.test(item.customId)) throw new Error(`submitBatch: "${item.customId}" is not a valid custom id.`);
    if (seen.has(item.customId)) throw new Error(`submitBatch: "${item.customId}" appears twice.`);
    seen.add(item.customId);
    if (item.request.fetchDomains?.length) {
      throw new Error("submitBatch: a request that fetches pages cannot be batched (a paused turn needs a follow-up).");
    }
  }
  const { id } = await api.create(
    items.map((item) => {
      const { messages, ...rest } = messageParams(item.request);
      return { custom_id: item.customId, params: { ...rest, messages } };
    }),
  );
  return id;
}

/** Null while the batch is still running; otherwise every result by custom id. */
export async function collectBatch(api: BatchApi, batchId: string): Promise<Map<string, BatchOutcome> | null> {
  if ((await api.status(batchId)) !== "ended") return null;
  const out = new Map<string, BatchOutcome>();
  for await (const row of api.results(batchId)) out.set(row.custom_id, outcomeOf(row.result));
  return out;
}

function outcomeOf(result: BatchResultLike): BatchOutcome {
  if (result.type === "succeeded") {
    const message = result.message;
    const usage: TokenUsage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
    accumulateUsage(usage, message.usage);
    if (message.stop_reason === "refusal") return { ok: false, error: new ModelRefusalError(message.stop_details?.category ?? null).message, refused: true, usage, model: message.model };
    if (message.stop_reason === "max_tokens") return { ok: false, error: "Response hit max_tokens before finishing.", usage, model: message.model };
    try {
      return { ok: true, json: parseStructuredOutput(message), usage, model: message.model };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e), usage, model: message.model };
    }
  }
  if (result.type === "errored") return { ok: false, error: result.error?.error?.message ?? "The batch request errored." };
  return { ok: false, error: result.type === "expired" ? "The batch expired before this request ran." : "The batch was canceled." };
}

/* ── The task layer ─────────────────────────────────────────────────────── */

export interface PreparedRun {
  customId: string;
  /** The `ai_runs` row, or null when recording failed (the run still goes ahead, unmetered). */
  runId: string | null;
  request: ModelRequest;
}

/**
 * Records the run as started and builds its request. The custom id is the
 * run id when there is one, so a result finds its row without a lookup.
 */
export async function prepareBatched<TInput, TOutput>(
  task: LLMTask<TInput, TOutput>,
  input: TInput,
  ctx: { orgId: string; recorder: RunRecorder; fallbackId: string },
): Promise<PreparedRun> {
  if (task.fetchDomains?.(input)?.length) throw new Error(`${task.name}: fetches pages, so it cannot be batched.`);
  const route = routeFor(task.name);
  const entity = task.entity?.(input);
  const runId = await ctx.recorder.started({
    orgId: ctx.orgId,
    task: task.name,
    model: route.model,
    promptVersion: task.prompt.version,
    inputHash: inputHash(task.prompt, input),
    entityType: entity?.type ?? null,
    entityId: entity?.id ?? null,
  });
  return {
    customId: (runId ?? ctx.fallbackId).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64),
    runId,
    request: {
      model: route.model,
      effort: route.effort,
      maxTokens: task.maxTokens,
      system: task.prompt.text,
      userContent: task.renderInput(input),
      schema: typeof task.schema === "function" ? task.schema(input) : task.schema,
    },
  };
}

/** What a batched run cost: the streaming estimate, halved. */
export function batchCostCents(model: string, fallback: ModelId, usage: TokenUsage): number {
  return Math.round(estimateCostCents(pricedModel(model, fallback), usage) * BATCH_DISCOUNT * 10_000) / 10_000;
}

/**
 * One result, through the task's own `parse`, recorded on its run. Returns
 * the output, or throws what `parse` (or the batch) said was wrong; either
 * way the run row says what it cost.
 */
export async function settleBatched<TInput, TOutput>(
  task: LLMTask<TInput, TOutput>,
  input: TInput,
  run: { runId: string | null; submittedAt: number },
  outcome: BatchOutcome | undefined,
  recorder: RunRecorder,
): Promise<{ output: TOutput; costCents: number; model: string }> {
  const route = routeFor(task.name);
  const latencyMs = Date.now() - run.submittedAt;
  const fail = async (message: string, usage?: TokenUsage, model?: string) => {
    if (run.runId) {
      await recorder.failed(run.runId, message, latencyMs, usage ? { usage, costCents: batchCostCents(model ?? route.model, route.model, usage) } : undefined);
    }
    throw new Error(message);
  };
  if (!outcome) return fail(`${task.name}: the batch returned no result for this run.`);
  if (!outcome.ok) return fail(`${task.name}: ${outcome.error}`, outcome.usage, outcome.model);

  let output: TOutput;
  try {
    output = task.parse(outcome.json, input);
  } catch (e) {
    return fail(e instanceof Error ? `${e.name}: ${e.message}` : String(e), outcome.usage, outcome.model);
  }
  const costCents = batchCostCents(outcome.model, route.model, outcome.usage);
  if (run.runId) {
    await recorder.succeeded(run.runId, {
      usage: outcome.usage,
      costCents,
      latencyMs,
      ...(outcome.model && outcome.model !== route.model ? { servedModel: outcome.model } : {}),
    });
  }
  return { output, costCents, model: outcome.model };
}
