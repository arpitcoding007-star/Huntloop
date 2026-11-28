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

function StateFrame({
  icon: Icon,
  tone = "neutral",
  title,
  description,
  action,
  className,
}: {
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
        "bg-surface px-5 py-7 text-center",
        /* Inside a card the card is the frame: a second border and fill
           drew a box in a box, and its padding stacked on the card's. */
        "[[data-slot=card]_&]:border-0 [[data-slot=card]_&]:bg-transparent [[data-slot=card]_&]:px-2 [[data-slot=card]_&]:py-5",
        className,
      )}
    >
      <span
        className={cn(
          "flex size-11 items-center justify-center rounded-[12px]",
          tone === "danger" && "bg-danger-surface text-danger-text",
          tone === "warning" && "bg-warning-surface text-warning-text",
          tone === "neutral" && "bg-brand-surface text-brand-text",
        )}
      >
        <Icon className="size-[22px]" strokeWidth={1.6} />
      </span>

      <p className="mt-2.5 text-[16px] leading-6 font-semibold text-fg">{title}</p>
      {description && (
        <p className="mt-1.5 max-w-[320px] text-[13px] leading-[18px] text-fg-secondary">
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
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon = Inbox,
  action,
  className,
}: EmptyStateProps) {
  return (
    <StateFrame
      icon={icon}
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
  className?: string;
}

export function ErrorState({
  title = "Something went wrong",
  description = "The request failed. Nothing was changed.",
  detail,
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <StateFrame
      icon={AlertTriangle}
      tone="danger"
      title={title}
      description={
        <>
          {description}
          {detail && (
            <span className="mt-2 block font-mono text-[11px] break-all text-fg-muted">
              {detail}
            </span>
          )}
        </>
      }
      action={
        onRetry && (
          <Button variant="secondary" icon={RefreshCw} onClick={onRetry}>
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
  className?: string;
}

export function LoadingSkeleton({
  rows = 5,
  rowHeight = 44,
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
          style={{ height: rowHeight }}
          className={cn(
            "rounded-md bg-surface",
            // The pulse is the one place motion is decorative rather than
            // informative, so it is the first thing to go under
            // prefers-reduced-motion.
            "animate-pulse motion-reduce:animate-none",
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
        <p className="text-[13px] text-success-text">{title}</p>
        {description && (
          <p className="mt-0.5 text-[12px] leading-[1.5] text-fg-secondary">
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
