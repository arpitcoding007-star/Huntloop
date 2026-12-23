/**
 * Running a model task from a background job.
 *
 * ── Why this is not `apps/web/lib/ai/recorder.ts` ────────────────────────
 *
 * That one is the right shape for a request: it resolves the org through the
 * caller's own session, so a cost row is written under RLS and a caller who is
 * not a member of the org they named gets refused before a single token is
 * spent. Cost attribution is a boundary there, because a Server Action is a
 * public POST endpoint.
 *
 * A job has no caller. The org id did not come from a request — it came from a
 * row this process read, or from a job payload this process enqueued. There is
 * nobody to attribute to and nobody to refuse, so the check that file performs
 * would be checking the service-role client against itself.
 *
 * What survives is the invariant that matters either way, plan §6 invariant 2:
 * the `ai_runs` row is written **before** the call. The calls that go wrong are
 * the slow, expensive, retried ones, and a row written on success records none
 * of them while Anthropic bills for all of them.
 *
 * ── Budget ───────────────────────────────────────────────────────────────
 *
 * A background job can loop. That is the whole point of one, and it is also
 * the failure mode: a scheduler that enqueues a scan per source per hour, each
 * extracting signals from forty documents, is a bill that arrives before
 * anybody notices the scan is stuck. `withinBudget` is checked before every
 * task, against the same `usage_counters` the plan quota uses — so the ceiling
 * a customer sees on the billing screen is the ceiling the engine obeys.
 */
import { optional, trySave } from "@huntloop/db/read";
import { pauseState } from "@huntloop/db/pause";
import { readsMemory, resolveAiContext, type AiContextInput } from "@huntloop/db/ai-context";
import {
  AiSpendRefused,
  prepareBatched,
  routeFor,
  settleBatched,
  type BatchOutcome,
  type PreparedRun,
  isAiConfigured,
  isMissingColumn,
  runColumnAttempts,
  runTask,
  spendMeter,
  withSpendMeter,
  type LLMTask,
  type RunMemory,
  type RunFinish,
  type RunSpend,
  type RunRecorder,
  type RunStart,
  type TaskResult,
} from "@huntloop/ai";
import type { OrgScope } from "./scope.ts";

export class AiUnavailable extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "AiUnavailable";
  }
}

/**
 * `ai_runs`, written through the service-role client.
 *
 * A failure to record does not cancel the work, for the same reason it does
 * not in the request path: trading a model outage for a reporting problem is
 * the wrong direction. It is logged, and the run proceeds unmetered — which is
 * visible on the spend screen as a gap rather than as a plausible number.
 */
function recorder(scope: OrgScope): RunRecorder {
  return {
    async started(run: RunStart) {
      const row = {
        task: run.task,
        model: run.model,
        prompt_version: run.promptVersion,
        input_hash: run.inputHash,
        entity_type: run.entityType ?? null,
        entity_id: run.entityId ?? null,
        status: "started",
      };
      const insert = (values: Record<string, unknown>) => scope.insert("ai_runs", values).select("id").single();
      /* A database without 0089/0090 lacks some columns: still meter the run. */
      let data: { id: unknown } | null = null;
      let error: { message: string; code?: string } | null = null;
      for (const extra of runColumnAttempts(run)) {
        ({ data, error } = await insert({ ...row, ...extra }));
        if (!isMissingColumn(error)) break;
      }

      if (error) {
        console.error(`ai_runs insert failed; running unmetered: ${error.message}`);
        return null;
      }
      return data ? String(data.id) : null;
    },

    async succeeded(runId: string, finish: RunFinish) {
      await trySave(
        scope.update("ai_runs", {
            status: "succeeded",
            ...(finish.servedModel ? { model: finish.servedModel } : {}),
            input_tokens: finish.usage.inputTokens,
            output_tokens: finish.usage.outputTokens,
            cache_read_tokens: finish.usage.cacheReadTokens,
            cost_cents: finish.costCents,
            latency_ms: finish.latencyMs,
          })
          .eq("id", runId),
        "the cost of an AI run",
      );
    },

    async failed(runId: string, error: string, latencyMs: number, spent?: RunSpend) {
      await trySave(
        scope.update("ai_runs", {
            status: "failed",
            error,
            latency_ms: latencyMs,
            /* AI-010: a failed run that was billed says so. */
            ...(spent
              ? {
                  input_tokens: spent.usage.inputTokens,
                  output_tokens: spent.usage.outputTokens,
                  cache_read_tokens: spent.usage.cacheReadTokens,
                  cost_cents: spent.costCents,
                }
              : {}),
          })
          .eq("id", runId),
        "why an AI run failed",
      );
    },
  };
}

