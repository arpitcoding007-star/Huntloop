import type { ReactNode } from "react";
import { cn } from "../utils/cn";

export type BadgeVariant =
  | "neutral"
  | "brand"
  | "ai"
  | "success"
  | "warning"
  | "danger"
  | "info";

export interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  size?: "sm" | "md";
  /** @deprecated The dot is always drawn now (SPEC §5); kept so callers compile. */
  dot?: boolean;
  className?: string;
}

/*
 * Ink is always the `-text` leaf, never the fill.
 *
 * A status colour has two jobs — fill a 3:1 graphic, and be read as 10–11px
 * type on its own tint — and in the light theme one value cannot do both.
 * tokens.css splits them for exactly this component; three of these
 * variants were still painting the fill value as ink, which measured
 * 3.6–4.4:1 on the tint behind it. The dark theme aliases the two back
 * together, so this is one token name either way.
 */
/* A dot and a word, no pill (owner, 8 Dec 2026; design/interaction-and-
   depth/SPEC.md §5). Blue means "you can press this", so neither `brand`
   nor `info` paints a status blue any more: both are labels ("Decision
   maker", "You", "Research queued") and read as plain text with a dot. */
const VARIANTS: Record<BadgeVariant, string> = {
  neutral: "text-fg-secondary",
  brand: "text-fg",
  ai: "text-ai-text",
  success: "text-success-text",
  warning: "text-warning-text",
  danger: "text-danger-text",
  info: "text-fg-secondary",
};

const DOTS: Record<BadgeVariant, string> = {
  neutral: "bg-fg-faint",
  brand: "bg-fg-secondary",
  ai: "bg-ai",
  success: "bg-dot-good",
  warning: "bg-dot-warm",
  danger: "bg-dot-hot",
  info: "bg-fg-muted",
};

export function Badge({
  children,
  variant = "neutral",
  size = "sm",
  className,
}: BadgeProps) {
  return (
    <span
      className={cn(
        /* The reference chip (board 04, "Badge"): a pill, 12px / 500, in
           sentence case, with an optional 6px dot. `sm` is the same chip a
           step smaller for table rows and the sidebar. The claim chips —
           FACT / INFERENCE / UNKNOWN — stay in capitals; that is
           ClaimBadge, not this. */
        "inline-flex items-center gap-1.5 font-medium whitespace-nowrap",
        size === "sm" ? "min-h-5 text-micro" : "min-h-6 text-caption",
        VARIANTS[variant],
        className,
      )}
    >
      {/* Always a dot now: without the pill, the dot is what marks this as a
          status rather than loose text. `dot` stays for callers' sake. */}
      <span
        aria-hidden
        className={cn("size-2 shrink-0 rounded-full", DOTS[variant])}
      />
      {/* Sentence case without rewriting every caller: many pass a raw
          status value ("active", "paused"), which reads as "Active". */}
      <span className="inline-block first-letter:uppercase">{children}</span>
    </span>
  );
}

/** Status shown as dot + text — never color alone (a11y floor, plan §1.5). */
export function StatusDot({
  variant = "neutral",
  label,
  className,
}: {
  variant?: BadgeVariant;
  label: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-ui text-fg-secondary",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn("size-1.5 shrink-0 rounded-full", DOTS[variant])}
      />
      {label}
    </span>
  );
}
