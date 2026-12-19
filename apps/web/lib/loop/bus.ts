"use client";

import { useSyncExternalStore } from "react";
import { INITIAL, react, reduce, settle, sleep, wake, type LoopActivity, type LoopPhase, type MachineState } from "./machine";
import type { LoopOutcome, LoopReaction } from "./sequence";

/**
 * The one place app code tells Loop what is going on. A page wraps the
 * request it already makes:
 *
 *   const res = await trackLoop("researching", askResearchAction(org, id), (r) => (r.ok ? "queued" : "error"));
 *
 * The corner Loop shows the work while the request is in flight and the
 * honest outcome after. Nothing here adds a request or polls: Loop only
 * mirrors what the page was already doing, and rests otherwise.
 */

let state: MachineState = INITIAL;
const listeners = new Set<() => void>();
let seq = 0;

function emit(next: MachineState) {
  if (next === state) return;
  state = next;
  for (const l of listeners) l();
}

export function loopEvent(id: string, activity: LoopActivity, phase: LoopPhase) {
  emit(reduce(state, { id, activity, phase }));
}

export interface LoopTask {
  readonly id: string;
  /** Report how it ended; only the first call counts. */
  end: (outcome: LoopOutcome) => void;
}

/** Start a piece of work by hand (for work that outlives one promise, like a streamed search). */
export function startLoopTask(activity: LoopActivity): LoopTask {
  const id = `t${++seq}`;
  loopEvent(id, activity, "start");
  let ended = false;
  return {
    id,
    end: (outcome) => {
      if (ended) return;
      ended = true;
      loopEvent(id, activity, outcome);
    },
  };
}

/** The usual `{ ok }` action result: ok → done, otherwise error. */
const byOk = (r: unknown): LoopOutcome =>
  r && typeof r === "object" && "ok" in r ? ((r as { ok: boolean }).ok ? "done" : "error") : "done";

/** Wrap a promise the page already awaits. A throw counts as an error and is re-thrown. */
export async function trackLoop<T>(activity: LoopActivity, work: Promise<T>, outcome: (r: T) => LoopOutcome = byOk): Promise<T> {
  const task = startLoopTask(activity);
  try {
    const r = await work;
    task.end(outcome(r));
    return r;
  } catch (e) {
    task.end("error");
    throw e;
  }
}

/** A one-off reaction, for an event that is itself the news (a goal reached, a sign-out). */
export const reactLoop = (r: LoopReaction) => emit(react(state, r));
export const settleLoop = () => emit(settle(state));
export const sleepLoop = () => emit(sleep(state));
export const wakeLoop = () => emit(wake(state));

/** Route change: outcomes still waiting to be shown belong to the page that left. */
export const clearLoopOutcomes = () => emit(settle(state));

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useLoopMachine(): MachineState {
  return useSyncExternalStore(subscribe, () => state, () => INITIAL);
}

/** For tests. */
export function resetLoopBus() {
  state = INITIAL;
  seq = 0;
}
