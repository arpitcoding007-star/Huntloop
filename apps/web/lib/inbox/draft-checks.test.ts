import { describe, expect, it } from "vitest";
import { approverWarnings } from "./draft-checks";

const allowed = ["acme.test", "prospect.test"];

/**
 * ML-4: the checks a person approving a draft now sees. Each case is one the
 * approval screen used to pass in silence at autonomy 0–1.
 */
describe("approverWarnings", () => {
  it("says nothing about a clean draft", () => {
    expect(approverWarnings({ subject: "Your hiring plan", body: "Saw the three platform roles at https://prospect.test/jobs.", allowedDomains: allowed })).toEqual([]);
  });

  it("flags a placeholder nobody filled in", () => {
    const w = approverWarnings({ subject: "Hi {{first_name}}", body: "Quick note.", allowedDomains: allowed });
    expect(w.join(" ")).toMatch(/placeholder/);
  });

  it("flags a link to somewhere that is neither side's", () => {
    const w = approverWarnings({ subject: "Idea", body: "See https://bit.ly/x for more.", allowedDomains: allowed });
    expect(w.join(" ")).toMatch(/bit\.ly/);
  });

  it("flags a banned phrase in a person's own edit, subject included", () => {
    expect(approverWarnings({ subject: "Just following up", body: "Anything new?", allowedDomains: allowed }).join(" ")).toMatch(/“just following up”/);
    expect(approverWarnings({ subject: "Idea", body: "Happy to touch base next week.", allowedDomains: allowed }).join(" ")).toMatch(/“touch base”/);
  });

  it("flags an empty subject or body rather than assuming one", () => {
    expect(approverWarnings({ subject: null, body: null, allowedDomains: allowed }).length).toBeGreaterThanOrEqual(2);
  });
});
