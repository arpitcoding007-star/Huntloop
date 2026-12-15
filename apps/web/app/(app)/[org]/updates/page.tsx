import Link from "next/link";
import { notFound } from "next/navigation";
import { Note, PageHeader } from "@huntloop/ui";
import { listFeed } from "../../../../lib/data/feed";
import { canAdmin, currentViewer } from "../../../../lib/data/membership";
import { isExchangeEnabled } from "../../../../lib/exchange/flag";
import { CATEGORIES, isCategory } from "../../../../lib/notifications/model";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { UpdatesFeed } from "./UpdatesFeed";

/**
 * Updates: every notification addressed to this person, at page width
 * (design/navigation/PLAN.md §5.6, nav step 8). The bell's popover shows the
 * newest; this is the rest, by category, unread or archived. Filters are
 * links, so "/updates?category=team" can be sent to someone.
 */
export default async function UpdatesPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: Promise<{ category?: string; view?: string }>;
}) {
  const { org } = await params;
  const { category: rawCategory, view } = await searchParams;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const exchange = isExchangeEnabled();
  const category = isCategory(rawCategory) && (rawCategory !== "exchange" || exchange) ? rawCategory : undefined;
  const unread = view === "unread";
  const archived = view === "archived";
  const { data: items, source } = await listFeed(org, { category, unread, archived, limit: 100 });

  const href = (c: string | undefined, v: string | undefined) => {
    const q = new URLSearchParams();
    if (c) q.set("category", c);
    if (v) q.set("view", v);
    const s = q.toString();
    return `/${org}/updates${s ? `?${s}` : ""}`;
  };
  const tabs = [{ id: undefined, label: "All" }, ...CATEGORIES.filter((c) => c.id !== "exchange" || exchange)];
  const views = [
    { id: undefined, label: "Everything" },
    { id: "unread", label: "Unread" },
    { id: "archived", label: "Archived" },
  ];
  const chip =
    "hl-focusable inline-flex h-8 shrink-0 items-center rounded-control border border-line px-3 text-ui text-fg-secondary hover:bg-hover aria-[current=page]:border-brand-border aria-[current=page]:bg-brand-surface aria-[current=page]:text-brand-text";

  return (
    <div className="hl-page max-w-[900px]">
      <PageHeader
        title="Updates"
        description={<>Replies, requests and changes addressed to you. Work that waits on you stays in Needs you until it is done.</>}
      />

      {source !== "live" && (
        <div className="mt-section">
          <Note tone="info">Demo data: these are examples of what the feed shows. Nothing here is addressed to anyone.</Note>
        </div>
      )}

      <nav aria-label="Category" className="mt-section flex gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <Link key={t.label} href={href(t.id, view)} aria-current={category === t.id ? "page" : undefined} className={chip}>
            {t.label}
          </Link>
        ))}
      </nav>
      <nav aria-label="Show" className="mt-2 flex flex-wrap gap-2">
        {views.map((v) => (
          <Link
            key={v.label}
            href={href(category, v.id)}
            aria-current={(view ?? undefined) === v.id || (!view && !v.id) ? "page" : undefined}
            className={chip}
          >
            {v.label}
          </Link>
        ))}
      </nav>

      <div className="mt-section">
        <UpdatesFeed org={org} items={items} archived={archived} canAdmin={viewer.kind === "member" && canAdmin(viewer)} emptyText={archived ? "Nothing archived in the last 90 days." : unread ? "Nothing unread." : "Nothing here yet."} />
      </div>
    </div>
  );
}

export const metadata = routeMetadata("updates");
