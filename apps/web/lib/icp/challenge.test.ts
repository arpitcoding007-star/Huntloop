import { describe, expect, it } from "vitest";
import { challengeIcp, type IcpForChallenge } from "@huntloop/db/icp-challenge";
import { REGION_OPTIONS, SIZE_BANDS } from "../onboarding/steps";

const FOCUSED: IcpForChallenge = {
  segments: ["Freight brokers"],
  sizes: ["51–200"],
  regions: ["Europe"],
  triggers: ["Opened a new office"],
  exclusions: [],
  exampleCompanies: ["flexport.com"],
  personas: 1,
};
const PROVEN = { proofPoints: ["12 customers"], otherSide: "A benchmark" };
const ids = (icp: Partial<IcpForChallenge>, business = PROVEN as Parameters<typeof challengeIcp>[1]) =>
  challengeIcp({ ...FOCUSED, ...icp }, business).map((c) => c.id);

describe("challengeIcp", () => {
  it("says nothing about a focused profile with proof", () => {
    expect(ids({})).toEqual([]);
  });

  it("questions a profile that matches most companies", () => {
    expect(ids({ segments: [], sizes: [], regions: [], triggers: [], personas: 0 })).toEqual(["no-segment", "any-size", "any-region", "no-trigger", "no-buyer"]);
    expect(ids({ segments: ["B2B"] })).toEqual(["vague-segment"]);
    expect(ids({ segments: ["a1", "b1", "c1", "d1", "e1"] })).toEqual(["many-segments"]);
    expect(ids({ sizes: [...SIZE_BANDS] })).toEqual(["any-size"]);
    expect(ids({ regions: [REGION_OPTIONS.at(-1)!] })).toEqual(["any-region"]);
  });

  it("counts industries as a named market", () => {
    expect(ids({ segments: [], industries: ["Freight"] })).toEqual([]);
  });

  it("does not ask for a buyer where the screen cannot know one", () => {
    expect(ids({ personas: null })).toEqual([]);
  });

  it("questions aiming at large companies with no proof, by the app's own size bands", () => {
    const none = { proofPoints: [], otherSide: "A benchmark" };
    expect(ids({ sizes: ["1001–5000"] }, none)).toEqual(["large-without-proof"]);
    expect(ids({ sizes: ["5000+"] }, none)).toEqual(["large-without-proof"]);
    expect(ids({ sizes: ["201–1000"] }, none)).toEqual([]);
    expect(ids({ exampleCompanies: [] }, none)).toEqual(["untested"]);
  });

  it("asks what the other side gets", () => {
    expect(ids({}, { ...PROVEN, otherSide: " " })).toEqual(["no-other-side"]);
  });
});
