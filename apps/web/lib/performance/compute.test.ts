import { describe, expect, it } from "vitest";
import {
  MIN_SEGMENT,
  computePerformance,
  dimensionBand,
  goalProgress,
  median,
  pipelineValue,
  sourceLabel,
  twoProportionZ,
  weekStart,
  wilson,
  windowsFor,
  type PerfInput,
  type PerfOpportunity,
  type PerfOutcome,
  type PerfTouch,
} from "./compute";

/**
 * The definitions behind the Performance screen. If one of these changes, the
 * numbers on the screen change meaning — so each is pinned.
 */

const NOW = new Date("2026-10-07T12:00:00Z");
const { window, previous } = windowsFor("30d", NOW);
const day = (n: number) => new Date(NOW.getTime() - n * 24 * 3600_000).toISOString();

let seq = 0;
const opp = (o: Partial<PerfOpportunity> = {}): PerfOpportunity => ({
  id: `o${++seq}`,
  company: `Company ${seq}`,
  firstSeenAt: day(40),
  priority: "warm",
  status: "contacted",
  ownerId: null,
  via: "scan",
  triggerType: null,
  ...o,
});
const touch = (t: Partial<PerfTouch> & Pick<PerfTouch, "opportunityId">): PerfTouch => ({
  kind: "email_sent",
  channel: "email",
  direction: "outbound",
  occurredAt: day(10),
  actorId: null,
  ...t,
});

const input = (over: Partial<PerfInput>): PerfInput => ({
  opportunities: [],
  touches: [],
  outcomes: [],
  window,
  previous,
  spend: { current: { aiCents: 0, providerCredits: 0 }, previous: { aiCents: 0, providerCredits: 0 } },
  ownerNames: new Map(),
  competitorNames: new Map(),
  now: NOW,
  ...over,
});

