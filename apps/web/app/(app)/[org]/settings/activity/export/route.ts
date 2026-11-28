import { toCsv } from "../../../../../../lib/csv-write";
import { auditCsvRows, AUDIT_CSV_HEADER } from "../../../../../../lib/audit-export";
import { listAuditForExport, recordAudit } from "../../../../../../lib/data/audit";
import { canAdmin, currentViewer } from "../../../../../../lib/data/membership";
import { requireOrgId } from "../../../../../../lib/data/org";
import { resolveDataSource } from "../../../../../../lib/data/source";

/**
 * The activity log as CSV (ML-9): GET `/{org}/settings/activity/export`.
 *
 * A security review asks for an exportable record of administrative actions,
 * and the screen shows the newest 200. This is the whole trail, oldest first,
 * with the same labels the screen uses and the raw action code beside them
 * so a reviewer can filter by either.
 *
 * Owners and admins only, checked here as well as by `audit_read` underneath:
 * a member would otherwise download an empty file that reads as "nothing
 * happened". A non-member gets the same 404 as a workspace that does not
 * exist. The download is itself recorded, as `data.exported`.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) return new Response("Not found", { status: 404 });
  if (!canAdmin(viewer)) return new Response("Only owners and admins can export the activity log.", { status: 403 });

  const { db } = await resolveDataSource();
  if (!db) return new Response("This deployment has no database connected, so there is no activity log to export.", { status: 409 });

  const orgId = await requireOrgId(org, "exportActivityLog");
  const { records, truncated } = await listAuditForExport(db, orgId);
  await recordAudit(db, orgId, { action: "data.exported", targetType: "activity_log", meta: { rows: records.length, truncated } });

  const day = new Date().toISOString().slice(0, 10);
  return new Response(toCsv(AUDIT_CSV_HEADER, auditCsvRows(records)), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="huntloop-${org}-activity-${day}.csv"`,
      "cache-control": "no-store",
      ...(truncated ? { "x-huntloop-truncated": "true" } : {}),
    },
  });
}
