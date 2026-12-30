import type { ComponentType, ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "../utils/cn";
import type { LinkComponent } from "../utils/link";

export type StatTone =
  | "neutral"
  | "brand"
  | "ai"
  | "success"
  | "warning"
  | "danger"
  | "info"
  /* The reference's purple tile. A hue, not a meaning. */
  | "violet"
  /* The §15 verdict scale. Separate names from the status tones even though
     they resolve to the same hues — a HOT count is not an error, and a card
     reading `tone="danger"` would teach the next reader that it is. */
  | "hot"
  | "warm"
  | "watch"
  | "ignore";

export interface StatCardProps {
  label: string;
  value: number | string;
  icon?: ComponentType<{ className?: string; strokeWidth?: number }>;
  tone?: StatTone;
  /**
   * Renders the "Click to view →" affordance and makes the card a link.
   *
   * Omit it when there is nowhere to go. The affordance is the promise, so a
   * card given a placeholder href tells every user it is clickable and then
   * does nothing — which is what eight cards on the Command Center did until
   * audit NAV-02 went looking for them.
   */
  href?: string;
  /** Router-aware link component, e.g. `next/link`. See utils/link.ts. */
  linkComponent?: LinkComponent;
  /** Short qualifier under the value, e.g. "of 1,000 this month". */
  hint?: ReactNode;
  /**
   * The link line’s words when `href` is set — the reference’s
   * "Open inbox →". Defaults to "View".
   */
  linkLabel?: string;
  /** Marks the number as model-produced — tints the icon tile violet. */
  aiGenerated?: boolean;
  className?: string;
}

const ICON_TONE: Record<StatTone, string> = {
  neutral: "bg-tile-neutral text-tile-neutral-text",
  violet: "bg-violet-surface text-violet-text",
  brand: "bg-brand-surface text-brand-text",
  ai: "bg-ai-surface text-ai-text",
  success: "bg-success-surface text-success-text",
  warning: "bg-warning-surface text-warning-text",
  danger: "bg-danger-surface text-danger-text",
  info: "bg-info-surface text-info-text",
  hot: "bg-hot-surface text-hot",
  warm: "bg-warm-surface text-warm",
  watch: "bg-watch-surface text-watch",
  ignore: "bg-ignore-surface text-ignore",
};

/**
 * The reference stat card (board 04): an eyebrow label, a 32px tabular
 * metric, and one 12px line under it — a qualifier, or the link that says
 * where the card goes. An icon, when given, is a small tone tile beside the
 * label rather than the card’s headline.
 */
export function StatCard({
  label,
  value,
  icon: Icon,
  tone = "neutral",
  href,
  linkComponent,
  hint,
  linkLabel = "View",
  aiGenerated,
  className,
}: StatCardProps) {
  const effectiveTone: StatTone = aiGenerated ? "ai" : tone;
  // Three cases, not two: a routed link, a plain anchor, and a non-link card.
  // The cast keeps one JSX element below rather than branching the whole tree.
  const Root = (href ? (linkComponent ?? "a") : "div") as "a";

  return (
    <Root
      {...(href ? { href } : {})}
      data-boxed=""
      className={cn(
        /* The card inset (`p-card`), so a stat's label lines up with the
           section title above it and with every other card's text. Compact by
           its own rhythm rather than by a smaller inset: the icon is the
           height of the label line, the value's line box is its cap height,
           and nothing between them is padding. About 100px tall, from 140. */
        "hl-focusable group relative flex min-w-0 flex-col rounded-lg border border-line-subtle bg-surface p-card shadow-card",
        "transition-[border-color,box-shadow] duration-(--hl-duration-fast) ease-out-hl",
        href && "hover:border-brand-border hover:shadow-raised",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        {/* Two lines before it truncates: at half a phone's width "Qualified
            (hot or warm)" does not fit on one, and an eyebrow cut to
            "QUALIFIED (HO…" names nothing. */}
        {/* Tracked a little tighter on a phone, and the icon tile, which
            repeats what the label says, steps aside: at half a phone's width
            the tile took a quarter of the line and pushed "First contacted"
            onto two lines, so the values in a row stopped lining up. */}
        <span className="hl-label line-clamp-2 min-w-0 break-words @max-2xl:tracking-[0.08em]">
          {label}
        </span>
        {Icon && (
          <span
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-sm @max-2xl:hidden",
              ICON_TONE[effectiveTone],
            )}
          >
            <Icon className="size-3.5" strokeWidth={1.75} />
          </span>
        )}
      </div>

      {/* The value and, on its baseline at the right, the link that says
          where the card goes. The link used to be a row of its own under the
          hint — a fifth line in a card that says one number. On the value's
          row every card in a grid keeps its link at the same height, because
          the label row above it is the same height in every card. */}
      <div className="mt-1.5 flex min-w-0 items-baseline justify-between gap-2">
        <span className="hl-tabular text-metric-sm leading-8 font-light tracking-[-0.03em] text-fg @2xl:text-metric @2xl:leading-10">
          {value}
        </span>
        {href && (
          <span className="inline-flex min-w-0 items-center gap-0.5 text-caption leading-5 text-brand-text group-hover:underline">
            {/* On a phone, half a screen wide, the words truncated
                ("Open opportuniti…"); the chevron alone says the card is a
                link there, and the words stay for a screen reader. */}
            <span className="truncate @max-2xl:sr-only">{linkLabel}</span>
            <ChevronRight aria-hidden className="size-3.5 shrink-0" strokeWidth={1.75} />
          </span>
        )}
      </div>

      {hint && <div className="mt-0.5 text-caption leading-5 text-fg-muted">{hint}</div>}
    </Root>
  );
}

export function StatGrid({
  children,
  columns = 4,
  className,
}: {
  children: ReactNode;
  columns?: 3 | 4;
  className?: string;
}) {
  return (
    <div
      className={cn(
        /* Two to a row from the smallest phone up. One per row made the
           Command Center's eleven cards about 1,700px of a phone's scroll,
           each a 150px box holding one number.

           With an odd count the last card takes the whole row below `lg`
           rather than sitting beside a hole. */
        "grid grid-cols-2 gap-grid",
        "@max-4xl:[&>:last-child:nth-child(odd)]:col-span-2",
        columns === 4 ? "@4xl:grid-cols-4" : "@4xl:grid-cols-3",
        className,
      )}
    >
      {children}
    </div>
  );
}
