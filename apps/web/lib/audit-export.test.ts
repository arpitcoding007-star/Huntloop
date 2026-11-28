import { describe, expect, it } from "vitest";
import { AUDIT_CSV_HEADER, auditCsvRows } from "./audit-export";
import { toCsv } from "./csv-write";

const base = {
  action: "member.invited",
  actorId: "u1",
  actorName: "Ana",
  targetType: "invitation",
  targetId: null,
  meta: {},
  createdAt: "2026-11-28T10:00:00.000Z",
};

/**
 * The activity log as a file (ML-9). What a security reviewer opens in a
 * spreadsheet, so each column is checked for what it says when a value is
 * missing, and for what a spreadsheet would do with it.
 */
describe("auditCsvRows", () => {
  it("writes the screen's label beside the raw action code", () => {
    const [row] = auditCsvRows([base]);
    expect(row?.[3]).not.toBe("member.invited");
    expect(row?.[4]).toBe("member.invited");
    expect(row).toHaveLength(AUDIT_CSV_HEADER.length);
  });

  it("names who did it the way the screen does", () => {
    expect(auditCsvRows([base])[0]?.[1]).toBe("Ana");
    expect(auditCsvRows([{ ...base, actorName: null }])[0]?.[1]).toBe("A former member");
    expect(auditCsvRows([{ ...base, actorId: null, actorName: null }])[0]?.[1]).toBe("Huntloop");
  });

  it("keeps details as JSON, and leaves the cell empty when there are none", () => {
    expect(auditCsvRows([{ ...base, meta: { role: "admin" } }])[0]?.[7]).toBe('{"role":"admin"}');
    expect(auditCsvRows([base])[0]?.[7]).toBeNull();
  });

  it("keeps the order it was given", () => {
    const rows = auditCsvRows([base, { ...base, action: "member.removed" }]);
    expect(rows.map((r) => r[4])).toEqual(["member.invited", "member.removed"]);
  });

  it("cannot be turned into a spreadsheet formula by a name someone typed", () => {
    const csv = toCsv(AUDIT_CSV_HEADER, auditCsvRows([{ ...base, actorName: "=SUM(1,1)" }]));
    expect(csv).toContain(`"'=SUM(1,1)"`);
    expect(csv).not.toMatch(/(^|,)=SUM/m);
  });
});
