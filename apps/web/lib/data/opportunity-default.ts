import "server-only";
import type { ListFilter } from "../opportunities/list";
import { getOnboardingState } from "./onboarding";
import { personalize } from "./personalization";

/**
 * The band this person's list opens on when the address names none (§14.2).
 * Only "hot" is one band; the other role defaults are wider, so they open on
 * everything.
 */
export async function defaultListFilter(org: string): Promise<ListFilter> {
  const onboarding = await getOnboardingState(org);
  return personalize(onboarding?.role ?? null, onboarding?.goals ?? [], org).defaultFilter === "hot" ? "hot" : "all";
}
