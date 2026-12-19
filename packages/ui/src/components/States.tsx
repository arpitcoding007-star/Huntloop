import type { ComponentType, ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  Inbox,
  Lock,
  RefreshCw,
  Timer,
} from "lucide-react";
import { cn } from "../utils/cn";
import { Button } from "./Button";

/**
 * The six states spec Part 25 requires of every feature, built once here
 * rather than improvised per page — plan §1.4 #14. A page that has to
 * hand-roll its own permission-denied screen will eventually ship without
 * one.
 *
 * They share a frame on purpose: a user who has learned to read one of these
 * has learned to read all five, and the difference between "nothing here yet"
 * and "we could not load this" then reads instantly instead of being buried
 * in prose.
 */

/** What the screen will look like once it has something in it. */
export type EmptyPreview = "list" | "cards" | "chat" | "chart" | "steps";

const PREVIEW_BAR = "rounded-full bg-surface-active";

/**
 * A faded sketch of the filled screen, where the icon would be. Grey shapes
 * only, with no words or numbers, so it cannot be taken for data; and still,
 * because a moving grey shape means "loading".
 */
function PreviewPicture({ kind }: { kind: EmptyPreview }) {
  return (
    <div aria-hidden data-slot="empty-preview" className="mb-2 h-28 w-full max-w-[280px] overflow-hidden [mask-image:linear-gradient(#000_35%,transparent)]">
      {kind === "list" &&
        [64, 48, 56].map((w) => (
          <div key={w} className="flex h-10 items-center gap-3">
            <span className="size-7 shrink-0 rounded-control bg-surface-active" />
            <span className={cn(PREVIEW_BAR, "h-2.5")} style={{ width: `${w}%` }} />
            <span className={cn(PREVIEW_BAR, "ml-auto h-2.5 w-8")} />
          </div>
        ))}
      {kind === "cards" && (
        <div className="grid grid-cols-2 gap-2.5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-16 space-y-2 rounded-control bg-surface-active/60 p-2.5">
              <span className={cn(PREVIEW_BAR, "block h-2.5 w-3/5")} />
              <span className={cn(PREVIEW_BAR, "block h-2 w-full")} />
            </div>
          ))}
        </div>
      )}
      {kind === "chat" && (
        <div className="space-y-2.5">
          <span className="block h-9 w-3/5 rounded-control bg-surface-active" />
          <span className="ml-auto block h-9 w-1/2 rounded-control bg-brand-surface" />
          <span className="block h-9 w-2/5 rounded-control bg-surface-active" />
        </div>
      )}
      {kind === "chart" && (
        <div className="flex h-full items-end gap-2.5">
          {[38, 55, 46, 72, 64, 90].map((h) => (
            <span key={h} className="flex-1 rounded-control bg-surface-active" style={{ height: `${h}%` }} />
          ))}
        </div>
      )}
      {kind === "steps" &&
        [52, 38, 46].map((w, i) => (
          <div key={w} className="relative flex h-10 items-center gap-3">
            {i < 2 && <span className="absolute top-1/2 left-3.5 h-10 w-0.5 -translate-x-1/2 bg-surface-active" />}
            <span className="relative size-7 shrink-0 rounded-control bg-surface-active" />
            <span className={cn(PREVIEW_BAR, "h-2.5")} style={{ width: `${w}%` }} />
          </div>
        ))}
    </div>
  );
}

