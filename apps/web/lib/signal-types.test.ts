import { describe, expect, it } from "vitest";
import { signalTypeLabel, signalTypeOf } from "./signal-types";

describe("signal types", () => {
  it("reads a stored type as words", () => {
    expect(signalTypeLabel("funding_round")).toBe("Funding round");
    expect(signalTypeLabel("")).toBe("Unknown");
  });
  it("groups the demo events by type, not by title", () => {
    expect(signalTypeOf("Raised $12M Series A")).toBe("Funding");
    expect(signalTypeOf("Hiring 2 integration engineers")).toBe("Hiring");
    expect(signalTypeOf("Received regulatory approval")).toBe("Regulatory");
    expect(signalTypeOf("Opened a second office")).toBe("Expansion");
  });
});
