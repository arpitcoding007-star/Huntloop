import { describe, expect, it } from "vitest";
import { timelineOf } from "./timeline";

const now = new Date("2026-12-15T00:00:00Z");
const at = (...dates: string[]) => timelineOf(dates.map((date) => ({ date })), now);

describe("timelineOf", () => {
  it("puts the oldest at the start and today at the end", () => {
    expect(at("2026-12-15", "2026-11-25", "2026-11-05").rows.map((r) => r.at)).toEqual([100, 50, 0]);
  });
  it("does not stretch a recent trigger to the far left", () => {
    const { rows, startLabel } = at("2026-12-08");
    expect(rows[0]!.at).toBe(50);
    expect(startLabel).toBe("14 days ago");
  });
  it("holds a future date at today, and drops one it cannot read", () => {
    expect(at("2027-01-01", "soon").rows.map((r) => r.at)).toEqual([100]);
  });
  it("has no rows without triggers", () => {
    expect(at().rows).toEqual([]);
  });
});