function StateFrame({
  icon: Icon,
  tone = "neutral",
  title,
  description,
  action,
  className,
  preview,
  art,
}: {
  preview?: EmptyPreview;
  art?: ReactNode;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  tone?: "neutral" | "danger" | "warning";
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    /* The reference empty state (board 04): a 44px brand-tint tile, a 16px
       title, one 13px sentence, and the actions that end the state. */
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-line-subtle",
        "bg-surface px-5 py-6 text-center",
        /* Inside a card the card is the frame: a second border and fill
           drew a box in a box, and its padding stacked on the card's. */
        "[[data-slot=card]_&]:border-0 [[data-slot=card]_&]:bg-transparent [[data-slot=card]_&]:px-2 [[data-slot=card]_&]:py-4",
        /* A phone (design/mobile/AUDIT.md §4): no box at all, the icon on its
           own at 32px, then a 16/600 title and a 15px sentence (tokens.css
           sets both sizes below lg) and the one action. */
        "max-lg:border-0 max-lg:bg-transparent max-lg:px-2 max-lg:py-8",
        className,
      )}
    >
      {preview && !art && <PreviewPicture kind={preview} />}
      {art && (
        <span data-slot="state-art" className="flex justify-center empty:hidden">
          {art}
        </span>
      )}
      <span
        className={cn(
          preview && !art && "hidden",
          "[[data-slot=state-art]:not(:empty)+&]:hidden",
          "flex size-11 items-center justify-center rounded-callout max-lg:size-8 max-lg:bg-transparent",
          tone === "danger" && "bg-danger-surface text-danger-text",
          tone === "warning" && "bg-warning-surface text-warning-text",
          tone === "neutral" && "bg-brand-surface text-brand-text",
        )}
      >
        <Icon className="size-[22px] max-lg:size-8" strokeWidth={1.5} />
      </span>

      <p className="mt-2.5 text-subhead leading-6 font-semibold text-fg">{title}</p>
      {description && (
        <p className="mt-1.5 max-w-[320px] text-ui leading-[18px] text-fg-secondary max-lg:leading-[22px]">
          {description}
        </p>
      )}
      {action && <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  );
}

export interface EmptyStateProps {
  title: ReactNode;
  description?: ReactNode;
  icon?: ComponentType<{ className?: string; strokeWidth?: number }>;
  /**
   * Sketches the filled screen in place of the icon. For a screen that has
   * never had anything in it; a search with no match keeps its icon.
   */
  preview?: EmptyPreview;
  /**
   * A picture in place of the icon (the app passes Loop, its mascot). When
   * it renders nothing — Loop hidden — the icon shows instead.
   */
  art?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon = Inbox,
  preview,
  art,
  action,
  className,
}: EmptyStateProps) {
  return (
    <StateFrame
      icon={icon}
      preview={preview}
      art={art}
      title={title}
      description={description}
      action={action}
      className={className}
    />
  );
}

export interface ErrorStateProps {
  title?: ReactNode;
  description?: ReactNode;
  /** Shown verbatim under the description — the operator-facing detail. */
  detail?: string;
  onRetry?: () => void;
  /** A picture in place of the warning icon; see EmptyState. */
  art?: ReactNode;
  className?: string;
}

export function ErrorState({
  title = "Something went wrong",
  description = "The request failed. Nothing was changed.",
  detail,
  onRetry,
  art,
  className,
}: ErrorStateProps) {
  return (
    <StateFrame
      icon={AlertTriangle}
      art={art}
      tone="danger"
      title={title}
      description={
        <>
          {description}
          {detail && (
            <span className="mt-2 block font-mono text-micro break-all text-fg-muted">
              {detail}
            </span>
          )}
        </>
      }
      action={
        onRetry && (
          <Button variant="neutral" icon={RefreshCw} onClick={onRetry}>
            Try again
          </Button>
        )
      }
      className={className}
    />
  );
}

export interface PermissionDeniedProps {
  /** What was being accessed, e.g. "this campaign". */
  resource?: string;
  /** The role that would be needed — say it, don't make them guess. */
  requiredRole?: string;
  className?: string;
}

export function PermissionDenied({
  resource = "this page",
  requiredRole,
  className,
}: PermissionDeniedProps) {
  return (
    <StateFrame
      icon={Lock}
      title={`You don't have access to ${resource}`}
      description={
        requiredRole
          ? `This needs the ${requiredRole} role. Ask an organization admin to change your access.`
          : "Ask an organization admin if you think this is a mistake."
      }
      className={className}
    />
  );
}

export interface RateLimitedProps {
  /** When the caller may try again. Rendered as an absolute local time. */
  retryAt?: Date | string;
  description?: ReactNode;
  className?: string;
}

