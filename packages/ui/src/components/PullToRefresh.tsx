"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { haptic } from "../utils/phone";

const TRIGGER = 72;
const MAX = 110;

/**
 * Pull down at the top of a list to refresh it (design/mobile/PLAN.md §4).
 *
 * Wraps content inside a scroller (the app's `<main>`), and listens on that
 * scroller: a downward touch drag that starts with it at the very top pulls
 * an arc into view; releasing past the line calls `onRefresh` and spins
 * until it settles. Touch only; the page's own refresh control stays for
 * everyone else.
 */
export function PullToRefresh({ onRefresh, children, label = "Refreshing" }: { onRefresh: () => Promise<unknown> | void; children: ReactNode; label?: string }) {
  const anchor = useRef<HTMLDivElement>(null);
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const pullRef = useRef(0);
  const refresh = useRef(onRefresh);
  refresh.current = onRefresh;

  useEffect(() => {
    let scroller: HTMLElement | null = anchor.current?.parentElement ?? null;
    while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    const el = scroller;
    if (!el) return;
    let start: number | null = null;
    let armed = false;
    const update = (v: number) => {
      pullRef.current = v;
      setPull(v);
    };
    const onStart = (e: TouchEvent) => {
      start = el.scrollTop <= 0 && e.touches.length === 1 ? e.touches[0]!.clientY : null;
      armed = false;
    };
    const onMove = (e: TouchEvent) => {
      if (start === null) return;
      const dy = e.touches[0]!.clientY - start;
      if (dy <= 0 || el.scrollTop > 0) {
        if (pullRef.current) update(0);
        return;
      }
      const v = Math.min(MAX, dy * 0.5);
      update(v);
      if (v >= TRIGGER && !armed) {
        armed = true;
        haptic();
      } else if (v < TRIGGER) armed = false;
    };
    const onEnd = async () => {
      if (start === null) return;
      start = null;
      if (pullRef.current >= TRIGGER) {
        update(48);
        setBusy(true);
        try {
          await refresh.current();
        } finally {
          setBusy(false);
          update(0);
        }
      } else update(0);
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: true });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, []);

  const progress = Math.min(1, pull / TRIGGER);
  const r = 9;
  const c = 2 * Math.PI * r;
  return (
    /* `contents`: the wrapper adds no box, so a page laid out against <main> is unchanged. */
    <div ref={anchor} className="contents">
      <div
        aria-hidden={!busy}
        className="pointer-events-none flex items-end justify-center overflow-hidden transition-[height] duration-200 ease-out lg:hidden"
        style={{ height: pull }}
      >
        <svg viewBox="0 0 24 24" className={`mb-3 size-6 text-brand-vivid ${busy ? "animate-spin" : ""}`} role={busy ? "img" : undefined} aria-label={busy ? label : undefined}>
          <circle cx="12" cy="12" r={r} fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="2.5" />
          <circle
            cx="12"
            cy="12"
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={`${(busy ? 0.3 : progress) * c} ${c}`}
            transform="rotate(-90 12 12)"
          />
        </svg>
      </div>
      {children}
    </div>
  );
}
