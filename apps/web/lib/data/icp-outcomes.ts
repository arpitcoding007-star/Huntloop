import { must } from "@huntloop/db";
import "server-only";
import { parseIcp } from "@huntloop/db/icp";
import { criterionOutcomes, offProfileWins, type ClosedCompany, type CriterionOutcome } from "../icp/outcomes";
import { currentViewer } from "./membership";
import { resolveDataSource } from "./source";

/** Enough closed deals to see a pattern, bounded so the read stays cheap. */
const LIMIT = 2000;

export interface IcpOutcomesView {
  icpName: string;
  closed: number;
  rows: CriterionOutcome[];
  /** ML-44: the wins that matched no criterion, as a sentence, or null. */
  offProfile: string | null;
}

/**
 * Won and lost by criterion for the active profile (ML-20), or null with no
 * live database, no active profile, no comparable criterion or no closed
 * deal. The counting rule is `lib/icp/outcomes.ts`. This profile's
 * opportunities count, and so do those with no profile at all (added by hand
 * or imported, ML-44): those are the wins a profile most often misses. A deal
 * found for another profile does not: it was judged against other criteria.
 */
export async function getIcpOutcomes(orgSlug: string): Promise<IcpOutcomesView | null> {
  const { db } = await resolveDataSource();
  if (!db) return null;
  const viewer = await currentViewer(orgSlug);
  if (!viewer || viewer.kind !== "member") return null;
  const orgId = viewer.orgId;

  const { data: icpRow } = await must(
    db
      .from("icps")
      .select("id, name, criteria, negative_criteria")
      .eq("org_id", orgId)
      .eq("is_active", true)
      .is("deleted_at", null)
      .maybeSingle(),
    "your customer profile",
  );
  if (!icpRow) return null;
  let criteria;
  try {
    criteria = parseIcp(icpRow.criteria, icpRow.negative_criteria).criteria;
  } catch {
    return null;
  }

  const { data, error } = await db
    .from("opportunities")
    .select("status, companies!inner(industry, region, country, employee_count)")
    .limit(LIMIT)
    .eq("org_id", orgId)
    .or(`icp_id.eq.${icpRow.id},icp_id.is.null`)
    .in("status", ["won", "lost"])
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });
  if (error) throw new Error(`getIcpOutcomes: ${error.message}`);

  /* eslint-disable-next-line @typescript-eslint/no-explicit-any -- embedded-select rows (DB-03). */
  const companies: ClosedCompany[] = ((data ?? []) as any[]).flatMap((r) => {
    const c = Array.isArray(r.companies) ? r.companies[0] : r.companies;
    if (!c) return [];
    return [
      {
        industry: typeof c.industry === "string" ? c.industry : null,
        region: typeof c.region === "string" ? c.region : null,
        country: typeof c.country === "string" ? c.country : null,
        employeeCount: typeof c.employee_count === "number" ? c.employee_count : null,
        outcome: r.status === "won" ? ("won" as const) : ("lost" as const),
      },
    ];
  });
  if (companies.length === 0) return null;
  const rows = criterionOutcomes(criteria, companies);
  return rows.length
    ? { icpName: String(icpRow.name ?? "Your profile"), closed: companies.length, rows, offProfile: offProfileWins(rows, companies) }
    : null;
}
