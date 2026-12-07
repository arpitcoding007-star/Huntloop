import { describe, expect, it } from "vitest";
import { hasDecisionMaker, legacyRecommendation, nextAction, type NextActionInput } from "./next-action";

const NOW = new Date("2026-10-07T12:00:00Z"); // Wednesday

const base = (overrides: Partial<NextActionInput> = {}): NextActionInput => ({
  priority: "hot",
  status: "qualified",
  hasBuyer: true,
  triggerDate: "2026-10-04T00:00:00Z", // three days before NOW
  nextStep: null,
  lastTouch: null,
  replyClassification: null,
  sequenceActive: false,
  now: NOW,
  quietAfterBusinessDays: 4,
  ...overrides,
});

describe("nextAction", () => {
  it("falls back to the verdict when nothing has happened", () => {
    expect(nextAction(base()).text).toBe("Reach out now, while the trigger is recent.");
    expect(nextAction(base({ hasBuyer: false })).text).toBe(
      "Identify a decision maker before reaching out.",
    );
  });

  it("keeps the four legacy cases exactly", () => {
    expect(legacyRecommendation("ignore", true, 3)).toBe("No action. This one is out of scope.");
    expect(legacyRecommendation("watch", true, 3)).toBe("Keep monitoring. No reason to contact today.");
    expect(legacyRecommendation("warm", true, 3)).toBe(
      "Research the current approach before contacting.",
    );
    expect(legacyRecommendation("hot", true, null)).toBe(
      "Reach out: the fit is strong, though no dated trigger is on file yet.",
    );
  });

  it("FLOW-001: calls a trigger timely only inside the 90-day window, and says its age", () => {
    expect(legacyRecommendation("hot", true, 90)).toBe("Reach out now, while the trigger is recent.");
    expect(legacyRecommendation("hot", true, 91)).toMatch(/latest trigger is 91 days old/);
    expect(legacyRecommendation("hot", true, 730)).not.toMatch(/now|fresh|recent/i);

    const old = nextAction(base({ triggerDate: "2024-10-07T00:00:00Z" }));
    expect(old.text).toMatch(/730 days old/);
    expect(old.inputs).toContain("Latest trigger 730 days ago, past the 90-day window");

    expect(nextAction(base()).inputs).toContain("Latest trigger 3 days ago");
    expect(nextAction(base({ triggerDate: null })).inputs).toContain("No dated trigger");
  });

  it("FLOW-001: a decision maker is the flag or the fit score, not anyone on file", () => {
    expect(hasDecisionMaker([])).toBe(false);
    expect(hasDecisionMaker([{ isDecisionMaker: false, fitScore: null }])).toBe(false);
    expect(hasDecisionMaker([{ isDecisionMaker: false, fitScore: 40 }])).toBe(false);
    expect(hasDecisionMaker([{ isDecisionMaker: false, fitScore: 70 }])).toBe(true);
    expect(hasDecisionMaker([{ isDecisionMaker: true, fitScore: null }])).toBe(true);
  });

  it("never says 'reach out' to somebody who is waiting on us", () => {
    const r = nextAction(
      base({
        status: "replied",
        lastTouch: { direction: "inbound", channel: "email", at: "2026-10-05T10:00:00Z" },
        replyClassification: "positive",
      }),
    );
    expect(r.text).toMatch(/replied positively/);
    expect(r.inputs).toContain("They replied 2 days ago");
    expect(r.text).not.toMatch(/Reach out/);
  });

  it("puts a person's own next step first", () => {
    const r = nextAction(
      base({
        nextStep: { text: "Send the security brief", dueAt: "2026-10-09T09:00:00Z" },
        lastTouch: { direction: "inbound", channel: "email", at: "2026-10-06T10:00:00Z" },
      }),
    );
    expect(r.text).toBe("Next: Send the security brief, due 9 Oct.");
  });

  it("flags an overdue next step", () => {
    const r = nextAction(base({ nextStep: { text: "Call back", dueAt: "2026-10-03T09:00:00Z" } }));
    expect(r.text).toBe("Overdue: Call back");
    expect(r.tone).toBe("warning");
  });

  it("says a touch has gone quiet only after the business-day threshold", () => {
    const quiet = nextAction(
      base({ status: "contacted", lastTouch: { direction: "outbound", channel: "linkedin", at: "2026-09-30T09:00:00Z" } }),
    );
    expect(quiet.text).toMatch(/No reply 5 business days after your LinkedIn message/);

    const waiting = nextAction(
      base({ status: "contacted", lastTouch: { direction: "outbound", channel: "email", at: "2026-10-06T09:00:00Z" } }),
    );
    expect(waiting.text).toMatch(/Waiting on them/);
  });

  it("defers to an active sequence", () => {
    const r = nextAction(
      base({
        status: "contacted",
        sequenceActive: true,
        lastTouch: { direction: "outbound", channel: "email", at: "2026-09-01T09:00:00Z" },
      }),
    );
    expect(r.text).toMatch(/sequence is following up/);
  });

  it("asks for a next step at meeting and proposal stage", () => {
    expect(nextAction(base({ status: "meeting" })).text).toMatch(/Set a next step/);
  });

  it("closes the loop on won and lost", () => {
    expect(nextAction(base({ status: "won" })).tone).toBe("success");
    expect(nextAction(base({ status: "lost" })).text).toMatch(/Closed/);
  });
});
