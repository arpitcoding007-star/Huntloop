import { describe, expect, it } from "vitest";
import { MAX_BACKOFF_MS, POLL_MS, nextDelay } from "./use-live-counts";

/* The polling rules of PLAN.md §5.6 "Freshness". The hook itself is browser
   behaviour (focus, visibility); these pin the decision it makes. */
describe("nextDelay", () => {
  it("asks every minute while things work", () => {
    expect(nextDelay(0)).toBe(POLL_MS);
  });

  it("doubles after each failure, up to five minutes", () => {
    expect(nextDelay(1)).toBe(2 * POLL_MS);
    expect(nextDelay(2)).toBe(4 * POLL_MS);
    expect(nextDelay(3)).toBe(MAX_BACKOFF_MS);
    expect(nextDelay(50)).toBe(MAX_BACKOFF_MS);
  });
});
