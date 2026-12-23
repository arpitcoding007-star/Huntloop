import { must, ReadFailed } from "@huntloop/db";
import "server-only";
import { isExchangeEnabled } from "../exchange/flag";
import {
  exchangePriority,
  type Category,
  type FeedItem,
  type Priority,
  type UnreadCounts,
} from "../notifications/model";
import { currentUserId, requireOrgId } from "./org";
import { load, type Loaded } from "./source";

/**
 * The notification feed: `notifications` (0073) and the Exchange's own
 * `exchange_notifications` (0064), read into one list, newest first.
 *
 * Personal: row-level security returns only the caller's own rows, so these
 * loaders never filter by person themselves. A read error on either table
 * costs that table's rows, never the page: the bell sits on every screen.
 */

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : null);

export interface FeedQuery {
  category?: Category;
  unread?: boolean;
  archived?: boolean;
  limit?: number;
}

export async function listFeed(orgSlug: string, q: FeedQuery = {}): Promise<Loaded<FeedItem[]>> {
  const limit = Math.min(Math.max(q.limit ?? 30, 1), 100);
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "listFeed");
      const wantApp = q.category !== "exchange";
      const wantExchange = isExchangeEnabled() && !q.archived && (!q.category || q.category === "exchange");

      const app = async (): Promise<FeedItem[]> => {
        if (!wantApp) return [];
        let query = db
          .from("notifications")
          .select("id, kind, category, priority, title, body, href, group_key, subject_id, read_at, archived_at, created_at")
          .eq("org_id", orgId)
          .order("created_at", { ascending: false })
          .limit(limit);
        query = q.archived
          ? query.not("archived_at", "is", null).gt("archived_at", new Date(Date.now() - 90 * 86_400_000).toISOString())
          : query.is("archived_at", null);
        if (q.category) query = query.eq("category", q.category);
        if (q.unread) query = query.is("read_at", null);
        const { data } = await must(query, "your updates");
        return ((data ?? []) as Row[]).map((r) => ({
          id: `app:${String(r.id)}`,
          source: "app" as const,
          kind: String(r.kind),
          category: String(r.category) as Category,
          priority: String(r.priority) as Priority,
          title: String(r.title),
          body: str(r.body),
          href: String(r.href),
          groupKey: str(r.group_key),
          subjectId: str(r.subject_id),
          readAt: str(r.read_at),
          archivedAt: str(r.archived_at),
          createdAt: String(r.created_at),
        }));
      };

      const exchange = async (): Promise<FeedItem[]> => {
        if (!wantExchange) return [];
        let query = db
          .from("exchange_notifications")
          .select("id, kind, title, body, href, hot, intro_id, read_at, created_at")
          .eq("org_id", orgId)
          .order("created_at", { ascending: false })
          .limit(limit);
        if (q.unread) query = query.is("read_at", null);
        const { data } = await must(query, "your updates");
        return ((data ?? []) as Row[]).map((r) => ({
          id: `exchange:${String(r.id)}`,
          source: "exchange" as const,
          kind: String(r.kind),
          category: "exchange" as const,
          priority: exchangePriority(String(r.kind), r.hot === true),
          title: String(r.title),
          body: str(r.body),
          href: String(r.href),
          groupKey: null,
          subjectId: str(r.intro_id),
          readAt: str(r.read_at),
          archivedAt: null,
          createdAt: String(r.created_at),
        }));
      };

      const [a, e] = await Promise.all([app(), exchange()]);
      return [...a, ...e].sort((x, y) => y.createdAt.localeCompare(x.createdAt)).slice(0, limit);
    },
    () => demoFeed(orgSlug, q),
  );
}

/**
 * What the bell counts: unread "needs action" rows, and whether anything
 * else is unread. Head counts only. Null when it could not be read.
 */
