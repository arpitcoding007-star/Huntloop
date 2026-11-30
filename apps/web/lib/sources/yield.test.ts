import { describe, expect, it } from "vitest";
import { describeYield, sourceYield } from "./yield";

describe("sourceYield (ML-21)", () => {
  it("follows a source's evidence to companies, opportunities and outcomes", () => {
    const y = sourceYield({
      evidence: [
        { sourceId: "s1", companyId: "c1" },
        { sourceId: "s1", companyId: "c1" },
        { sourceId: "s1", companyId: "c2" },
        { sourceId: "s1", companyId: "c3" },
      ],
      opportunities: [
        { id: "o1", companyId: "c1", priority: "hot" },
        { id: "o2", companyId: "c2", priority: "watch" },
        { id: "o3", companyId: "c2", priority: "warm" },
      ],
      outcomes: [
        { opportunityId: "o1", kind: "meeting" },
        { opportunityId: "o1", kind: "meeting" },
        { opportunityId: "o1", kind: "won" },
        { opportunityId: "o2", kind: "lost" },
      ],
    }).get("s1");
    expect(y).toEqual({ companies: 3, opportunities: 3, qualified: 2, meetings: 1, won: 1 });
  });

  it("credits a company two sources wrote about to both", () => {
    const y = sourceYield({
      evidence: [
        { sourceId: "s1", companyId: "c1" },
        { sourceId: "s2", companyId: "c1" },
      ],
      opportunities: [{ id: "o1", companyId: "c1", priority: "hot" }],
      outcomes: [],
    });
    expect(y.get("s1")?.qualified).toBe(1);
    expect(y.get("s2")?.qualified).toBe(1);
  });

  it("leaves out a source that wrote about no company", () => {
    expect(sourceYield({ evidence: [], opportunities: [], outcomes: [] }).size).toBe(0);
  });
});

describe("describeYield", () => {
  it("reads as one line, singular where it should be", () => {
    expect(describeYield({ companies: 1, opportunities: 1, qualified: 1, meetings: 1, won: 0 })).toBe("1 company · 1 qualified · 1 meeting · 0 won");
    expect(describeYield({ companies: 12, opportunities: 5, qualified: 4, meetings: 2, won: 1 })).toBe("12 companies · 4 qualified · 2 meetings · 1 won");
  });

  it("says nothing when the source led to no company", () => {
    expect(describeYield(null)).toBeNull();
    expect(describeYield({ companies: 0, opportunities: 0, qualified: 0, meetings: 0, won: 0 })).toBeNull();
  });
});
