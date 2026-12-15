import { describe, expect, it } from "vitest";
import { funnelShape } from "./funnel-shape";

describe("funnelShape", () => {
  it("draws to scale against the largest step, and runs each into the next", () => {
    expect(funnelShape([100, 50, 25])).toEqual([
      { own: 100, next: 50 },
      { own: 50, next: 25 },
      { own: 25, next: 25 },
    ]);
  });
  it("keeps a small count visible, and a zero at zero", () => {
    expect(funnelShape([500, 1, 0]).map((s) => s.own)).toEqual([100, 4, 0]);
  });
  it("widens when a later step is larger, rather than hiding it", () => {
    expect(funnelShape([2, 8]).map((s) => s.own)).toEqual([25, 100]);
  });
  it("has no shape on an empty period", () => {
    expect(funnelShape([0, 0])).toEqual([{ own: 0, next: 0 }, { own: 0, next: 0 }]);
  });
});
