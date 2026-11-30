import { describe, expect, it } from "vitest";
import { stepResults, type StepResultsInput } from "./step-results";

const t = (d: number, h = 9) => new Date(Date.UTC(2026, 10, d, h)).toISOString();

/** Two email steps; each enrollment gets step 1, some get step 2. */
function input(over: Partial<StepResultsInput> = {}): StepResultsInput {
  return {
    enrollments: [
      { id: "e1", opportunityId: "o1" },
      { id: "e2", opportunityId: "o2" },
      { id: "e3", opportunityId: "o3" },
    ],
    sends: [
      { enrollmentId: "e1", stepId: "s1", threadId: "t1", sentAt: t(1) },
      { enrollmentId: "e1", stepId: "s2", threadId: "t1", sentAt: t(4) },
      { enrollmentId: "e2", stepId: "s1", threadId: "t2", sentAt: t(1) },
      { enrollmentId: "e2", stepId: "s2", threadId: "t2", sentAt: t(4) },
      { enrollmentId: "e3", stepId: "s1", threadId: "t3", sentAt: t(1) },
    ],
    replies: [],
    meetings: [],
    ...over,
  };
}

describe("stepResults (ML-16)", () => {
  it("counts each enrollment that was sent a step once", () => {
    const r = stepResults(input());
    expect(r.get("s1")?.sent).toBe(3);
    expect(r.get("s2")?.sent).toBe(2);
  });

  it("credits a reply to the last step sent before it", () => {
    const r = stepResults(
      input({
        replies: [
          { threadId: "t1", receivedAt: t(2), label: "neutral" }, // after step 1, before step 2
          { threadId: "t2", receivedAt: t(5), label: "positive" }, // after step 2
        ],
      }),
    );
    expect(r.get("s1")?.replied).toBe(1);
    expect(r.get("s2")?.replied).toBe(1);
    expect(r.get("s2")?.positive).toBe(1);
    expect(r.get("s1")?.positive).toBe(0);
  });

  it("counts only the first reply of an enrollment, and ignores machine answers", () => {
    const r = stepResults(
      input({
        replies: [
          { threadId: "t1", receivedAt: t(2), label: "out_of_office" },
          { threadId: "t1", receivedAt: t(2, 10), label: "bounce" },
          { threadId: "t1", receivedAt: t(5), label: "neutral" },
          { threadId: "t1", receivedAt: t(6), label: "negative" },
        ],
      }),
    );
    expect(r.get("s1")?.replied).toBe(0);
    expect(r.get("s2")?.replied).toBe(1);
  });

  it("counts an opt-out apart from replies", () => {
    const r = stepResults(input({ replies: [{ threadId: "t3", receivedAt: t(2), label: "unsubscribe" }] }));
    expect(r.get("s1")?.unsubscribed).toBe(1);
    expect(r.get("s1")?.replied).toBe(0);
  });

  it("ignores a reply on a thread with no send, or before the first send", () => {
    const r = stepResults(
      input({
        replies: [
          { threadId: "elsewhere", receivedAt: t(2), label: "positive" },
          { threadId: "t1", receivedAt: t(0), label: "positive" },
        ],
      }),
    );
    expect(r.get("s1")?.replied).toBe(0);
  });

  it("credits a meeting to the last step sent before it, once per enrollment", () => {
    const r = stepResults(
      input({
        meetings: [
          { opportunityId: "o1", occurredAt: t(6) },
          { opportunityId: "o1", occurredAt: t(8) },
          { opportunityId: "o3", occurredAt: t(0) }, // before any send: not this campaign's work
        ],
      }),
    );
    expect(r.get("s2")?.meetings).toBe(1);
    expect(r.get("s1")?.meetings).toBe(0);
  });

  it("shows a reply rate only from ten enrollments, with its interval", () => {
    const small = stepResults(input({ replies: [{ threadId: "t3", receivedAt: t(2), label: "neutral" }] }));
    expect(small.get("s1")?.replyRate).toBeNull();
    expect(small.get("s1")?.interval).toBeNull();

    const n = 12;
    const big = stepResults({
      enrollments: Array.from({ length: n }, (_, i) => ({ id: `e${i}`, opportunityId: `o${i}` })),
      sends: Array.from({ length: n }, (_, i) => ({ enrollmentId: `e${i}`, stepId: "s1", threadId: `t${i}`, sentAt: t(1) })),
      replies: [0, 1, 2].map((i) => ({ threadId: `t${i}`, receivedAt: t(2), label: "neutral" })),
      meetings: [],
    });
    expect(big.get("s1")?.replyRate).toBeCloseTo(3 / 12);
    const [lo, hi] = big.get("s1")!.interval!;
    expect(lo).toBeLessThan(0.25);
    expect(hi).toBeGreaterThan(0.25);
  });

  it("does not count a send that never left (no sent time)", () => {
    const r = stepResults(input({ sends: [{ enrollmentId: "e1", stepId: "s1", threadId: "t1", sentAt: null }] }));
    expect(r.get("s1")).toBeUndefined();
  });
});
