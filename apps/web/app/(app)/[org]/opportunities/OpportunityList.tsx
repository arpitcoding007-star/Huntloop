"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { Handshake, ListFilter as FilterIcon, Plus, Table2, X } from "lucide-react";
import { Menu, SegmentedNav } from "@huntloop/ui";
import type { OpportunityRow } from "../../../../lib/data/opportunity-map";
import { LIST_FILTERS, listInOrder, parseFilter, type ListFilter } from "../../../../lib/opportunities/list";
import { useRememberList } from "../../../../lib/record-pager";

export type ListRow = Pick<OpportunityRow, "id" | "company" | "priority" | "score" | "trigger" | "triggerDate">;

const LABEL: Record<ListFilter, string> = { all: "All", hot: "Hot", warm: "Warm", watch: "Watch", ignore: "Ignore" };

/**
 * Opportunities: the list, and the one you are reading beside it
 * (design/calm/mock/1-screens.jpg). It is the layout of both addresses, so
 * the list keeps its place while the record changes. On a phone they are two
 * screens. `?view=table` is the table, with its search, saved views and
 * actions on many at once.
 */
export function OpportunitySplit({
  org,
  rows,
  now,
  defaultFilter,
  limited,
  canWrite,
  children,
}: {
  org: string;
  rows: ListRow[];
  now: string;
  /** The filter this person's role opens on, when the address names none. */
  defaultFilter: ListFilter;
  /** The server stopped at its limit: these are the best, not all. */
  limited: boolean;
  canWrite: boolean;
  children: ReactNode;
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const root = `/${org}/opportunities`;
  const onRecord = pathname !== root;
  const company = params.get("company")?.slice(0, 160) ?? "";
  const filter = parseFilter(params.get("priority")) ?? (company ? "all" : defaultFilter);
  const shown = listInOrder(rows, filter, company);
  /* Previous and next on each record ([ and ]) walk this order. */
  useRememberList("opportunities", shown.map((o) => o.id));
  const current = onRecord ? pathname.slice(root.length + 1).split("/")[0] : shown[0]?.id;

  /* Opened on a record far down the list: bring its row into view, once. */
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.querySelector('[aria-current="page"], [aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  }, []);

  if (params.get("view") === "table" && !onRecord) return <>{children}</>;

  const query = (f: ListFilter) => {
    const q = new URLSearchParams();
    if (f !== defaultFilter || params.has("priority")) q.set("priority", f);
    if (company) q.set("company", company);
    const text = q.toString();
    return text ? `?${text}` : "";
  };
  const Title = onRecord ? "p" : "h1";

  return (
    <div className="c-split" data-open={onRecord}>
      <section className="c-pane" aria-label="Opportunities">
        <Title className="c-t1 px-3 pb-1">Opportunities</Title>
        <p className="c-sm c-sec px-3 pb-3.5">
          {limited ? `The best ${rows.length}, best first` : `${rows.length} ${rows.length === 1 ? "company" : "companies"}, best first`}
        </p>
        <div className="flex items-center gap-2 px-1.5 pb-3">
          <SegmentedNav
            label="Priority"
            linkComponent={Link}
            items={[...LIST_FILTERS, ...(filter === "ignore" ? (["ignore"] as const) : [])].map((f) => ({ href: `${root}${query(f) || "?priority=all"}`, label: LABEL[f], current: f === filter }))}
          />
          <Menu
            label="Opportunities"
            align="end"
            linkComponent={Link}
            trigger={(props) => (
              <button {...props} type="button" aria-label="More for this list" className="hl-focusable hl-press ml-auto grid size-11 shrink-0 place-items-center rounded-full text-brand-text hover:bg-hover aria-expanded:bg-hover">
                <FilterIcon aria-hidden className="size-5" strokeWidth={2} />
              </button>
            )}
            items={[
              { label: "Table, search and filters", icon: Table2, href: `${root}?view=table${filter === "all" ? "" : `&priority=${filter}`}` },
              { label: "Matches", icon: Handshake, href: `/${org}/matches` },
              ...(canWrite ? [{ label: "Research a company", icon: Plus, href: `/${org}/analyze`, separated: true }] : []),
            ]}
          />
        </div>
        {company && (
          <p className="px-1.5 pb-3">
            <Link href={root} className="c-chip hl-focusable" aria-label={`Stop showing only ${company}`}>
              {company}
              <X aria-hidden className="size-4" strokeWidth={2} />
            </Link>
          </p>
        )}
        <div ref={list} className="c-plain">
          {shown.map((o) => (
            <Link
              key={o.id}
              href={`${root}/${o.id}${query(filter)}`}
              scroll={false}
              aria-current={o.id === current ? (onRecord ? "page" : "true") : undefined}
              className="c-li hl-focusable max-lg:!bg-transparent max-lg:!shadow-none"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{o.company}</span>
                <span className="c-sm c-sec block truncate">{[o.trigger, ago(o.triggerDate, now)].filter(Boolean).join(", ") || "No trigger yet"}</span>
              </span>
              <Ring score={o.score} />
            </Link>
          ))}
          {shown.length === 0 && (
            <p className="c-body c-sec px-3 py-6">{rows.length === 0 ? "Companies that fit appear here, with the reason to write to each." : "Nothing here with this filter."}</p>
          )}
        </div>
      </section>
      <section className="c-pane2" aria-label="Opportunity" key={current ?? "none"}>
        <div>{children}</div>
      </section>
    </div>
  );
}

/** The row's score, still: a list of rings that all drew themselves would be noise. */
function Ring({ score }: { score: number | null }) {
  if (score === null) return <span className="c-sm c-sec shrink-0">Not scored</span>;
  return (
    <span className="relative grid size-[42px] shrink-0 place-items-center text-[0.875rem] font-semibold tabular-nums">
      <svg aria-hidden viewBox="0 0 36 36" className="absolute inset-0 size-full -rotate-90">
        <circle cx="18" cy="18" r="15.915" fill="none" stroke="var(--hl-score-slab-track)" strokeWidth="3.3" />
        <circle cx="18" cy="18" r="15.915" fill="none" stroke="var(--hl-brand-vivid)" strokeWidth="3.3" strokeLinecap="round" strokeDasharray={`${Math.max(0.01, score)} 100`} />
      </svg>
      <span className="relative">
        <span className="sr-only">Score </span>
        {score}
      </span>
    </span>
  );
}

/** "today", "9 days ago", "3 months ago". */
function ago(date: string | null, now: string): string | null {
  if (!date) return null;
  const days = Math.max(0, Math.floor((Date.parse(now) - Date.parse(date)) / 86_400_000));
  if (!Number.isFinite(days)) return null;
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  return days < 60 ? `${days} days ago` : `${Math.round(days / 30)} months ago`;
}
