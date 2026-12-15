/**
 * "Did the meeting happen, and was it worth it?": when to ask, and how the
 * answer is kept.
 *
 * An `outcomes` row says a meeting was booked. Whether it took place and did
 * any good is the part a person knows and nothing recorded, so every booked
 * meeting counted as a success. The answer is a note on the opportunity's own
 * timeline (`activities`, 0037) with this payload: no new table, and the
 * learning run, the matches and the person reading the history all see it.
 *
 * Pure, so the queue and the opportunity page ask at the same moment.
 */

export type MeetingWorth = "yes" | "partly" | "no";

export interface MeetingReview {
  held: boolean;
  /** Null when it was not held. */
  worth: MeetingWorth | null;
}

/** `activities.payload`'s key. */
export const MEETING_REVIEW = "meeting_review";
/** The next step that holds a meeting's date until it has passed. */
export const MEETING_STEP = "The meeting";

const DAY = 24 * 3600_000;
/** A meeting only known to be booked is asked about after this long. */
export const BOOKED_WAIT_DAYS = 3;
/** Older than this, nobody remembers well enough for the answer to teach anything. */
export const REVIEW_WINDOW_DAYS = 30;

export function readMeetingReview(payload: unknown): MeetingReview | null {
  const r = (payload as Record<string, unknown> | null)?.[MEETING_REVIEW] as Record<string, unknown> | undefined;
  if (!r || typeof r.held !== "boolean") return null;
  const worth = r.worth === "yes" || r.worth === "partly" || r.worth === "no" ? r.worth : null;
  return { held: r.held, worth: r.held ? worth : null };
}

export function meetingReviewSummary(r: MeetingReview): string {
  if (!r.held) return "The meeting didn't happen";
  return r.worth === "yes" ? "Met, and it was worth it" : r.worth === "partly" ? "Met, and it was partly worth it" : "Met, but it wasn't worth it";
}

export interface MeetingFacts {
  stage: string;
  /** When meetings were logged by a person: these took place. */
  loggedAt: string[];
  /** When a meeting was recorded as booked. */
  bookedAt: string[];
  /** When earlier questions were answered. */
  reviewedAt: string[];
  nextStep: string | null;
  nextStepDueAt: string | null;
}

export interface MeetingToReview {
  at: string;
  /** Logged as held, so only its worth is open. */
  known: boolean;
}

const newest = (dates: string[]) =>
  dates.reduce<number>((best, d) => {
    const t = Date.parse(d);
    return Number.isFinite(t) && t > best ? t : best;
  }, 0);

/** The meeting to ask about now, or null. */
export function meetingToReview(f: MeetingFacts, now: Date): MeetingToReview | null {
  if (["won", "lost", "archived"].includes(f.stage)) return null;
  const answered = newest(f.reviewedAt);
  const t = now.getTime();
  const open = (at: number) => at > answered && at <= t && t - at <= REVIEW_WINDOW_DAYS * DAY;

  const logged = newest(f.loggedAt);
  if (open(logged)) return { at: new Date(logged).toISOString(), known: true };

  const booked = newest(f.bookedAt);
  const due = f.nextStepDueAt ? Date.parse(f.nextStepDueAt) : NaN;
  /* A date they gave for it beats any guess about when it was. */
  if (f.nextStep === MEETING_STEP && Number.isFinite(due)) {
    return due <= t && due > answered ? { at: new Date(due).toISOString(), known: false } : null;
  }
  if (!open(booked) || t - booked < BOOKED_WAIT_DAYS * DAY) return null;
  /* Something still planned is most likely the meeting itself. */
  if (f.nextStep && Number.isFinite(due) && due > t) return null;
  return { at: new Date(booked).toISOString(), known: false };
}
