"use client";

import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";

/**
 * Where the app is a phone app (design/mobile/PLAN.md §2): below 768px, or
 * below `lg` on a touch screen. A narrow desktop window keeps popovers.
 */
export const PHONE_QUERY = "(max-width: 767.98px), (max-width: 1023.98px) and (pointer: coarse)";
/** Where the phone shell (dock, header) replaces the desktop one: below `lg`. */
export const SHELL_QUERY = "(max-width: 1023.98px)";

function matches(query: string): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(query).matches;
}

/** A media query as state. False on the server and on first render, so the two agree. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
      const mq = window.matchMedia(query);
      mq.addEventListener?.("change", onChange);
      return () => mq.removeEventListener?.("change", onChange);
    },
    () => matches(query),
    () => false,
  );
}

/** True where overlays should be sheets. Read at the moment of opening. */
export function isPhone(): boolean {
  return matches(PHONE_QUERY);
}

/**
 * True while the on-screen keyboard is up: the visual viewport is more than
 * 150px shorter than the layout viewport. A hardware keyboard never trips it.
 */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!vv) return;
    const check = () => setOpen(window.innerHeight - vv.height > 150);
    check();
    vv.addEventListener("resize", check);
    return () => vv.removeEventListener("resize", check);
  }, []);
  return open;
}

/**
 * How far the keyboard covers the bottom of the layout viewport, in px, so a
 * bar can sit on top of it. 0 when it is down.
 */
export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!vv) return;
    const check = () => {
      const covered = window.innerHeight - vv.height - vv.offsetTop;
      setInset(covered > 150 ? Math.round(covered) : 0);
    };
    check();
    vv.addEventListener("resize", check);
    vv.addEventListener("scroll", check);
    return () => {
      vv.removeEventListener("resize", check);
      vv.removeEventListener("scroll", check);
    };
  }, []);
  return inset;
}

/**
 * Hidden while the person scrolls down a page, shown again on any upward
 * scroll, at the very top or end, and after a pause (PLAN.md §3.4).
 * `scroller` is the element that scrolls; the app's is `<main>`.
 */
export function useHideOnScroll(scroller: RefObject<HTMLElement | null> | (() => HTMLElement | null), resetKey?: unknown): boolean {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    setHidden(false);
    const el = typeof scroller === "function" ? scroller() : scroller.current;
    if (!el) return;
    let last = el.scrollTop;
    let travelled = 0;
    let pause: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      const now = el.scrollTop;
      const delta = now - last;
      last = now;
      const atEnd = now + el.clientHeight >= el.scrollHeight - 4;
      if (now <= 8 || atEnd) {
        travelled = 0;
        setHidden(false);
        return;
      }
      if (delta < -2) {
        travelled = 0;
        setHidden(false);
      } else if (delta > 0) {
        travelled += delta;
        if (travelled > 24) setHidden(true);
      }
      clearTimeout(pause);
      pause = setTimeout(() => setHidden(false), 600);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(pause);
      el.removeEventListener("scroll", onScroll);
    };
    // The scroller is found again whenever the page changes.
  }, [scroller, resetKey]);
  return hidden;
}

/* ── Who owns the bottom of the screen ─────────────────────────────────────
   A screen with its own action bar takes the dock's place rather than
   stacking a second bar on it (PLAN.md §3.4). The bar registers itself here
   and the dock steps aside while any is mounted. */

let bars = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function claimBottom(): () => void {
  bars += 1;
  emit();
  return () => {
    bars -= 1;
    emit();
  };
}

/** True while some screen's action bar holds the bottom of the screen. */
export function useBottomClaimed(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => bars > 0,
    () => false,
  );
}

/** A short vibration where the device has one and motion is welcome. */
export function haptic(ms = 8): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  if (matches("(prefers-reduced-motion: reduce)")) return;
  try {
    navigator.vibrate(ms);
  } catch {
    /* Not allowed here; silence is fine. */
  }
}
