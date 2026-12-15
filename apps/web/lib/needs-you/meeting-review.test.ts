import { describe, expect, it } from "vitest";
import { MEETING_STEP, meetingToReview, readMeetingReview, type MeetingFacts } from "@huntloop/db/meeting-review";

const NOW = new Date("2026-12-15T12:00:00Z");
const ago = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();
const facts = (f: Partial<MeetingFacts>): MeetingFacts => ({
  stage: "meeting", loggedAt: [], bookedAt: [], reviewedAt: [], nextStep: null, nextStepDueAt: null, ...f,
});

describe("meetingToReview", () => {
  it("asks at once about a meeting a person logged", () => {
    expect(meetingToReview(facts({ loggedAt: [ago(0.1)] }), NOW)?.known).toBe(true);
  });

  it("gives a booked meeting time to happen", () => {
    expect(meetingToReview(facts({ bookedAt: [ago(1)] }), NOW)).toBeNull();
    expect(meetingToReview(facts({ bookedAt: [ago(4)] }), NOW)?.known).toBe(false);
    expect(meetingToReview(facts({ bookedAt: [ago(4)], nextStep: "Demo", nextStepDueAt: ago(-2) }), NOW)).toBeNull();
  });

  it("waits for a date the person gave, then asks", () => {
    const f = { bookedAt: [ago(10)], nextStep: MEETING_STEP };
    expect(meetingToReview(facts({ ...f, nextStepDueAt: ago(-3) }), NOW)).toBeNull();
    expect(meetingToReview(facts({ ...f, nextStepDueAt: ago(1) }), NOW)).not.toBeNull();
  });

  it("asks once per meeting, and again about a later one", () => {
    expect(meetingToReview(facts({ loggedAt: [ago(5)], reviewedAt: [ago(4)] }), NOW)).toBeNull();
    expect(meetingToReview(facts({ loggedAt: [ago(5), ago(1)], reviewedAt: [ago(4)] }), NOW)).not.toBeNull();
  });

  it("leaves closed deals and old meetings alone", () => {
    expect(meetingToReview(facts({ stage: "won", loggedAt: [ago(2)] }), NOW)).toBeNull();
    expect(meetingToReview(facts({ loggedAt: [ago(60)] }), NOW)).toBeNull();
  });
});

describe("readMeetingReview", () => {
  it("reads only its own payload, and no worth for a meeting that fell through", () => {
    expect(readMeetingReview({})).toBeNull();
    expect(readMeetingReview(null)).toBeNull();
    expect(readMeetingReview({ meeting_review: { held: false, worth: "yes" } })).toEqual({ held: false, worth: null });
    expect(readMeetingReview({ meeting_review: { held: true, worth: "maybe" } })).toEqual({ held: true, worth: null });
  });
});
