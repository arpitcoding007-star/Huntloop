"use client";

import { useEffect, useState } from "react";
import { loadLoopPrefsAction, saveLoopPrefsAction } from "./prefs-actions";
import { parseLoopPrefs, DEFAULT_LOOP_PREFS, LOOP_PREFS_KEY, LEGACY_KEY, type LoopPrefs } from "./prefs-shared";

export * from "./prefs-shared";

/**
 * Loop's settings: kept in this browser for an instant first paint, and in
 * the account (the auth user's metadata, no table needed) so they follow the
 * person to another device. A change on Settings → You reaches every Loop on
 * the page through a window event, and other tabs through `storage`.
 */

const EVENT = "hl:loop-prefs";

export function readLoopPrefs(): LoopPrefs {
  try {
    const raw = localStorage.getItem(LOOP_PREFS_KEY);
    if (raw) return parseLoopPrefs(raw);
    /* The old companion's settings carry over once (off stays hidden, still stays static), then its key goes. */
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy === null) return DEFAULT_LOOP_PREFS;
    const moved = parseLoopPrefs(legacy);
    localStorage.setItem(LOOP_PREFS_KEY, JSON.stringify(moved));
    localStorage.removeItem(LEGACY_KEY);
    return moved;
  } catch {
    return DEFAULT_LOOP_PREFS;
  }
}

function store(next: LoopPrefs) {
  try {
    localStorage.setItem(LOOP_PREFS_KEY, JSON.stringify(next));
  } catch {
    /* Not remembered here; still applied to this page. */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: next }));
}

let pushTimer: ReturnType<typeof setTimeout> | undefined;

export function writeLoopPrefs(patch: Partial<LoopPrefs>, { sync = true } = {}): LoopPrefs {
  const next = { ...readLoopPrefs(), ...patch, updatedAt: Date.now() };
  store(next);
  if (sync) {
    if (pushTimer) clearTimeout(pushTimer);
    /* One write for a burst of clicks; a failure (signed out, offline) leaves the local copy. */
    pushTimer = setTimeout(() => void saveLoopPrefsAction(next).catch(() => undefined), 800);
  }
  return next;
}

let pulled = false;

/**
 * Once per page load inside the app: take the account's copy if it is newer
 * than this browser's. Never called on the public site, so a visitor's page
 * makes no request for it.
 */
export async function pullLoopPrefs(): Promise<void> {
  if (pulled) return;
  pulled = true;
  try {
    const remote = await loadLoopPrefsAction();
    if (!remote) return;
    const theirs = parseLoopPrefs(JSON.stringify(remote));
    if (theirs.updatedAt > readLoopPrefs().updatedAt) store(theirs);
  } catch {
    /* The local copy stands. */
  }
}

/** The settings, live. `null` until read after mount, so server and client render agree. */
export function useLoopPrefs(): [LoopPrefs | null, (patch: Partial<LoopPrefs>) => void] {
  const [prefs, setPrefs] = useState<LoopPrefs | null>(null);
  useEffect(() => {
    setPrefs(readLoopPrefs());
    const onLocal = (e: Event) => setPrefs((e as CustomEvent<LoopPrefs>).detail);
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOOP_PREFS_KEY) setPrefs(parseLoopPrefs(e.newValue));
    };
    window.addEventListener(EVENT, onLocal);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENT, onLocal);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return [prefs, (patch) => setPrefs(writeLoopPrefs(patch))];
}

/** The device's reduced-motion setting, live. */
export function useDeviceReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => setReduce(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);
  return reduce;
}
