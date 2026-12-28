/**
 * `LLMTask` — the shape every AI task in Huntloop has, and the one function
 * that runs them.
 *
 * A task owns four things: its prompt, its output schema, how it renders an
 * input, and how it validates what came back. `runTask` owns everything that
 * must happen identically every time and that nobody should be free to skip —
 * routing, the pre-call `ai_runs` row, timing, cost, and the §7 validation
 * boundary. That split is deliberate: the rules the master context calls
 * non-negotiable live where a task author cannot forget them.
 */
import { createAnthropicClient, usageOf, type ModelClient } from "./client.ts";
import { estimateCostCents, pricedModel, routeFor, type Route, type TaskName, type TokenUsage } from "./models.ts";
import type { ReadTrail } from "./grounding.ts";
import { inputHash, type Prompt } from "./prompt.ts";
import type { RunRecorder } from "./runs.ts";
import { renderMemory, type RunMemory } from "./memory.ts";

export interface LLMTask<TInput, TOutput> {
  name: TaskName;
  prompt: Prompt;
  /**
   * JSON Schema for `output_config.format`, either fixed or derived from the
   * input.
   *
   * The derived form exists for tasks whose *valid* output depends on what was
   * asked — `recommend_sources` constrains its `basis` field to the ICP
   * elements actually sent, so the model cannot justify a recommendation with a
   * criterion the user never wrote. `parse` still re-checks it; the schema
   * turns a failed run into an impossible one, which is the difference between
   * catching the error and paying for it.
   */
  schema: Record<string, unknown> | ((input: TInput) => Record<string, unknown>);
  maxTokens: number;
  /** The per-call payload. Must not repeat anything already in the prompt. */
  renderInput: (input: TInput) => string;
  /** Hosts the model may fetch, derived from the input. Omit to forbid fetching. */
  fetchDomains?: (input: TInput) => string[] | undefined;
  /** Fetch budget for this input; omitted means the client's default. */
  fetchMaxUses?: (input: TInput) => number | undefined;
  /**
   * Pages the input already carries (read by Huntloop, not by the model), by
   * URL with their text. Added to the read trail, so a fact citing one of
   * them is grounded exactly as a fetched page is.
   */
  suppliedPages?: (input: TInput) => Map<string, string | null> | undefined;
  /**
   * Turns the raw JSON into the task's output type, and rejects anything that
   * violates §7. Throwing here fails the run and writes the reason to
   * `ai_runs.error`, which is what makes a bad prompt version attributable.
   *
   * `trail` is what the model fetched during the run, when the client
   * reports it (AI-104): a cited fact is checked against it.
   */
  parse: (json: unknown, input: TInput, trail?: ReadTrail) => TOutput;
  /** What the run is about, for the `ai_runs` entity columns. */
  entity?: (input: TInput) => { type: string; id?: string | null };
}

export interface RunContext {
  orgId: string;
  recorder: RunRecorder;
  /**
   * What the run may remember, from `resolveAiContext` (0089). Its block is
   * appended to the input, and its ids and mode are written to `ai_runs`.
   */
  memory?: RunMemory;
  /** Defaults to the real Anthropic client. Tests pass a scripted one. */
  client?: ModelClient;
  /** P1-2: run on the task's full route (Opus) even when its economy route is on. */
  escalate?: boolean;
  /**
   * Evaluation only: run on exactly this model and effort, whatever routing is
   * switched on, with no economy retry. The 100-company test (master plan
   * item 6) uses it to run one task on Haiku, Sonnet and Opus side by side.
   * Product code never sets it.
   */
  route?: Route;
}

export interface TaskResult<TOutput> {
  output: TOutput;
  costCents: number;
  latencyMs: number;
  model: string;
  promptVersion: string;
}

export async function runTask<TInput, TOutput>(
  task: LLMTask<TInput, TOutput>,
  input: TInput,
  ctx: RunContext,
): Promise<TaskResult<TOutput>> {
  const supplied = task.suppliedPages?.(input);
  const needsWeb = Boolean(task.fetchDomains?.(input)?.length) && !supplied?.size;
  const route = ctx.route ? { ...ctx.route, economy: false } : routeFor(task.name, { escalate: ctx.escalate, needsWeb });
  const client = ctx.client ?? createAnthropicClient();
  const entity = task.entity?.(input);
  const memoryText = renderMemory(ctx.memory);

  // Before the call. See the comment at the top of runs.ts.
  const runId = await ctx.recorder.started({
    orgId: ctx.orgId,
    task: task.name,
    model: route.model,
    promptVersion: task.prompt.version,
    /* The same input under different memory is a different request; without
       memory the hash is what it always was. */
    inputHash: inputHash(task.prompt, memoryText ? { input, memory: ctx.memory?.block } : input),
    entityType: entity?.type ?? null,
    entityId: entity?.id ?? null,
    ...(ctx.memory ? { appliedMemoryIds: ctx.memory.ids, memoryMode: ctx.memory.mode, projectId: ctx.memory.projectId ?? null } : {}),
  });

  const startedAt = Date.now();
  let usage: TokenUsage | null = null;
  /* Set once the model has answered: a failure after this is the answer
     failing the task's own checks, which an escalation can fix. */
  let answered = false;
  try {
    const result = await client.run({
      model: route.model,
      effort: route.effort,
      maxTokens: task.maxTokens,
      system: task.prompt.text,
      userContent: task.renderInput(input) + memoryText,
      schema: typeof task.schema === "function" ? task.schema(input) : task.schema,
      fetchDomains: task.fetchDomains?.(input),
      fetchMaxUses: task.fetchMaxUses?.(input),
    });
    usage = result.usage;
    answered = true;

    // Parse and validate *inside* the try, so a §7 violation is recorded as a
    // failed run rather than escaping as an unattributed exception. The tokens
    // were spent either way; the bill should say so.
    const output = task.parse(
      result.json,
      input,
      result.fetched || supplied?.size ? { fetched: result.fetched ?? [], ...(supplied?.size ? { supplied } : {}) } : undefined,
    );

    const latencyMs = Date.now() - startedAt;
    const costCents = estimateCostCents(pricedModel(result.model, route.model), result.usage);
    if (runId) {
      await ctx.recorder.succeeded(runId, {
        usage: result.usage,
        costCents,
        latencyMs,
        ...(result.model && result.model !== route.model ? { servedModel: result.model } : {}),
      });
    }
    return {
      output,
      costCents,
      latencyMs,
      model: result.model,
      promptVersion: task.prompt.version,
    };
  } catch (error) {
    const latencyMs = Date.now() - startedAt;
    if (runId) {
      /* AI-010: a refusal, a truncation or a §7 violation was still billed. */
      const spent = usage ?? usageOf(error);
      await ctx.recorder.failed(
        runId,
        describe(error),
        latencyMs,
        spent ? { usage: spent, costCents: estimateCostCents(route.model, spent) } : undefined,
      );
    }
    /* P1-2: an economy answer that failed the task's checks gets one try on
       the full route. Both runs are recorded, so the cost of escalating shows. */
    if (route.economy && answered) return runTask(task, input, { ...ctx, escalate: true });
    throw error;
  }
}

function describe(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  return String(error);
}
