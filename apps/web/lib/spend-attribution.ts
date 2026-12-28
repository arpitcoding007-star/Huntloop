/**
 * Which product feature each AI task belongs to, and what a data provider's
 * credit roughly costs (plan P1-6). Pure, so the spend screen and its tests
 * share one definition.
 *
 * Feature comes from the task name: every `ai_runs` row already names its
 * task, so no migration is needed to group spend by feature. A task missing
 * from the map shows as "Other", so a new task never disappears from the
 * totals.
 *
 * Provider credits carry no price in `provider_calls`, because the price is
 * the vendor's and changes. The figures below are list-price estimates,
 * checked December 2026, and the screen labels them as estimates. Apollo's
 * per-credit price is not published; $0.02 is an assumption.
 */

export const FEATURES = [
  "Onboarding",
  "Discovery",
  "Qualification",
  "Timing",
  "Outreach",
  "Replies",
  "Assistant",
  "Competitors",
  "Exchange",
  "Learning",
  "Other",
] as const;
export type Feature = (typeof FEATURES)[number];

const TASK_FEATURE: Record<string, Feature> = {
  research_company: "Onboarding",
  draft_icp: "Onboarding",
  draft_scoring_rules: "Onboarding",
  brief_turn: "Onboarding",
  map_business: "Onboarding",
  describe_products: "Onboarding",
  recommend_sources: "Discovery",
  extract_signals: "Discovery",
  read_supply_page: "Discovery",
  qualify_opportunity: "Qualification",
  explain_why_now: "Timing",
  personalize_message: "Outreach",
  classify_reply: "Replies",
  sales_agent: "Assistant",
  workspace_assistant: "Assistant",
  research_competitor: "Competitors",
  summarize_competitor: "Competitors",
  intake_classify: "Exchange",
  intake_turn: "Exchange",
  explain_match: "Exchange",
  cluster_demand: "Exchange",
  analyze_performance: "Learning",
  explain_performance: "Learning",
  infer_preferences: "Learning",
};

export function featureOf(task: string): Feature {
  return TASK_FEATURE[task] ?? "Other";
}

/** US cents per credit, list-price estimates (see the header). */
const CENTS_PER_CREDIT: Record<string, number> = {
  apollo: 2,
  hunter: 1.49,
  zerobounce: 1.95,
  exa: 0.7,
  firecrawl: 0.099,
};

/** Estimated cents for `credits` from `provider`; null for a provider with no estimate. */
export function providerCostCents(provider: string, credits: number): number | null {
  const rate = CENTS_PER_CREDIT[provider.toLowerCase()];
  return rate === undefined ? null : Math.round(rate * credits * 100) / 100;
}

export interface ProviderSpend {
  provider: string;
  calls: number;
  credits: number;
  /** Null when there is no estimate for this provider. */
  estimatedCents: number | null;
}

/** Calls grouped by provider, most expensive first; unpriced ones last. */
export function summariseProviders(calls: { provider: string; credits: number | string | null }[]): ProviderSpend[] {
  const by = new Map<string, { calls: number; credits: number }>();
  for (const c of calls) {
    const entry = by.get(c.provider) ?? { calls: 0, credits: 0 };
    entry.calls++;
    entry.credits += Number(c.credits ?? 0) || 0;
    by.set(c.provider, entry);
  }
  return [...by]
    .map(([provider, v]) => ({ provider, ...v, estimatedCents: providerCostCents(provider, v.credits) }))
    .sort((a, b) => (b.estimatedCents ?? -1) - (a.estimatedCents ?? -1) || b.calls - a.calls);
}
