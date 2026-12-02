"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { cn } from "../utils/cn";

export interface Column<T> {
  key: string;
  header: ReactNode;
  /** Fixed width, e.g. "180px" or "22%". Omit to auto-size. */
  width?: string;
  align?: "left" | "right" | "center";
  sortable?: boolean;
  /** The name shown above this value on a phone, when `header` is not plain text. */
  mobileLabel?: string;
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  /** Enables the leading checkbox column. */
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  sort?: { key: string; direction: "asc" | "desc" };
  onSortChange?: (sort: { key: string; direction: "asc" | "desc" }) => void;
  /**
   * Whole-row activation. Keyboard-operable (Tab to the row, Enter or Space),
   * but treat it as a *redundant* convenience rather than the only way in:
   * the accessible pattern is a real `<a>` in the identifying cell, which is
   * what `OpportunityTable` does. A row is not a link, screen readers do not
   * announce it as one, and `role="button"` on a `<tr>` would fix the
   * announcement by removing the row from the table's structure entirely —
   * which is a worse trade than leaving it a row.
   */
  onRowClick?: (row: T) => void;
  loading?: boolean;
  empty?: ReactNode;
  /**
   * What a screen reader says on landing in the scroll region.
   *
   * Defaulted rather than required, so adding the focus stop did not become
   * a breaking change for nine call sites at once — but every table worth
   * naming should name itself, because "Table" is what the fallback says
   * and a page with two tables then has two identical landmarks.
   */
  label?: string;
  className?: string;
}

/**
 * Supabase Auth→Users table: checkbox column, muted uppercase header,
 * 40px rows, hairline dividers, sticky header, horizontal scroll contained
 * inside the component (the page body must never scroll sideways).
 */
/* ── The phone layout ────────────────────────────────────────────────────
   A 640px table on a 343px screen is a table you scroll sideways one column
   at a time and never see a whole row of. Below `sm` the same markup is
   restyled as a stack of cards: the first column is the card's title, the
   rest sit in two columns under it, each with its header as a small label.
   One DOM for both layouts, so selection, row actions, sorting state and
   the tests see exactly one table. */
const PHONE_CARD =
  "max-sm:relative max-sm:rounded-lg max-sm:border max-sm:last:border-b max-sm:border-line-subtle max-sm:bg-surface max-sm:p-card max-sm:shadow-card";
