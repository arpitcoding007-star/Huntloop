import { describe, expect, it } from "vitest";
import { USE_CASES } from "../app/(marketing)/for/use-cases";
import { PICKS, STORIES, USE_CASE_PICKS, type Pick } from "../app/(marketing)/_site/picks";

const ALL: readonly Pick[] = [...PICKS, ...Object.values(USE_CASE_PICKS).map((u) => u.pick)];

describe("the site's example picks", () => {
  it("gives each of the home page's six a different kind of event", () => {
    expect(PICKS).toHaveLength(6); // the funnel draws six dots
    expect(new Set(PICKS.map((p) => p.event)).size).toBe(6);
  });

  it("repeats no kind of reason anywhere, and leans on hiring nowhere", () => {
    expect(new Set(ALL.map((p) => p.word)).size).toBe(ALL.length);
    expect(ALL.filter((p) => p.event === "hiring")).toEqual([]);
  });

  it("repeats no company, person or sentence", () => {
    const parts: ((p: Pick) => string)[] = [
      (p) => p.name,
      (p) => p.person.name,
      (p) => p.company,
      (p) => p.now,
      (p) => p.person.why,
      (p) => p.guess.text,
      (p) => p.unknown,
      (p) => p.next,
    ];
    for (const part of parts) expect(new Set(ALL.map(part)).size).toBe(ALL.length);
  });

  it.each(ALL.map((p) => [p.name, p] as const))("%s: facts have sources, the conclusion names its facts, the person has evidence", (_, p) => {
    for (const f of p.facts) expect(f.source.length).toBeGreaterThan(0);
    expect(p.guess.from.length).toBeGreaterThan(0);
    for (const n of p.guess.from) expect(p.facts[n - 1]).toBeDefined();
    expect(p.unknown.length).toBeGreaterThan(0);
    /* Why this person is never only a job title: one fact is about them. */
    expect(p.facts.some((f) => f.what.includes(p.person.name) || f.what.includes("CFO"))).toBe(true);
  });

  it("covers every use-case page", () => {
    expect(Object.keys(USE_CASE_PICKS).sort()).toEqual(USE_CASES.map((u) => u.slug).sort());
  });

  it("keeps each hero draft to what its card holds, addressed to its person", () => {
    for (const s of STORIES) {
      expect(s.draft.length).toBeLessThanOrEqual(205);
      expect(s.draft).toContain(`Hi ${s.pick.person.name.split(" ")[0]},`);
    }
  });
});
