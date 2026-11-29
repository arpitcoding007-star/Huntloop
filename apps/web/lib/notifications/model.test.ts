import { describe, expect, it } from "vitest";
import { bellState, dayGroup, exchangePriority, groupByDay, groupEntries, splitIds, type FeedItem } from "./model";

describe("bellState (PLAN.md §5.6, the bell)", () => {
  it("counts what needs action, and caps the number at 9+", () => {
    expect(bellState({ action: 3, other: 5 })).toEqual({ label: "Notifications, 3 need action", badge: "3", dot: false });
    expect(bellState({ action: 1, other: 0 }).label).toBe("Notifications, 1 needs action");
    expect(bellState({ action: 12, other: 0 }).badge).toBe("9+");
  });

  it("shows a dot, not a number, when only news is unread", () => {
    expect(bellState({ action: 0, other: 2 })).toEqual({ label: "Notifications, new updates", badge: null, dot: true });
  });

  it("shows nothing when all is read, or when the count could not be read", () => {
    expect(bellState({ action: 0, other: 0 })).toEqual({ label: "Notifications", badge: null, dot: false });
    expect(bellState(null)).toEqual({ label: "Notifications", badge: null, dot: false });
  });
});

describe("exchangePriority", () => {
  it("asks for action on a decision, and calls a hot match important", () => {
    expect(exchangePriority("intro_requested", false)).toBe("action");
    expect(exchangePriority("reconfirm", false)).toBe("action");
    expect(exchangePriority("match_alert", true)).toBe("important");
    expect(exchangePriority("match_alert", false)).toBe("fyi");
  });
});

describe("day groups", () => {
  const now = new Date(2026, 10, 29, 15, 0);
  const at = (d: number, h = 10) => new Date(2026, 10, d, h).toISOString();

  it("reads the reader's own calendar", () => {
    expect(dayGroup(at(29, 1), now)).toBe("Today");
    expect(dayGroup(at(28, 23), now)).toBe("Yesterday");
    expect(dayGroup(at(24), now)).toBe("Earlier this week");
    expect(dayGroup(at(1), now)).toBe("Older");
  });

  it("leaves empty headings out", () => {
    const item = (id: string, createdAt: string) => ({ id, createdAt }) as FeedItem;
    const groups = groupByDay([item("a", at(29)), item("b", at(1))], now);
    expect(groups.map((g) => g.day)).toEqual(["Today", "Older"]);
  });
});

describe("splitIds", () => {
  it("routes each id to its table and drops anything else", () => {
    const a = "0b7c6a1e-1111-4111-8111-111111111111";
    const b = "0b7c6a1e-2222-4222-8222-222222222222";
    expect(splitIds([`app:${a}`, `exchange:${b}`, "app:nope", "other:" + a, a])).toEqual({ app: [a], exchange: [b] });
  });
});

describe("groupEntries", () => {
  const at = (h: number) => new Date(Date.UTC(2026, 10, 29, h)).toISOString();
  const item = (id: string, groupKey: string | null, h: number) => ({ id, groupKey, createdAt: at(h) }) as FeedItem;

  it("collapses rows that share a key on one day, led by the newest, and keeps order", () => {
    const entries = groupEntries([item("a", "thread:1", 9), item("b", null, 8), item("c", "thread:1", 7), item("d", "thread:2", 6)]);
    expect(entries.map((e) => [e.lead.id, e.more.map((m) => m.id)])).toEqual([
      ["a", ["c"]],
      ["b", []],
      ["d", []],
    ]);
  });
});