export async function countUnread(orgSlug: string): Promise<UnreadCounts | null> {
  const res = await load(
    async (db): Promise<UnreadCounts | null> => {
      const orgId = await requireOrgId(orgSlug, "countUnread");
      if (!(await currentUserId(db))) return null;
      const head = (priority: "action" | "other") => {
        let query = db
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("org_id", orgId)
          .is("read_at", null)
          .is("archived_at", null);
        query = priority === "action" ? query.eq("priority", "action") : query.neq("priority", "action");
        return query;
      };
      const exchange = async () => {
        if (!isExchangeEnabled()) return { action: 0, other: 0 };
        const { data, error } = await db
          .from("exchange_notifications")
          .select("kind, hot")
          .eq("org_id", orgId)
          .is("read_at", null)
          .limit(200);
        if (error) throw new ReadFailed("your updates", error);
        const rows = (data ?? []) as Row[];
        const action = rows.filter((r) => exchangePriority(String(r.kind), r.hot === true) === "action").length;
        return { action, other: rows.length - action };
      };
      const [a, o, x] = await Promise.all([head("action"), head("other"), exchange()]);
      if (a.error || o.error) return null;
      return { action: (a.count ?? 0) + x.action, other: (o.count ?? 0) + x.other };
    },
    () => {
      const items = demoFeed(orgSlug, {});
      const unread = items.filter((i) => !i.readAt);
      return { action: unread.filter((i) => i.priority === "action").length, other: unread.filter((i) => i.priority !== "action").length };
    },
  );
  return res.data;
}

/** The muted categories for the caller, from `notification_preferences`. */
export async function getMutedCategories(orgSlug: string): Promise<Loaded<Category[]>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "getMutedCategories");
      const userId = await currentUserId(db);
      if (!userId) return [];
      const { data, error } = await db
        .from("notification_preferences")
        .select("muted_categories")
        .eq("org_id", orgId)
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new ReadFailed("your notification settings", error);
      const v = (data as Row | null)?.muted_categories;
      return Array.isArray(v) ? (v.filter((c) => typeof c === "string") as Category[]) : [];
    },
    () => [],
  );
}

/*
 * Demo mode: there is nobody signed in, so nothing is addressed to anyone.
 * A handful of examples, labelled by the demo banner, show what the feed is
 * for; they are the same kinds the triggers write.
 */
function demoFeed(orgSlug: string, q: FeedQuery): FeedItem[] {
  const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
  const all: FeedItem[] = [
    { ...item("d1", "reply_received", "replies", "action", "New reply from Alphio AI", "Re: permissioning for agents", `/${orgSlug}/inbox`, ago(1), null), groupKey: "thread:demo" },
    { ...item("d6", "reply_received", "replies", "important", "New reply from Alphio AI", "Re: pricing", `/${orgSlug}/inbox`, ago(2), ago(1.5)), groupKey: "thread:demo" },
    item("d2", "join_requested", "team", "action", "sam@demo.test asked to join this workspace", null, `/${orgSlug}/team`, ago(3), null),
    item("d3", "hot_opportunity", "opportunities", "important", "Alphio AI is now Hot", "Raised $12M Series A three days ago.", `/${orgSlug}/opportunities/alphio-ai`, ago(20), null),
    item("d4", "quota_warning", "system", "important", "Model runs: four fifths of this month's limit is used", "812 of 1000 this month", `/${orgSlug}/settings#usage`, ago(30), ago(28)),
    item("d5", "member_joined", "team", "fyi", "Priya joined as member", null, `/${orgSlug}/team`, ago(80), ago(70)),
  ];
  return all.filter(
    (i) =>
      !q.archived &&
      (!q.category || i.category === q.category) &&
      (!q.unread || !i.readAt),
  );
}

function item(
  id: string,
  kind: string,
  category: Category,
  priority: Priority,
  title: string,
  body: string | null,
  href: string,
  createdAt: string,
  readAt: string | null,
): FeedItem {
  return { id: `app:00000000-0000-4000-8000-0000000000${id.slice(1).padStart(2, "0")}`, source: "app", kind, category, priority, title, body, href, groupKey: null, subjectId: null, readAt, archivedAt: null, createdAt };
}
