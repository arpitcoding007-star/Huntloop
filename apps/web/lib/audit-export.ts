import { describeAuditAction } from "./audit-labels";
import type { CsvValue } from "./csv-write";

/**
 * The activity log's columns as a file (ML-9). Pure, so the shape a security
 * reviewer receives is tested without a database. `toCsv` neutralises cells
 * that a spreadsheet would run as formulas; names and metadata here were
 * typed by people, so that matters.
 */
export const AUDIT_CSV_HEADER = [
  "when (UTC)",
  "who",
  "who (user id)",
  "what",
  "action code",
  "target type",
  "target id",
  "details",
];

export interface ExportableAuditRecord {
  action: string;
  actorId: string | null;
  actorName: string | null;
  targetType: string | null;
  targetId: string | null;
  meta: Record<string, unknown>;
  createdAt: string;
}

/** One row per entry, in the order given. An entry with no actor was Huntloop itself. */
export function auditCsvRows(records: readonly ExportableAuditRecord[]): CsvValue[][] {
  return records.map((r) => [
    r.createdAt,
    r.actorName ?? (r.actorId ? "A former member" : "Huntloop"),
    r.actorId,
    describeAuditAction(r.action),
    r.action,
    r.targetType,
    r.targetId,
    Object.keys(r.meta ?? {}).length ? JSON.stringify(r.meta) : null,
  ]);
}
