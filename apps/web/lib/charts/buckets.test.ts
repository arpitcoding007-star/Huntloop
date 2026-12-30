import { describe, expect, it } from "vitest";
import { bucketAt, bucketsOf, sumByBucket } from "./buckets";

const now = new Date("2026-12-31T10:00:00Z");
const DAY = 24 * 3600_000;
const last = (days: number) => ({ from: new Date(now.getTime() - days * DAY), to: now });

describe("bucketsOf", () => {
  it("draws calendar days, cut to the window's own edges", () => {
    const { buckets, weekly } = bucketsOf(last(7), now);
    expect(weekly).toBe(false);
    expect(buckets).toHaveLength(8);
    expect(buckets[0]!.from).toBe(last(7).from.getTime());
    expect(buckets.at(-1)!.to).toBe(now.getTime());
  });
  it("says that the last day is still going", () => {
    expect(bucketsOf(last(7), now).buckets.at(-1)!.long).toBe("Today so far");
  });
  it("does not call a finished month's last day today", () => {
    const month = { from: new Date("2026-11-01T00:00:00Z"), to: new Date("2026-12-01T00:00:00Z") };
    const { buckets } = bucketsOf(month, now);
    expect(buckets).toHaveLength(30);
    expect(buckets.at(-1)!.long).toBe("Mon 30 Nov");
  });
  it("draws weeks for a quarter", () => {
    const { buckets, weekly } = bucketsOf(last(90), now);
    expect(weekly).toBe(true);
    expect(buckets).toHaveLength(13);
  });
});

describe("sumByBucket", () => {
  it("adds up to the window's total, whatever the hour", () => {
    const { buckets } = bucketsOf(last(7), now);
    const times = [last(7).from.getTime(), now.getTime() - 1, now.getTime() - 3 * DAY, now.getTime() - 3 * DAY + 1];
    const sums = sumByBucket(buckets, times, (t) => t);
    expect(sums.reduce((a, b) => a + b, 0)).toBe(4);
  });
  it("leaves out what is outside the window", () => {
    const { buckets } = bucketsOf(last(7), now);
    expect(bucketAt(buckets, now.getTime())).toBe(-1);
    expect(bucketAt(buckets, last(7).from.getTime() - 1)).toBe(-1);
  });
});
