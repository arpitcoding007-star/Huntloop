import { describe, expect, it } from "vitest";
import { summariseWebReading } from "./web-reading";

describe("summariseWebReading (web-reading phase 5)", () => {
  it("separates rendered pages, pages that need a browser, and robots.txt refusals", () => {
    const s = summariseWebReading([
      { id: "1", name: "Acme pricing", config: { rendered: true, needs_browser: false }, last_error: null },
      { id: "2", name: "Spa careers", config: { needs_browser: true, render_note: "Page rendering is off for this source." }, last_error: null },
      { id: "3", name: "Members feed", config: {}, last_error: "acme.co asks crawlers not to read /members (its robots.txt), so Huntloop does not." },
      { id: "4", name: "Plain feed", config: null, last_error: "acme.co answered 500." },
    ]);
    expect(s.rendered).toBe(1);
    expect(s.needsBrowser).toEqual([{ id: "2", name: "Spa careers", note: "Page rendering is off for this source." }]);
    expect(s.robotsRefused.map((r) => r.id)).toEqual(["3"]);
  });

  it("is empty for a workspace with no sources", () => {
    expect(summariseWebReading([])).toEqual({ needsBrowser: [], rendered: 0, robotsRefused: [] });
  });
});
