"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { useSlidingIndicator } from "../utils/slide";

export interface PagerPage {
  key: string;
  label: string;
  /** A count beside the label: deals in a stage, say. */
  count?: number;
  content: ReactNode;
}

export interface PagerProps {
  pages: PagerPage[];
  /** Accessible name of the tab row. */
  label: string;
  /** Remembers where the marker was, across navigations. */
  memoryKey: string;
  initial?: string;
  className?: string;
}

/**
 * Pages you swipe between, with their names in a row above (design/mobile/
 * PLAN.md §4): opportunity tabs, pipeline stages, Learn's charts.
 *
 * The pages are a horizontal scroll-snap strip, so the swipe is the
 * browser's own, with its own momentum and no script on the hot path. The
 * tab row is a real tablist: arrows move between tabs and a tap scrolls to
 * its page. The marker under the current name glides on the shared spring.
 */
export function Pager({ pages, label, memoryKey, initial, className }: PagerProps) {
  const strip = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  const [current, setCurrent] = useState(() => Math.max(0, pages.findIndex((p) => p.key === initial)));
  useSlidingIndicator(indicator, pages[current]?.key, memoryKey);

  /* Start on `initial` without an animated scroll. */
  useEffect(() => {
    const el = strip.current;
    if (el && current > 0) el.scrollLeft = current * el.clientWidth;
    // Once, on mount.
  }, []);

  /* Which page is showing, from the scroll position. */
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
        setCurrent((c) => (c === i ? c : Math.min(pages.length - 1, Math.max(0, i))));
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", onScroll);
    };
  }, [pages.length]);

  /* Keep the current name in view in a long tab row. */
  useEffect(() => {
    const tab = tabs.current?.querySelector<HTMLElement>('[data-active="true"]');
    tab?.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [current]);

  const go = (i: number) => {
    const el = strip.current;
    if (!el) return;
    const smooth = !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: i * el.clientWidth, behavior: smooth ? "smooth" : "auto" });
    setCurrent(i);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = Math.min(pages.length - 1, Math.max(0, current + delta));
    go(next);
    tabs.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <div className={cn("flex min-w-0 flex-col", className)}>
      <div
        ref={tabs}
        role="tablist"
        aria-label={label}
        className="relative flex shrink-0 gap-1 overflow-x-auto border-b border-line-subtle px-[calc(var(--hl-gutter)-0.625rem)] [scrollbar-width:none]"
      >
        <span ref={indicator} aria-hidden className="pointer-events-none absolute top-0 left-0 opacity-0">
          <span className="absolute inset-x-2.5 bottom-0 h-[2px] rounded-full bg-brand-vivid" />
        </span>
        {pages.map((p, i) => (
          <button
            key={p.key}
            type="button"
            role="tab"
            id={`${memoryKey}-tab-${p.key}`}
            aria-selected={i === current}
            aria-controls={`${memoryKey}-page-${p.key}`}
            tabIndex={i === current ? 0 : -1}
            data-active={i === current ? "true" : undefined}
            onClick={() => go(i)}
            /* Arrow keys on the focused tab (roving tabindex), not on the list. */
            onKeyDown={onKeyDown}
            className={cn(
              "hl-focusable flex h-11 shrink-0 items-center gap-1.5 px-2.5 text-ui font-medium whitespace-nowrap transition-colors",
              i === current ? "text-fg" : "text-fg-muted",
            )}
          >
            {p.label}
            {p.count !== undefined && <span className="text-caption text-fg-faint tabular-nums">{p.count}</span>}
          </button>
        ))}
      </div>
      <div
        ref={strip}
        className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
      >
        {pages.map((p, i) => (
          <section
            key={p.key}
            id={`${memoryKey}-page-${p.key}`}
            role="tabpanel"
            aria-labelledby={`${memoryKey}-tab-${p.key}`}
            /* Off-screen pages stay out of the tab order and the reading order. */
            inert={i !== current ? true : undefined}
            className="w-full min-w-0 shrink-0 snap-start snap-always"
          >
            {p.content}
          </section>
        ))}
      </div>
    </div>
  );
}
