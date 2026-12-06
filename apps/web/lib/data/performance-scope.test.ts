import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { scopePredicate } from "./performance";

/**
 * ML-58. A report counts the touches and outcomes of the opportunities it
 * describes. "Everyone" counted every outcome, so a removed deal's win stayed
 * in the funnel while "Mine" dropped it.
 */
describe("performance scope — ML-58", () => {
  const live = [{ id: "a" }, { id: "b" }];

  it("counts an outcome on a live opportunity", () => {
    expect(scopePredicate(live)("a")).toBe(true);
  });

  it("drops an outcome whose opportunity was removed", () => {
    /* The loader reads opportunities with deleted_at null, so a removed one is simply absent. */
    expect(scopePredicate(live)("removed")).toBe(false);
  });

  it("drops an outcome with no opportunity left at all", () => {
    expect(scopePredicate(live)(null)).toBe(false);
  });
});
