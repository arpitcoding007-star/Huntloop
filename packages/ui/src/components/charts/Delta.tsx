import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { cn } from "../../utils/cn";
import type { Change } from "./shared";

export interface DeltaProps {
  /** From `changeOf`. Null draws nothing: there is no known period to compare with. */
  change: Change | null;
  /** What it is compared with, for a screen reader and on hover. */
  against?: string;
  /** Which way is good. `neither` for a figure that is only a fact, such as spend. */
  good?: "up" | "down" | "neither";
  className?: string;
}

/** How a figure moved: an arrow, the words, and green only when the move is a good one. */
export function Delta({ change, against = "the period before", good = "up", className }: DeltaProps) {
  if (!change) return null;
  const Icon = change.direction === "up" ? ArrowUpRight : change.direction === "down" ? ArrowDownRight : ArrowRight;
  const better = good !== "neither" && change.direction === good;
  return (
    <span
      title={`Compared with ${against}`}
      className={cn(
        "inline-flex items-center gap-0.5 text-caption font-medium whitespace-nowrap",
        better ? "text-success-text" : "text-fg-secondary",
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" strokeWidth={2} />
      <span className="sr-only">{change.direction === "up" ? "Up, " : change.direction === "down" ? "Down, " : ""}</span>
      {change.text}
      <span className="sr-only">, compared with {against}</span>
    </span>
  );
}
