import { describe, expect, it } from "vitest";
import { NEAR_SHARE, usageLevel, usageText } from "./usage-level";

/**
 * ML-30: when the usage card warns. The edges matter: a warning that arrives
 * at 100% is a refusal with extra steps, and one at 10% is noise.
 */
describe("usageLevel", () => {
  it("is ok below four fifths of the limit", () => {
    expect(usageLevel(0, 100)).toBe("ok");
    expect(usageLevel(79, 100)).toBe("ok");
  });

  it("warns from four fifths of the limit", () => {
    expect(NEAR_SHARE).toBe(0.8);
    expect(usageLevel(80, 100)).toBe("near");
    expect(usageLevel(99, 100)).toBe("near");
    expect(usageLevel(8, 10)).toBe("near");
  });

  it("is at the limit when used reaches it, or the plan allows none", () => {
    expect(usageLevel(100, 100)).toBe("at");
    expect(usageLevel(120, 100)).toBe("at");
    expect(usageLevel(0, 0)).toBe("at");
  });

  it("never warns on an unlimited plan", () => {
    expect(usageLevel(1_000_000, null)).toBe("unlimited");
  });

  it("says unknown, not unlimited, when the counter could not be read", () => {
    expect(usageLevel(0, null, false)).toBe("unknown");
    expect(usageLevel(null, 100)).toBe("unknown");
  });
});

describe("usageText", () => {
  it("reads as a count of a limit", () => {
    expect(usageText(412, 1000)).toBe("412 of 1,000");
    expect(usageText(3, null)).toBe("3 of unlimited");
    expect(usageText(0, null, false)).toBe("Could not be read");
  });
});
