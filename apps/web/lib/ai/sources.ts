import {
  icpElements,
  ModelRefusalError,
  recommendFromCatalog,
  recommendSources,
  sourcesUseModel,
  runTask,
  type IcpSummary,
  type SourceRecommendation,
} from "@huntloop/ai";
import { resolveRecorder } from "./recorder";
import { memoryFor } from "./memory";
import { consumeRateLimit, refusal } from "../rate-limit";
import { budgetRefusal, countAiRun, withinAiBudget } from "./budget";
import { publicAiError, type AiFailure } from "./outcome";

/**
 * `recommend_sources`, wrapped for the onboarding step that calls it.
 *
 * The same two states as `research.ts`, for the same reason, and there is still
 * no third "it failed so here's a demo" state. What differs is what a
 * fabricated answer costs. A made-up company profile is at least visibly about
 * the user's own company, and they will notice. A made-up *source list* looks
 * right to everyone — the names are real publications — and its wrongness only
 * shows up weeks later as a hunt that never surfaces anything, by which time
 * nobody suspects the source list.
 */

/** `rules`: chosen from the curated catalog (plan P1-3), no model. */
export type AiSource = "live" | "rules" | "unconfigured";

export interface SourcesResult {
  source: AiSource;
  /** True when a live run was also written to `ai_runs`. */
  metered: boolean;
  recommendations: SourceRecommendation[];
}

export type SourcesOutcome =
  | { ok: true; result: SourcesResult }
  | AiFailure;

export async function recommend(
  orgSlug: string,
  icp: IcpSummary,
): Promise<SourcesOutcome> {
  if (!icpElements(icp).length) {
    return {
      ok: false,
      error:
        "There's no ideal customer profile to recommend from yet. Go back a " +
        "step and describe who you're selling to.",
    };
  }

  /* Membership first, whichever path answers. */
  const resolved = await resolveRecorder(orgSlug);
  if (!resolved.ok) return { ok: false, error: resolved.error };

  /* The default path (P1-3): the curated catalog of checked feeds, matched to
     the profile's own words. No model, nothing metered. */
  if (!sourcesUseModel()) {
    return {
      ok: true,
      result: { source: "rules", metered: false, recommendations: recommendFromCatalog(icp) },
    };
  }

  const { recorder, orgId, recorded, db } = resolved;

  /* ANL-04. The monthly ceiling, checked before the rate limit: reading it
     costs nothing, and consuming a rate-limit unit for a request that is
     over quota charges somebody for being refused. Skipped in demo mode,
     where there is no counter to read and nothing is metered. */
  if (db) {
    const allowance = await withinAiBudget(db, orgId);
    if (!allowance.allowed) return budgetRefusal(allowance);
  }

  const budget = await consumeRateLimit(orgId, "recommend_sources");
  if (!budget.allowed) return refusal(budget);

  try {
    const { output } = await runTask(recommendSources, icp, { orgId, recorder, memory: await memoryFor(db, { orgId, task: "recommend_sources" }) });

    /* Counted after the fact. A refused or crashed call has not produced
       anything the org asked for, and its cost is already in `ai_runs`. */
    if (db) await countAiRun(db, orgId);
    return {
      ok: true,
      result: { source: "live", metered: recorded, recommendations: output },
    };
  } catch (error) {
    if (error instanceof ModelRefusalError) {
      return {
        ok: false,
        error:
          "The model declined to recommend sources for this profile. That is " +
          "an answer about the request, not an outage.",
      };
    }
    return {
      ok: false,
      error: publicAiError(error, "Source recommendation failed."),
    };
  }
}
