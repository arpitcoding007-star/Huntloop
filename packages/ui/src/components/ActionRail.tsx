import type { ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "../utils/cn";
import { Badge, type BadgeVariant } from "./Badge";
import { Button } from "./Button";
import type { LinkComponent } from "../utils/link";

export interface ActionRailItemProps {
  title: string;
  /** e.g. "LinkedIn", "Email", "AI" — where this item came from. */
  source?: string;
  sourceVariant?: BadgeVariant;
  /** e.g. "37d overdue" — kept terse; the rail should be scannable, not a report. */
  meta?: ReactNode;
  primaryLabel: string;
  onPrimary?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  onDismiss?: () => void;
  /**
   * Why neither button can act yet. See `Button`'s own `pending`.
   *
   * This rail is the sharpest case of UX-01 in the app, which is why the prop
   * is threaded through rather than left to the call site: the heading says
   * "Needs you", every item asserts that something requires a decision, and
   * every Approve and Review button under it did nothing when pressed. A queue
   * of demands with no way to satisfy them is worse than an empty queue.
   */
  pending?: string;
  /**
   * Where the primary control goes, when it goes somewhere.
   *
   * Added because this rail is now built from real counts on the server, and a
   * server component has no callback to pass — `onPrimary` cannot cross that
   * boundary. An item whose whole job is "take me to the six conversations
   * waiting on a reply" is a navigation, so it should be an anchor: it opens
   * in a new tab, previews its target on hover, and works without JavaScript.
   *
   * `href` wins over `onPrimary` when both are given.
   */
  href?: string;
  linkComponent?: LinkComponent;
}

export function ActionRailItem({
  title,
  source,
  sourceVariant = "neutral",
  meta,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  onDismiss,
  pending,
  href,
  linkComponent,
}: ActionRailItemProps) {
  return (
    <div className="rounded-lg border border-line-subtle bg-surface p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-ui font-medium text-fg">{title}</div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {source && (
              <Badge variant={sourceVariant} size="sm">
                {source}
              </Badge>
            )}
            {meta && <span className="text-micro text-fg-muted">{meta}</span>}
          </div>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label={`Dismiss ${title}`}
            className="hl-focusable shrink-0 rounded-sm p-0.5 text-fg-muted transition-colors duration-(--hl-duration-fast) hover:text-fg-secondary"
          >
            <X className="size-3.5" strokeWidth={1.75} />
          </button>
        )}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <Button
          size="sm"
          variant="primary"
          href={href}
          linkComponent={linkComponent}
          onClick={href ? undefined : onPrimary}
          pending={pending}
          className="flex-1"
        >
          {primaryLabel}
        </Button>
        {secondaryLabel && (
          <Button
            size="sm"
            variant="secondary"
            onClick={onSecondary}
            pending={pending}
          >
            {secondaryLabel}
          </Button>
        )}
      </div>
    </div>
  );
}

export interface ActionRailProps {
  title?: string;
  children: ReactNode;
  /** Total count behind the visible items, for the "+N more" footer link. */
  moreCount?: number;
  onMoreClick?: () => void;
  className?: string;
}

/**
 * Kima's follow-up queue, repointed at "what blocks the loop right now"
 * (plan §2). Renders as a normal block-level column — it never uses fixed
 * or absolute positioning, so it cannot overlay page content. The
 * responsive rule from the plan ("must never overlay content <1440px") is
 * enforced by the CALLER: place this in the third grid column on wide
 * layouts and let it fall to a full-width stacked section below the main
 * content on narrower ones (see the dashboard route for the grid classes).
 */
export function ActionRail({
  title = "Needs you",
  children,
  moreCount,
  onMoreClick,
  className,
}: ActionRailProps) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {title && (
        <div className="text-micro leading-4 font-semibold tracking-label text-fg-muted uppercase">
          {title}
        </div>
      )}
      <div className="flex flex-col gap-2">{children}</div>
      {/* The arrow promises navigation, so it goes with the handler — the same
          rule the Command Center's alert chips already follow. Without
          `onMoreClick` this was a focusable "+5 more →" that moved nowhere. */}
      {typeof moreCount === "number" && moreCount > 0 && (
        onMoreClick ? (
          <button
            type="button"
            onClick={onMoreClick}
            className="hl-focusable rounded-sm text-left text-caption text-fg-muted transition-colors duration-(--hl-duration-fast) hover:text-fg-secondary"
          >
            +{moreCount} more →
          </button>
        ) : (
          <span className="text-caption text-fg-muted">+{moreCount} more</span>
        )
      )}
    </div>
  );
}
