/**
 * The notification feed's vocabulary (design/navigation/PLAN.md §5.6).
 *
 * Plain data and pure functions, shared by the server loader, the bell and
 * the Updates page, and tested without a database.
 */

export type Category = "for_you" | "replies" | "opportunities" | "exchange" | "team" | "system";
export type Priority = "action" | "important" | "fyi";

export const CATEGORIES: readonly { id: Category; label: string }[] = [
  { id: "for_you", label: "For you" },
  { id: "replies", label: "Replies & messages" },
  { id: "opportunities", label: "Opportunities & signals" },
  { id: "exchange", label: "Exchange" },
  { id: "team", label: "Team" },
  { id: "system", label: "System" },
];

/** The categories a person can mute. The Exchange has its own alert settings. */
export const MUTABLE_CATEGORIES: readonly Category[] = ["for_you", "replies", "opportunities", "team", "system"];

export function isCategory(v: unknown): v is Category {
  return typeof v === "string" && CATEGORIES.some((c) => c.id === v);
}

export interface FeedItem {
  /** `app:<uuid>` or `exchange:<uuid>`: the two tables share one list. */
  id: string;
  source: "app" | "exchange";
  kind: string;
  category: Category;
  priority: Priority;
  title: string;
  body: string | null;
  href: string;
  groupKey: string | null;
  /** The record it is about, for the row's inline actions: a join request, an introduction. */
  subjectId: string | null;
  readAt: string | null;
  archivedAt: string | null;
  createdAt: string;
}

/** What the bell shows. Null is "could not be read": nothing, never a false zero. */
export interface UnreadCounts {
  action: number;
  other: number;
}

/**
 * An Exchange row's place in the feed (0064's kinds). Something waiting on
 * this person's decision needs action; a hot match is important; the rest
 * is news.
 */
export function exchangePriority(kind: string, hot: boolean): Priority {
  if (kind === "intro_requested" || kind === "reconfirm") return "action";
  if (kind === "intro_accepted" || kind === "intro_declined" || kind === "new_message" || hot) return "important";
  return "fyi";
}

/** The bell: a count for what needs action, a dot for anything else unread. */
export function bellState(counts: UnreadCounts | null): { label: string; badge: string | null; dot: boolean } {
  if (!counts) return { label: "Notifications", badge: null, dot: false };
  if (counts.action > 0) {
    return {
      label: `Notifications, ${counts.action} need${counts.action === 1 ? "s" : ""} action`,
      badge: counts.action > 9 ? "9+" : String(counts.action),
      dot: false,
    };
  }
  if (counts.other > 0) return { label: "Notifications, new updates", badge: null, dot: true };
  return { label: "Notifications", badge: null, dot: false };
}

export type DayGroup = "Today" | "Yesterday" | "Earlier this week" | "Older";

/** Which day heading an item sits under, in the reader's own calendar. */
export function dayGroup(createdAt: string, now: Date): DayGroup {
  const d = new Date(createdAt);
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(now) - start(d)) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return "Earlier this week";
  return "Older";
}

/** Items in day order, under their headings, empty headings left out. */
export function groupByDay(items: FeedItem[], now: Date): { day: DayGroup; items: FeedItem[] }[] {
  const order: DayGroup[] = ["Today", "Yesterday", "Earlier this week", "Older"];
  return order
    .map((day) => ({ day, items: items.filter((i) => dayGroup(i.createdAt, now) === day) }))
    .filter((g) => g.items.length > 0);
}

/** Feed ids are `<source>:<uuid>`; the database wants the uuids per table. */
export function splitIds(ids: readonly string[]): { app: string[]; exchange: string[] } {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const out = { app: [] as string[], exchange: [] as string[] };
  for (const id of ids) {
    const [source, rest] = id.split(":");
    if (!rest || !uuid.test(rest)) continue;
    if (source === "app") out.app.push(rest);
    else if (source === "exchange") out.exchange.push(rest);
  }
  return out;
}

/** A row in the feed: one notification, or several that share a group key. */
export interface FeedEntry {
  lead: FeedItem;
  more: FeedItem[];
}

/**
 * Rows with the same group key on the same day collapse into one ("5 replies
 * on this thread"), led by the newest (§5.6). Rows without a key stand alone.
 * Order is kept: an entry sits where its newest row was.
 */
export function groupEntries(items: FeedItem[]): FeedEntry[] {
  const out: FeedEntry[] = [];
  const byKey = new Map<string, FeedEntry>();
  for (const item of items) {
    if (!item.groupKey) {
      out.push({ lead: item, more: [] });
      continue;
    }
    const key = `${item.groupKey}|${item.createdAt.slice(0, 10)}`;
    const entry = byKey.get(key);
    if (entry) entry.more.push(item);
    else {
      const e = { lead: item, more: [] };
      byKey.set(key, e);
      out.push(e);
    }
  }
  return out;
}