/**
 * Whether this org may spend another model call this month.
 *
 * Read-only. The counter is incremented after a successful run rather than
 * before, because a refused or crashed call has not produced anything the org
 * asked for — the *cost* of it is still in `ai_runs`, which is where cost
 * belongs. Quota measures work delivered; `ai_runs` measures money spent, and
 * conflating them makes one of the two wrong.
 */
async function withinBudget(scope: OrgScope): Promise<{ ok: boolean; used: number; limit: number | null }> {
  const { data, error } = await scope.rpc("check_quota_internal", {
    p_org: scope.orgId,
    p_metric: "ai_runs",
  });

  /* A quota that cannot be read does not stop the engine. Same call as
     `lib/data/usage.ts` makes and for the same reason: the cost of failing
     open is a reconciliation, and it is ours. */
  if (error) return { ok: true, used: 0, limit: null };

  const row = (Array.isArray(data) ? data[0] : data) as
    | { used?: number; quota?: number | null; allowed?: boolean }
    | undefined;
  if (!row) return { ok: true, used: 0, limit: null };

  return {
    ok: Boolean(row.allowed),
    used: Number(row.used ?? 0),
    limit: row.quota === null || row.quota === undefined ? null : Number(row.quota),
  };
}

/**
 * Runs one task for one org, metered and bounded.
 *
 * Throws `AiUnavailable` when there is no key or no budget. The caller decides
 * what that means: `scan_source` treats it as "ingest the documents and skip
 * extraction", which leaves a scan that did real work and says what it could
 * not do — rather than a scan that reports success having produced nothing.
 */
export async function runForOrg<TInput, TOutput>(
  scope: OrgScope,
  task: LLMTask<TInput, TOutput>,
  input: TInput,
  /** What the run may remember (0089). See `memoryForJob`. */
  memory?: RunMemory,
): Promise<TaskResult<TOutput>> {
  await assertAiAvailable(scope);

  /* AI-105: the money ceiling (0098), held before the call and settled with
     the real cost, billed failures included. The engine fails open on an
     unreadable meter, as it does on the run quota. */
  const metered = withSpendMeter(
    recorder(scope),
    spendMeter((fn, args) => scope.rpc(fn, args), scope.orgId, { internal: true, failOpen: true }),
    (e) => new AiUnavailable(e.message),
  );
  const result = await runTask(task, input, { orgId: scope.orgId, recorder: metered, ...(memory ? { memory } : {}) });

  // Counted after the fact, and not awaited for its answer: the work is done,
  // and a failed counter increment must not turn a completed run into an error.
  await trySave(
    scope.rpc("increment_usage_internal", {
      p_org: scope.orgId,
      p_metric: "ai_runs",
      p_amount: 1,
    }),
    "what was used this month",
  );

  return result;
}

/**
 * The gates every background model call passes: a key, no operator pause,
 * and run quota left. Throws `AiUnavailable` with the reason.
 */
export async function assertAiAvailable(scope: OrgScope): Promise<void> {
  if (!isAiConfigured()) {
    throw new AiUnavailable(
      "AI isn't switched on yet, so nothing can be extracted, " +
        "qualified or written. The documents were still fetched and stored.",
    );
  }

  /* PROD-207: the kill switch. Unreadable keeps the AI budget's fail-open
     posture (see `withinBudget`); a pause someone set is honoured. */
  const pause = await pauseState(scope, "ai", scope.orgId);
  if (pause.paused) {
    throw new AiUnavailable(`Model calls are paused by an operator: ${pause.reason}`);
  }

  const budget = await withinBudget(scope);
  if (!budget.ok) {
    throw new AiUnavailable(
      `This organisation has used ${budget.used} of its ${budget.limit} model runs ` +
        `this month. The plan limit resets at the start of next month.`,
    );
  }
}

