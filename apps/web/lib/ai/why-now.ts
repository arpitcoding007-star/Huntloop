import {
  explainWhyNow,
  groundableClaims,
  ModelRefusalError,
  runTask,
  whyNowFromEvidence,
  whyNowUsesModel,
  type DatedEvidence,
  type Priority,
  type WhyNow,
} from "@huntloop/ai";
import { getActiveIcp } from "../data/icp";
import { resolveRecorder } from "./recorder";
import { memoryFor } from "./memory";
import { consumeRateLimit, refusal } from "../rate-limit";
import { budgetRefusal, countAiRun, withinAiBudget } from "./budget";
import { publicAiError, type AiFailure } from "./outcome";

/**
 * "Why now", for the screens that ask it.
 *
 * Plan P1-3: worked out by rules from the evidence on file
 * (`whyNowFromEvidence`), with no model call and nothing metered. Whether a
 * dated, tracked trigger changed recently is a question the evidence answers
 * on its own. HUNTLOOP_WHY_NOW_MODEL=on brings back the Opus task
 * (`explain_why_now`), for a comparison run; it is off by default.
 *
 * Either way the answer traces to claims that were passed in.
 */

/** `rules`: worked out from the evidence without a model. Real, and saveable. */
export type AiSource = "live" | "rules" | "unconfigured";

export interface WhyNowResult {
  source: AiSource;
  metered: boolean;
  whyNow: WhyNow;
}

export type WhyNowOutcome =
  | { ok: true; result: WhyNowResult }
  | AiFailure;

export interface WhyNowRequest {
  companyName: string;
  canonicalDomain: string;
  priority: Priority;
  evidence: DatedEvidence[];
}

export async function whyNow(
  orgSlug: string,
  request: WhyNowRequest,
): Promise<WhyNowOutcome> {
  /*
   * Resolved unconditionally, not only when a key is present.
   *
   * This used to skip resolution when AI was unconfigured and pass `orgSlug`
   * onward as `orgId` — which `getActiveIcp` then compared against a uuid
   * column, so a configured-and-migrated deployment with no ANTHROPIC_API_KEY
   * failed the query outright (22P02) rather than showing the worked example.
   * Resolving first also means the membership refusal below applies whether or
   * not a model would have been called.
   */
  const resolved = await resolveRecorder(orgSlug);
  if (!resolved.ok) return { ok: false, error: resolved.error };
  const { recorder, orgId, recorded, db } = resolved;

  const { data: icp } = await getActiveIcp(orgId);
  if (!icp) {
    return {
      ok: false,
      error:
        "No ideal customer profile is defined for this organisation yet. " +
        "Whether something matters now depends on what you are selling.",
    };
  }

  const input = { ...request, icp };

  // Checked before the call rather than after: with nothing established there
  // is no material for a timing argument, and the honest response is to say so
  // instead of billing for a model call that can only fail.
  if (!groundableClaims(input).length) {
    return {
      ok: true,
      result: {
        source: "rules",
        metered: false,
        whyNow: {
          hasReason: false,
          reason:
            "Nothing has been established about this company yet, so there is " +
            "nothing that could make contacting them urgent today.",
          urgency: null,
          confidence: null,
          basedOn: [],
        },
      },
    };
  }

  /* The default path: rules over the evidence. No model, no budget, no rate
     limit, because nothing is spent. */
  if (!whyNowUsesModel()) {
    return {
      ok: true,
      result: { source: "rules", metered: false, whyNow: whyNowFromEvidence(input) },
    };
  }

  // Below the two early returns above, both of which answer without a model
  // call — neither should consume budget.
  /* ANL-04. The monthly ceiling, checked before the rate limit: reading it
     costs nothing, and consuming a rate-limit unit for a request that is
     over quota charges somebody for being refused. Skipped in demo mode,
     where there is no counter to read and nothing is metered. */
  if (db) {
    const allowance = await withinAiBudget(db, orgId);
    if (!allowance.allowed) return budgetRefusal(allowance);
  }

  const budget = await consumeRateLimit(orgId, "explain_why_now");
  if (!budget.allowed) return refusal(budget);

  try {
    const { output } = await runTask(explainWhyNow, input, { orgId, recorder, memory: await memoryFor(db, { orgId, task: "explain_why_now" }) });

    /* Counted after the fact. A refused or crashed call has not produced
       anything the org asked for, and its cost is already in `ai_runs`. */
    if (db) await countAiRun(db, orgId);
    return { ok: true, result: { source: "live", metered: recorded, whyNow: output } };
  } catch (error) {
    if (error instanceof ModelRefusalError) {
      return {
        ok: false,
        error: "The model declined to assess timing for this company.",
      };
    }
    return {
      ok: false,
      error: publicAiError(error, "Timing analysis failed."),
    };
  }
}
