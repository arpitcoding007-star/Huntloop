import { describe, expect, it } from "vitest";
import { providerScorecard } from "./provider-scorecard";

const calls = (provider: string, outcome: string, n: number, credits = 0) =>
  Array.from({ length: n }, () => ({ provider, outcome, credits }));
const addrs = (provider: string | null, status: string, n: number, prefix = "a") =>
  Array.from({ length: n }, (_, i) => ({ provider, value: `${prefix}${i}@x.test`, status }));

describe("providerScorecard (ML-14)", () => {
  it("counts answers over live calls only, leaving cache hits and refusals out", () => {
    const [s] = providerScorecard({
      calls: [...calls("apollo", "ok", 6, 1), ...calls("apollo", "partial", 2, 1), ...calls("apollo", "empty", 1), ...calls("apollo", "failed", 1), ...calls("apollo", "cache_hit", 5), ...calls("apollo", "refused", 3)],
      addresses: [],
      bounced: new Set(),
    });
    expect(s).toMatchObject({ provider: "apollo", calls: 18, answered: 8, empty: 1, failed: 1, cacheHits: 5, refused: 3, credits: 8 });
    expect(s!.answerRate).toBeCloseTo(0.8);
  });

  it("gives no answer rate below ten live calls", () => {
    const [s] = providerScorecard({ calls: [...calls("apollo", "ok", 9), ...calls("apollo", "cache_hit", 50)], addresses: [], bounced: new Set() });
    expect(s!.answerRate).toBeNull();
  });

  it("counts a confirmed address that later bounced as bounced, not confirmed", () => {
    const a = addrs("hunter", "provider_verified", 10);
    const [s] = providerScorecard({ calls: [], addresses: a, bounced: new Set(["a0@x.test", "A1@X.TEST".toLowerCase()]) });
    expect(s).toMatchObject({ addresses: 10, confirmed: 8, bounced: 2 });
    expect(s!.confirmedRate).toBeCloseTo(0.8);
    expect(s!.bounceRate).toBeCloseTo(0.2);
  });

  it("matches a bounced address whatever its case", () => {
    const [s] = providerScorecard({ calls: [], addresses: [{ provider: "hunter", value: "Pat@Acme.test ", status: "unverified" }], bounced: new Set(["pat@acme.test"]) });
    expect(s!.bounced).toBe(1);
  });

  it("treats deliverable as confirmed and risky or unverified as not", () => {
    const [s] = providerScorecard({
      calls: [],
      addresses: [...addrs("pdl", "deliverable", 4, "d"), ...addrs("pdl", "risky", 3, "r"), ...addrs("pdl", "unverified", 3, "u")],
      bounced: new Set(),
    });
    expect(s).toMatchObject({ addresses: 10, confirmed: 4, bounced: 0, confirmedRate: 0.4, bounceRate: 0 });
  });

  it("leaves addresses with no provider out, and keeps providers apart", () => {
    const out = providerScorecard({
      calls: [...calls("apollo", "ok", 3), ...calls("hunter", "ok", 1)],
      addresses: [...addrs(null, "deliverable", 5), ...addrs("hunter", "deliverable", 2)],
      bounced: new Set(),
    });
    expect(out.map((s) => [s.provider, s.calls, s.addresses])).toEqual([
      ["apollo", 3, 0],
      ["hunter", 1, 2],
    ]);
  });

  it("gives no address rates below ten addresses", () => {
    const [s] = providerScorecard({ calls: [], addresses: addrs("apollo", "deliverable", 9), bounced: new Set() });
    expect(s).toMatchObject({ confirmed: 9, confirmedRate: null, bounceRate: null });
  });
});
