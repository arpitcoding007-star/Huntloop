"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { ArrowUpRight, Building2, Ellipsis, ListFilter, Pencil, Plus } from "lucide-react";
import { Button, EmptyState, FormMessage, Menu, Modal, PageHeader, PriorityWord } from "@huntloop/ui";
import type { Company } from "../../../../lib/data/company";
import type { SavedView } from "../../../../lib/data/saved-views";
import { useRememberList } from "../../../../lib/record-pager";
import { useOpenFromQuery } from "../../../../lib/use-open-from-query";
import { LoopArt } from "../../../_components/loop/LoopArt";
import { SavedViews } from "../SavedViews";
import { CompanyForm } from "./CompanyForm";

/** Rows drawn before "Show more": the whole list is already here, so more is instant. */
const PAGE = 50;
/** Chips in a filter: the most common values, so the sheet stays one screen. */
const CHIPS = 12;

type Filter = { query: string; industry: string[]; country: string[] };
const NONE: Filter = { query: "", industry: [], country: [] };

/**
 * Companies (master context §12): the account behind an opportunity, and the
 * one place where one can be added by hand. A table, because this is a list
 * people compare along its columns.
 */
export function CompanyManager({
  org,
  companies,
  canWrite,
  savedViews = [],
  notice: pageNotice,
  cut = false,
  children,
}: {
  org: string;
  companies: Company[];
  canWrite: boolean;
  /** ML-25: the viewer's own saved views for this screen. */
  savedViews?: SavedView[];
  /** Shown under the title, e.g. that the figures are examples. */
  notice?: ReactNode;
  /** The list was cut at its limit. */
  cut?: boolean;
  /** Under the table: duplicates to look at. */
  children?: ReactNode;
}) {
  const [filter, setFilter] = useState<Filter>(NONE);
  const [filtering, setFiltering] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  /** `null` = not editing. `"new"` = the blank form. Otherwise a company id. */
  const [editing, setEditing] = useState<string | null>(null);
  useOpenFromQuery("new", () => setEditing("new"), canWrite);
  /* M-07: the form reports success and then closes, so the outcome is held here. */
  const [notice, setNotice] = useState<string | null>(null);

  const top = (of: (c: Company) => string | null) => {
    const n = new Map<string, number>();
    for (const c of companies) {
      const v = of(c);
      if (v) n.set(v, (n.get(v) ?? 0) + 1);
    }
    return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, CHIPS).map(([v]) => v);
  };
  const place = (c: Company) => c.country ?? c.region;
  const industries = useMemo(() => top((c) => c.industry), [companies]); // the lists of values, once per load
  const countries = useMemo(() => top(place), [companies]);

  const rows = useMemo(() => {
    const q = filter.query.trim().toLowerCase();
    /* Best first, then by name (the order they arrive in). */
    const rank = (c: Company) => ["hot", "warm", "watch", "ignore"].indexOf(c.topPriority ?? "") + 1 || 9;
    return [...companies].sort((a, b) => rank(a) - rank(b)).filter(
      (c) =>
        (!q || `${c.name} ${c.canonicalDomain}`.toLowerCase().includes(q)) &&
        (filter.industry.length === 0 || (c.industry !== null && filter.industry.includes(c.industry))) &&
        (filter.country.length === 0 || filter.country.includes(place(c) ?? "")),
    );
  }, [companies, filter]);
  useRememberList("companies", rows.map((c) => c.id));
  const active = [...(filter.query.trim() ? [`“${filter.query.trim()}”`] : []), ...filter.industry, ...filter.country];
  const toggle = (key: "industry" | "country", v: string) => setFilter((f) => ({ ...f, [key]: f[key].includes(v) ? f[key].filter((x) => x !== v) : [...f[key], v] }));
  const editingCompany = editing && editing !== "new" ? (companies.find((c) => c.id === editing) ?? null) : null;

  return (
    <div className="c-page">
      <PageHeader
        title="Companies"
        description={`${companies.length.toLocaleString("en-US")} ${companies.length === 1 ? "company" : "companies"}`}
        actions={
          <>
            <Button icon={ListFilter} onClick={() => setFiltering(true)}>
              Filter
            </Button>
            {canWrite && (
              <Button icon={Plus} onClick={() => setEditing("new")}>
                Add
              </Button>
            )}
          </>
        }
      />
      {pageNotice && <div className="mb-[18px]">{pageNotice}</div>}
      {notice && !editing && <FormMessage result={{ ok: true, message: notice }} className="mb-3" />}
      {active.length > 0 && (
        <p className="c-sm c-sec mb-3 flex flex-wrap items-center gap-x-3" role="status">
          <span>
            {rows.length} {rows.length === 1 ? "company" : "companies"} for {active.join(", ")}
          </span>
          <button type="button" onClick={() => setFilter(NONE)} className="hl-focusable hl-hit rounded-sm font-semibold text-brand-text hover:underline">
            Show all
          </button>
        </p>
      )}

      {rows.length === 0 ? (
        <div className="c-card">
          <EmptyState
            art={active.length ? <LoopArt kind="noResults" /> : undefined}
            preview={active.length ? undefined : "list"}
            icon={Building2}
            title={active.length ? "No company matches that" : "No companies yet"}
            description={active.length ? "Show all to see the whole list." : "Companies arrive from a hunt, from Research a company, or from an import. You can also add one by hand."}
          />
        </div>
      ) : (
        <div className="c-list c-scr hl-focusable relative" role="region" aria-label="Companies" tabIndex={0}>
          <table className="c-tb">
            <thead>
              <tr>
                <th scope="col" style={{ width: "34%" }}>
                  Company
                </th>
                <th scope="col" style={{ width: "24%" }}>
                  Industry
                </th>
                <th scope="col" style={{ width: "16%" }}>
                  Country
                </th>
                <th scope="col" style={{ width: "10%", textAlign: "right" }}>
                  People
                </th>
                <th scope="col" style={{ width: "16%" }}>
                  Priority
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, limit).map((c) => (
                /* The whole row opens the company; its menu stays on top. */
                <tr key={c.id} className="group/row relative">
                  <th scope="row">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span aria-hidden className="c-mk">
                        {initials(c.name)}
                      </span>
                      <Link href={`/${org}/companies/${c.id}`} className="hl-focusable truncate rounded-sm font-semibold after:absolute after:inset-0 after:content-['']">
                        {c.name}
                      </Link>
                    </span>
                  </th>
                  <td>
                    <Known value={c.industry} />
                  </td>
                  <td>
                    <Known value={place(c)} />
                  </td>
                  <td className="hl-tabular" style={{ textAlign: "right" }}>
                    <Known value={c.employeeCount === null ? null : c.employeeCount.toLocaleString("en-US")} />
                  </td>
                  <td>
                    <span className="flex items-center gap-2">
                      {c.topPriority ? <PriorityWord priority={c.topPriority} /> : <span className="c-sec">None yet</span>}
                      <Menu
                        label={`More for ${c.name}`}
                        align="end"
                        linkComponent={Link}
                        items={[
                          ...(c.opportunityCount > 0
                            ? [{ label: `${c.opportunityCount} open ${c.opportunityCount === 1 ? "opportunity" : "opportunities"}`, icon: ArrowUpRight, href: `/${org}/opportunities?company=${encodeURIComponent(c.name)}` }]
                            : []),
                          { label: "Open it", icon: Building2, href: `/${org}/companies/${c.id}` },
                          ...(canWrite ? [{ label: "Edit", icon: Pencil, onSelect: () => setEditing(c.id) }] : []),
                        ]}
                        trigger={(props) => (
                          <button {...props} type="button" aria-label={`More for ${c.name}`} className="hl-focusable hl-hit relative z-(--hl-z-raised) ml-auto grid size-8 shrink-0 place-items-center rounded-full text-fg-muted hover:bg-hover hover:text-fg focus-visible:opacity-100 aria-expanded:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover/row:opacity-100">
                            <Ellipsis aria-hidden className="size-[18px]" strokeWidth={2} />
                          </button>
                        )}
                      />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > 0 && (
        <p className="c-gf flex flex-wrap items-center gap-x-3">
          <span>
            Showing {Math.min(limit, rows.length)} of {rows.length.toLocaleString("en-US")}
            {cut && ", the first by name. The filter looks only at these."}
          </span>
          {rows.length > limit && (
            <button type="button" onClick={() => setLimit((n) => n + PAGE * 2)} className="hl-focusable hl-hit rounded-sm font-semibold text-brand-text hover:underline">
              Show more
            </button>
          )}
        </p>
      )}
      {children}

      {(editing === "new" || editingCompany) && (
        <CompanyForm
          key={editing}
          org={org}
          company={editingCompany}
          canWrite={canWrite}
          onDone={(message) => {
            setEditing(null);
            if (message) setNotice(message);
          }}
        />
      )}

      <Modal
        open={filtering}
        onClose={() => {
          setFilter(NONE);
          setFiltering(false);
        }}
        closeLabel="Clear"
        title="Filter"
        action={
          <Button variant="primary" onClick={() => setFiltering(false)}>
            Show {rows.length.toLocaleString("en-US")}
          </Button>
        }
      >
        <div className="c-list">
          <div className="c-fld">
            <label htmlFor="company-search">Name</label>
            <input id="company-search" type="search" value={filter.query} placeholder="Search companies" onChange={(e) => setFilter((f) => ({ ...f, query: e.target.value }))} />
          </div>
        </div>
        <Chips title="Industry" values={industries} on={filter.industry} onToggle={(v) => toggle("industry", v)} />
        <Chips title="Country" values={countries} on={filter.country} onToggle={(v) => toggle("country", v)} />
        <section>
          <h3 className="c-gl">Saved filters</h3>
          <SavedViews
            org={org}
            page="companies"
            views={savedViews}
            current={filter}
            onApply={(state) => {
              /* Values from a database row: only what this screen renders. */
              const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, CHIPS) : []);
              setFilter({ query: typeof state.query === "string" ? state.query.slice(0, 160) : "", industry: list(state.industry), country: list(state.country) });
            }}
          />
        </section>
      </Modal>
    </div>
  );
}

function Chips({ title, values, on, onToggle }: { title: string; values: string[]; on: string[]; onToggle: (v: string) => void }) {
  const [every, showEvery] = useState(false);
  if (values.length < 2) return null;
  /* A few to start with, and any already chosen; the rest on asking. */
  const FEW = 5;
  const shown = every || values.length <= FEW + 1 ? values : values.filter((v, i) => i < FEW || on.includes(v));
  return (
    <section>
      <h3 className="c-gl">{title}</h3>
      <div className="c-list px-[18px] py-4">
        <div className="c-chips" role="group" aria-label={title}>
          {shown.map((v) => (
            <button key={v} type="button" aria-pressed={on.includes(v)} onClick={() => onToggle(v)} className="c-chip hl-focusable hl-press">
              {v}
            </button>
          ))}
          {shown.length < values.length && (
            <button type="button" onClick={() => showEvery(true)} className="hl-focusable min-h-10 rounded-control px-2 text-ui font-semibold text-brand-text">
              {values.length - shown.length} more
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

/** "Unknown", never an empty cell: blank reads as "there is nothing", and nobody has looked. */
function Known({ value }: { value: string | null }) {
  return value ? <>{value}</> : <span className="c-sec">Unknown</span>;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
