import { describe, expect, it } from "vitest";
import { toSignalRow, winsByCompetitor, type SignalRow } from "./wins";

const row = (over: Partial<SignalRow> = {}): SignalRow => ({
  competitorId: "k1",
  hasEvidence: true,
  companyName: "Acme",
  companyDeleted: false,
  opportunities: [{ id: "o1", status: "won", deleted: false }],
  ...over,
});

describe("winsByCompetitor (ML-27b)", () => {
  it("counts a won opportunity at a company with an evidenced signal", () => {
    expect(winsByCompetitor([row()]).get("k1")).toEqual([{ opportunityId: "o1", companyName: "Acme" }]);
  });

  it("counts each opportunity once however many signals point at it", () => {
    expect(winsByCompetitor([row(), row(), row({ competitorId: "k2" })]).get("k1")).toHaveLength(1);
    expect(winsByCompetitor([row(), row({ competitorId: "k2" })]).get("k2")).toHaveLength(1);
  });

  it("leaves out unevidenced signals, removed companies, removed or open opportunities", () => {
    const wins = winsByCompetitor([
      row({ hasEvidence: false }),
      row({ companyDeleted: true }),
      row({ opportunities: [{ id: "o2", status: "won", deleted: true }, { id: "o3", status: "qualified", deleted: false }, { id: "o4", status: "lost", deleted: false }] }),
    ]);
    expect(wins.size).toBe(0);
  });

  it("reads the embedded PostgREST shape", () => {
    const r = toSignalRow({ competitor_id: "k1", evidence_id: "e1", companies: [{ name: "Acme", deleted_at: null, opportunities: [{ id: "o1", status: "won", deleted_at: null }] }] });
    expect(r).toEqual(row());
  });
});
