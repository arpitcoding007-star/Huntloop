import type { Plan, PlanLimits } from "../../../lib/data/plans";

/**
 * What the free plan includes, in a visitor's words.
 *
 * The numbers are the `plans` row every limit in the product is checked
 * against, never typed here, so this page cannot promise more than a workspace
 * then allows. The words say what is counted, because "AI runs" means nothing
 * to somebody who has not used Huntloop yet.
 */
export interface Included {
  key: keyof PlanLimits;
  amount: string;
  what: string;
  detail: string;
}

const WORDS: { key: keyof PlanLimits; one: string; many: string; detail: string }[] = [
  { key: "opportunities", one: "opportunity a month", many: "opportunities a month", detail: "A company that fits you, saved with the reasons and where each one was read." },
  { key: "aiRuns", one: "AI task a month", many: "AI tasks a month", detail: "Reading a website, judging a company or writing a draft is one each." },
  { key: "enrich", one: "contact lookup a month", many: "contact lookups a month", detail: "Finding the work details of one person at a company you chose." },
  { key: "seats", one: "person", many: "people", detail: "You and your team, counting invitations that are still open." },
  { key: "emails", one: "email a month sent by Huntloop", many: "emails a month sent by Huntloop", detail: "Sent from your own mailbox, after you approve them." },
];

/** The free plan, or null when the catalogue has none that costs nothing. */
export function freePlan(plans: readonly Plan[]): Plan | null {
  return plans.find((p) => p.id === "free" && p.priceCents === 0) ?? null;
}

/** What the plan includes. A limit of nothing is not "included": see `leftOut`. */
export function included(plan: Plan): Included[] {
  return WORDS.filter((w) => plan.limits[w.key] !== 0).map((w) => {
    const n = plan.limits[w.key];
    /* No limit in the catalogue means no limit in the product (`usage_limit`). */
    return { key: w.key, amount: n === null ? "Unlimited" : n.toLocaleString("en"), what: n === 1 ? w.one : w.many, detail: w.detail };
  });
}

/** Whether the free plan sends email. It does not today, and the page has to say so. */
export function sendsEmail(plan: Plan): boolean {
  return plan.limits.emails !== 0;
}
