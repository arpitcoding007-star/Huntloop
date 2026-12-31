/**
 * How deeply a search looks at the companies it finds.
 *
 * One engine with one dial, not three systems. Every search finds companies,
 * removes duplicates and sorts them by fit for free (`fit.ts`). The depth
 * decides only how many of the best ones a model then reads, and how often:
 *
 *   standard   none. A list to filter, export or write to with one message.
 *   smart      the best few each day. The rest stay sorted in the list.
 *   deep       many more each day, for a short list of large accounts.
 *
 * A person can always ask for any company to be read, whatever the depth.
 *
 * The workspace's choice is `organizations.settings.engine.depth`. Unset means
 * Huntloop recommends one from the profile, and says why.
 */
import type { Icp } from "./icp.ts";

export const DEPTHS = ["standard", "smart", "deep"] as const;
export type ResearchDepth = (typeof DEPTHS)[number];

export function isDepth(value: unknown): value is ResearchDepth {
  return typeof value === "string" && (DEPTHS as readonly string[]).includes(value);
}

/** Companies a model reads a day without anyone asking. */
export const DAILY_READS: Record<ResearchDepth, number> = { standard: 0, smart: 10, deep: 40 };

/** Companies read during setup, so the first session always ends with a reason to look at. */
export const FIRST_RUN_READS: Record<ResearchDepth, number> = { standard: 3, smart: 10, deep: 10 };

/** The most a person can ask to have read in one go. */
export const MAX_READ_AT_ONCE = 25;

/** Reading one company is two model runs: research, then the verdict. */
export const RUNS_PER_READ = 2;

/**
 * What one read is estimated to cost, in US cents, until this workspace has
 * runs of its own to average. From prompt sizes, not a bill
 * (`audit/pass-24/07_COSTS.md`).
 */
export const ESTIMATED_READ_CENTS = 64;
/** The same two runs on the lean routes: about 35,000 tokens in and 9,000 out on Haiku. */
export const LEAN_READ_CENTS = 1;

export const DEPTH_TEXT: Record<ResearchDepth, { label: string; what: string }> = {
  standard: {
    label: "The list",
    what: "Finds and sorts companies by what they do, where they are and how big they are. No AI. Best for a long, simple list.",
  },
  smart: {
    label: "The best few",
    what: `Sorts everyone, then reads up to ${DAILY_READS.smart} of the best matches a day to find a reason to write.`,
  },
  deep: {
    label: "In depth",
    what: `Sorts everyone, then reads up to ${DAILY_READS.deep} a day. Best for a short list of large accounts.`,
  },
};

/** The smallest profile size that usually means few, large accounts. */
const LARGE_ACCOUNT = 1000;

/** The cheapest depth that can answer what the profile asks. */
export function recommendDepth(icp: Icp | null): { depth: ResearchDepth; reason: string } {
  const c = icp?.criteria;
  if (!c) return { depth: "smart", reason: "There is no customer profile to go by yet." };
  const needsReading = [c.triggers, c.painPoints, c.buyingSignals, c.useCases].some((v) => v?.length);
  if (!needsReading) {
    return {
      depth: "standard",
      reason: "Your profile says what a company does, where it is and how big it is. A listing answers that without AI.",
    };
  }
  if ((c.employeeRange?.min ?? 0) >= LARGE_ACCOUNT) {
    return { depth: "deep", reason: "You look for large companies with a particular need, so each one is worth reading." };
  }
  return { depth: "smart", reason: "Your profile asks about needs or events, which a listing doesn't show. Reading the best matches is enough." };
}

export function depthFor(chosen: ResearchDepth | null, icp: Icp | null): ResearchDepth {
  return chosen ?? recommendDepth(icp).depth;
}
