/**
 * The monthly ceiling on model spend, in cents (audit pass 24, AI-105;
 * migration 0098).
 *
 * The run quota (`ai_runs`) counts work delivered. This counts money: before
 * a call a hold is reserved under a per-org lock, so parallel calls cannot
 * all pass the same check; after it the hold is replaced by what the call
 * really cost, and a billed failure is counted like a success.
 *
 * Used by both recorders (the engine's and the request path's), because the
 * recorder is the one seam every model call already goes through.
 */
import { MODELS } from "./models.ts";
import type { RunRecorder } from "./runs.ts";

/**
 * What one call is held at before it runs: about a typical run of each
 * model, with page reading. A run that costs more is settled at its real
 * cost; the hold only has to stop many parallel calls passing the ceiling.
 */
export function spendHoldCents(model: string): number {
  if (model === MODELS.haiku || /haiku/i.test(model)) return 5;
  if (model === MODELS.sonnet || /sonnet/i.test(model)) return 20;
  return 60;
}

/** The ceiling refused the call before anything was spent. */
export class AiSpendRefused extends Error {
  readonly used: number;
  readonly limit: number;
  constructor(used: number, limit: number) {
    super(
      `This organisation has used $${(used / 100).toFixed(2)} of its $${(limit / 100).toFixed(2)} ` +
        `monthly model allowance. It resets at the start of next month.`,
    );
    this.name = "AiSpendRefused";
    this.used = used;
    this.limit = limit;
  }
}

type RpcError = { message: string; code?: string } | null;
export type SpendRpc = (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: RpcError }>;

/** 0098 not applied yet: no money ceiling, as before. */
function missingFunction(error: RpcError): boolean {
  if (!error) return false;
  return error.code === "42883" || error.code === "PGRST202" || /does not exist|could not find the function/i.test(error.message);
}

/**
 * The meter counts whole cents and a Haiku call costs a fraction of one, so
 * plain rounding counted a thousand of them as nothing and no ceiling was ever
 * reached. The fraction becomes the chance of one cent more: each call is off by
 * less than a cent, and the month adds up.
 */
export function wholeCents(cents: number, chance: () => number = Math.random): number {
  const spent = Math.max(cents, 0);
  const whole = Math.floor(spent);
  return whole + (chance() < spent - whole ? 1 : 0);
}

export interface SpendMeter {
  /** Holds the estimate for one call; returns the cents held. Throws `AiSpendRefused`. */
  reserve(model: string): Promise<number>;
  /** Replaces a hold with the real cost (0 for a call that was never billed). */
  settle(held: number, actualCents: number): Promise<void>;
}

/**
 * @param internal  the engine's service-role functions, or the request
 *                  path's membership-checked ones.
 * @param failOpen  what an unreadable meter means: the engine runs (its
 *                  failures are reconciled by us), the request path refuses
 *                  (a public endpoint must not turn an error into spend).
 */
export function spendMeter(rpc: SpendRpc, orgId: string, options: { internal: boolean; failOpen: boolean }): SpendMeter {
  const suffix = options.internal ? "_internal" : "";
  return {
    async reserve(model) {
      const hold = spendHoldCents(model);
      const { data, error } = await rpc(`reserve_ai_spend${suffix}`, { p_org: orgId, p_cents: hold });
      if (missingFunction(error)) return 0;
      if (error) {
        if (options.failOpen) return 0;
        throw new Error("The model allowance could not be checked just now, so nothing was run. Try again in a moment.");
      }
      const row = (Array.isArray(data) ? data[0] : data) as { used?: unknown; limit?: unknown; allowed?: unknown } | undefined;
      if (!row) {
        if (options.failOpen) return 0;
        throw new Error("The model allowance could not be checked just now, so nothing was run. Try again in a moment.");
      }
      if (row.allowed === false) throw new AiSpendRefused(Number(row.used ?? 0), Number(row.limit ?? 0));
      return hold;
    },

    async settle(held, actualCents) {
      const delta = wholeCents(actualCents) - held;
      if (delta === 0) return;
      const { error } = await rpc(`settle_ai_spend${suffix}`, { p_org: orgId, p_delta: delta });
      /* A failed settle leaves the hold counted: the meter errs high, never low. */
      if (error && !missingFunction(error)) console.warn(`[ai] model spend could not be settled: ${error.message}`);
    },
  };
}

/**
 * A recorder that also meters spend: holds before the run row is written,
 * settles when the run is closed out. A refused hold throws from `started`,
 * which `runTask` calls before the model, so nothing is spent. `refuse` lets
 * a caller turn the refusal into its own error type (the engine's
 * `AiUnavailable`). A run whose row could not be written keeps its hold:
 * the meter errs high, never low.
 */
export function withSpendMeter(inner: RunRecorder, meter: SpendMeter, refuse?: (e: AiSpendRefused) => Error): RunRecorder {
  const holds = new Map<string, number>();
  return {
    async started(run) {
      let held: number;
      try {
        held = await meter.reserve(run.model);
      } catch (e) {
        throw e instanceof AiSpendRefused && refuse ? refuse(e) : e;
      }
      let id: string | null;
      try {
        id = await inner.started(run);
      } catch (e) {
        await meter.settle(held, 0);
        throw e;
      }
      if (id) holds.set(id, held);
      return id;
    },
    async succeeded(runId, finish) {
      await inner.succeeded(runId, finish);
      const held = holds.get(runId) ?? 0;
      holds.delete(runId);
      await meter.settle(held, finish.costCents);
    },
    async failed(runId, error, latencyMs, spent) {
      await inner.failed(runId, error, latencyMs, spent);
      const held = holds.get(runId) ?? 0;
      holds.delete(runId);
      await meter.settle(held, spent?.costCents ?? 0);
    },
  };
}
