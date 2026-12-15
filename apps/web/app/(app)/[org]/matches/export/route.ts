import { toCsv } from "../../../../../lib/csv-write";
import { recordAudit } from "../../../../../lib/data/audit";
import { canWrite, currentViewer } from "../../../../../lib/data/membership";
import { requireOrgId } from "../../../../../lib/data/org";
import { resolveDataSource } from "../../../../../lib/data/source";
import { readWaiting } from "../../../../../lib/data/waiting";

const BAND = { likely: "Looks right", possible: "Might fit", unlikely: "Doesn't fit" } as const;

/**
 * The whole sorted list as CSV: GET `/{org}/matches/export`. Company facts
 * only, no people. The ones that don't fit are included with their reason, so
 * a wrong exclusion can be found.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) return new Response("Not found", { status: 404 });
  if (!canWrite(viewer)) return new Response("Your role is read-only, so it cannot export the list.", { status: 403 });
  const { db } = await resolveDataSource();
  if (!db) return new Response("This deployment has no database connected, so there is no list to export.", { status: 409 });

  const orgId = await requireOrgId(org, "exportMatches");
  const { companies, truncated } = await readWaiting(db, orgId);
  await recordAudit(db, orgId, { action: "data.exported", targetType: "companies", meta: { rows: companies.length, truncated } });

  return new Response(
    toCsv(
      ["Company", "Website", "Industry", "Place", "Employees", "Fit", "Why"],
      companies.map((c) => [c.name, c.domain, c.industry, c.place, c.employees, BAND[c.band], c.why]),
    ),
    {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="huntloop-${org}-companies-${new Date().toISOString().slice(0, 10)}.csv"`,
        "cache-control": "no-store",
      },
    },
  );
}