const PHONE_CELL = "max-sm:block max-sm:h-auto max-sm:min-w-0 max-sm:p-0 max-sm:text-left";
const PHONE_TITLE = "max-sm:col-span-2 max-sm:text-body max-sm:font-medium max-sm:text-fg";
const PHONE_LABELLED =
  "max-sm:before:mb-0.5 max-sm:before:block max-sm:before:text-micro max-sm:before:font-semibold max-sm:before:tracking-label max-sm:before:text-fg-muted max-sm:before:uppercase max-sm:before:content-[attr(data-label)]";

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  selectedIds,
  onSelectionChange,
  sort,
  onSortChange,
  onRowClick,
  loading,
  empty,
  label = "Table",
  className,
}: DataTableProps<T>) {
  const selectable = Boolean(selectedIds && onSelectionChange);
  const selected = new Set(selectedIds ?? []);
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(rowKey(r)));

  function toggleAll() {
    if (!onSelectionChange) return;
    onSelectionChange(allSelected ? [] : rows.map(rowKey));
  }

  function toggleRow(id: string) {
    if (!onSelectionChange) return;
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange([...next]);
  }

  function headerClick(col: Column<T>) {
    if (!col.sortable || !onSortChange) return;
    const direction =
      sort?.key === col.key && sort.direction === "desc" ? "asc" : "desc";
    onSortChange({ key: col.key, direction });
  }

  return (
    <div
      /*
       * Focusable, for the reason `ScrollRegion` exists: the table has a
       * 640px minimum and this box scrolls it, so on any viewport narrower
       * than that a keyboard user could not reach the right-hand columns at
       * all. Axe found it on the mobile project and not on desktop, which is
       * the shape of the bug — it only exists where nothing is wide enough.
       *
       * Inlined rather than wrapped in `ScrollRegion`, because this element
       * already carries the border, radius and `min-w-0` the table is drawn
       * inside, and nesting a second box would mean reconciling all three.
       */
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn(
        // min-w-0 is load-bearing: a scroll container defaults to
        // min-width:auto, which lets the 640px table widen its flex/grid
        // parent and scroll the whole page sideways instead of itself.
        "min-w-0 overflow-x-auto rounded-lg border border-line-subtle bg-surface",
        /* Below `sm` each row is a card of its own (see PHONE_* below), so
           the frame steps back and nothing scrolls sideways. */
        "max-sm:overflow-visible max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent",
        "hl-focusable",
        className,
      )}
    >
      <table className="w-full min-w-[640px] border-collapse text-left max-sm:block max-sm:min-w-0">
        {/* On a phone the column names are hidden (each card labels its own
            values) but "Select all" stays, as a slim bar above the cards. */}
        <thead
          className={cn(
            "sticky top-0 z-(--hl-z-sticky) bg-surface",
            selectable ? "max-sm:static max-sm:mb-2 max-sm:block max-sm:bg-transparent" : "max-sm:sr-only",
          )}
        >
          <tr className="border-b border-line-subtle max-sm:flex max-sm:border-0">
            {selectable && (
              <th scope="col" className="w-9 py-2 pr-1 pl-card sm:w-10 max-sm:flex max-sm:w-auto max-sm:items-center max-sm:gap-1 max-sm:p-0">
                {/* The label is the tap target: 32px around the 20px box (the
                    rounded checkbox in tokens.css), pulled back with a
                    negative margin so the row height does not move. A bare
                    box was under WCAG 2.2's 24px floor and hard to hit on a
                    phone. */}
                <label className="-m-1.5 inline-flex size-8 cursor-pointer items-center justify-center align-middle max-sm:m-0 max-sm:h-9 max-sm:w-auto max-sm:gap-2 max-sm:px-1">
                  <input
                    type="checkbox"
                    aria-label="Select all rows"
                    checked={allSelected}
                    onChange={toggleAll}
                  />
                  <span aria-hidden className="text-ui font-normal text-fg-secondary sm:hidden">
                    Select all
                  </span>
                </label>
              </th>
            )}
            {columns.map((col) => {
              const active = sort?.key === col.key;
              return (
                <th
                  key={col.key}
                  scope="col"
                  style={col.width ? { width: col.width } : undefined}
                  aria-sort={
                    active
                      ? sort!.direction === "asc"
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                  className={cn(
                    "px-card py-2 text-micro leading-4 font-semibold tracking-label text-fg-muted uppercase",
                    col.align === "right" && "text-right",
                    col.align === "center" && "text-center",
                    "max-sm:sr-only",
                  )}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => headerClick(col)}
                      /* `uppercase` restated: the reset gives a <button>
                         `text-transform: none`, so a sortable header read in
                         sentence case beside its capitalised neighbours. */
                      className={cn(
                        "hl-focusable inline-flex items-center gap-1 rounded-sm tracking-label uppercase transition-colors duration-(--hl-duration-fast) hover:text-fg-secondary",
                        active && "text-fg-secondary",
                      )}
                    >
                      {col.header}
                      {active &&
                        (sort!.direction === "asc" ? (
                          <ArrowUp className="size-3" strokeWidth={2} />
                        ) : (
                          <ArrowDown className="size-3" strokeWidth={2} />
                        ))}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>

        <tbody className="max-sm:flex max-sm:flex-col max-sm:gap-2">
          {loading &&
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={`sk-${i}`} className={cn("border-b border-line-subtle", PHONE_CARD, "max-sm:block max-sm:space-y-2")}>
                {selectable && <td className="pr-1 pl-card max-sm:hidden" />}
                {columns.map((col) => (
                  <td key={col.key} className="h-10 px-card max-sm:block max-sm:h-4 max-sm:p-0">
                    <span className="block h-3 w-2/3 animate-pulse rounded-sm bg-surface-active" />
                  </td>
                ))}
              </tr>
            ))}

          {!loading && rows.length === 0 && (
            <tr className={cn(PHONE_CARD, "max-sm:block")}>
              <td
                colSpan={columns.length + (selectable ? 1 : 0)}
                className="px-4 py-10 text-center sm:py-14 max-sm:block max-sm:px-0 max-sm:py-6"
              >
                {empty ?? (
                  <span className="text-ui text-fg-muted">No results</span>
                )}
              </td>
            </tr>
          )}

          {!loading &&
            rows.map((row) => {
              const id = rowKey(row);
              const isSelected = selected.has(id);
              return (
                <tr
                  key={id}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                  onKeyDown={
                    onRowClick
                      ? (e) => {
                          // Only the row itself. Without this, Enter on the
                          // selection checkbox — or on a link inside a cell —
                          // bubbles up and fires the row action too, so one
                          // keypress does two things.
                          if (e.target !== e.currentTarget) return;
                          if (e.key !== "Enter" && e.key !== " ") return;
                          // Space scrolls the page by default, which on a long
                          // table moves the thing you just activated off-screen.
                          e.preventDefault();
                          onRowClick(row);
                        }
                      : undefined
                  }
                  className={cn(
                    "border-b border-line-subtle transition-colors duration-(--hl-duration-fast) last:border-b-0",
                    PHONE_CARD,
                    "max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-4 max-sm:gap-y-2.5",
                    isSelected ? "bg-nav-active" : "hover:bg-hover",
                    onRowClick && "hl-focusable-row cursor-pointer",
                  )}
                >
                  {selectable && (
                    <td
                      className="pr-1 pl-card max-sm:absolute max-sm:top-2 max-sm:right-2 max-sm:p-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <label className="-m-1.5 inline-flex size-8 cursor-pointer items-center justify-center align-middle">
                        <input
                          type="checkbox"
                          aria-label={`Select row ${id}`}
                          checked={isSelected}
                          onChange={() => toggleRow(id)}
                          className="hl-focusable size-4 cursor-pointer accent-[var(--hl-brand)]"
                        />
                      </label>
                    </td>
                  )}
                  {columns.map((col, c) => (
                    <td
                      key={col.key}
                      data-label={col.mobileLabel ?? (typeof col.header === "string" ? col.header : undefined)}
                      className={cn(
                        "h-10 px-card text-ui text-fg-secondary",
                        col.align === "right" && "text-right",
                        col.align === "center" && "text-center",
                        PHONE_CELL,
                        c === 0 ? cn(PHONE_TITLE, selectable && "max-sm:pr-9") : PHONE_LABELLED,
                      )}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
        </tbody>
      </table>
    </div>
  );
}
