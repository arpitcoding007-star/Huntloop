import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { EvidenceBar, evidenceWords } from "./EvidenceBar";

afterEach(cleanup);

describe("EvidenceBar", () => {
  it("says the counts in words, leaving out what is zero", () => {
    expect(evidenceWords({ fact: 2, inference: 1, unknown: 0 })).toBe("2 facts, 1 inference");
    expect(evidenceWords({ fact: 0, inference: 0, unknown: 0 })).toBe("No evidence yet");
  });
  it("draws one part per kind that has any, to scale", () => {
    const { container } = render(<EvidenceBar counts={{ fact: 3, inference: 0, unknown: 1 }} />);
    const parts = [...container.querySelectorAll<HTMLElement>("[aria-hidden] > span")];
    expect(parts.map((p) => p.style.flexGrow)).toEqual(["3", "1"]);
  });
  it("names every kind at the large size, zero included", () => {
    render(<EvidenceBar size="lg" counts={{ fact: 3, inference: 0, unknown: 1 }} />);
    for (const name of ["Facts", "Inferences", "Open questions"]) expect(screen.getByText(name)).toBeTruthy();
  });
});
