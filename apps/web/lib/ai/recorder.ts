import {
  isMissingColumn,
  nullRecorder,
  runColumnAttempts,
  spendMeter,
  withSpendMeter,
  type RunFinish,
  type RunRecorder,
  type RunSpend,
  type RunStart,
} from "@huntloop/ai";
import { resolveDataSource } from "../data/source";
import { canSpend, currentViewer } from "../data/membership";
import { trySave, type TenantClient } from "@huntloop/db";
import { pauseState } from "@huntloop/db/pause";

/**
 * `ai_runs`, written through the caller's own session.
 *
 * Note what this is not: an admin client. Cost rows are tenant data — they say
 * which companies an org researched and when — so they go through RLS like
 * everything else. That has one consequence worth stating out loud: if the
 * policy is wrong, cost accounting breaks *loudly* on the next call instead of
 * quietly writing rows nobody can read.
 */

export interface ResolvedRecorder {
  recorder: RunRecorder;
  orgId: string;
  /** False when the run is happening but nothing is being metered. */
  recorded: boolean;
  /**
   * The client this org was resolved through, or null in demo mode.
   *
   * Handed back so a caller can check the monthly quota and count the run
   * against it without resolving the org a second time — see
   * `lib/ai/budget.ts`. Null exactly when `recorded` is false, and the two are
   * kept separate because one is about metering and the other is about who to
   * ask.
   */
  db: TenantClient | null;
}

/**
 * Either a recorder to run under, or a refusal.
 *
 * The refusal case is the point. See `resolveRecorder`.
 */
export type RecorderOutcome =
  | ({ ok: true } & ResolvedRecorder)
  | { ok: false; error: string };

/**
 * Resolves the org and returns a recorder for it.
 *
 * There are three states here and only two of them may run a model:
 *
 *   no database    Normal during setup, before the migrations are applied.
 *                  Runs unmetered. That is a deliberate trade and the smaller
 *                  of two harms: refusing would make onboarding untestable
 *                  before Supabase is wired up, while running unmetered is
 *                  visible (the screen says so) and bounded (nothing is
 *                  scheduled, so a runaway loop cannot exist).
 *   org resolved   Metered, normally.
 *   org NOT
 *   resolved       **Refused.**
 *
 * That last case used to fall back to `nullRecorder` alongside the first, and
 * the two are not alike. `organizations` is behind RLS resolving through
 * `user_org_ids()`, so "no row" does not mean "no such org" — it means *this
 * caller is not a member of it*. Server Actions are public POST endpoints, so
 * treating that as unmetered-but-proceed meant any caller could name an org
 * they don't belong to and get a real Opus call with web_fetch, billed to us
 * and recorded against nothing. RLS cannot defend this: the tenant boundary
 * protects rows, and the Anthropic bill is not a row.
 *
 * Cost accounting is a boundary here, not just reporting. If the run cannot be
 * attributed to an org the caller belongs to, the run does not happen.
 */
export async function resolveRecorder(orgSlug: string): Promise<RecorderOutcome> {
  const { db } = await resolveDataSource();
  if (!db) {
    return { ok: true, recorder: nullRecorder, orgId: orgSlug, recorded: false, db: null };
  }

  const { data: org, error } = await db
    .from("organizations")
    .select("id")
    .eq("slug", orgSlug)
    .maybeSingle();

  if (error) {
    console.error(`[ai] workspace not read: ${error.message}`);
    return { ok: false, error: "Huntloop couldn’t read this workspace just now. Try again in a moment." };
  }
  if (!org) {
    // Same wording whether the org is missing or merely not yours — see
    // resolveMembership() in @huntloop/db for why that distinction is not
    // one we hand out.
    return {
      ok: false,
      error: `No organisation “${orgSlug}” is available to you.`,
    };
  }
  const orgId = org.id as string;

  /* SEC-008. Reading the org proved membership, not the right to spend: a
     viewer passed, and the `ai_runs` insert RLS refused them was then
     treated as "run unmetered". Checked here, once, for every model path. */
  /* PROD-207: the kill switch, for every model call the app makes. An
     unreadable answer keeps the AI budget's fail-open posture. */
  const pause = await pauseState(db, "ai", orgId);
  if (pause.paused) {
    return { ok: false, error: `Model calls are paused by an operator: ${pause.reason}` };
  }

  if (!canSpend(await currentViewer(orgSlug))) {
    return {
      ok: false,
      error:
        "Your role is read-only, so this can't run a model. An admin can change your role under Members.",
    };
  }

  const recorder: RunRecorder = {
    async started(run: RunStart) {
      const row = {
        org_id: orgId,
        task: run.task,
        model: run.model,
        prompt_version: run.promptVersion,
        input_hash: run.inputHash,
        entity_type: run.entityType,
        entity_id: run.entityId,
        status: "started",
      };
      const insert = (values: Record<string, unknown>) => db.from("ai_runs").insert(values).select("id").single();
      /* A database without 0089/0090 lacks some columns: still record the run. */
      let data: { id: unknown } | null = null;
      let error: { message: string; code?: string } | null = null;
      for (const extra of runColumnAttempts(run)) {
        ({ data, error } = await insert({ ...row, ...extra }));
        if (!isMissingColumn(error)) break;
      }

      /* SEC-008. This used to log and run unmetered. The run is the unit
         the monthly quota counts, so an unrecorded run is an unbilled one —
         and the path RLS refuses is exactly the caller who may not spend. */
      if (error) {
        throw new Error(`This run could not be recorded, so it was not started: ${error.message}`);
      }
      if (!data) throw new Error("This run could not be recorded, so it was not started.");
      return data.id as string;
    },

    async succeeded(runId: string, finish: RunFinish) {
      await trySave(
        db
          .from("ai_runs")
          .update({
            status: "succeeded",
            ...(finish.servedModel ? { model: finish.servedModel } : {}),
            input_tokens: finish.usage.inputTokens,
            output_tokens: finish.usage.outputTokens,
            cache_read_tokens: finish.usage.cacheReadTokens,
            cost_cents: finish.costCents,
            latency_ms: finish.latencyMs,
            updated_at: new Date().toISOString(),
          })
          .eq("id", runId),
        "the cost of an AI run",
      );
    },

    async failed(runId: string, error: string, latencyMs: number, spent?: RunSpend) {
      await trySave(
        db
          .from("ai_runs")
          .update({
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
            updated_at: new Date().toISOString(),
          })
          .eq("id", runId),
        "why an AI run failed",
      );
    },
  };

  /* AI-105: the money ceiling (0098), through the caller's own session and
     membership-checked. Fails closed on an unreadable meter, like the run
     quota on this path (B-06). */
  const metered = withSpendMeter(
    recorder,
    spendMeter((fn, args) => db.rpc(fn as never, args as never) as never, orgId, { internal: false, failOpen: false }),
  );

  return { ok: true, recorder: metered, orgId, recorded: true, db };
}
