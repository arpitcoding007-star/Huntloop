import { describe, expect, it } from "vitest";
import { midSentence } from "./needs-you";

describe("UX-105: a trigger label inside a sentence", () => {
  it("lower-cases only an ordinary first word", () => {
    expect(midSentence("Raised $12M Series A")).toBe("raised $12M Series A");
    expect(midSentence("Hiring a Head of Platform")).toBe("hiring a Head of Platform");
  });
  it("leaves an acronym, a figure or a name-like word alone", () => {
    expect(midSentence("SOC 2 audit announced")).toBe("SOC 2 audit announced");
    expect(midSentence("$12M Series A")).toBe("$12M Series A");
    expect(midSentence("OpenAI partnership")).toBe("OpenAI partnership");
  });
});
