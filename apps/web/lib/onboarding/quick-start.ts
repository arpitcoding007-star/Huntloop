import type { IcpDraft } from "@huntloop/ai";

/**
 * The short hunt path: what it takes from a drafted profile, and when it must
 * hand the person back to the full ICP screen instead.
 *
 * ── Why a short path at all ──────────────────────────────────────────────
 *
 * The full hunt path asked for goals, then a profile review, then a sources
 * review before a single company was found: eight screens and an inbox check.
 * Goals only order the dashboard, the profile is drafted from the person's own
 * site, and recommended sources were already pre-accepted. So after the
 * research is confirmed, the short path accepts all three and goes straight to
 * the first run. Each one is still shown, labelled as assumed, and editable,
 * on the first-results screen and in settings.
 *
 * ── Why it can refuse ────────────────────────────────────────────────────
 *
 * The ICP screen will not save without five things (a segment or industry, a
 * size band, a region, a trigger, a job title), because a search with none of
 * them matches everything or nothing. A draft from a thin site often leaves
 * one empty. The short path keeps exactly the same bar: when anything is
 * missing it saves nothing and opens the ICP screen, where the gaps are named.
 */

/** The goals the short path assumes: find new companies, and say which are ready. */
export const QUICK_START_GOALS = ["discover", "qualify"] as const;

/** The ICP step's payload, built from a draft exactly as the screen pre-fills it. */
export interface QuickIcpPayload {
  segments: string[];
  industries: string[];
  sizes: string[];
  regions: string[];
  triggers: string[];
  technologies: string[];
  businessModels: string[];
  painPoints: string[];
  useCases: string[];
  exampleCompanies: string[];
  exclusions: string[];
  personaName: string;
  titles: string[];
  seniority: string[];
  departments: string[];
  excludeTitles: string[];
}

/** Mirrors `fromDraft` in `app/(onboarding)/welcome/icp/IcpStep.tsx`. */
export function draftToPayload(draft: IcpDraft): QuickIcpPayload {
  const v = (f: { values: string[] } | null | undefined) => f?.values ?? [];
  return {
    segments: v(draft.segments),
    industries: v(draft.industries),
    sizes: v(draft.sizes),
    regions: v(draft.regions),
    triggers: v(draft.triggers),
    technologies: v(draft.technologies),
    businessModels: v(draft.businessModels),
    painPoints: v(draft.painPoints),
    useCases: v(draft.useCases),
    exampleCompanies: [],
    exclusions: v(draft.exclusions),
    personaName: draft.persona?.name ?? "",
    titles: draft.persona?.titles ?? [],
    seniority: draft.persona?.seniority ?? [],
    departments: draft.persona?.departments ?? [],
    excludeTitles: [],
  };
}

/**
 * What the ICP screen would list under "Still needed". Empty means the draft
 * clears the same bar a person pressing Continue would have to clear.
 */
export function missingForSearch(p: QuickIcpPayload): string[] {
  return [
    p.segments.length === 0 && p.industries.length === 0 && "a segment or industry",
    p.sizes.length === 0 && "a size band",
    p.regions.length === 0 && "a region",
    p.triggers.length === 0 && "a trigger",
    p.titles.length === 0 && "a job title",
  ].filter((m): m is string => Boolean(m));
}

/**
 * The one-sentence assumption shown above the first results, so a wrong guess
 * is caught at the moment it matters rather than after a week of bad leads.
 * Null when there is nothing specific enough to say.
 */
export function assumptionSentence(icp: {
  segments: string[];
  industries: string[];
  titles: string[];
}): string | null {
  const who = (icp.segments.length > 0 ? icp.segments : icp.industries).slice(0, 2);
  if (who.length === 0) return null;
  const buyers = icp.titles.slice(0, 2);
  const list = (xs: string[]) => (xs.length === 2 ? `${xs[0]} and ${xs[1]}` : xs[0]);
  return buyers.length > 0
    ? `We assumed you sell to ${list(who)}, and that ${list(buyers)} make the decision.`
    : `We assumed you sell to ${list(who)}.`;
}
