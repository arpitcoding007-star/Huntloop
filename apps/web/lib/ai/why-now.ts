import {
  explainWhyNow,
  groundableClaims,
  recentClaims,
  restsOnRecentClaim,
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
import { consumeRateLimit } from "../rate-limit";
import { countAiRun, withinAiBudget } from "./budget";
import type { AiFailure } from "./outcome";

/**
 * "Why now", for the screens that ask it.
 *
 * Two halves. Rules decide whether anything on file happened recently
 * (`recentClaims`): with nothing recent there is no timing to argue, so the
 * answer costs nothing. When there is, a model says what changed and why it
 * matters for what this workspace sells (`explain_why_now`), and its reason is
 * kept only when it cites a recent claim.
 *
 * No model, no allowance left, a failed call or a reason that rests on nothing
 * recent all give the rules' own answer (`whyNowFromEvidence`), which is plainer
 * and still true. HUNTLOOP_WHY_NOW_MODEL=off uses the rules alone.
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

  const now = new Date();
  const byRules = (): WhyNowOutcome => ({ ok: true, result: { source: "rules", metered: false, whyNow: whyNowFromEvidence(input, now) } });

  /* Nothing to spend on: a poor fit has no timing, and neither has a company
     with nothing recent on file. */
  if (!whyNowUsesModel() || request.priority === "ignore" || !recentClaims(input.evidence, now).length) return byRules();

  /* ANL-04. The monthly ceiling, checked before the rate limit: reading it
     costs nothing. Past either, the rules answer instead of a refusal: the
     question has a free answer. Skipped in demo mode, where there is no
     counter to read and nothing is metered. */
  if (db && !(await withinAiBudget(db, orgId)).allowed) return byRules();
  const budget = await consumeRateLimit(orgId, "explain_why_now");
  if (!budget.allowed) return byRules();

  try {
    const { output } = await runTask(
      explainWhyNow,
      { ...input, today: now.toISOString().slice(0, 10) },
      { orgId, recorder, memory: await memoryFor(db, { orgId, task: "explain_why_now" }) },
    );

    /* Counted after the fact. A refused or crashed call has not produced
       anything the org asked for, and its cost is already in `ai_runs`. */
    if (db) await countAiRun(db, orgId);
    if (output.hasReason && !restsOnRecentClaim(output, input.evidence, now)) return byRules();
    return { ok: true, result: { source: "live", metered: recorded, whyNow: output } };
  } catch (error) {
    console.error(`why now: the model gave no answer, so the rules did: ${error instanceof Error ? error.message : String(error)}`);
    return byRules();
  }
}
