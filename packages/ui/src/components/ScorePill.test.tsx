import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ScorePill, scoreOrigin, strongestWeakest } from "./ScorePill";

afterEach(cleanup);

describe("ScorePill", () => {
  it("prints the number and names the band in its accessible name", () => {
    render(<ScorePill score={93} explanation="Fresh trigger, strong fit." />);
    const pill = screen.getByRole("button", { name: /Score 93 of 100\. Exceptional opportunity/ });
    expect(pill.textContent).toBe("93");
  });

  it("says the score is the model's and when it was computed (TRUST-001)", () => {
    render(<ScorePill score={70} explanation="Fit." scoredAt="2026-08-12T10:00:00Z" />);
    expect(screen.getByRole("button", { name: /Scored by Huntloop's model · 12 Aug 2026/ })).toBeTruthy();
    expect(scoreOrigin("2026-08-12T10:00:00Z", true)).toBe("Scored by Huntloop's model, then your rules · 12 Aug 2026");
    expect(scoreOrigin(null)).toBe("Scored by Huntloop's model");
    expect(scoreOrigin("not a date")).toBe("Scored by Huntloop's model");
  });

  it("says Unknown for an unmeasured score rather than drawing a 0", () => {
    render(<ScorePill score={null} explanation="Nothing on file yet." />);
    const pill = screen.getByRole("button", { name: /Score unknown\. Nothing on file yet\./ });
    expect(pill.textContent).toBe("Unknown");
    expect(pill.textContent).not.toContain("0");
  });
});

describe("strongestWeakest", () => {
  it("names the highest and lowest measured dimension and skips unknowns", () => {
    const pair = strongestWeakest([
      { label: "ICP fit", value: 70 },
      { label: "Trigger freshness", value: 92 },
      { label: "Decision-maker accessibility", value: "unknown" },
      { label: "Evidence strength", value: 31 },
    ]);
    expect(pair?.strongest.label).toBe("Trigger freshness");
    expect(pair?.weakest.label).toBe("Evidence strength");
  });

  it("shows nothing with fewer than two measured dimensions or no contrast", () => {
    expect(strongestWeakest(undefined)).toBeNull();
    expect(strongestWeakest([{ label: "ICP fit", value: 70 }, { label: "Trigger strength", value: "unknown" }])).toBeNull();
    expect(strongestWeakest([{ label: "ICP fit", value: 50 }, { label: "Trigger strength", value: 50 }])).toBeNull();
  });
});
