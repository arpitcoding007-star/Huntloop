"use client";

import { sentenceCase } from "../../../../lib/sentence-case";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, useTransition } from "react";
import type { SavedView } from "../../../../lib/data/saved-views";
import { SavedViews } from "../SavedViews";
import {
  FilterFold,
  Badge,
  Button,
  ConfirmButton,
  DataTable,
  EmptyState,
  Field,
  FilterBar,
  FormMessage,
  Freshness,
  PageHeader,
  PageToolbar,
  PriorityBadge,
  ScorePill,
  Select,
  Sheet,
  CompanyMark,
  EvidenceBar,
  type Column,
  type Priority,
  type RowAction,
} from "@huntloop/ui";
import { Archive, ArrowUpRight, Binoculars, CheckSquare, Eye, Flame, Hourglass, Plus, Radar, Send, SlidersHorizontal, Thermometer, UploadCloud } from "lucide-react";
import type { OpportunityRow } from "../../../../lib/data/opportunities";
import { isStale, STALE_AFTER_DAYS } from "../../../../lib/opportunities/stale";
import type { CampaignTarget } from "../../../../lib/data/outreach";
import { archiveOpportunitiesAction, enrollOpportunitiesAction, requestCrmPushManyAction } from "./actions";
import { trackLoop } from "../../../../lib/loop/bus";
import { RefreshButton } from "../RefreshButton";
import { countKinds } from "../../../../lib/pictures/evidence";
import { useRememberList } from "../../../../lib/record-pager";
import { LoopArt } from "../../../_components/loop/LoopArt";

/**
 * The opportunity list.
 *
 * The default sort is priority, then score — not score alone. §78 requires
 * that a strong trigger cannot lift a poor-fit company, so the verdict orders
 * the list and the score is detail within it. That is also the index the
 * migration creates (`opportunities_priority_idx`), so the UI default and the
 * query plan agree rather than quietly fighting.
 *
 * The priority filter is a real filter, not a saved view: §15's four buckets
 * are the primary way a salesperson triages, and burying them in a dropdown
 * would make the product's headline classification a second-class control.
 */

const RANK: Record<Priority, number> = { ignore: 0, watch: 1, warm: 2, hot: 3 };

const FILTERS: { value: Priority | "all"; label: string; icon: typeof Flame }[] = [
  { value: "all", label: "All", icon: Eye },
  { value: "hot", label: "Hot", icon: Flame },
  { value: "warm", label: "Warm", icon: Thermometer },
  { value: "watch", label: "Watch", icon: Eye },
  { value: "ignore", label: "Ignore", icon: Binoculars },
];

