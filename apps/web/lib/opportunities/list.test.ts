import { describe, expect, it } from "vitest";
import { listInOrder, parseFilter } from "./list";

const row = (company: string, priority: "hot" | "warm" | "watch" | "ignore", score: number | null) => ({ company, priority, score });
const rows = [row("Beta", "warm", 99), row("Alder", "hot", null), row("Cinder", "hot", 80), row("Delta", "ignore", 20), row("Echo", "watch", 50)];

describe("the opportunity list", () => {
  it("puts the verdict before the score, and an unscored one last in its band", () => {
    expect(listInOrder(rows, "all").map((r) => r.company)).toEqual(["Cinder", "Alder", "Beta", "Echo", "Delta"]);
  });
  it("narrows by band and by company", () => {
    expect(listInOrder(rows, "hot").map((r) => r.company)).toEqual(["Cinder", "Alder"]);
    expect(listInOrder(rows, "all", " BET ").map((r) => r.company)).toEqual(["Beta"]);
  });
  it("does not trust the address", () => {
    expect(parseFilter("hot")).toBe("hot");
    expect(parseFilter("<script>")).toBeUndefined();
    expect(parseFilter(undefined)).toBeUndefined();
  });
});
