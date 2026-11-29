"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, EmptyState } from "@huntloop/ui";
import { Bell } from "lucide-react";
import type { FeedItem } from "../../../../lib/notifications/model";
import { archiveNotificationsAction, markNotificationsReadAction } from "./actions";
import { FeedList } from "./FeedList";
import { FeedActions } from "./FeedActions";

/** The Updates page's list: read, archive and "Mark all read", applied in place. */
export function UpdatesFeed({
  org,
  items: initial,
  archived,
  emptyText,
  canAdmin,
}: {
  org: string;
  items: FeedItem[];
  archived: boolean;
  emptyText: string;
  canAdmin: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setItems(initial);
  }

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) setError(res.error ?? "That did not save.");
      else router.refresh();
    });

  const read = (ids: string[] | null) => {
    const now = new Date().toISOString();
    setItems((prev) => prev.map((i) => (ids === null || ids.includes(i.id) ? { ...i, readAt: i.readAt ?? now } : i)));
    run(() => markNotificationsReadAction(org, ids));
  };
  const archive = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
    run(() => archiveNotificationsAction(org, [id]));
  };

  /* Day headings and ages are the reader's own calendar, which the server
     does not know: they render once the browser has said what "today" is. */
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);

  const unread = items.filter((i) => !i.readAt).length;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-caption text-fg-muted" aria-live="polite">
          {items.length === 0 ? "" : unread ? `${unread} unread` : "All read"}
        </p>
        {!archived && unread > 0 && (
          <Button size="sm" variant="secondary" onClick={() => read(null)} disabled={pending}>
            Mark all read
          </Button>
        )}
      </div>
      {error && <p className="mb-3 text-ui text-danger">{error}</p>}
      {items.length === 0 ? (
        <EmptyState icon={Bell} title={emptyText} description="New replies, join requests, Hot accounts and plan limits appear here." />
      ) : !now ? (
        <div className="h-40 rounded-lg border border-line-subtle bg-surface" aria-busy="true" />
      ) : (
        <div className="rounded-lg border border-line-subtle bg-surface py-2">
          <FeedList
            items={items}
            now={now}
            onOpen={(i) => {
              if (!i.readAt) void markNotificationsReadAction(org, [i.id]);
            }}
            onMarkRead={archived ? undefined : (i) => read([i.id])}
            onArchive={archived ? undefined : (i) => archive(i.id)}
            renderActions={archived ? undefined : (i) => <FeedActions org={org} item={i} canAdmin={canAdmin} onDone={(done) => read([done.id])} />}
          />
        </div>
      )}
    </div>
  );
}
