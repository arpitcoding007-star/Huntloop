import type { ReactNode } from "react";
import { cn } from "../utils/cn";

/**
 * A line of headline counts above a list — "Waiting for approval 1 ·
 * Conversations 2". Lighter than a row of StatCards: no frame, no link, for
 * the numbers that introduce a page rather than lead somewhere.
 *
 * Six pages each carried a private copy of this, every one setting the
 * number in monospace while every other count in the product is the sans in
 * tabular figures, and laying the pairs out as a wrapping flex row — so on a
 * phone the labels fell into ragged columns that did not line up. Here a
 * phone gets a two-column grid and a wider screen gets one row.
 */
export function Figures({
  children,
  label,
  className,
}: {
  children: ReactNode;
  /** Names the group for a screen reader, e.g. "Inbox at a glance". */
  label?: string;
  className?: string;
}) {
  return (
    <dl
      aria-label={label}
      className={cn("grid grid-cols-2 gap-x-4 gap-y-3 max-[359px]:grid-cols-1 max-[359px]:gap-y-2 @2xl:flex @2xl:flex-wrap @2xl:gap-x-8", className)}
    >
      {children}
    </dl>
  );
}

export function Figure({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    /* The number sits at the foot of its cell, so when one label in a row
       wraps to two lines the numbers across the row still share a baseline. */
    /* Phone (AUDIT §3.6): a 26px figure under a one-line label; at 320px one
       column, label and figure side by side. */
    <div className="flex min-w-0 flex-col max-[359px]:flex-row max-[359px]:items-baseline max-[359px]:justify-between max-[359px]:gap-3">
      <dt className="hl-label truncate max-lg:whitespace-normal">{label}</dt>
      <dd className="hl-tabular mt-auto pt-0.5 text-heading leading-7 font-semibold tracking-[-0.01em] text-fg max-lg:text-metric-sm max-lg:leading-8 max-[359px]:mt-0">
        {value}
      </dd>
    </div>
  );
}
