import { describe, expect, it } from "vitest";
import { byRecent } from "./shortcuts";

describe("byRecent (the workspace switcher's order)", () => {
  it("puts recently opened workspaces first, and keeps the rest in their order", () => {
    const list = [{ slug: "a" }, { slug: "b" }, { slug: "c" }, { slug: "d" }];
    expect(byRecent(list, ["c", "a"]).map((w) => w.slug)).toEqual(["c", "a", "b", "d"]);
    expect(byRecent(list, []).map((w) => w.slug)).toEqual(["a", "b", "c", "d"]);
  });
});