export function RateLimited({ retryAt, description, className }: RateLimitedProps) {
  const at = retryAt
    ? retryAt instanceof Date
      ? retryAt
      : new Date(retryAt)
    : undefined;

  return (
    <StateFrame
      icon={Timer}
      tone="warning"
      title="Too many requests"
      description={
        description ?? (
          <>
            You&rsquo;ve hit the rate limit for this action.
            {at && (
              <>
                {" "}
                Try again after{" "}
                {/* Absolute, not "in 3 minutes": a countdown that stops
                    counting when the tab is backgrounded is worse than no
                    countdown, and this component does not own a timer. */}
                <time dateTime={at.toISOString()} className="text-fg-secondary">
                  {at.toISOString().slice(11, 16)} UTC
                </time>
                .
              </>
            )}
          </>
        )
      }
      className={className}
    />
  );
}

export interface LoadingSkeletonProps {
  /** Number of placeholder rows. */
  rows?: number;
  /** Row height in px — match the real content or the swap will jump. */
  rowHeight?: number;
  /** Row height below `lg`, where list rows stack two lines (defaults to rowHeight). */
  phoneRowHeight?: number;
  className?: string;
}

export function LoadingSkeleton({
  rows = 5,
  rowHeight = 44,
  phoneRowHeight,
  className,
}: LoadingSkeletonProps) {
  return (
    <div
      // Announced politely rather than rendered as decorative noise: a screen
      // reader user otherwise gets silence while the page appears to do
      // nothing.
      role="status"
      aria-busy="true"
      aria-live="polite"
      className={cn("flex flex-col gap-2", className)}
    >
      <span className="sr-only">Loading…</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          aria-hidden
          style={{ height: rowHeight, ["--hl-skeleton-phone" as string]: `${phoneRowHeight ?? rowHeight}px` }}
          className={cn(
            "max-lg:h-(--hl-skeleton-phone)!",
            // A sheen travelling across (tokens.css), still under reduced
            // motion: decorative motion is the first thing to go.
            "hl-skeleton rounded-md",
          )}
        />
      ))}
    </div>
  );
}

export interface ConfirmedProps {
  /** What happened, in the past tense. "Source removed", not "Removing…". */
  title: ReactNode;
  description?: ReactNode;
  /**
   * Reverses it. Omit when the write genuinely cannot be reversed — an offer
   * to undo that then cannot is worse than no offer.
   */
  onUndo?: () => void;
  undoLabel?: string;
  /** Disables the undo while it is running. */
  pending?: boolean;
  className?: string;
}

/**
 * The sixth state: it worked, and here is how to take it back.
 *
 * ── Why this is a state rather than a message ────────────────────────────
 *
 * The other five are conditions a screen can be in, and so is this one. A
 * write that reports "Source removed." through the ordinary result banner is
 * indistinguishable from a save, which is fine for a save and wrong for a
 * removal: the two need different amounts of the reader's attention, and only
 * one of them has an action attached.
 *
 * ── Why undo rather than a confirmation dialog ───────────────────────────
 *
 * A dialog asks everybody to confirm in order to protect the few who pressed
 * by mistake, and people learn to dismiss it without reading — which removes
 * the protection and keeps the cost. Undo charges nothing to the person who
 * meant it and gives the person who did not a way back.
 *
 * It is offered only where it is real. Every destructive write in this schema
 * is a soft delete, so reversing one is setting `deleted_at` back to null; a
 * write that could not be reversed must not pass `onUndo`, because an undo
 * button that fails is a worse outcome than never having offered one.
 */
export function Confirmed({
  title,
  description,
  onUndo,
  undoLabel = "Undo",
  pending,
  className,
}: ConfirmedProps) {
  return (
    <div
      /* `status`, not `alert`. This is a success, and an assertive live region
         interrupts a screen-reader user mid-sentence to tell them something
         went right. */
      role="status"
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border",
        "border-success-border bg-success-surface px-3 py-2.5",
        className,
      )}
    >
      <Check className="size-4 shrink-0 text-success-text" strokeWidth={1.75} />
      <div className="min-w-0 flex-1">
        <p className="text-ui text-success-text">{title}</p>
        {description && (
          <p className="mt-0.5 text-caption leading-normal text-fg-secondary">
            {description}
          </p>
        )}
      </div>
      {onUndo && (
        <Button size="sm" variant="secondary" onClick={onUndo} disabled={pending}>
          {pending ? "Undoing…" : undoLabel}
        </Button>
      )}
    </div>
  );
}
