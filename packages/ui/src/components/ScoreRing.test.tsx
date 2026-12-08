import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ScoreRing, SCORE_RING_THRESHOLD } from "./ScoreRing";

afterEach(cleanup);

const arcClass = (score: number) => {
  render(<ScoreRing score={score} />);
  const circles = screen.getByRole("img").querySelectorAll("circle");
  return circles[1]?.getAttribute("class") ?? "";
};

describe("ScoreRing", () => {
  it("breaks at 70, the same as every score band", () => {
    expect(SCORE_RING_THRESHOLD).toBe(70);
    for (const green of [70, 75, 84, 89, 92]) {
      cleanup();
      expect(arcClass(green)).toContain("stroke-success");
    }
    cleanup();
    expect(arcClass(69)).toContain("stroke-warning");
  });

  it("always prints the number, so the verdict is never colour alone", () => {
    render(<ScoreRing score={87.4} />);
    expect(screen.getByRole("img", { name: "Score 87" }).textContent).toBe("87");
  });

  it("draws no arc for zero rather than a round-capped dot", () => {
    render(<ScoreRing score={0} />);
    expect(screen.getByRole("img").querySelectorAll("circle")).toHaveLength(1);
  });

  it("never draws an unmeasured score as a 0", () => {
    render(<ScoreRing score={null} />);
    const ring = screen.getByRole("img", { name: "Score not measured" });
    expect(ring.textContent).toBe("?");
    const circles = ring.querySelectorAll("circle");
    expect(circles).toHaveLength(1);
    expect(circles[0]?.getAttribute("stroke-dasharray")).toBeTruthy();
  });
});