export function OpportunityTable({
  org,
  rows: all,
  now,
  initialPriority,
  initialQuery,
  initialProduct,
  canWrite,
  campaigns,
  savedViews = [],
  crmConnected = false,
}: {
  org: string;
  rows: OpportunityRow[];
  /**
   * The server's clock as an ISO string, so every relative age on the page is
   * measured from one instant. Passed rather than read here: a client clock
   * can be wrong, and two `new Date()` calls in one render are two instants.
   */
  now: string;
  /** Seeded from `?priority=` by the server component. See page.tsx. */
  initialPriority?: Priority;
  /**
   * Seeded from `?company=`, for the same reason `initialPriority` exists.
   * The Companies screen shows how many live opportunities each company has,
   * and that number needs somewhere to go — without this it would either be
   * inert text or a link to an unfiltered list, which is a link that lies
   * about where it lands.
   */
  initialQuery?: string;
  /** Seeded from `?product=` (a product id, or "none"). Ignored when unknown. */
  initialProduct?: string;
  /**
   * Whether to render the write affordances. Resolved on the server — this is
   * a rendering decision, not an authorization one; RLS is the boundary and
   * refuses the write regardless. See lib/data/membership.ts.
   */
  canWrite: boolean;
  /**
   * The campaigns a selection can be added to, loaded by the server component.
   *
   * Passed rather than fetched on demand because the button that opens the
   * picker has to know whether there is anything to pick before it is pressed
   * — a control that opens onto "no campaigns" is a control that should have
   * said so.
   */
  campaigns: CampaignTarget[];
  /** ML-25: the viewer's own saved views for this screen. */
  savedViews?: SavedView[];
  /** Whether HubSpot is connected, so a selection can be pushed to it. */
  crmConnected?: boolean;
}) {
  const [query, setQuery] = useState(initialQuery ?? "");
  const [scope, setScope] = useState("company");
  const [priorityValue, setPriorityValue] = useState<Priority | "all">(
    initialPriority ?? "all",
  );
  const priority = priorityValue;

  /* P5: products are data, not navigation, so a workspace selling several
     gets a filter rather than a page each. Built from the rows rather than
     from Settings, so every option has something behind it; shown only when
     there is a choice to make. */
  const products = useMemo(() => {
    const seen = new Map<string, string>();
    let unbound = 0;
    for (const o of all) {
      if (o.product) seen.set(o.product.id, o.product.name);
      else unbound++;
    }
    return {
      options: [...seen].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)),
      unbound,
    };
  }, [all]);
  const productFilterShown = products.options.length > 1 || (products.options.length === 1 && products.unbound > 0);
  const [productValue, setProductValue] = useState<string>(() =>
    initialProduct && (initialProduct === "none" || all.some((o) => o.product?.id === initialProduct))
      ? initialProduct
      : "all",
  );
  const product = productFilterShown ? productValue : "all";
  const setProduct = useCallback((next: string) => {
    setProductValue(next);
    const url = new URL(window.location.href);
    if (next === "all") url.searchParams.delete("product");
    else url.searchParams.set("product", next);
    window.history.replaceState(window.history.state, "", url);
  }, []);

  /**
   * UX-10. Keep the address bar honest without re-running the server.
   *
   * The objection this replaces was to `router.push`, and it was right: a push
   * re-runs the server component to change a `useState` the client already
   * owns, so every filter click would round-trip the whole page. What it
   * concluded from that was that the URL simply would not track the filter —
   * which left the deep link true on arrival and wrong from the first click,
   * so copying the address after filtering to Hot handed somebody a link to
   * All.
   *
   * `history.replaceState` has neither problem. It does not notify the router,
   * does not re-render, and does not add a history entry — which is the right
   * choice for a filter: Back should leave this screen, not walk back through
   * five chip presses.
   */
  const setPriority = useCallback((next: Priority | "all") => {
    setPriorityValue(next);

    const url = new URL(window.location.href);
    /* "all" is written rather than removed, so choosing it survives a refresh
       instead of falling back to the role's default view. */
    url.searchParams.set("priority", next);
    window.history.replaceState(window.history.state, "", url);
  }, []);

  const [selected, setSelected] = useState<string[]>([]);
  /* M-07: the panel that reports success unmounts on success, so the outcome
     lives here, where it outlasts the panel. */
  const [notice, setNotice] = useState<string | null>(null);
  const [enrolling, setEnrolling] = useState(false);
  const [sort, setSort] = useState<{ key: string; direction: "asc" | "desc" }>({
    key: "priority",
    direction: "desc",
  });

  /* "Stale": untouched for 60+ days with no recent trigger —
     the rows that fill the backlog cap and pause discovery. A view for
     clearing them in bulk, not a verdict. */
  const [staleOnly, setStaleOnly] = useState(false);
  const staleIds = useMemo(() => {
    const at = new Date(now);
    return new Set(all.filter((o) => isStale(o, at)).map((o) => o.id));
  }, [all, now]);
  const [archiving, startArchive] = useTransition();
  const [pushing, startPush] = useTransition();
  const [archiveError, setArchiveError] = useState<string | null>(null);

  /* Priority counts follow the product filter, so the chips describe the rows
     they would show. */
  const inProduct = useMemo(
    () =>
      (product === "all"
        ? all
        : all.filter((o) => (product === "none" ? o.product === null : o.product?.id === product))
      ).filter((o) => !staleOnly || staleIds.has(o.id)),
    [all, product, staleOnly, staleIds],
  );

  const counts = useMemo(() => {
    const c: Record<Priority, number> = { hot: 0, warm: 0, watch: 0, ignore: 0 };
    for (const o of inProduct) c[o.priority]++;
    return c;
  }, [inProduct]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = inProduct;
    if (priority !== "all") out = out.filter((o) => o.priority === priority);
    if (q) {
      out = out.filter((o) =>
        (scope === "company" ? o.company : scope === "domain" ? o.domain : o.industry)
          .toLowerCase()
          .includes(q),
      );
    }
    return [...out].sort((a, b) => {
      const dir = sort.direction === "asc" ? 1 : -1;
      if (sort.key === "priority") {
        const r = RANK[a.priority] - RANK[b.priority];
        return (r !== 0 ? r : (a.score ?? -1) - (b.score ?? -1)) * dir;
      }
      if (sort.key === "score") {
        // Unscored sorts last in either direction, like a missing trigger (TRUST-008).
        if (a.score === null || b.score === null) return a.score !== null ? -1 : b.score !== null ? 1 : 0;
        return (a.score - b.score) * dir;
      }
      if (sort.key === "company") return a.company.localeCompare(b.company) * dir;
      if (sort.key === "trigger") {
        // No trigger sorts last in either direction: it is not old, it is absent.
        if (!a.triggerDate || !b.triggerDate) return a.triggerDate ? -1 : b.triggerDate ? 1 : 0;
        return (Date.parse(a.triggerDate) - Date.parse(b.triggerDate)) * dir;
      }
      return 0;
    });
  }, [inProduct, priority, query, scope, sort]);
  /* Previous / next on each opportunity walks this order (PLAN.md §5.9). */
  useRememberList("opportunities", rows.map((o) => o.id));
  const filtered = query !== "" || priority !== "all" || product !== "all" || staleOnly;

  const columns: Column<OpportunityRow>[] = [
    {
      key: "company",
      header: "Company",
      width: "26%",
      sortable: true,
      render: (o) => (
        <div className="flex min-w-0 items-start gap-3">
          <CompanyMark name={o.company} className="mt-0.5" />
          <div className="min-w-0">
          <Link
            href={`/${org}/opportunities/${o.id}`}
            data-row-link
            className="hl-focusable block min-w-0 rounded-sm pointer-coarse:-my-1 pointer-coarse:py-1"
          >
            <div className="truncate font-medium text-fg">{o.company}</div>
            <div className="truncate font-mono text-micro text-fg-muted">{o.domain}</div>
            {productFilterShown && o.product && (
              <div className="truncate text-micro text-fg-muted">For {o.product.name}</div>
            )}
          </Link>
          {/* Siblings are links of their own, not part of the row's link: one
              anchor inside another is invalid and opens the wrong page. */}
          {o.alsoFits.length > 0 && (
            <div className="mt-1 flex flex-wrap items-center gap-1 text-micro text-fg-muted">
              <span>Also fits</span>
              {o.alsoFits.map((s) => (
                <Link
                  key={s.id}
                  href={`/${org}/opportunities/${s.id}`}
                  className="hl-focusable rounded-sm border border-line px-1.5 py-px text-fg-secondary hover:border-brand-border hover:text-fg"
                  title={`${o.company} as a ${s.priority} opportunity for ${s.label}`}
                >
                  {s.label} · {s.priority}
                </Link>
              ))}
            </div>
          )}
          </div>
        </div>
      ),
    },
    {
      key: "priority",
      header: "Priority",
      width: "104px",
      sortable: true,
      render: (o) => (
        <span className="inline-flex flex-wrap items-center gap-1">
          <PriorityBadge priority={o.priority} reason={o.priorityReason} />
          {o.statedNeed && <Badge variant="brand">Stated need</Badge>}
        </span>
      ),
    },
    {
      key: "score",
      header: "Score",
      width: "104px",
      align: "center",
      sortable: true,
      render: (o) => (
        <ScorePill
          variant="slab"
          score={o.score}
          explanation={o.scoreExplanation}
          confidence={o.confidence}
          dimensions={o.dimensions}
          scoredAt={o.scoredAt}
          size="sm"
        />
      ),
    },
    {
      key: "trigger",
      header: "Why now",
      /* Every other column has a width, so without one this column took
         what was left: about 90px on a laptop, where "3 days ago" broke
         over three lines and the header over two. */
      width: "160px",
      sortable: true,
      render: (o) => (
        <div className="min-w-0">
          <div className="truncate text-fg-secondary">{o.trigger}</div>
          {o.triggerDate && <Freshness plain date={o.triggerDate} now={now} className="whitespace-nowrap" />}
        </div>
      ),
    },
    {
      key: "evidence",
      header: "Evidence",
      width: "160px",
      render: (o) => (
        <EvidenceBar short counts={countKinds(o.evidence)} className="max-w-40" />
      ),
    },
    {
      key: "status",
      header: "Status",
      width: "116px",
      render: (o) => <Badge variant="neutral">{sentenceCase(o.status)}</Badge>,
    },
  ];


  /* ML-25. A saved view is data from a database row, so each value is
     checked against what this screen renders before it reaches state —
     the same rule the URL parameters follow. */
  const applyView = (state: Record<string, unknown>) => {
    const str = (v: unknown) => (typeof v === "string" ? v : undefined);
    const p = str(state.priority);
    setPriority(p === "all" || (p !== undefined && Object.hasOwn(RANK, p)) ? (p as Priority | "all") : "all");
    const prod = str(state.product);
    setProduct(prod && (prod === "none" || all.some((o) => o.product?.id === prod)) ? prod : "all");
    setQuery((str(state.query) ?? "").slice(0, 160));
    const sc = str(state.scope);
    setScope(sc === "domain" || sc === "industry" ? sc : "company");
    setStaleOnly(state.staleOnly === true);
    const key = str(state.sortKey);
    if (key && columns.some((c) => c.key === key && c.sortable)) {
      setSort({ key, direction: state.sortDir === "asc" ? "asc" : "desc" });
    }
    setSelected([]);
  };

  const activeFilters = (priority !== "all" ? 1 : 0) + (product !== "all" ? 1 : 0) + (staleOnly ? 1 : 0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const router = useRouter();
  /* The phone's row gestures (design/mobile/PLAN.md §12): long-press for
     these in a sheet, swipe right to add to a campaign, left to select. Each
     is also on the page: the row's link, and the selection bar's actions.
     Archive is not offered here: it stays behind its confirm in the bar. */
  const rowActions = (o: OpportunityRow): RowAction[] => {
    const isSelected = selected.includes(o.id);
    return [
      { label: "Open", icon: ArrowUpRight, onSelect: () => router.push(`/${org}/opportunities/${o.id}`) },
      ...(canWrite
        ? [
            {
              label: "Add to campaign",
              icon: Send,
              tone: "brand" as const,
              swipe: "right" as const,
              disabledReason: campaigns.length === 0 ? "No campaigns yet. Create one under Drafts & campaigns." : undefined,
              onSelect: () => {
                setSelected([o.id]);
                setEnrolling(true);
              },
            },
          ]
        : []),
      {
        label: isSelected ? "Deselect" : "Select",
        icon: CheckSquare,
        tone: "neutral" as const,
        swipe: "left" as const,
        onSelect: () => setSelected((prev) => (prev.includes(o.id) ? prev.filter((x) => x !== o.id) : [...prev, o.id])),
      },
    ];
  };
  const filterControls = (
      <div className="-mx-1 flex flex-wrap items-center gap-1.5 p-1">
        {productFilterShown && (
          <Select
            aria-label="Filter by product"
            value={product}
            onChange={(e) => setProduct(e.target.value)}
            className="mr-1.5 h-9 w-auto min-w-[180px] shrink-0 text-ui"
          >
            <option value="all">All products ({all.length})</option>
            {products.options.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({all.filter((o) => o.product?.id === p.id).length})
              </option>
            ))}
            {products.unbound > 0 && <option value="none">No product ({products.unbound})</option>}
          </Select>
        )}
        <div className="flex shrink-0 gap-1.5 @2xl:flex-wrap" role="group" aria-label="Filter by priority">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={priority === f.value}
              onClick={() => setPriority(f.value)}
              className={[
                "hl-focusable inline-flex h-9 shrink-0 items-center gap-1.5 rounded-control border px-3 text-ui whitespace-nowrap",
                "transition-colors duration-(--hl-duration-fast)",
                priority === f.value
                  ? "border-brand-border bg-brand-surface text-brand-text"
                  : "border-line bg-surface text-fg-secondary hover:border-brand-border hover:bg-hover hover:text-fg",
              ].join(" ")}
            >
              <f.icon className="size-3.5" strokeWidth={1.75} />
              {f.label}
              {f.value !== "all" && (
                <span className="hl-tabular text-fg-muted">{counts[f.value]}</span>
              )}
            </button>
          ))}
        </div>
        {staleIds.size > 0 && (
          <button
            type="button"
            aria-pressed={staleOnly}
            onClick={() => {
              setStaleOnly((on) => !on);
              setSelected([]);
            }}
            title={`Found ${STALE_AFTER_DAYS}+ days ago, never contacted, no trigger in 90 days`}
            className={[
              "hl-focusable inline-flex h-9 shrink-0 items-center gap-1.5 rounded-control border px-3 text-ui whitespace-nowrap",
              "transition-colors duration-(--hl-duration-fast)",
              staleOnly
                ? "border-brand-border bg-brand-surface text-brand-text"
                : "border-line bg-surface text-fg-secondary hover:border-brand-border hover:bg-hover hover:text-fg",
            ].join(" ")}
          >
            <Hourglass className="size-3.5" strokeWidth={1.75} />
            Stale
            <span className="hl-tabular text-fg-muted">{staleIds.size}</span>
          </button>
        )}
      </div>
  );
  const savedViewsControl = (
    <SavedViews
      org={org}
      page="opportunities"
      views={savedViews}
      current={{
        priority,
        product: productValue,
        query,
        scope,
        staleOnly,
        sortKey: sort.key,
        sortDir: sort.direction,
      }}
      onApply={applyView}
    />
  );

  return (
    <div className="hl-page max-w-[1120px]">
      <PageHeader
        title="Opportunities"
        description={<>{all.length} qualified against your customer profile · ordered by verdict, then score</>}
        actions={
          <>
            {/* One Refresh, not two. There was a second identical one eleven rows
                below in the FilterBar; that is the one kept, because it sits with
                the other controls that change what is displayed (audit UX-04).

                "Analyze a URL" is a real destination and is now a link to it. It
                was a primary button with no handler on the screen a salesperson
                spends the most time on. */}
            {canWrite && (
              <Button
                icon={Plus}
                variant="primary"
                href={`/${org}/analyze`}
                linkComponent={Link}
              >
                Research a company
              </Button>
            )}
          </>
        }
      />

      {/* UX-09: one priority control, not two. Four stat cards used to sit
          directly above these chips — same four buckets, same four counts,
          rendered twice — and the cards were inert here while being links on
          the dashboard, so the same component taught two different lessons
          about whether a priority is clickable.

          The chips are the survivor because they are the control: they carry
          `aria-pressed`, they filter, and they already show the counts. */}
      {/* One row on a phone, scrolled sideways, rather than three rows of
          wrapped chips pushing the table below the first screen. */}
      {/* md and up: the chips inline. A phone (design/mobile/AUDIT.md §4,
          Filters) gets none of this above the list: one sticky row of search
          plus a filter button with a count, and these controls in its sheet. */}
      <FilterFold className="mt-4 @2xl:mt-5 max-lg:hidden" active={activeFilters}>
        {filterControls}
      </FilterFold>

      <div className="mt-3 max-lg:hidden">{savedViewsControl}</div>
      <Sheet open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters">
        <div className="flex flex-col gap-5 px-1 pb-2">
          <Field label="Search in">
            {(p) => (
              <Select {...p} value={scope} onChange={(e) => setScope(e.target.value)}>
                <option value="company">Company</option>
                <option value="domain">Domain</option>
                <option value="industry">Industry</option>
              </Select>
            )}
          </Field>
          {filterControls}
          {savedViewsControl}
        </div>
      </Sheet>


      {/* Below the filters and above the table, because that is where the
          selection it acts on is. A dialog would cover the rows the user is
          about to commit, which is the one thing they might still want to
          check. */}
      {enrolling && canWrite && campaigns.length > 0 && (
        <EnrollPanel
          org={org}
          campaigns={campaigns}
          selected={selected}
          onClose={() => setEnrolling(false)}
          onEnrolled={(message) => {
            setEnrolling(false);
            setSelected([]);
            setNotice(message ?? "Added to the campaign.");
          }}
        />
      )}
      {notice && !enrolling && (
        <FormMessage result={{ ok: true, message: notice }} className="mt-3" />
      )}
      {archiveError && <FormMessage result={{ ok: false, error: archiveError }} className="mt-3" />}
      {staleOnly && (
        <p className="mt-3 text-caption text-fg-muted">
          Found {STALE_AFTER_DAYS}+ days ago, never contacted, and no trigger in the last 90 days.
          Select them and archive to clear the backlog. Archiving records no reason and teaches the
          learning loop nothing. Discovery that paused for a full backlog resumes on its next run.
        </p>
      )}

      {/* Sticky (PageToolbar), and it is the selection bar while rows are
          ticked (PLAN.md §5.9), so the bulk actions stay in reach down a long list. */}
      <PageToolbar className="mt-3">
        <FilterBar
          className="w-full"
          value={query}
          onChange={setQuery}
          placeholder="Search opportunities…"
          foldScopes
          scopes={[
            { value: "company", label: "Company" },
            { value: "domain", label: "Domain" },
            { value: "industry", label: "Industry" },
          ]}
          scope={scope}
          onScopeChange={setScope}
          matches={rows.length}
          selectionCount={selected.length}
          selectionActions={
            <>
              {/* Selecting rows is a read; acting on the selection is not. A
                  viewer can still select and clear, which is how you compare
                  things — they just get no button that would fail. */}
              {canWrite && (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={Send}
                  onClick={() => setEnrolling((open) => !open)}
                  pending={
                    campaigns.length === 0
                      ? "There are no campaigns to add these to yet. Create one under Drafts & campaigns."
                      : undefined
                  }
                >
                  Add to campaign
                </Button>
              )}
              {canWrite && crmConnected && (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={UploadCloud}
                  disabled={pushing}
                  onClick={() =>
                    startPush(async () => {
                      const res = await trackLoop("addingToCrm", requestCrmPushManyAction(org, selected), (r) => (r.ok ? "queued" : "error"));
                      if (res.ok) {
                        setArchiveError(null);
                        setSelected([]);
                        setNotice(res.message ?? "Queued for HubSpot.");
                      } else setArchiveError(res.error);
                    })
                  }
                >
                  {pushing ? "Queuing…" : "Push to HubSpot"}
                </Button>
              )}
              {canWrite && (
                <ConfirmButton
                  size="sm"
                  icon={Archive}
                  label="Archive"
                  confirmLabel={`Archive ${selected.length}?`}
                  pending={archiving}
                  onConfirm={() =>
                    startArchive(async () => {
                      const res = await archiveOpportunitiesAction(org, selected);
                      if (res.ok) {
                        setArchiveError(null);
                        setSelected([]);
                        setNotice(res.message ?? "Archived.");
                      } else setArchiveError(res.error);
                    })
                  }
                />
              )}
              <Button size="sm" variant="ghost" onClick={() => setSelected([])}>
                Clear
              </Button>
            </>
          }
          actions={
            <>
              <Button
                size="sm"
                variant={activeFilters ? "primary" : "secondary"}
                icon={SlidersHorizontal}
                aria-expanded={filtersOpen}
                aria-label={activeFilters ? `Filters (${activeFilters})` : "Filters"}
                onClick={() => setFiltersOpen(true)}
                className="lg:hidden"
              >
                {activeFilters > 0 ? <span className="hl-tabular">{activeFilters}</span> : null}
              </Button>
              <RefreshButton />
            </>
          }
        />
      </PageToolbar>

      <DataTable
        linkedRows
        label="Opportunities"
        className="mt-3"
        rows={rows}
        columns={columns}
        rowKey={(o) => o.id}
        selectedIds={selected}
        onSelectionChange={setSelected}
        sort={sort}
        onSortChange={setSort}
        rowActions={rowActions}
        rowTitle={(o) => o.company}
        empty={
          <EmptyState
            art={<LoopArt kind={filtered ? "noResults" : "empty"} />}
            preview={filtered ? undefined : "list"}
            className="border-0 bg-transparent"
            title={
              filtered
                ? "No opportunities match this filter"
                : "No opportunities discovered yet"
            }
            /*
             * The description used to read "Define an ICP and pick your
             * sources to start hunting" — an instruction naming two screens
             * that are `unbuilt` in the nav, given on the one screen where the
             * user has nothing else to try (audit UX-06).
             *
             * It now names only what exists, and offers it. An empty state
             * with no exit is the only place a first-time user is guaranteed
             * to be stuck.
             */
            description={
              filtered
                ? "Try a different product, priority or search field."
                : "Nothing has been qualified against your customer profile yet. Analyze a company you already have in mind, or check where Huntloop is looking."
            }
            action={
              filtered ? (
                <Button
                  variant="neutral"
                  onClick={() => {
                    setQuery("");
                    setPriority("all");
                    setProduct("all");
                    setStaleOnly(false);
                  }}
                >
                  Clear filters
                </Button>
              ) : (
                <>
                  <Button
                    variant="primary"
                    icon={Plus}
                    href={`/${org}/analyze`}
                    linkComponent={Link}
                  >
                    Research a company
                  </Button>
                  <Button
                    variant="neutral"
                    icon={Radar}
                    href={`/${org}/sources`}
                    linkComponent={Link}
                  >
                    Review sources
                  </Button>
                </>
              )
            }
          />
        }
      />
    </div>
  );
}

