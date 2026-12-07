/**
 * Cost accounting for model calls (plan §6, invariant 2).
 *
 * The invariant is that the row is written **before** the call, not after. It
 * reads like a detail and it is the difference between a cost dashboard and a
 * cost guess: the calls that go wrong are exactly the ones that are slow,
 * expensive, retried, and killed halfway — and a row written on success records
 * none of them. Anthropic bills for the tokens either way.
 *
 * `packages/ai` deliberately never imports a database client (only the pure
 * `@huntloop/db/rules` grammar, which has no client and no I/O). Job handlers take
 * a tenant-scoped client from their context (plan §6, invariant 3); a package
 * that constructed its own would be a second path to the database and, sooner
 * or later, a second path around RLS. So this file defines the shape and the
 * caller supplies the storage.
 */
import type { TokenUsage } from "./models.ts";
import type { TaskName } from "./models.ts";

export interface RunStart {
  orgId: string;
  task: TaskName;
  model: string;
  promptVersion: string;
  inputHash: string;
  entityType?: string | null;
  entityId?: string | null;
  /** The memories the run was given (0089). Empty or absent: none. */
  appliedMemoryIds?: string[];
  /** The memory mode in force (0089). Absent for tasks that read no memory. */
  memoryMode?: string | null;
  /** The project the run worked in (0090). Absent outside a project. */
  projectId?: string | null;
}

/**
 * The `ai_runs` columns for a run's memory (0089), or none when the run read
 * no memory. A recorder inserts these and, on a database without 0089
 * (`isMissingColumn`), inserts again without them, so the run is still
 * metered.
 */
export function runMemoryColumns(run: RunStart): Record<string, unknown> {
  if (run.memoryMode === undefined && run.appliedMemoryIds === undefined) return {};
  return { applied_memory_ids: run.appliedMemoryIds ?? [], memory_mode: run.memoryMode ?? null };
}

/**
 * The column sets to try, richest first: memory and project, then memory
 * alone (a database with 0089 but not 0090), then none. A recorder moves to
 * the next on `isMissingColumn`, so the run is metered on any schema.
 */
export function runColumnAttempts(run: RunStart): Record<string, unknown>[] {
  const memory = runMemoryColumns(run);
  const attempts: Record<string, unknown>[] = [];
  if (run.projectId) attempts.push({ ...memory, project_id: run.projectId });
  if (Object.keys(memory).length) attempts.push(memory);
  attempts.push({});
  return attempts;
}

/** PostgREST's "column does not exist", from a database behind a migration. */
export function isMissingColumn(error: { code?: string; message?: string } | null | undefined): boolean {
  return Boolean(error && (error.code === "42703" || error.code === "PGRST204"));
}

export interface RunFinish {
  usage: TokenUsage;
  costCents: number;
  latencyMs: number;
  /**
   * AI-112: the model that answered, when it differs from the routed one (a
   * server-side fallback). `ai_runs.model` was always the routed model.
   */
  servedModel?: string;
}

export type RunSpend = Pick<RunFinish, "usage" | "costCents">;

export interface RunRecorder {
  /** Called before the model call. Returns a handle, or null if not recorded. */
  started(run: RunStart): Promise<string | null>;
  succeeded(runId: string, finish: RunFinish): Promise<void>;
  /** `spent` is present when the call got far enough to be billed (AI-010). */
  failed(runId: string, error: string, latencyMs: number, spent?: RunSpend): Promise<void>;
}

/**
 * Records nothing.
 *
 * Exported so a caller with no database — the onboarding flow before migrations
 * are applied, and the task tests — has to *name* that choice at the call site.
 * Making the recorder optional would have let a real code path forget it
 * silently, which is the failure this whole file exists to prevent.
 */
export const nullRecorder: RunRecorder = {
  async started() {
    return null;
  },
  async succeeded() {},
  async failed() {},
};
