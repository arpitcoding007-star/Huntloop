"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** How often the shell asks while the tab is visible. */
export const POLL_MS = 60_000;
/** The longest wait after repeated failures. */
export const MAX_BACKOFF_MS = 5 * 60_000;

/** The wait after `failures` failed asks in a row: 60s, 2m, 4m, then 5m. */
export function nextDelay(failures: number): number {
  return Math.min(POLL_MS * 2 ** Math.max(0, failures), MAX_BACKOFF_MS);
}

/**
 * Keeps a server-read value fresh in the shell (PLAN.md §5.6 "Freshness").
 *
 * Asks again on window focus, when the tab becomes visible, when `key`
 * changes (a client navigation), and every minute while visible, never while
 * hidden. After a failure it keeps the last good value and backs off to five
 * minutes. `initial` is what the server rendered, so the first paint needs no
 * request.
 */
export function useLiveValue<T>(initial: T, fetcher: () => Promise<T>, key: string): [T, () => void] {
  const [value, setValue] = useState(initial);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const failures = useRef(0);
  const inFlight = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const askRef = useRef<() => void>(() => {});

  /* A fresh server render (router.refresh after an action) is newer than
     anything polled. */
  const [rendered, setRendered] = useState(initial);
  if (!Object.is(initial, rendered)) {
    setRendered(initial);
    setValue(initial);
  }

  useEffect(() => {
    const schedule = (ms: number) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => askRef.current(), ms);
    };
    askRef.current = async () => {
      if (document.visibilityState !== "visible" || inFlight.current) return;
      inFlight.current = true;
      try {
        setValue(await fetcherRef.current());
        failures.current = 0;
      } catch {
        failures.current += 1;
      } finally {
        inFlight.current = false;
        schedule(failures.current ? nextDelay(failures.current) : POLL_MS);
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") askRef.current();
      else clearTimeout(timer.current);
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    schedule(POLL_MS);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  /* A client navigation: the layout did not re-render, so ask. Skipped on
     mount, where the server's value is current. */
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    askRef.current();
  }, [key]);

  /* Ask now: after this person changed something the value counts. */
  const refresh = useCallback(() => askRef.current(), []);
  return [value, refresh];
}