/**
 * Choose a campaign, and say what enrolling will and will not do.
 *
 * ── Why the autonomy level is on every option ────────────────────────────
 *
 * Because it is the answer to the only question that matters at this moment:
 * does pressing this send email to these people. §46's ladder lives on the
 * campaign, so a picker that showed only names would make the difference
 * between "drafts for review" and "sends on its own" invisible at exactly the
 * point of no return.
 *
 * ── Why unsendable campaigns are shown, disabled ─────────────────────────
 *
 * A campaign with no email step accepts enrollments and advances them into
 * nothing. Hiding it would read as the campaign you just made having vanished;
 * showing it with the reason points at the missing step, which is the thing
 * that needs doing. The server refuses these as well — this is the explanation,
 * not the check.
 */
function EnrollPanel({
  org,
  campaigns,
  selected,
  onClose,
  onEnrolled,
}: {
  org: string;
  campaigns: CampaignTarget[];
  selected: string[];
  onClose: () => void;
  onEnrolled: (message?: string) => void;
}) {
  const sendable = campaigns.filter((c) => c.sendable);
  const [campaignId, setCampaignId] = useState(sendable[0]?.id ?? "");
  const [result, setResult] = useState<
    { ok: true; message?: string } | { ok: false; error: string } | null
  >(null);
  const [pending, startTransition] = useTransition();

  const chosen = campaigns.find((c) => c.id === campaignId) ?? null;
  const count = selected.length;

  return (
    <div className="mt-3 rounded-lg border border-line bg-surface p-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Campaign" className="min-w-[240px] flex-1">
          {(field) => (
            <Select
              {...field}
              value={campaignId}
              onChange={(e) => setCampaignId(e.target.value)}
              disabled={pending}
            >
              <option value="">Choose a campaign…</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id} disabled={!c.sendable}>
                  {c.name} · {c.status} · autonomy {c.autonomyLevel}
                  {c.sendable ? "" : " · no email step yet"}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <div className="flex items-center gap-2 pb-0.5">
          <Button
            size="sm"
            variant="primary"
            icon={Send}
            disabled={pending}
            pending={
              count === 0
                ? "Select at least one opportunity first."
                : !campaignId
                  ? "Choose a campaign first."
                  : undefined
            }
            onClick={() => {
              startTransition(async () => {
                const outcome = await enrollOpportunitiesAction(org, campaignId, selected);
                if (outcome.ok) onEnrolled(outcome.message);
                else setResult(outcome);
              });
            }}
          >
            {pending ? "Adding…" : `Add ${count} to campaign`}
          </Button>
          <Button size="sm" variant="ghost" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
        </div>
      </div>

      {chosen && chosen.sendable && (
        <p className="mt-3 text-ui text-fg-muted">
          {chosen.autonomyLevel === 2
            ? `"${chosen.name}" is at autonomy 2, so the first message waits for you and follow-ups are then sent without further approval.`
            : chosen.autonomyLevel > 2
            ? `"${chosen.name}" is at autonomy ${chosen.autonomyLevel}, so messages it writes are sent without further approval.`
            : `"${chosen.name}" is at autonomy ${chosen.autonomyLevel}, so messages are drafted and wait for you.`}
          {chosen.status === "active"
            ? " The campaign is active, so the first step is due on the next run."
            : ` The campaign is ${chosen.status}, so nothing happens until it is started.`}
        </p>
      )}

      <FormMessage result={result} className="mt-3" />
    </div>
  );
}
