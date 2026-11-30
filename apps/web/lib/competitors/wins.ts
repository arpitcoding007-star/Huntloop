/**
 * Wins where a competitor was present — ML-27b.
 *
 * Competitors listed the deals lost to them and nothing else, which tells
 * half of the story a battlecard needs. A win "against" a competitor is a won
 * opportunity whose company carries an evidence-backed signal about that
 * competitor (they use it, are evaluating it, left it or mentioned it). It
 * says the competitor was in the picture, not that it was the alternative
 * the buyer weighed — the screen says "present", not "beat".
 *
 * Signals without evidence are left out, the rule every competitor count on
 * these screens follows (PANEL-210). Each opportunity counts once per
 * competitor however many signals point at it.
 */

export interface SignalRow {
  competitorId: string;
  hasEvidence: boolean;
  companyName: string;
  companyDeleted: boolean;
  opportunities: { id: string; status: string; deleted: boolean }[];
}

export interface CompetitorWin {
  opportunityId: string;
  companyName: string;
}

export function winsByCompetitor(rows: readonly SignalRow[]): Map<string, CompetitorWin[]> {
  const out = new Map<string, CompetitorWin[]>();
  const seen = new Set<string>();
  for (const r of rows) {
    if (!r.hasEvidence || r.companyDeleted) continue;
    for (const o of r.opportunities) {
      if (o.deleted || o.status !== "won") continue;
      const key = `${r.competitorId}|${o.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const list = out.get(r.competitorId) ?? [];
      list.push({ opportunityId: o.id, companyName: r.companyName });
      out.set(r.competitorId, list);
    }
  }
  return out;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- untyped PostgREST rows (DB-03). */
/** A `company_competitor_signals` row with `companies(name, deleted_at, opportunities(id, status, deleted_at))` embedded. */
export function toSignalRow(s: any): SignalRow {
  const company = Array.isArray(s.companies) ? s.companies[0] : s.companies;
  return {
    competitorId: String(s.competitor_id),
    hasEvidence: Boolean(s.evidence_id),
    companyName: String(company?.name ?? "A company"),
    companyDeleted: !company || Boolean(company.deleted_at),
    opportunities: (Array.isArray(company?.opportunities) ? company.opportunities : []).map((o: any) => ({
      id: String(o.id),
      status: String(o.status ?? ""),
      deleted: Boolean(o.deleted_at),
    })),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
