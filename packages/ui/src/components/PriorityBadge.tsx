import { cn } from "../utils/cn";
import { HoverPanel } from "./HoverPanel";

/**
 * The four-level opportunity verdict from master context §15. This is the
 * product's headline classification — a HOT company is one with strong ICP
 * fit AND strong pain AND a strong recent trigger, not merely a high score.
 * Deliberately a closed union: a fifth value would have to be defined by the
 * product owner, not invented here.
 */
export type Priority = "hot" | "warm" | "watch" | "ignore";

export interface PriorityBadgeProps {
  priority: Priority;
  size?: "sm" | "md";
  /**
   * One line on why this verdict was reached. §15 and §46 both treat the
   * classification as an intelligence claim, and §77 Principle 4 requires
   * claims to be explainable — so the reason is required, exactly as
   * ScorePill requires its explanation.
   */
  reason: string;
  className?: string;
}

/* A dot and a word in the priority's colour, no pill (owner, 8 Dec 2026;
   design/interaction-and-depth/SPEC.md §5). The colour is back on every
   verdict, and the word always travels with it. */
const STYLES: Record<Priority, string> = {
  hot: "text-hot",
  warm: "text-warm",
  watch: "text-watch",
  ignore: "text-ignore",
};

const DOTS: Record<Priority, string> = {
  hot: "bg-hot-dot",
  warm: "bg-warm-dot",
  watch: "bg-watch-dot",
  ignore: "bg-ignore-dot",
};

/* The visible word, in the reference's sentence case. */
const WORD: Record<Priority, string> = {
  hot: "Hot",
  warm: "Warm",
  watch: "Watch",
  ignore: "Ignore",
};

/** Spelled out for the accessible name — "WATCH" alone is ambiguous read aloud. */
const MEANING: Record<Priority, string> = {
  hot: "Hot: strong fit, strong pain, strong recent trigger",
  warm: "Warm: good fit, reasonable pain, weaker trigger",
  watch: "Watch: possible fit, insufficient evidence so far",
  ignore: "Ignore: poor fit",
};

export function PriorityBadge({
  priority,
  size = "sm",
  reason,
  className,
}: PriorityBadgeProps) {
  return (
    <HoverPanel
      className={className}
      label={`${MEANING[priority]}. ${reason}`}
      width={224}
      /* The word opens the reason on hover or focus, so it carries a dotted
         underline: the sign that there is more behind it. */
      triggerClassName={cn(
        "inline-flex items-center gap-1.5 rounded-sm font-semibold whitespace-nowrap",
        size === "sm" ? "min-h-6 text-micro" : "min-h-6 text-caption",
        STYLES[priority],
      )}
      panel={
        <>
          <span className="block text-micro font-semibold tracking-label text-fg-muted uppercase">
            {priority}
          </span>
          <span className="mt-1.5 block text-caption leading-normal text-fg-secondary">
            {reason}
          </span>
        </>
      }
    >
      {/* The word carries the verdict; the dot only reinforces it. */}
      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", DOTS[priority])} />
      <span className="underline decoration-current/35 decoration-dotted underline-offset-[3px]">{WORD[priority]}</span>
    </HoverPanel>
  );
}

/**
 * The verdict as a dot and a word, where there is no reason to show behind it
 * (a second word on a queue card). Same colours as PriorityBadge; not a
 * control, so no underline.
 */
export function PriorityWord({ priority, className }: { priority: Priority; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-micro font-semibold whitespace-nowrap", STYLES[priority], className)}>
      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", DOTS[priority])} />
      {WORD[priority]}
    </span>
  );
}
