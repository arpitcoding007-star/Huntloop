"use client";

import { useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from "react";
import { cn } from "../utils/cn";

export interface TooltipProps {
  /** The control's name, as its `aria-label` says it. */
  label: string;
  /** A keyboard shortcut, shown as a key chip: "C", "[", "⌘K". */
  shortcut?: string;
  /** Which edge of the control it opens from. */
  side?: "bottom" | "top";
  /** Which edge it lines up with. */
  align?: "center" | "start" | "end";
  children: ReactElement | ReactNode;
  className?: string;
}

/**
 * A name for an icon-only control (design/navigation/PLAN.md §5.10, M-8).
 *
 * `title` was doing this job: it never shows on keyboard focus, shows late
 * on hover, and cannot be dismissed. This shows on hover after 400ms and at
 * once on focus, and Escape hides it (WCAG 1.4.13). The control keeps its
 * own `aria-label`; the tooltip repeats that name for the eye, so it is
 * hidden from assistive technology rather than read twice.
 */
export function Tooltip({ label, shortcut, side = "bottom", align = "center", children, className }: TooltipProps) {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const show = (delay: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(true), delay);
  };
  const hide = () => {
    clearTimeout(timer.current);
    setOpen(false);
  };

  return (
    <span
      className={cn("relative inline-flex", className)}
      onPointerEnter={(e) => e.pointerType === "mouse" && show(400)}
      onPointerLeave={hide}
      onFocus={(e) => (e.target as HTMLElement).matches?.(":focus-visible") && show(0)}
      onBlur={hide}
      onPointerDown={hide}
    >
      {children}
      {open && (
        <span
          id={id}
          role="tooltip"
          aria-hidden
          className={cn(
            "pointer-events-none absolute z-(--hl-z-popover) flex items-center gap-1.5 rounded-sm bg-fg px-2 py-1 text-caption whitespace-nowrap text-canvas shadow-popover",
            "hl-enter-tip",
            side === "bottom" ? "top-full mt-1.5 origin-top" : "bottom-full mb-1.5 origin-bottom [--hl-enter-y:4px]",
            align === "center" ? "left-1/2 -translate-x-1/2" : align === "start" ? "left-0" : "right-0",
          )}
        >
          {label}
          {shortcut && (
            <kbd className="rounded-xs bg-canvas/20 px-1 font-mono text-micro leading-4 text-canvas">{shortcut}</kbd>
          )}
        </span>
      )}
    </span>
  );
}
