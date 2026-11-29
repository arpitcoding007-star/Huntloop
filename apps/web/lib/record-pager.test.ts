import { describe, expect, it } from "vitest";
import { position } from "./record-pager";

describe("position (previous / next, PLAN.md §5.9)", () => {
  it("finds the record and its neighbours in the list's own order", () => {
    expect(position(["a", "b", "c"], "b")).toEqual({ index: 1, total: 3, prev: "a", next: "c" });
    expect(position(["a", "b", "c"], "a")).toEqual({ index: 0, total: 3, prev: undefined, next: "b" });
  });

  it("offers nothing for a record the list did not show", () => {
    expect(position(["a", "b"], "z")).toBeNull();
  });
});
