import { describe, expect, it } from "vitest";
import { MAX_MATCHES, planOverlap, rankMatches, type MatchCandidate } from "./rank";

const NOW = new Date("2026-12-15T12:00:00Z");
const c = (o: Partial<MatchCandidate> & { id: string }): MatchCandidate => ({
  company: o.id, domain: `${o.id}.com`, industry: "Logistics", place: "Germany", priority: "warm", score: 60, trigger: null,
  person: null, whyNow: null, problem: null, theyGet: null, priorityReason: "Good fit.", ...o,
});
const ctx = { plans: [] as string[], meetings: new Map(), now: NOW };

describe("rankMatches", () => {
  it("never shows an ignored company and stops at the limit", () => {
    expect(rankMatches([c({ id: "a", priority: "ignore", score: 99 })], ctx)).toEqual([]);
    expect(rankMatches(Array.from({ length: 30 }, (_, i) => c({ id: `x${i}` })), ctx)).toHaveLength(MAX_MATCHES);
  });

  it("moves a company up for a fresh reason, and says so", () => {
    const [first] = rankMatches([c({ id: "old" }), c({ id: "fresh", trigger: { label: "New office", date: "2026-12-10" } })], ctx);
    expect(first!.id).toBe("fresh");
    expect(first!.reasons.map((r) => r.kind)).toEqual(["fit", "timing"]);
    expect(rankMatches([c({ id: "x", trigger: { label: "New office", date: "2026-06-10" } })], ctx)[0]!.reasons).toHaveLength(1);
  });

  it("learns from meetings with similar companies, once there are enough", () => {
    const meetings = (worth: number, not: number) => ({ ...ctx, meetings: new Map([["logistics", { worth, not }]]) });
    const rank = (m: ReturnType<typeof meetings>) => rankMatches([c({ id: "a" })], m)[0]!;
    const base = rankMatches([c({ id: "a" })], ctx)[0]!.rank;
    expect(rank(meetings(1, 0)).rank).toBe(base);
    expect(rank(meetings(3, 1)).rank).toBeGreaterThan(base);
    expect(rank(meetings(0, 2)).rank).toBeLessThan(base);
    expect(rank(meetings(0, 2)).reasons.at(-1)!.text).toBe("None of your 2 meetings in Logistics were worth it.");
  });
});

describe("planOverlap", () => {
  it("takes a named place, or two words in prose, never one common word", () => {
    expect(planOverlap(c({ id: "a" }), ["Opening in Germany in March"])).toBe("germany");
    expect(planOverlap(c({ id: "a", whyNow: "Their warehouse moves in spring" }), ["A warehouse product"])).toBeNull();
    expect(planOverlap(c({ id: "a", whyNow: "Warehouse robotics pilot" }), ["Launching warehouse robotics"])).toBe("warehouse, robotics");
    expect(planOverlap(c({ id: "a", whyNow: "New customers every month" }), ["More customers next month"])).toBeNull();
  });
});
