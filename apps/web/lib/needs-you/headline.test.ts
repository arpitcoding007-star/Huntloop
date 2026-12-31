import { describe, expect, it } from "vitest";
import { headlineFor, sinceFor } from "./headline";

describe("headlineFor", () => {
  it("says what state things are in, by kind", () => {
    expect(headlineFor({ kind: "reply", title: "Glasswing Cloud", classification: "positive" })).toBe("Glasswing Cloud is waiting for you.");
    expect(headlineFor({ kind: "approval", title: "Umbra Labs" })).toBe("A draft for Umbra Labs is ready.");
    expect(headlineFor({ kind: "quiet", title: "Acme" })).toBe("Acme has gone quiet.");
  });
  it("does not call a wrong person waiting", () => {
    expect(headlineFor({ kind: "reply", title: "Acme", classification: "wrong_person" })).not.toContain("waiting");
  });
  it("leaves a workspace item its own words", () => {
    expect(headlineFor({ kind: "failing-sources", title: "Sources" })).toBe("Sources");
  });
});

describe("sinceFor", () => {
  const now = new Date("2026-12-31T12:00:00Z");
  it("counts whole days", () => {
    expect(sinceFor("2026-12-31T09:00:00Z", now)).toBe("Today");
    expect(sinceFor("2026-12-30T09:00:00Z", now)).toBe("1 day ago");
    expect(sinceFor("2026-12-18T09:00:00Z", now)).toBe("13 days ago");
  });
  it("says nothing about a missing or future date", () => {
    expect(sinceFor(null, now)).toBeNull();
    expect(sinceFor("2027-01-02T00:00:00Z", now)).toBeNull();
  });
});
