import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { STRANDED_AFTER_MS, spendTrend, summarise, type SpendRun } from "./spend";

/**
 * ML-55. "No outcome" on the spend screen means billed and never reported
 * back. A run still in flight has not had the chance to report, so it is not
 * counted until it is older than anything on the platform can run.
 */
const now = new Date("2026-12-06T12:00:00Z");
const run = (status: SpendRun["status"], ageMs: number): SpendRun => ({
  id: `${status}-${ageMs}`,
  task: "explain_why_now",
  model: "claude-sonnet-5-5",
  status,
  costCents: 1,
  inputTokens: 10,
  outputTokens: 5,
  cacheReadTokens: 0,
  latencyMs: null,
  createdAt: new Date(now.getTime() - ageMs).toISOString(),
});

describe("spend summary — ML-55", () => {
  it("does not count a run still in flight as having no outcome", () => {
    expect(summarise([run("started", 20_000)], false, now).strandedCount).toBe(0);
  });

  it("counts a started run older than any function can live", () => {
    expect(summarise([run("started", STRANDED_AFTER_MS + 1_000)], false, now).strandedCount).toBe(1);
  });

  it("still totals the in-flight run's cost and leaves failures alone", () => {
    const summary = summarise([run("started", 5_000), run("failed", 5_000), run("succeeded", 5_000)], false, now);
    expect(summary.strandedCount).toBe(0);
    expect(summary.failedCount).toBe(1);
    expect(summary.totalCents).toBe(3);
  });
});

describe("spend summary — economy routes (P1-2)", () => {
  it("counts runs on a task's cheaper route and how many failed over to Opus", () => {
    const at = (task: string, model: string, status: SpendRun["status"]): SpendRun => ({ ...run(status, 5_000), id: `${task}-${model}-${status}-${Math.random()}`, task, model });
    const summary = summarise(
      [
        at("qualify_opportunity", "claude-sonnet-5-5", "succeeded"),
        at("qualify_opportunity", "claude-sonnet-5-5", "succeeded"),
        at("qualify_opportunity", "claude-sonnet-5-5", "failed"),
        at("qualify_opportunity", "claude-opus-5-5", "succeeded"),
        at("explain_why_now", "claude-sonnet-5-5", "failed"),
      ],
      false,
      now,
    );
    expect(summary.economy).toEqual([{ task: "qualify_opportunity", runs: 3, escalated: 1 }]);
  });

  it("is empty when no economy route ran", () => {
    expect(summarise([run("succeeded", 5_000)], false, now).economy).toEqual([]);
  });
});

describe("spend by day", () => {
  const DAY = 86_400_000;
  const window = { from: new Date(now.getTime() - 7 * DAY), to: now };
  const inWindow = [run("succeeded", 1_000), run("failed", DAY), { ...run("succeeded", 3 * DAY), costCents: 4, cacheReadTokens: 30 }];
  const before = [run("succeeded", 8 * DAY), run("failed", 13 * DAY)];
  const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);

  it("adds up to the totals above it, in both periods", () => {
    const t = spendTrend(inWindow, before, window, now);
    expect(sum(t.cents)).toBe(summarise(inWindow, false, now).totalCents);
    expect(sum(t.runs)).toBe(3);
    expect(sum(t.failed)).toBe(1);
    expect(sum(t.before!.cents)).toBe(t.before!.totalCents);
    expect(sum(t.before!.runs)).toBe(2);
    expect(t.before!.failedCount).toBe(1);
  });

  it("has no cache rate on a day with no runs, rather than 0%", () => {
    const { cacheRate } = spendTrend(inWindow, before, window, now);
    expect(cacheRate.filter((r) => r === null).length).toBeGreaterThan(0);
    expect(cacheRate).toContain(0.75);
  });

  it("does not compare when the period before could not be read whole", () => {
    expect(spendTrend(inWindow, null, window, now).before).toBeNull();
  });
});
