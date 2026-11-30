import { describe, expect, it } from "vitest";
import { validateExpression } from "@huntloop/db/rules";
import { suggestRules, type Correction } from "./override-patterns";

const down = (industry: string | null, n: number): Correction[] => Array.from({ length: n }, () => ({ industry, system: "hot", human: "watch" }));
const up = (industry: string, human: string, n: number): Correction[] => Array.from({ length: n }, () => ({ industry, system: "watch", human }));

describe("suggestRules (ML-23)", () => {
  it("proposes lowering an industry a person marked down three times", () => {
    const [s] = suggestRules(down("Fintech", 3));
    expect(s).toMatchObject({ industry: "Fintech", direction: "down", count: 3, effect: "adjust", weight: -15, intent: "penalty" });
    expect(s!.expression).toEqual({ field: "company.industry", op: "includes", value: "Fintech" });
    expect(() => validateExpression(s!.expression)).not.toThrow();
  });

  it("needs three, in one direction: two is noise, mixed is not a pattern", () => {
    expect(suggestRules(down("Fintech", 2))).toEqual([]);
    expect(suggestRules([...down("Fintech", 3), ...up("Fintech", "hot", 1)])).toEqual([]);
  });

  it("proposes a floor at the priority people most often chose when they moved it up", () => {
    const [s] = suggestRules([...up("Logistics", "warm", 2), ...up("Logistics", "hot", 1)]);
    expect(s).toMatchObject({ direction: "up", effect: "floor", floorPriority: "warm", weight: null, name: "Keep Logistics companies at warm or above" });
  });

  it("groups industries case-insensitively and ignores unknown industries and no-op corrections", () => {
    const rows: Correction[] = [
      { industry: "fintech", system: "hot", human: "ignore" },
      { industry: "FinTech ", system: "warm", human: "watch" },
      { industry: "Fintech", system: "hot", human: "warm" },
      ...down(null, 5),
      { industry: "Retail", system: "warm", human: "warm" },
      { industry: "Retail", system: null, human: "watch" },
    ];
    expect(suggestRules(rows).map((s) => [s.industry.toLowerCase(), s.count])).toEqual([["fintech", 3]]);
  });

  it("skips an industry a rule already names, so a proposed suggestion goes away", () => {
    expect(suggestRules(down("Fintech", 4), ['{"field":"company.industry","op":"includes","value":"Fintech"}'])).toEqual([]);
  });
});
