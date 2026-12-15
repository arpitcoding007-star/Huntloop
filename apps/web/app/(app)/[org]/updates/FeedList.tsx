"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeftRight,
  Archive,
  Check,
  Flame,
  Gauge,
  MessageSquare,
  UserCheck,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { groupByDay, groupEntries, type FeedEntry, type FeedItem } from "../../../../lib/notifications/model";

const ICON: Record<string, LucideIcon> = {
  join_requested: UserPlus,
  reply_received: MessageSquare,
  hot_opportunity: Flame,
  assigned: UserCheck,
  member_joined: Users,
  quota_warning: Gauge,
  quota_reached: AlertTriangle,
};

/** "4m", "3h", "2d": the feed's age, short enough for a 400px row. */
export function age(iso: string, now: Date): string {
  const mins = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

/**
 * The feed, under day headings (PLAN.md §5.6). Unread rows are medium weight
 * with a brand dot; "Needs action" rows carry the words, not only a colour.
 * Opening a row reads it.
 */
export function FeedList({
  items,
  now,
  onOpen,
  onMarkRead,
  onArchive,
  renderActions,
  compact = false,
}: {
  items: FeedItem[];
  /** A row's inline actions (Approve, Accept), under its text. */
  renderActions?: (item: FeedItem) => ReactNode;
  now: Date;
  /** Called as a row is followed, before navigation. */
  onOpen?: (item: FeedItem) => void;
  onMarkRead?: (item: FeedItem) => void;
  onArchive?: (item: FeedItem) => void;
  /** The popover: tighter rows, no archive. */
  compact?: boolean;
}) {
  return (
    <div className="space-y-3">
      {groupByDay(items, now).map((g) => (
        <section key={g.day} aria-label={g.day}>
          <h3 className="px-3 pb-1 text-micro font-semibold tracking-label text-fg-muted uppercase">{g.day}</h3>
          <ul className="space-y-0.5">
            {groupEntries(g.items).map((entry) => (
              <FeedEntryRows
                key={entry.lead.id}
                entry={entry}
                now={now}
                compact={compact}
                onOpen={onOpen}
                onMarkRead={onMarkRead}
                onArchive={onArchive}
                renderActions={renderActions}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** One entry: its newest row, and "+ N more" that opens the rest in place. */
function FeedEntryRows({
  entry,
  ...rest
}: {
  entry: FeedEntry;
  now: Date;
  compact: boolean;
  onOpen?: (item: FeedItem) => void;
  onMarkRead?: (item: FeedItem) => void;
  onArchive?: (item: FeedItem) => void;
  renderActions?: (item: FeedItem) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <FeedRow item={entry.lead} {...rest} />
      {entry.more.length > 0 && (
        <li className="pl-14">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="hl-focusable rounded-sm text-caption text-fg-muted hover:text-fg"
          >
            {open ? "Show less" : `+ ${entry.more.length} more like this`}
          </button>
        </li>
      )}
      {open && entry.more.map((item) => <FeedRow key={item.id} item={item} {...rest} />)}
    </>
  );
}

function FeedRow({
  item,
  now,
  compact,
  onOpen,
  onMarkRead,
  onArchive,
  renderActions,
}: {
  item: FeedItem;
  now: Date;
  compact: boolean;
  renderActions?: (item: FeedItem) => ReactNode;
  onOpen?: (item: FeedItem) => void;
  onMarkRead?: (item: FeedItem) => void;
  onArchive?: (item: FeedItem) => void;
}) {
  const Icon = item.source === "exchange" ? ArrowLeftRight : (ICON[item.kind] ?? Check);
  const unread = !item.readAt;
  const action = item.priority === "action";
  const system = item.category === "system";
  return (
    <li className="group relative flex min-h-14 items-start gap-3 rounded-md px-3 py-2 hover:bg-hover focus-within:bg-hover">
      {unread && <span aria-hidden className="absolute top-4 left-1 size-1.5 rounded-full bg-brand" />}
      <span
        aria-hidden
        className={[
          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-control",
          action ? "bg-brand-surface text-brand-text" : system ? "bg-warning-surface text-warning-text" : "bg-surface-hover text-fg-secondary",
        ].join(" ")}
      >
        <Icon className="size-4" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <Link
          href={item.href}
          onClick={() => onOpen?.(item)}
          className={[
            "hl-focusable block rounded-sm text-ui text-fg after:absolute after:inset-0",
            unread ? "font-medium" : "",
          ].join(" ")}
        >
          {unread && <span className="sr-only">Unread: </span>}
          {item.title}
        </Link>
        {item.body && <p className="mt-0.5 line-clamp-2 text-caption text-fg-muted">{item.body}</p>}
        <p className="mt-1 flex items-center gap-2 text-caption text-fg-muted">
          {action && (
            <span className="rounded-xs bg-brand-surface px-1.5 py-px text-micro font-semibold text-brand-text">Needs action</span>
          )}
          <time dateTime={item.createdAt}>{age(item.createdAt, now)}</time>
          {item.source === "exchange" && <span>Exchange</span>}
        </p>
        {renderActions?.(item)}
      </div>
      {(onMarkRead || (onArchive && !compact)) && (
        <div className="relative z-(--hl-z-sticky) flex shrink-0 gap-1 opacity-100 @2xl:opacity-0 @2xl:group-focus-within:opacity-100 @2xl:group-hover:opacity-100">
          {onMarkRead && unread && (
            <button
              type="button"
              onClick={() => onMarkRead(item)}
              aria-label={`Mark read: ${item.title}`}
              className="hl-focusable hl-hit flex size-7 items-center justify-center rounded-control text-fg-muted hover:bg-surface hover:text-fg"
            >
              <Check className="size-4" strokeWidth={1.75} />
            </button>
          )}
          {onArchive && !compact && item.source === "app" && (
            <button
              type="button"
              onClick={() => onArchive(item)}
              aria-label={`Archive: ${item.title}`}
              className="hl-focusable hl-hit flex size-7 items-center justify-center rounded-control text-fg-muted hover:bg-surface hover:text-fg"
            >
              <Archive className="size-4" strokeWidth={1.75} />
            </button>
          )}
        </div>
      )}
    </li>
  );
}
