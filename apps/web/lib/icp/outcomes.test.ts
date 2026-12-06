import { describe, expect, it } from "vitest";
import { parseCriteria } from "@huntloop/db/icp";
import { criterionOutcomes, offProfileWins, type ClosedCompany } from "./outcomes";

const co = (over: Partial<ClosedCompany>): ClosedCompany => ({ industry: null, region: null, country: null, employeeCount: null, outcome: "won", ...over });

describe("criterionOutcomes (ML-20)", () => {
  const criteria = parseCriteria({ industries: ["Fintech"], regions: ["Europe"], employeeRange: { min: 11, max: 200 } });

  it("counts closed deals per criterion and the wins outside every criterion", () => {
    const rows = criterionOutcomes(criteria, [
      co({ industry: "Fintech infrastructure", employeeCount: 50 }),
      co({ industry: "fintech", outcome: "lost" }),
      co({ region: "Western Europe", outcome: "lost" }),
      co({ industry: "Retail", employeeCount: 5000 }),
      co({ industry: "Retail", employeeCount: 9000, outcome: "lost" }),
    ]);
    expect(rows.map((r) => [r.criterion, r.value, r.won, r.lost])).toEqual([
      ["Industry", "Fintech", 1, 1],
      ["Region", "Europe", 0, 1],
      ["Size", "11–200 employees", 1, 0],
      ["Outside the profile", "Matched none of the criteria above", 1, 1],
    ]);
  });

  it("gives a win rate only from ten closed deals", () => {
    const nine = Array.from({ length: 9 }, () => co({ industry: "Fintech" }));
    expect(criterionOutcomes(criteria, nine)[0]!.winRate).toBeNull();
    const ten = [...nine, co({ industry: "Fintech", outcome: "lost" })];
    expect(criterionOutcomes(criteria, ten)[0]!.winRate).toBeCloseTo(0.9);
  });

  it("reads size bands when there is no explicit range, and an open top end", () => {
    const rows = criterionOutcomes(parseCriteria({ sizes: ["201-1000", "1000+"] }), [co({ employeeCount: 5000 }), co({ employeeCount: 20 })]);
    expect(rows[0]!.value).toMatch(/^201\+ employees$/);
    expect(rows[0]!.won).toBe(1);
    expect(rows[1]!.won).toBe(1);
  });

  it("says nothing for a profile with no comparable criterion (segments alone)", () => {
    expect(criterionOutcomes(parseCriteria({ segments: ["B2B SaaS"] }), [co({})])).toEqual([]);
  });

  it("does not match a company whose field is unknown", () => {
    const rows = criterionOutcomes(criteria, [co({})]);
    expect(rows.slice(0, 3).every((r) => r.won + r.lost === 0)).toBe(true);
    expect(rows[3]!.won).toBe(1);
  });
});

describe("offProfileWins (ML-44)", () => {
  const criteria = parseCriteria({ industries: ["Fintech"] });
  const say = (companies: ClosedCompany[]) => offProfileWins(criterionOutcomes(criteria, companies), companies);

  it("says how many wins matched no criterion", () => {
    expect(say([co({ industry: "Fintech" }), co({ industry: "Retail" }), co({ industry: "Retail" })])).toBe(
      "2 of 3 wins matched none of this profile's criteria. If they are deals you want more of, the profile may be too narrow.",
    );
  });

  it("says all, or the only one, when no win matched", () => {
    expect(say([co({ industry: "Retail" }), co({ industry: "Health" })])).toMatch(/^All 2 wins matched/);
    expect(say([co({ industry: "Retail" })])).toMatch(/^Your only win matched/);
  });

  it("stays quiet when every win matched, or when only losses fell outside", () => {
    expect(say([co({ industry: "Fintech" }), co({ industry: "Retail", outcome: "lost" })])).toBeNull();
    expect(say([co({ industry: "Retail", outcome: "lost" })])).toBeNull();
  });
});
