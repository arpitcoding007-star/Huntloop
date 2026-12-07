"use client";

import { useRef, type KeyboardEvent } from "react";
import { cn } from "../utils/cn";
import { SlideIndicator } from "./SlideIndicator";

export interface TabItem<K extends string = string> {
  key: K;
  label: string;
}

export interface TabsProps<K extends string = string> {
  /** The tab list's accessible name: "Split by". */
  label: string;
  items: readonly TabItem<K>[];
  value: K;
  onChange: (key: K) => void;
  /** The id of the panel the tabs control, for `aria-controls`. */
  panelId?: string;
  className?: string;
}

/**
 * In-page tabs (design-system roadmap item 3): one view of several over the
 * same data, switched in place. For switching pages, use `SegmentedNav`,
 * which is links.
 *
 * The ARIA tabs pattern in full: one tab stop (the selected tab), arrow keys
 * move and select, Home and End go to the ends. One row that scrolls in its
 * own frame on a phone and never wraps.
 */
export function Tabs<K extends string>({ label, items, value, onChange, panelId, className }: TabsProps<K>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const last = items.length - 1;
    const next = e.key === "ArrowRight" ? (i === last ? 0 : i + 1) : e.key === "ArrowLeft" ? (i === 0 ? last : i - 1) : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (next === null) return;
    e.preventDefault();
    onChange(items[next]!.key);
    refs.current[next]?.focus();
  };
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn("group/tabs relative -mx-1 flex gap-1 overflow-x-auto px-1 py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", className)}
    >
      <SlideIndicator memoryKey={`tabs:${label}`} activeKey={value} className="rounded-control bg-brand-surface" />
      {items.map((t, i) => {
        const on = t.key === value;
        return (
          <button
            key={t.key}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={on}
            aria-controls={panelId}
            tabIndex={on ? 0 : -1}
            data-active={on ? "true" : undefined}
            onClick={() => onChange(t.key)}
            onKeyDown={(e) => move(e, i)}
            className={cn(
              "hl-press hl-focusable relative shrink-0 rounded-control px-3 py-1.5 text-ui whitespace-nowrap pointer-coarse:py-2",
              on
                ? "bg-brand-surface font-medium text-brand-text group-data-slid/tabs:bg-transparent" : "text-fg-muted hover:text-fg-secondary",
            )}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
