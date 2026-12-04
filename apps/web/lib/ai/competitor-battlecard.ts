import {
  isAiConfigured,
  ModelRefusalError,
  runTask,
  summarizeCompetitor,
  type CompetitorSummaryNarrative,
  type PerformanceFact,
} from "@huntloop/ai";
import { resolveRecorder } from "./recorder";
import { memoryFor } from "./memory";
import { consumeRateLimit, refusal } from "../rate-limit";
import { budgetRefusal, countAiRun, withinAiBudget } from "./budget";
import type { AiFailure } from "./outcome";

/**
 * `summarize_competitor`, wrapped — the same guard order as every model call
 * in this app: resolve the org (refusing non-members), then the monthly
 * ceiling, then the rate limit, then the call, then count it.
 *
 * With no key configured it returns a worked example built from the facts
 * themselves — the first two, quoted — so the page shows what a grounded
 * battlecard looks like rather than a canned paragraph that cites nothing.
 */
export interface BattlecardResult {
  source: "live" | "unconfigured";
  narrative: CompetitorSummaryNarrative;
}

export type BattlecardOutcome = { ok: true; result: BattlecardResult } | AiFailure;

export async function summarizeBattlecard(
  orgSlug: string,
  competitorName: string,
  facts: PerformanceFact[],
): Promise<BattlecardOutcome> {
  if (facts.length < 2) {
    return {
      ok: false,
      error: "There is not enough on file about them to summarise yet. Research them or record a deal first.",
    };
  }

  const resolved = await resolveRecorder(orgSlug);
  if (!resolved.ok) return { ok: false, error: resolved.error };
  const { recorder, orgId, db } = resolved;

  if (!isAiConfigured()) {
    return {
      ok: true,
      result: {
        source: "unconfigured",
        narrative: {
          summary: facts.slice(0, 2).map((f) => ({ text: f.text, factIds: [f.id] })),
          talkingPoints: [],
        },
      },
    };
  }

  if (db) {
    const allowance = await withinAiBudget(db, orgId);
    if (!allowance.allowed) return budgetRefusal(allowance);
  }
  const budget = await consumeRateLimit(orgId, "summarize_competitor");
  if (!budget.allowed) return refusal(budget);

  try {
    const { output } = await runTask(summarizeCompetitor, { competitorName, facts }, { orgId, recorder, memory: await memoryFor(db, { orgId, task: "summarize_competitor" }) });
    if (db) await countAiRun(db, orgId);
    return { ok: true, result: { source: "live", narrative: output } };
  } catch (error) {
    if (error instanceof ModelRefusalError) return { ok: false, error: "The model declined to summarise this." };
    return {
      ok: false,
      error:
        error instanceof Error
          ? `The summary could not be written: ${error.message}`
          : "The summary could not be written.",
    };
  }
}
