import { describe, expect, it } from "vitest";
import type { CompetitorDetail, CompetitorProfileView } from "../data/competitor-intel";
import { battlecardFacts } from "./battlecard-facts";

const profile = (over: Partial<CompetitorProfileView> = {}): CompetitorProfileView => ({
  positioning: "The CRM for small teams.",
  valueProp: null,
  pricingModel: "Per seat, monthly.",
  targetMarkets: ["SMB"],
  products: [],
  differentiators: [],
  customerExamples: [],
  strengths: [],
  icpOverlap: [],
  researchedAt: "2026-11-01T00:00:00Z",
  claims: {},
  ...over,
});

const detail = (over: Partial<CompetitorDetail> = {}): CompetitorDetail => ({
  id: "k1",
  name: "Rival",
  domain: "rival.example",
  tier: "direct",
  origin: "manual",
  status: "active",
  ourAdvantage: null,
  theirAdvantage: null,
  prospectCustomers: false,
  lastResearchedAt: null,
  researchRequestedAt: null,
  customersSoughtAt: null,
  positioning: null,
  signals: { uses: 0, evaluating: 0, former: 0, mentions: 0, partner: 0 },
  losses: 0,
  profile: null,
  companies: [],
  lossList: [],
  winList: [],
  prospected: 0,
  ...over,
});

describe("battlecardFacts", () => {
  it("says plainly when there is no record yet", () => {
    const facts = battlecardFacts(detail());
    expect(facts.map((f) => f.text)).toEqual([
      "No deal has yet been won where they were present or lost to them.",
    ]);
  });

  it("puts the team's own words first, then the record, then their claims", () => {
    const facts = battlecardFacts(
      detail({
        ourAdvantage: "the buyer needs research, not just a list",
        winList: [{ opportunityId: "o1", companyName: "Acme" }],
        lossList: [{ opportunityId: "o2", companyName: "Beta", reason: "cheaper", occurredAt: "2026-11-02T00:00:00Z" }],
        profile: profile(),
      }),
    );
    const texts = facts.map((f) => f.text);
    expect(texts[0]).toMatch(/^Your team wrote that you win when/);
    expect(texts[1]).toBe("Deals won where they were present: 1. Deals recorded as lost to them: 1.");
    expect(texts[2]).toBe("A deal with Beta was lost to them because: cheaper");
    expect(texts.slice(3).every((t) => t.startsWith("They say"))).toBe(true);
  });

  it("numbers ids in order", () => {
    const facts = battlecardFacts(detail({ profile: profile() }));
    expect(facts.map((f) => f.id)).toEqual(facts.map((_, i) => `f${i + 1}`));
  });

  it("counts only evidenced, competitive relationships among prospects", () => {
    const base = { name: "X", observedAt: null, opportunityId: null };
    const facts = battlecardFacts(
      detail({
        companies: [
          { ...base, companyId: "c1", relationship: "uses", hasEvidence: true },
          { ...base, companyId: "c2", relationship: "uses", hasEvidence: true },
          { ...base, companyId: "c3", relationship: "evaluating", hasEvidence: false },
          { ...base, companyId: "c4", relationship: "partner", hasEvidence: true },
        ],
      }),
    );
    expect(facts.map((f) => f.text)).toContain("Among your prospects, with evidence: 2 use them.");
  });

  it("caps loss reasons at five and skips empty ones", () => {
    const lossList = Array.from({ length: 8 }, (_, i) => ({
      opportunityId: `o${i}`,
      companyName: null,
      reason: i === 0 ? "  " : `reason ${i}`,
      occurredAt: "2026-11-02T00:00:00Z",
    }));
    const reasons = battlecardFacts(detail({ lossList })).filter((f) => f.text.includes("because"));
    expect(reasons).toHaveLength(5);
    expect(reasons[0]!.text).toBe("A deal was lost to them because: reason 1");
  });
});
