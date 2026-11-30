/**
 * What each source led to — ML-21.
 *
 * The Sources screen showed documents and evidence per source, which says a
 * source is being read and publishing something; it did not say whether
 * anything came of it. This follows the evidence a source produced in the
 * last YIELD_DAYS to the companies it was about, their opportunities, and
 * what those opportunities became.
 *
 * ── Credit ───────────────────────────────────────────────────────────────
 *
 * A company two sources wrote about counts for both. Splitting it would need
 * a rule for who "really" found it, and any such rule is a guess presented as
 * arithmetic; counting it twice says only what is true — both sources said
 * something about a company that went somewhere. The screen says so.
 *
 * Qualified is a hot or warm opportunity, the definition the backlog and the
 * activation card use. Meetings and wins are `outcomes` rows (0018).
 */

export const YIELD_DAYS = 90;

export interface SourceYield {
  companies: number;
  opportunities: number;
  qualified: number;
  meetings: number;
  won: number;
}

export interface YieldInput {
  /** Evidence rows from the window: which source wrote about which company. */
  evidence: { sourceId: string; companyId: string }[];
  opportunities: { id: string; companyId: string; priority: string }[];
  outcomes: { opportunityId: string; kind: string }[];
}

export function sourceYield(input: YieldInput): Map<string, SourceYield> {
  const companiesBySource = new Map<string, Set<string>>();
  for (const e of input.evidence) {
    let set = companiesBySource.get(e.sourceId);
    if (!set) companiesBySource.set(e.sourceId, (set = new Set()));
    set.add(e.companyId);
  }
  const oppsByCompany = new Map<string, { id: string; priority: string }[]>();
  for (const o of input.opportunities) {
    const list = oppsByCompany.get(o.companyId) ?? [];
    list.push(o);
    oppsByCompany.set(o.companyId, list);
  }
  const kindsByOpp = new Map<string, Set<string>>();
  for (const oc of input.outcomes) {
    let set = kindsByOpp.get(oc.opportunityId);
    if (!set) kindsByOpp.set(oc.opportunityId, (set = new Set()));
    set.add(oc.kind);
  }

  const out = new Map<string, SourceYield>();
  for (const [sourceId, companies] of companiesBySource) {
    const y: SourceYield = { companies: companies.size, opportunities: 0, qualified: 0, meetings: 0, won: 0 };
    for (const companyId of companies) {
      for (const o of oppsByCompany.get(companyId) ?? []) {
        y.opportunities++;
        if (o.priority === "hot" || o.priority === "warm") y.qualified++;
        const kinds = kindsByOpp.get(o.id);
        if (kinds?.has("meeting")) y.meetings++;
        if (kinds?.has("won")) y.won++;
      }
    }
    out.set(sourceId, y);
  }
  return out;
}

/** "12 companies · 4 qualified · 1 meeting · 0 won", or null when the source led to no company. */
export function describeYield(y: SourceYield | null | undefined): string | null {
  if (!y || y.companies === 0) return null;
  const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
  return [n(y.companies, "company", "companies"), `${y.qualified} qualified`, n(y.meetings, "meeting"), `${y.won} won`].join(" · ");
}
