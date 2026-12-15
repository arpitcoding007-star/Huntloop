"use client";

import { useId, useState, type ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";
import { cn } from "../utils/cn";

export interface FilterFoldProps {
  /** How many filters are set, for the phone button's "Filters (2)". */
  active: number;
  children: ReactNode;
  className?: string;
}

/**
 * A page's filters, inline from `md` and folded behind one "Filters (n)"
 * button below it (design/navigation/PLAN.md §5.9). On a phone a row of
 * chips either wraps into three rows that push the list below the first
 * screen, or scrolls sideways where half of it is never seen; one button
 * that says how many are set does neither.
 */
export function FilterFold({ active, children, className }: FilterFoldProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className={cn(
          "hl-focusable inline-flex h-8 items-center gap-1.5 rounded-control border px-3 text-ui @3xl:hidden",
          active > 0 || open ? "border-brand-border bg-brand-surface text-brand-text" : "border-line bg-surface text-fg-secondary",
        )}
      >
        <SlidersHorizontal aria-hidden className="size-3.5" strokeWidth={1.75} />
        Filters{active > 0 ? ` (${active})` : ""}
      </button>
      <div id={id} className={cn("@3xl:block", open ? "mt-2 block" : "@max-3xl:hidden")}>
        {children}
      </div>
    </div>
  );
}
