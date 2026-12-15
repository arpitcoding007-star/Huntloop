"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Bell, Settings } from "lucide-react";
import { Sheet, Tooltip } from "@huntloop/ui";
import { bellState, CATEGORIES, type Category, type FeedItem, type UnreadCounts } from "../../../lib/notifications/model";
import { listFeedAction, markNotificationsReadAction } from "./updates/actions";
import { FeedList } from "./updates/FeedList";
import { FeedActions } from "./updates/FeedActions";

/**
 * The bell in the global bar (design/navigation/PLAN.md §5.6, nav step 8).
 *
 * A count when something needs this person's action, a dot when only news
 * is unread, nothing when all is read or the count could not be read (never
 * a false zero). On tablets and up it opens a 400px popover; on a phone the
 * same feed opens as a bottom sheet (design/mobile/PLAN.md §12), with
 * "View all updates" at its foot for the full page.
 *
 * The feed loads when the popover opens, not with the page: the bar is on
 * every screen and the list is wanted on few of them.
 */
export function NotificationBell({
  org,
  counts,
  needsYou,
  exchange,
  canAdmin,
  onChanged,
}: {
  org: string;
  counts: UnreadCounts | null;
  needsYou: number | null;
  exchange: boolean;
  /** Owners and admins may approve join requests from a row. */
  canAdmin: boolean;
  /** Ask the shell for fresh counts after this person reads something. */
  onChanged: () => void;
}) {
  const bell = bellState(counts);
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [items, setItems] = useState<FeedItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<Category | "all">("all");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [, startTransition] = useTransition();
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  const load = (c: Category | "all", u: boolean) => {
    startTransition(async () => {
      const res = await listFeedAction(org, { category: c === "all" ? undefined : c, unread: u });
      if (res.ok) {
        setItems(res.data ?? []);
        setError(null);
      } else setError(res.error);
    });
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) load(category, unreadOnly);
  };

  const read = (ids: string[] | null) => {
    setItems((prev) =>
      prev?.map((i) => (ids === null || ids.includes(i.id) ? { ...i, readAt: i.readAt ?? new Date().toISOString() } : i)) ?? prev,
    );
    startTransition(async () => {
      await markNotificationsReadAction(org, ids);
      onChanged();
    });
  };

  const categories = CATEGORIES.filter((c) => c.id !== "exchange" || exchange);
  const glyph = (
    <>
      <Bell className="size-4" strokeWidth={1.75} />
      {bell.badge && (
        /* Re-keyed on the count, so a new arrival pops it (tokens.css). */
        <span
          key={bell.badge}
          className="hl-badge-pop absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-attention px-1 text-micro font-semibold text-attention-ink"
        >
          {bell.badge}
        </span>
      )}
      {bell.dot && (
        <span className="absolute top-1 right-1 size-2 rounded-full bg-brand ring-2 ring-toolbar" />
      )}
    </>
  );
  /* `hl-hit`: a 44px target on a phone, the button unchanged (UX-104). */
  const iconButton =
    "hl-focusable hl-hit relative flex size-8 shrink-0 items-center justify-center rounded-control text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:bg-toolbar-hover hover:text-fg";

  /* One feed, two frames: the popover (md and up) and the phone's sheet. */
  const panel = (inSheet: boolean) => {
    const close = () => (inSheet ? setSheet(false) : setOpen(false));
    return (
      <>
        <header className="flex items-center gap-2 border-b border-line-subtle px-3 py-2">
          <h2 className="flex-1 text-subhead font-semibold text-fg">Notifications</h2>
          <button
            type="button"
            aria-pressed={unreadOnly}
            onClick={() => {
              setUnreadOnly(!unreadOnly);
              load(category, !unreadOnly);
            }}
            className="hl-focusable h-7 pointer-coarse:h-11 rounded-control px-2 text-caption text-fg-secondary hover:bg-hover aria-pressed:bg-brand-surface aria-pressed:text-brand-text"
          >
            Unread
          </button>
          <button
            type="button"
            onClick={() => read(null)}
            className="hl-focusable h-7 pointer-coarse:h-11 rounded-control px-2 text-caption text-fg-secondary hover:bg-hover"
          >
            Mark all read
          </button>
          <Link
            href={`/${org}/settings/you#notifications`}
            aria-label="Notification settings"
            onClick={() => close()}
            className="hl-focusable flex size-7 pointer-coarse:size-11 items-center justify-center rounded-control text-fg-muted hover:bg-hover hover:text-fg"
          >
            <Settings className="size-4" strokeWidth={1.75} />
          </Link>
        </header>

        {needsYou !== null && needsYou > 0 && (
          <Link
            href={`/${org}/needs-you`}
            onClick={() => close()}
            className="hl-focusable flex items-center justify-between border-b border-line-subtle bg-attention/10 px-3 py-2 text-ui text-fg hover:bg-attention/15"
          >
            <span>
              {needsYou} {needsYou === 1 ? "thing needs" : "things need"} you
            </span>
            <span className="text-caption text-fg-muted">Open the queue</span>
          </Link>
        )}

        <div role="tablist" aria-label="Category" className="flex flex-wrap gap-1 border-b border-line-subtle px-3 py-2">
          {[{ id: "all" as const, label: "All" }, ...categories].map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={category === c.id}
              onClick={() => {
                setCategory(c.id);
                load(c.id, unreadOnly);
              }}
              className="hl-focusable h-7 pointer-coarse:h-11 shrink-0 rounded-control border border-line px-2.5 text-caption text-fg-secondary hover:bg-hover aria-selected:border-brand-border aria-selected:bg-brand-surface aria-selected:text-brand-text"
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto py-2">
          {error ? (
            <p className="px-3 py-6 text-center text-ui text-danger">{error}</p>
          ) : items === null ? (
            <p className="px-3 py-6 text-center text-ui text-fg-muted">Loading…</p>
          ) : items.length === 0 ? (
            <p className="px-3 py-6 text-center text-ui text-fg-muted">
              {unreadOnly ? "Nothing unread." : "Nothing here yet."}
            </p>
          ) : (
            <FeedList
              items={items}
              now={new Date()}
              compact
              onOpen={(i) => {
                close();
                if (!i.readAt) read([i.id]);
              }}
              onMarkRead={(i) => read([i.id])}
              renderActions={(i) => (
                <FeedActions org={org} item={i} canAdmin={canAdmin} onDone={(done) => read([done.id])} />
              )}
            />
          )}
        </div>

        <footer className="border-t border-line-subtle px-3 py-2 text-center">
          <Link
            href={`/${org}/updates`}
            onClick={() => close()}
            className="hl-focusable rounded-sm text-ui font-medium text-brand-text hover:underline"
          >
            View all updates
          </Link>
        </footer>
      </>
    );
  };

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => {
          setSheet(true);
          load(category, unreadOnly);
        }}
        aria-label={bell.label}
        aria-haspopup="dialog"
        aria-expanded={sheet}
        className={`${iconButton} md:hidden`}
      >
        {glyph}
      </button>
      <Sheet open={sheet} onClose={() => setSheet(false)} title="Notifications" hideTitle size="half">
        <div className="-mx-2 -mb-3 flex min-h-full flex-col">{panel(true)}</div>
      </Sheet>
      <Tooltip label="Notifications" align="end" className="max-md:hidden">
      <button
        ref={button}
        type="button"
        onClick={toggle}
        aria-label={bell.label}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-haspopup="dialog"
        className={`${iconButton} max-md:hidden`}
      >
        {glyph}
      </button>
      </Tooltip>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Notifications"
          /* On the decks' top line and right edge, like the other bar menus. */
          className="fixed top-[calc(var(--hl-topbar-h)+8px)] right-2 z-(--hl-z-popover) flex max-h-[min(600px,calc(100dvh-var(--hl-topbar-h)-16px))] w-100 flex-col overflow-hidden rounded-lg border border-line bg-panel shadow-popover max-md:hidden"
        >
          {panel(false)}
        </div>
      )}
    </div>
  );
}

/**
 * Says "2 new notifications need action" when the count rises while the page
 * is open, at most once a minute (§5.6 "Live announcements").
 */
export function NotificationAnnouncer({ action }: { action: number | null }) {
  const [message, setMessage] = useState("");
  const last = useRef<{ count: number | null; at: number }>({ count: action, at: 0 });
  useEffect(() => {
    const prev = last.current.count;
    if (action !== null && prev !== null && action > prev && Date.now() - last.current.at > 60_000) {
      const n = action - prev;
      setMessage(`${n} new notification${n === 1 ? "" : "s"} need${n === 1 ? "s" : ""} action`);
      last.current.at = Date.now();
    }
    last.current.count = action;
  }, [action]);
  return (
    <div role="status" aria-live="polite" className="sr-only">
      {message}
    </div>
  );
}
