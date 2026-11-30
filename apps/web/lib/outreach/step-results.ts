import { MIN_SEGMENT, wilson } from "../performance/compute";

/**
 * Per-step campaign results — ML-16.
 *
 * ── The attribution rule, stated once ────────────────────────────────────
 *
 * A reply, an opt-out or a meeting belongs to the LAST step that was sent to
 * that enrollment before it happened. Someone who answers the day after the
 * second email answered the second email, even if the first one is quoted
 * underneath. Each enrollment counts at most once per column: its first
 * reply, its first positive reply, its first opt-out, its first meeting.
 *
 * ── What is not a reply ──────────────────────────────────────────────────
 *
 * `out_of_office` and `bounce` are machines answering; the Performance screen
 * and the reply effects in `sync-mailbox.ts` treat them as not engagement, and
 * so does this. `unsubscribe` is a person answering, but it is not the answer a
 * step is written for, so it has its own column instead of inflating replies.
 * A reply nobody could classify (no label) still counts: a person wrote it.
 *
 * ── Why a rate can be missing ────────────────────────────────────────────
 *
 * Below MIN_SEGMENT enrollments a step shows counts only, the same rule the
 * Performance breakdowns follow. "Step 2: 1 reply from 3 sends (33%)" is the
 * kind of number this product refuses to print.
 */

export interface StepResultsInput {
  enrollments: { id: string; opportunityId: string | null }[];
  /** Outbound messages of those enrollments. `sentAt: null` never left. */
  sends: { enrollmentId: string; stepId: string | null; threadId: string | null; sentAt: string | null }[];
  /** Inbound messages, with the classifier's label when there is one. */
  replies: { threadId: string | null; receivedAt: string; label: string | null }[];
  /** `outcomes` of kind meeting, per opportunity. */
  meetings: { opportunityId: string; occurredAt: string }[];
}

export interface StepResult {
  sent: number;
  replied: number;
  positive: number;
  unsubscribed: number;
  meetings: number;
  /** replied ÷ sent, or null below MIN_SEGMENT sends. */
  replyRate: number | null;
  /** 95% Wilson interval on the reply rate, or null when the rate is. */
  interval: [number, number] | null;
}

const MACHINE = new Set(["out_of_office", "bounce"]);

export function stepResults(input: StepResultsInput): Map<string, StepResult> {
  type Send = { stepId: string; at: number };
  const sendsBy = new Map<string, Send[]>();
  const enrollmentByThread = new Map<string, string>();
  for (const s of input.sends) {
    if (!s.sentAt || !s.stepId) continue;
    const list = sendsBy.get(s.enrollmentId) ?? [];
    list.push({ stepId: s.stepId, at: Date.parse(s.sentAt) });
    sendsBy.set(s.enrollmentId, list);
    if (s.threadId && !enrollmentByThread.has(s.threadId)) enrollmentByThread.set(s.threadId, s.enrollmentId);
  }
  for (const list of sendsBy.values()) list.sort((a, b) => a.at - b.at);

  const out = new Map<string, StepResult>();
  const row = (stepId: string) => {
    let r = out.get(stepId);
    if (!r) out.set(stepId, (r = { sent: 0, replied: 0, positive: 0, unsubscribed: 0, meetings: 0, replyRate: null, interval: null }));
    return r;
  };
  /** The step this enrollment had last been sent at `at`, or null before the first send. */
  const stepAt = (enrollmentId: string, at: number): string | null => {
    let step: string | null = null;
    for (const s of sendsBy.get(enrollmentId) ?? []) if (s.at <= at) step = s.stepId;
    return step;
  };

  for (const list of sendsBy.values()) {
    for (const stepId of new Set(list.map((s) => s.stepId))) row(stepId).sent++;
  }

  // Replies, in time order, so "first" means first.
  const seen = { replied: new Set<string>(), positive: new Set<string>(), unsubscribed: new Set<string>() };
  const replies = [...input.replies].sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
  for (const r of replies) {
    const enrollmentId = r.threadId ? enrollmentByThread.get(r.threadId) : undefined;
    if (!enrollmentId || (r.label && MACHINE.has(r.label))) continue;
    const step = stepAt(enrollmentId, Date.parse(r.receivedAt));
    if (!step) continue;
    if (r.label === "unsubscribe") {
      if (!seen.unsubscribed.has(enrollmentId)) { seen.unsubscribed.add(enrollmentId); row(step).unsubscribed++; }
      continue;
    }
    if (!seen.replied.has(enrollmentId)) { seen.replied.add(enrollmentId); row(step).replied++; }
    if (r.label === "positive" && !seen.positive.has(enrollmentId)) { seen.positive.add(enrollmentId); row(step).positive++; }
  }

  // Meetings: the first one after the enrollment's first send.
  const byOpp = new Map<string, string[]>();
  for (const e of input.enrollments) {
    if (!e.opportunityId || !sendsBy.has(e.id)) continue;
    byOpp.set(e.opportunityId, [...(byOpp.get(e.opportunityId) ?? []), e.id]);
  }
  const met = new Set<string>();
  for (const m of [...input.meetings].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))) {
    for (const enrollmentId of byOpp.get(m.opportunityId) ?? []) {
      if (met.has(enrollmentId)) continue;
      const step = stepAt(enrollmentId, Date.parse(m.occurredAt));
      if (!step) continue;
      met.add(enrollmentId);
      row(step).meetings++;
    }
  }

  for (const r of out.values()) {
    if (r.sent >= MIN_SEGMENT) {
      r.replyRate = r.replied / r.sent;
      r.interval = wilson(r.replied, r.sent);
    }
  }
  return out;
}