describe("statistics", () => {
  it("wilson brackets the observed rate and stays inside 0..1", () => {
    const [lo, hi] = wilson(5, 20)!;
    expect(lo).toBeLessThan(0.25);
    expect(hi).toBeGreaterThan(0.25);
    expect(wilson(0, 10)![0]).toBe(0);
    expect(wilson(0, 0)).toBeNull();
  });

  it("twoProportionZ is signed and null without data", () => {
    expect(twoProportionZ(30, 100, 10, 100)!).toBeGreaterThan(1.96);
    expect(twoProportionZ(10, 100, 30, 100)!).toBeLessThan(-1.96);
    expect(twoProportionZ(1, 0, 1, 10)).toBeNull();
  });

  it("median handles odd, even and empty", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});

describe("the cohort", () => {
  it("counts a company once, in the period of its FIRST outbound touch", () => {
    const early = opp();
    const fresh = opp();
    const p = computePerformance(
      input({
        opportunities: [early, fresh],
        touches: [
          // First contacted before the window, touched again inside it: not in this cohort.
          touch({ opportunityId: early.id, occurredAt: day(45) }),
          touch({ opportunityId: early.id, occurredAt: day(5) }),
          touch({ opportunityId: fresh.id, occurredAt: day(10) }),
          touch({ opportunityId: fresh.id, occurredAt: day(8) }),
        ],
      }),
    );
    expect(p.cohort.contacted).toBe(1);
    expect(p.previousCohort.contacted).toBe(1);
  });

  it("counts a reply only after the first outbound touch, on any channel", () => {
    const a = opp();
    const b = opp();
    const p = computePerformance(
      input({
        opportunities: [a, b],
        touches: [
          touch({ opportunityId: a.id, occurredAt: day(10), channel: "linkedin", kind: "message" }),
          touch({ opportunityId: a.id, occurredAt: day(7), direction: "inbound", channel: "linkedin", kind: "message" }),
          // b replied *before* we reached out (inbound lead) — not a reply to outreach.
          touch({ opportunityId: b.id, occurredAt: day(12), direction: "inbound", kind: "email_received" }),
          touch({ opportunityId: b.id, occurredAt: day(10) }),
        ],
      }),
    );
    expect(p.cohort.replied).toBe(1);
    expect(p.cohort.replyRate).toBe(0.5);
    expect(p.cohort.medianDaysToReply).toBe(3);
  });

  it("counts meetings from outcomes or logged meetings after first contact", () => {
    const a = opp();
    const b = opp();
    const outcomes: PerfOutcome[] = [
      { opportunityId: a.id, kind: "meeting", occurredAt: day(2), reasonCategory: null, competitorId: null },
    ];
    const p = computePerformance(
      input({
        opportunities: [a, b],
        touches: [
          touch({ opportunityId: a.id, occurredAt: day(9) }),
          touch({ opportunityId: b.id, occurredAt: day(9) }),
          touch({ opportunityId: b.id, occurredAt: day(4), kind: "meeting", channel: "meeting" }),
        ],
        outcomes,
      }),
    );
    expect(p.cohort.meetings).toBe(2);
    expect(p.cohort.medianDaysToMeeting).toBe(6);
  });

  it("counts a segment's wins after first contact, and not a win that came before it (ML-22)", () => {
    const hotWon = opp({ priority: "hot" });
    const hotOpen = opp({ priority: "hot" });
    const warmWonEarly = opp({ priority: "warm" });
    const outcome = (opportunityId: string, occurredAt: string): PerfOutcome => ({
      opportunityId,
      kind: "won",
      occurredAt,
      reasonCategory: null,
      competitorId: null,
    });
    const p = computePerformance(
      input({
        opportunities: [hotWon, hotOpen, warmWonEarly],
        touches: [
          touch({ opportunityId: hotWon.id, occurredAt: day(9) }),
          touch({ opportunityId: hotOpen.id, occurredAt: day(9) }),
          touch({ opportunityId: warmWonEarly.id, occurredAt: day(9) }),
        ],
        // The warm one was marked won before anyone contacted it: not this loop's win.
        outcomes: [outcome(hotWon.id, day(2)), outcome(warmWonEarly.id, day(12))],
      }),
    );
    const byPriority = Object.fromEntries(p.breakdowns.priority.map((s) => [s.key, s]));
    expect(byPriority.hot?.won).toBe(1);
    expect(byPriority.hot?.contacted).toBe(2);
    expect(byPriority.warm?.won).toBe(0);
  });
});

describe("outcomes by score dimension band (ML-22b)", () => {
  it("bands a dimension in thirds, and an unmeasured one as unknown, never as low", () => {
    expect([dimensionBand(100), dimensionBand(67), dimensionBand(66), dimensionBand(34), dimensionBand(33), dimensionBand(0), dimensionBand(null), dimensionBand(undefined)]).toEqual([
      "high", "high", "middle", "middle", "low", "low", "unknown", "unknown",
    ]);
  });

  it("splits contacted companies by each dimension's band, with replies and wins per band", () => {
    const strong = opp({ dimensions: { trigger_strength: 80 } });
    const strong2 = opp({ dimensions: { trigger_strength: 90 } });
    const weak = opp({ dimensions: { trigger_strength: 10 } });
    const unscored = opp();
    const notContacted = opp({ dimensions: { trigger_strength: 95 } });
    const p = computePerformance(
      input({
        opportunities: [strong, strong2, weak, unscored, notContacted],
        touches: [
          ...[strong, strong2, weak, unscored].map((o) => touch({ opportunityId: o.id, occurredAt: day(9) })),
          touch({ opportunityId: strong.id, direction: "inbound", kind: "email_received", occurredAt: day(8) }),
        ],
        outcomes: [{ opportunityId: strong.id, kind: "won", occurredAt: day(2), reasonCategory: null, competitorId: null }],
      }),
    );
    const trigger = p.dimensions.find((d) => d.key === "trigger_strength")!;
    expect(trigger.bands.map((b) => [b.key, b.label, b.contacted, b.replied, b.won])).toEqual([
      ["high", "67–100", 2, 1, 1],
      ["low", "0–33", 1, 0, 0],
      ["unknown", "Unknown", 1, 0, 0],
    ]);
    expect(p.dimensions).toHaveLength(8);
    expect(p.dimensions.find((d) => d.key === "icp_fit")!.bands.map((b) => b.key)).toEqual(["unknown"]);
  });
});

describe("insights", () => {
  it("says there is not enough data rather than inventing a trend", () => {
    const a = opp();
    const p = computePerformance(input({ opportunities: [a], touches: [touch({ opportunityId: a.id })] }));
    expect(p.insights.map((i) => i.id)).toContain("too-small");
    expect(p.insights.some((i) => i.tone === "strength")).toBe(false);
  });

  it("names a channel only when its interval clears the rest", () => {
    const opportunities: PerfOpportunity[] = [];
    const touches: PerfTouch[] = [];
    // 20 LinkedIn first touches, 12 replies; 40 email, 2 replies.
    for (let i = 0; i < 20; i++) {
      const o = opp();
      opportunities.push(o);
      touches.push(touch({ opportunityId: o.id, channel: "linkedin", kind: "message", occurredAt: day(20) }));
      if (i < 12) touches.push(touch({ opportunityId: o.id, direction: "inbound", channel: "linkedin", kind: "message", occurredAt: day(18) }));
    }
    for (let i = 0; i < 40; i++) {
      const o = opp();
      opportunities.push(o);
      touches.push(touch({ opportunityId: o.id, occurredAt: day(20) }));
      if (i < 2) touches.push(touch({ opportunityId: o.id, direction: "inbound", kind: "email_received", occurredAt: day(15) }));
    }
    const p = computePerformance(input({ opportunities, touches }));
    const strength = p.insights.find((i) => i.id === "channel:linkedin:better");
    expect(strength?.headline).toMatch(/LinkedIn first touches get replies more often: 60% against 5%/);
    expect(strength?.basis).toMatch(/12 of 20 replied, against 2 of 40/);
    expect(p.insights.find((i) => i.id === "channel:email:worse")).toBeTruthy();
  });

  it("does not compare a group smaller than the minimum", () => {
    const opportunities: PerfOpportunity[] = [];
    const touches: PerfTouch[] = [];
    for (let i = 0; i < MIN_SEGMENT - 1; i++) {
      const o = opp();
      opportunities.push(o);
      touches.push(touch({ opportunityId: o.id, channel: "linkedin", kind: "message" }));
      touches.push(touch({ opportunityId: o.id, direction: "inbound", channel: "linkedin", kind: "message", occurredAt: day(5) }));
    }
    for (let i = 0; i < 30; i++) {
      const o = opp();
      opportunities.push(o);
      touches.push(touch({ opportunityId: o.id }));
    }
    const p = computePerformance(input({ opportunities, touches }));
    expect(p.insights.some((i) => i.id.startsWith("channel:linkedin"))).toBe(false);
  });

  it("reports the dominant loss reason, and points missing capability at demand", () => {
    const outcomes: PerfOutcome[] = [];
    for (let i = 0; i < 4; i++)
      outcomes.push({ opportunityId: `x${i}`, kind: "lost", occurredAt: day(3), reasonCategory: "missing_capability", competitorId: null });
    outcomes.push({ opportunityId: "y", kind: "disqualified", occurredAt: day(3), reasonCategory: "no_budget", competitorId: null });
    const p = computePerformance(input({ outcomes }));
    const insight = p.insights.find((i) => i.id === "top-loss-reason");
    expect(insight?.headline).toMatch(/needed something you do not offer/);
    expect(insight?.basis).toBe("4 of 5 lost or ruled-out opportunities gave that reason.");
  });

  it("flags late-stage deals with no recent activity", () => {
    const a = opp({ status: "proposal", company: "Stalled Co" });
    const p = computePerformance(input({ opportunities: [a], touches: [touch({ opportunityId: a.id, occurredAt: day(20) })] }));
    expect(p.stalled).toEqual([{ id: a.id, company: "Stalled Co", stage: "proposal", idleDays: 20 }]);
    expect(p.insights.find((i) => i.id === "stalled")?.basis).toContain("Stalled Co (20 days)");
  });
});

describe("funnel and cost", () => {
  it("counts events inside the window and divides spend honestly", () => {
    const found = opp({ firstSeenAt: day(3), priority: "hot" });
    const old = opp({ firstSeenAt: day(60) });
    const p = computePerformance(
      input({
        opportunities: [found, old],
        outcomes: [{ opportunityId: found.id, kind: "meeting", occurredAt: day(1), reasonCategory: null, competitorId: null }],
        spend: { current: { aiCents: 500, providerCredits: 12 }, previous: { aiCents: 0, providerCredits: 0 } },
      }),
    );
    expect(p.funnel.discovered).toBe(1);
    expect(p.funnel.qualified).toBe(1);
    expect(p.funnel.meetings).toBe(1);
    expect(p.cost.perQualifiedCents).toBe(500);
    expect(p.cost.perMeetingCents).toBe(500);
    const empty = computePerformance(input({}));
    expect(empty.cost.perMeetingCents).toBeNull();
  });
});

describe("goals and periods", () => {
  it("week starts on Monday", () => {
    expect(weekStart(NOW).toISOString()).toBe("2026-10-05T00:00:00.000Z");
  });

  it("counts my outbound touches this week and meetings on my accounts this month", () => {
    const mine = opp({ ownerId: "me" });
    const theirs = opp({ ownerId: "them" });
    const g = goalProgress(
      {
        opportunities: [mine, theirs],
        touches: [
          touch({ opportunityId: mine.id, actorId: "me", occurredAt: "2026-10-06T09:00:00Z" }),
          touch({ opportunityId: mine.id, actorId: "me", occurredAt: "2026-10-02T09:00:00Z" }), // last week
          touch({ opportunityId: theirs.id, actorId: "them", occurredAt: "2026-10-06T09:00:00Z" }),
        ],
        outcomes: [
          { opportunityId: mine.id, kind: "meeting", occurredAt: "2026-10-03T09:00:00Z", reasonCategory: null, competitorId: null },
          { opportunityId: theirs.id, kind: "meeting", occurredAt: "2026-10-03T09:00:00Z", reasonCategory: null, competitorId: null },
        ],
      },
      "me",
      NOW,
    );
    expect(g.touchesThisWeek).toBe(1);
    expect(g.meetingsThisMonth).toBe(1);
  });

  it("previous window is the same length, immediately before", () => {
    const w = windowsFor("last-month", NOW);
    expect(w.window.from.toISOString()).toBe("2026-09-01T00:00:00.000Z");
    expect(w.window.to.toISOString()).toBe("2026-10-01T00:00:00.000Z");
    expect(w.previous.to.toISOString()).toBe("2026-09-01T00:00:00.000Z");
  });

  it("labels sources in a person's words", () => {
    expect(sourceLabel("provider:apollo")).toBe("Apollo search");
    expect(sourceLabel("scan")).toBe("Source scans");
    expect(sourceLabel(null)).toBe("Added or analyzed by hand");
  });
});

describe("pipelineValue", () => {
  it("sums only values people entered, and says how many had one", () => {
    const a = opp({ status: "meeting", valueCents: 500_00 });
    const b = opp({ status: "contacted", valueCents: null });
    const c = opp({ status: "lost", valueCents: 900_00 });
    const d = opp({ status: "won", valueCents: 300_00 });
    const v = pipelineValue([a, b, c, d], [{ opportunityId: d.id, kind: "won", occurredAt: day(5), reasonCategory: null, competitorId: null }], window);
    expect(v).toEqual({ openCents: 500_00, openWithValue: 1, openCount: 2, openByStage: [{ stage: "meeting", cents: 500_00 }], wonCents: 300_00, wonWithValue: 1, wonCount: 1 });
  });

  it("counts a win only inside the window", () => {
    const d = opp({ status: "won", valueCents: 300_00 });
    const v = pipelineValue([d], [{ opportunityId: d.id, kind: "won", occurredAt: day(60), reasonCategory: null, competitorId: null }], window);
    expect(v.wonCount).toBe(0);
  });
});

describe("product breakdown", () => {
  it("splits the cohort by product, with unbound companies under No product", () => {
    const a = opp({ product: "Ledger" });
    const b = opp({ product: null });
    const p = computePerformance(
      input({
        opportunities: [a, b],
        touches: [touch({ opportunityId: a.id }), touch({ opportunityId: b.id })],
      }),
    );
    expect(p.breakdowns.product.map((s) => s.label).sort()).toEqual(["Ledger", "No product"]);
  });
});

describe("trend", () => {
  const a = opp({ firstSeenAt: day(12) });
  const b = opp({ firstSeenAt: day(35) });
  const p = computePerformance(
    input({
      opportunities: [a, b],
      touches: [
        touch({ opportunityId: a.id, occurredAt: day(10) }),
        touch({ opportunityId: a.id, occurredAt: day(6), direction: "inbound", kind: "email_received" }),
        touch({ opportunityId: b.id, occurredAt: day(33) }),
      ],
      outcomes: [
        { opportunityId: a.id, kind: "won", occurredAt: day(1), reasonCategory: null, competitorId: null },
        { opportunityId: b.id, kind: "won", occurredAt: day(31), reasonCategory: null, competitorId: null },
      ],
    }),
  );
  const sum = (n: number[]) => n.reduce((x, y) => x + y, 0);

  it("adds up to the funnel, in this period and the one before", () => {
    const { measures } = p.trend;
    expect(sum(measures.discovered.now)).toBe(p.funnel.discovered);
    expect(sum(measures.contacted.now)).toBe(p.funnel.contacted);
    expect(sum(measures.replied.now)).toBe(p.funnel.replied);
    expect(sum(measures.won.now)).toBe(p.funnel.won);
    expect(sum(measures.discovered.before)).toBe(p.previousFunnel.discovered);
    expect(sum(measures.contacted.before)).toBe(p.previousFunnel.contacted);
    expect(sum(measures.won.before)).toBe(p.previousFunnel.won);
  });

  it("names the company behind a point", () => {
    const i = p.trend.measures.replied.now.findIndex((n) => n > 0);
    expect(p.trend.measures.replied.who[i]).toEqual([{ id: a.id, name: a.company }]);
  });
});

describe("answers by week", () => {
  it("counts how many answered within each stretch, and leaves out weeks that are too new to say", () => {
    const old = opp();
    const fresh = opp();
    const { answers } = computePerformance(
      input({
        opportunities: [old, fresh],
        touches: [
          touch({ opportunityId: old.id, occurredAt: day(24) }),
          touch({ opportunityId: old.id, occurredAt: day(20), direction: "inbound", kind: "email_received" }),
          touch({ opportunityId: fresh.id, occurredAt: day(1) }),
        ],
      }),
    );
    const week = answers.filter((w) => w.contacted > 0);
    expect(week[0]!.answered).toEqual([0, 1, 1, null]);
    expect(week.at(-1)!.answered).toEqual([null, null, null, null]);
  });
});
