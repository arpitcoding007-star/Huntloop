import type { LoopActivity } from "./manifest.generated";
import type { LoopOutcome, LoopReaction, LoopRequest } from "./sequence";

/**
 * What the corner Loop is asked to show, worked out from real events only.
 * Loop works while a request the person started is in flight, shows an
 * outcome only once the app has it, and otherwise rests or dozes. Nothing here
 * runs on a timer except the doze, and that only after a long quiet.
 *
 * Pure: the bus feeds it events, the tests feed it by hand.
 */

export type { LoopActivity };
export type LoopPhase = "start" | LoopOutcome;

export interface LoopEvent {
  id: string;
  activity: LoopActivity;
  phase: LoopPhase;
}

export interface MachineState {
  /** Work in flight, oldest first. */
  tasks: { id: string; activity: LoopActivity }[];
  /** An outcome or reaction on screen until Loop has played it. */
  shown: LoopRequest | null;
  asleep: boolean;
}

export const INITIAL: MachineState = { tasks: [], shown: null, asleep: false };

export function reduce(s: MachineState, e: LoopEvent): MachineState {
  if (e.phase === "start") {
    return { tasks: [...s.tasks.filter((t) => t.id !== e.id), { id: e.id, activity: e.activity }], shown: null, asleep: false };
  }
  /* An end for work never started, or already ended (a duplicate or late response): ignored. */
  if (!s.tasks.some((t) => t.id === e.id)) return s;
  const tasks = s.tasks.filter((t) => t.id !== e.id);
  const outcome: LoopRequest = { action: e.activity, outcome: e.phase, taskId: e.id };
  /* While other work is still running Loop stays on it, unless this one failed. */
  if (tasks.length && e.phase !== "error") return { tasks, shown: s.shown, asleep: false };
  return { tasks, shown: e.phase === "error" && tasks.length ? { action: "error" } : outcome, asleep: false };
}

/** Loop finished playing what was shown. */
export const settle = (s: MachineState): MachineState => (s.shown ? { ...s, shown: null } : s);

/** A one-off reaction the app asks for directly (a welcome, a goodbye, an achievement). */
export const react = (s: MachineState, r: LoopReaction): MachineState => ({ ...s, shown: { action: r }, asleep: false });

/** Long quiet: Loop dozes — beside pending work if there is some. */
export const sleep = (s: MachineState): MachineState => (s.shown || s.asleep ? s : { ...s, asleep: true });

/** The person is back. */
export function wake(s: MachineState): MachineState {
  if (!s.asleep) return s;
  /* Asleep with nothing running: the wake-and-stretch is the doze's own finish. */
  return s.tasks.length ? { ...s, asleep: false } : { ...s, asleep: false, shown: { action: "inactive", outcome: "done", taskId: "doze" } };
}

export function request(s: MachineState): LoopRequest {
  if (s.shown) return s.shown;
  const latest = s.tasks[s.tasks.length - 1];
  if (latest) return { action: latest.activity, taskId: latest.id, dozing: s.asleep || undefined };
  return s.asleep ? { action: "inactive", taskId: "doze" } : { action: "idle" };
}

/** Something worth showing Loop for, when the person chose "only when something is happening". */
export const isEventful = (s: MachineState): boolean => s.tasks.length > 0 || s.shown !== null;
