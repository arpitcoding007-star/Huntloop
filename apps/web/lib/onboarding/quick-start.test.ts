import { describe, expect, it } from "vitest";
import type { IcpDraft } from "@huntloop/ai";
import { assumptionSentence, draftToPayload, missingForSearch } from "./quick-start";

const field = (...values: string[]) => ({ values }) as unknown as NonNullable<IcpDraft["segments"]>;

const complete = {
  segments: field("Capital-markets trading firms"),
  industries: null,
  sizes: field("51–200"),
  regions: field("North America"),
  triggers: field("Hiring trading-systems engineers"),
  technologies: null,
  businessModels: null,
  painPoints: null,
  useCases: null,
  exclusions: null,
  persona: { name: "Engineering lead", titles: ["CTO", "Head of Engineering"], seniority: [], departments: [] },
} as unknown as IcpDraft;

describe("draftToPayload", () => {
  it("turns null fields into empty lists and keeps the persona", () => {
    const p = draftToPayload(complete);
    expect(p.segments).toEqual(["Capital-markets trading firms"]);
    expect(p.industries).toEqual([]);
    expect(p.titles).toEqual(["CTO", "Head of Engineering"]);
    expect(p.exampleCompanies).toEqual([]);
  });
});

describe("missingForSearch", () => {
  it("passes a draft with all five required fields", () => {
    expect(missingForSearch(draftToPayload(complete))).toEqual([]);
  });

  it("accepts an industry in place of a segment", () => {
    const p = draftToPayload({ ...complete, segments: null, industries: field("Fintech") } as IcpDraft);
    expect(missingForSearch(p)).toEqual([]);
  });

  it("names every gap, in the screen's order", () => {
    const p = draftToPayload({ ...complete, segments: null, regions: null, persona: null } as IcpDraft);
    expect(missingForSearch(p)).toEqual(["a segment or industry", "a region", "a job title"]);
  });
});

describe("assumptionSentence", () => {
  it("names who and the buyers", () => {
    expect(
      assumptionSentence({ segments: ["Trading firms"], industries: [], titles: ["CTO", "Head of Engineering", "VP"] }),
    ).toBe("We assumed you sell to Trading firms, and that CTO and Head of Engineering make the decision.");
  });

  it("falls back to industries and omits buyers when there are none", () => {
    expect(assumptionSentence({ segments: [], industries: ["Fintech"], titles: [] })).toBe(
      "We assumed you sell to Fintech.",
    );
  });

  it("says nothing when it knows nothing specific", () => {
    expect(assumptionSentence({ segments: [], industries: [], titles: ["CTO"] })).toBeNull();
  });
});
