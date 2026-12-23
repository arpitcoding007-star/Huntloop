import { describe, expect, it } from "vitest";
import { freePlan, included, sendsEmail } from "../app/(marketing)/pricing/included";
import type { Plan, PlanLimits } from "./data/plans";

/** The pricing page's amounts are the catalogue's, whatever the catalogue says. */
const plan = (limits: Partial<PlanLimits>, over: Partial<Plan> = {}): Plan => ({
  id: "free",
  name: "Free",
  priceCents: 0,
  limits: { opportunities: 50, aiRuns: 100, emails: 0, enrich: 25, seats: 2, ...limits },
  ...over,
});
const amounts = (p: Plan) => Object.fromEntries(included(p).map((i) => [i.key, `${i.amount} ${i.what}`]));

describe("what a free workspace includes", () => {
  it("prints the plan's own numbers", () => {
    expect(amounts(plan({ opportunities: 1234, seats: 1 }))).toMatchObject({
      opportunities: "1,234 opportunities a month",
      seats: "1 person",
    });
  });

  it("does not list what the plan refuses", () => {
    expect(amounts(plan({}))).not.toHaveProperty("emails");
    expect(sendsEmail(plan({}))).toBe(false);
    expect(amounts(plan({ emails: 200 }))).toMatchObject({ emails: "200 emails a month sent by Huntloop" });
    expect(sendsEmail(plan({ emails: 200 }))).toBe(true);
  });

  it("says unlimited only where the product has no limit", () => {
    expect(amounts(plan({ enrich: null })).enrich).toBe("Unlimited contact lookups a month");
  });

  it("calls nothing free that has a price", () => {
    expect(freePlan([plan({}, { priceCents: 900 }), plan({}, { id: "growth", priceCents: 9900 })])).toBeNull();
    expect(freePlan([plan({}, { id: "growth", priceCents: 9900 }), plan({})])?.id).toBe("free");
  });
});
