import { describe, expect, it } from "vitest";
import { ROUTES } from "@huntloop/ai";
import { featureOf, providerCostCents, summariseProviders } from "./spend-attribution";

describe("spend attribution (P1-6)", () => {
  it("every routed AI task belongs to a named feature, not Other", () => {
    const unmapped = Object.keys(ROUTES).filter((task) => featureOf(task) === "Other");
    expect(unmapped).toEqual([]);
  });
  it("an unknown task shows as Other rather than vanishing", () => {
    expect(featureOf("some_future_task")).toBe("Other");
  });
  it("prices known providers and leaves the rest unpriced", () => {
    expect(providerCostCents("apollo", 10)).toBe(20);
    expect(providerCostCents("Firecrawl", 1000)).toBe(99);
    expect(providerCostCents("someone-new", 5)).toBeNull();
  });
  it("groups calls by provider, priced ones first, credits summed from strings", () => {
    const out = summariseProviders([
      { provider: "firecrawl", credits: 1 },
      { provider: "apollo", credits: "2" },
      { provider: "apollo", credits: 1 },
      { provider: "mystery", credits: null },
    ]);
    expect(out.map((p) => p.provider)).toEqual(["apollo", "firecrawl", "mystery"]);
    expect(out[0]).toEqual({ provider: "apollo", calls: 2, credits: 3, estimatedCents: 6 });
    expect(out[2]!.estimatedCents).toBeNull();
  });
});