/**
 * What a background run may remember (0089), through `resolveAiContext`
 * like every request-path run. A job has no asker, so only the workspace's
 * limit applies, plus the person's own when the job acts for one (an email
 * goes out as its sender). A task that reads no memory gets none, and so
 * does a run whose settings cannot be read: the job still runs, unremembered.
 */
export async function memoryForJob(
  scope: OrgScope,
  input: Omit<AiContextInput, "orgId">,
  options: { inPrompt?: boolean } = {},
): Promise<RunMemory | undefined> {
  if (!readsMemory(input.task)) return undefined;
  try {
    const client = { from: (table: string) => ({ select: (columns: string) => scope.select(table, columns) }) };
    /* A job has no "current project": the deal it works on names one (0090). */
    let projectId = input.projectId ?? null;
    if (projectId === null && input.opportunityId) {
      try {
        const { data } = await optional<any>(scope.select("opportunities", "project_id").eq("id", input.opportunityId).maybeSingle(), "the project of an opportunity");
        projectId = (data as { project_id?: string } | null)?.project_id ?? null;
      } catch {
        projectId = null;
      }
    }
    const context = await resolveAiContext(client, { ...input, orgId: scope.orgId, projectId });
    return {
      mode: context.mode,
      ids: context.memoryIds,
      projectId,
      ...(options.inPrompt === false ? {} : { block: { guidance: context.guidance, reference: context.reference } }),
    };
  } catch (error) {
    console.error(`memory unavailable for ${input.task}; running without it: ${error instanceof Error ? error.message : error}`);
    return undefined;
  }
}

/* ── Batched background calls (plan P1-5) ──────────────────────────────── */

/** One prepared run, as it is carried in a collect job's payload. */
export interface BatchedRunRef {
  customId: string;
  runId: string | null;
  /** Cents held on the spend meter at submission, settled at collection. */
  held: number;
}

/**
 * Records and meters one batched run, as `runForOrg` would before a
 * streaming call: the run row first, the spend hold before that. The hold
 * rides in the job payload, so the collect job settles what was held.
 */
export async function prepareForOrgBatch<TInput, TOutput>(
  scope: OrgScope,
  task: LLMTask<TInput, TOutput>,
  input: TInput,
  fallbackId: string,
): Promise<BatchedRunRef & { request: PreparedRun["request"] }> {
  const meter = spendMeter((fn, args) => scope.rpc(fn, args), scope.orgId, { internal: true, failOpen: true });
  let held: number;
  try {
    held = await meter.reserve(routeFor(task.name).model);
  } catch (e) {
    throw e instanceof AiSpendRefused ? new AiUnavailable(e.message) : e;
  }
  try {
    const prepared = await prepareBatched(task, input, { orgId: scope.orgId, recorder: recorder(scope), fallbackId });
    return { customId: prepared.customId, runId: prepared.runId, held, request: prepared.request };
  } catch (e) {
    await meter.settle(held, 0);
    throw e;
  }
}

/** Settles one batched run: parse, record, release the hold against the real (halved) cost, count it. */
export async function settleForOrgBatch<TInput, TOutput>(
  scope: OrgScope,
  task: LLMTask<TInput, TOutput>,
  input: TInput,
  ref: BatchedRunRef,
  submittedAt: number,
  outcome: BatchOutcome | undefined,
): Promise<TOutput> {
  const meter = spendMeter((fn, args) => scope.rpc(fn, args), scope.orgId, { internal: true, failOpen: true });
  const inner = recorder(scope);
  let settledCents = 0;
  const metered: RunRecorder = {
    started: inner.started,
    async succeeded(runId, finish) {
      settledCents = finish.costCents;
      await inner.succeeded(runId, finish);
    },
    async failed(runId, error, latencyMs, spent) {
      settledCents = spent?.costCents ?? 0;
      await inner.failed(runId, error, latencyMs, spent);
    },
  };
  try {
    const { output } = await settleBatched(task, input, { runId: ref.runId, submittedAt }, outcome, metered);
    await trySave(scope.rpc("increment_usage_internal", { p_org: scope.orgId, p_metric: "ai_runs", p_amount: 1 }), "what was used this month");
    return output;
  } finally {
    await meter.settle(ref.held, settledCents);
  }
}
