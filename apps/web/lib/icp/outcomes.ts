import { bandsToRange, type IcpCriteria } from "@huntloop/db/icp";
import { MIN_SEGMENT } from "../performance/compute";

/**
 * Won and lost by profile criterion — ML-20.
 *
 * The profile proposal (`icp-proposal.ts`) learns from what people took on
 * and turned down. This adds what happened at the end: for each criterion of
 * the active profile, the closed deals at companies that match it, and the
 * closed deals that matched none of them — the wins that came from outside
 * the profile, which is where a profile is most likely to be wrong.
 *
 * ── Matching ─────────────────────────────────────────────────────────────
 *
 * Industries: a case-insensitive substring of the company's industry, the
 * looseness `isExcluded` uses for the same field. Regions: of its region or
 * country. Size: inside the employee range the size bands (or the explicit
 * range) describe. Segments are free-text market descriptions with no field
 * to compare against, so they are left out rather than guessed at, and the
 * screen says so.
 *
 * A win rate is shown from MIN_SEGMENT closed deals, the rule every rate in
 * the product follows.
 */

export interface ClosedCompany {
  industry: string | null;
  region: string | null;
  country: string | null;
  employeeCount: number | null;
  outcome: "won" | "lost";
}

export interface CriterionOutcome {
  /** "Industry", "Region", "Size", or "Outside the profile". */
  criterion: string;
  value: string;
  won: number;
  lost: number;
  /** won ÷ (won + lost), from MIN_SEGMENT closed deals; null below. */
  winRate: number | null;
}

const has = (hay: string | null, needle: string) => Boolean(hay) && hay!.toLowerCase().includes(needle.trim().toLowerCase());

export function criterionOutcomes(criteria: IcpCriteria, companies: readonly ClosedCompany[]): CriterionOutcome[] {
  const tests: { criterion: string; value: string; match: (c: ClosedCompany) => boolean }[] = [];
  for (const term of criteria.industries ?? []) {
    if (term.trim()) tests.push({ criterion: "Industry", value: term, match: (c) => has(c.industry, term) });
  }
  for (const term of criteria.regions ?? []) {
    if (term.trim()) tests.push({ criterion: "Region", value: term, match: (c) => has(c.region, term) || has(c.country, term) });
  }
  const range = criteria.employeeRange ?? (criteria.sizes?.length ? bandsToRange(criteria.sizes) : null);
  if (range && (range.min !== null || range.max !== null)) {
    const label = range.max === null ? `${range.min}+ employees` : `${range.min ?? 0}–${range.max} employees`;
    tests.push({
      criterion: "Size",
      value: label,
      match: (c) => c.employeeCount !== null && (range.min === null || c.employeeCount >= range.min) && (range.max === null || c.employeeCount <= range.max),
    });
  }
  if (tests.length === 0) return [];

  const row = (criterion: string, value: string, list: readonly ClosedCompany[]): CriterionOutcome => {
    const won = list.filter((c) => c.outcome === "won").length;
    const lost = list.length - won;
    return { criterion, value, won, lost, winRate: list.length >= MIN_SEGMENT ? won / list.length : null };
  };

  const out = tests.map((t) => row(t.criterion, t.value, companies.filter(t.match)));
  const outside = companies.filter((c) => !tests.some((t) => t.match(c)));
  out.push(row("Outside the profile", "Matched none of the criteria above", outside));
  return out;
}

/**
 * The sentence above the table when wins came from outside the profile
 * (ML-44), or null when none did. Counts, not a rate: two of three wins is
 * worth reading even below MIN_SEGMENT, and a rate would not be shown there.
 * "Your" deals include the ones added by hand or imported, which carry no
 * profile, because those are the wins a profile most often misses.
 */
export function offProfileWins(rows: readonly CriterionOutcome[], companies: readonly ClosedCompany[]): string | null {
  const outside = rows.find((r) => r.criterion === "Outside the profile");
  const wins = companies.filter((c) => c.outcome === "won").length;
  if (!outside || outside.won === 0 || wins === 0) return null;
  const share = outside.won === wins ? (wins === 1 ? "Your only win" : `All ${wins} wins`) : `${outside.won} of ${wins} wins`;
  return `${share} matched none of this profile's criteria. If they are deals you want more of, the profile may be too narrow.`;
}
