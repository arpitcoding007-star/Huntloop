"use client";

import { useEffect, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { claimBottom, useKeyboardInset } from "../utils/phone";

/**
 * A screen's own bottom bar on a phone (design/mobile/PLAN.md §3.4): where
 * an opportunity puts Draft outreach, a draft puts Approve and send, a
 * selection puts what can be done with it.
 *
 * It takes the dock's place rather than stacking on it: while it is mounted
 * the dock steps aside. With the keyboard up it rides on top of the
 * keyboard, so the action is never under it. Phones only (below `lg`); a
 * wider screen keeps the page's own buttons where they are.
 */
export function ActionBar({ children, className, label = "Actions" }: { children: ReactNode; className?: string; label?: string }) {
  useEffect(() => {
    if (!window.matchMedia?.("(max-width: 1023.98px)").matches) return;
    return claimBottom();
  }, []);
  const inset = useKeyboardInset();
  return (
    <div
      role="toolbar"
      data-hl-dock=""
      aria-label={label}
      style={inset ? { bottom: inset + 8 } : undefined}
      className={cn(
        "hl-sheet-rise fixed inset-x-(--hl-dock-gap) bottom-[calc(var(--hl-dock-gap)+var(--hl-safe-bottom))] z-(--hl-z-dock) mx-auto flex max-w-[560px] items-center gap-2",
        "rounded-[18px] border border-line bg-(--hl-dock-surface) p-2 shadow-popover backdrop-blur-xl backdrop-saturate-150",
        "lg:hidden print:hidden",
        className,
      )}
    >
      {children}
    </div>
  );
}
