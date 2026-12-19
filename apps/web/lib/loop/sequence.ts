import {
  LOOP_CHOREOGRAPHY,
  LOOP_CLIPS,
  LOOP_REACTION,
  type LoopActivity,
  type LoopClip,
} from "./manifest.generated";

/**
 * Which clips play, in what order, for what the app reports. Pure: the
 * component plays the segments, the tests check them.
 *
 * Every piece of work is START once → LOOP while genuinely pending → the
 * FINISH for its outcome → rest. Outcome clips (a catch, a check, a stamp,
 * a launch) are reached only through an outcome the app reported, never by
 * a timer.
 */

export type LoopReaction = "welcome" | "goodbye" | "success" | "achievement" | "error" | "noResults" | "notification";
export type LoopAction = LoopActivity | LoopReaction | "idle";

/**
 * How a piece of work ended:
 *   done      the result is here
 *   gold      a verified high match (lead search only)
 *   queued    accepted to run in the background — not done
 *   empty     finished with nothing to show
 *   error     failed
 *   cancel    stopped; retract with no catch and no celebration
 *   rejected  a match the person turned down (lead search, optional)
 */
export type LoopOutcome = "done" | "gold" | "queued" | "empty" | "error" | "cancel" | "rejected";

export interface LoopRequest {
  action: LoopAction;
  outcome?: LoopOutcome;
  /** Ties outcomes to the work they belong to; a stale outcome for other work is ignored. */
  taskId?: string;
  /** Pending for a long while with nobody watching: the lead search dozes by its rod. */
  dozing?: boolean;
}

export interface Segment {
  clip: LoopClip;
  /** Repeats until a new request arrives. */
  loop?: boolean;
  /** Plays backwards: putting a tool away the way it came out. */
  reverse?: boolean;
  /** Where to begin (for a retract from part-way through a start). */
  from?: number;
}

export const LOOP_ACTIVITIES = Object.keys(LOOP_CHOREOGRAPHY) as LoopActivity[];
export const LOOP_REACTIONS: LoopReaction[] = ["welcome", "goodbye", "success", "achievement", "error", "noResults", "notification"];

export const isActivity = (a: LoopAction): a is LoopActivity => a in LOOP_CHOREOGRAPHY;

const REST: Segment[] = [{ clip: "idle", loop: true }];

/** What is playing now, as far as the planner needs to know. */
export interface Now {
  request: LoopRequest | null;
  /** Which part of the request's plan is on screen. */
  segment: Segment | null;
  /** The frame of that segment. */
  frame: number;
}

function choreo(a: LoopActivity): Record<string, LoopClip> {
  return LOOP_CHOREOGRAPHY[a] as Record<string, LoopClip>;
}

/** The clips that close a piece of work, by outcome. */
export function finishFor(a: LoopActivity, outcome: LoopOutcome): Segment[] {
  const c = choreo(a);
  if (outcome === "cancel") return c.cancel ? [{ clip: c.cancel }] : [{ clip: c.start!, reverse: true }];
  const own = outcome === "gold" ? (c.gold ?? c.done) : outcome === "rejected" ? (c.rejected ?? c.finish) : c[outcome];
  if (own) return [{ clip: own }];
  const close: Segment[] = [{ clip: (outcome === "done" ? c.done : undefined) ?? c.finish! }];
  const react = (LOOP_REACTION as Record<string, LoopClip>)[outcome];
  return react ? [...close, { clip: react }] : close;
}

/** The pending part: the loop, or the doze for a long lead search. */
function pending(a: LoopActivity, dozing?: boolean): Segment {
  const c = choreo(a);
  return { clip: dozing && c.doze ? c.doze : c.loop!, loop: true };
}

const sameWork = (a: LoopRequest | null, b: LoopRequest) =>
  Boolean(a && a.action === b.action && (a.taskId ?? null) === (b.taskId ?? null));

/**
 * The segments to play for `next`, given what is on screen. `null` means
 * "carry on": the request changes nothing visible (the same pending work
 * again, a duplicate outcome).
 */
export function plan(now: Now, next: LoopRequest): Segment[] | null {
  const prev = now.request;
  const playingPending = Boolean(prev && isActivity(prev.action) && !prev.outcome);

  if (next.action === "idle") {
    if (prev?.action === "idle" || !prev) return prev ? null : REST;
    /* Work vanished without an outcome (unmount, route change): retract it. */
    if (playingPending && isActivity(prev!.action)) return [...retract(now, prev!.action as LoopActivity), ...REST];
    /* A reaction or finish already playing: let it finish into rest. */
    return null;
  }

  if (!isActivity(next.action)) {
    if (prev && prev.action === next.action && !prev.outcome && now.segment?.clip !== "idle") return null;
    return [{ clip: next.action as LoopClip }, ...REST];
  }

  const a = next.action;
  if (!next.outcome) {
    if (sameWork(prev, next) && !prev!.outcome) {
      /* Only the doze can change while the same work stays pending. */
      if (Boolean(prev!.dozing) === Boolean(next.dozing)) return null;
      const c = choreo(a);
      if (prev!.dozing && c.wake) return [{ clip: c.wake }, pending(a)];
      return [pending(a, next.dozing)];
    }
    /* A lead search being dropped for other work pulls its line in first. */
    const lead = playingPending && prev!.action === "searching" && prev!.action !== a ? retract(now, "searching") : [];
    return [...lead, { clip: choreo(a).start! }, pending(a, next.dozing)];
  }

  /* An outcome. Duplicates and outcomes for other work are ignored. */
  if (prev?.outcome && sameWork(prev, next)) return null;
  if (playingPending && sameWork(prev, next)) return [...finishFor(a, next.outcome), ...REST];
  if (playingPending && prev!.action === a && next.taskId === undefined) return [...finishFor(a, next.outcome), ...REST];
  if (playingPending) return null; // stale: belongs to work no longer on screen
  /* Nothing of this work was on screen: show only an honest reaction, never a catch or a check. */
  const react = next.outcome === "error" ? "error" : next.outcome === "empty" ? "noResults" : next.outcome === "queued" ? "notification" : null;
  return react ? [{ clip: react }, ...REST] : null;
}

/** Put the tool away from wherever the start has got to. */
function retract(now: Now, a: LoopActivity): Segment[] {
  const c = choreo(a);
  if (c.cancel) return [{ clip: c.cancel }];
  const inStart = now.segment?.clip === c.start;
  return [{ clip: c.start!, reverse: true, from: inStart ? now.frame : undefined }];
}

/* ── Stills, for Reduced and Static ─────────────────────────────────── */

/** The frame that best says what a clip is about. */
export function stillOf(clip: LoopClip): number {
  const n = LOOP_CLIPS[clip].frames;
  if (clip === "idle") return 0;
  if (clip === "success" || clip === "achievement") return Math.min(n - 1, 12);
  return Math.floor(n / 2);
}

/**
 * The single clip to show still for a request: the pending loop for work,
 * the finish for an outcome, the clip itself for a reaction.
 */
export function stillClip(req: LoopRequest | null): LoopClip {
  if (!req || req.action === "idle") return "idle";
  if (!isActivity(req.action)) return req.action as LoopClip;
  if (!req.outcome) return pending(req.action, req.dozing).clip;
  const seg = finishFor(req.action, req.outcome);
  return seg[seg.length - 1]!.clip;
}

export function clipMs(clip: LoopClip, speed = 1): number {
  return 1000 / LOOP_CLIPS[clip].fps / speed;
}
