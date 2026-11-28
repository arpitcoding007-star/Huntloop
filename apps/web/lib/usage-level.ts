/**
 * How close a workspace is to one plan limit (ML-30), for the usage card.
 *
 * Until this card, plan usage was visible nowhere: a team learned it had run
 * out of model runs or emails when an action was refused. `near` gives them
 * the last fifth of the allowance to notice.
 *
 * `unknown` is its own answer. `checkQuota` fails open on purpose (a counter
 * that cannot be read must not stop every customer working) and reports that
 * as `limit: null`; a display cannot borrow that, because "unlimited" is a
 * claim about the plan, and a failed read is not one.
 */
export const NEAR_SHARE = 0.8;

export type UsageLevel = "unknown" | "unlimited" | "ok" | "near" | "at";

export function usageLevel(used: number | null, limit: number | null, readable = true): UsageLevel {
  if (!readable || used === null) return "unknown";
  if (limit === null) return "unlimited";
  if (limit <= 0 || used >= limit) return "at";
  return used >= Math.ceil(limit * NEAR_SHARE) ? "near" : "ok";
}

/** "412 of 1,000", "3 of unlimited", or a dash when the count could not be read. */
export function usageText(used: number | null, limit: number | null, readable = true): string {
  if (!readable || used === null) return "Could not be read";
  return `${used.toLocaleString("en-GB")} of ${limit === null ? "unlimited" : limit.toLocaleString("en-GB")}`;
}
