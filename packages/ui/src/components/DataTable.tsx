"use client";

import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react";
import { cn } from "../utils/cn";
import { ROW_ACTION_TONE, useRowGestures, type RowAction } from "./RowGestures";
import { Sheet, SheetRow } from "./Sheet";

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
  /**
   * Every row opens something: the link in a cell marked `data-row-link`
   * stretches over the whole row, the row ends in a chevron, and the other
   * controls in it stay on top and keep working (design/interaction-and-
   * depth/SPEC.md §2: a row that opens something says so).
   */
  linkedRows?: boolean;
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
  /**
   * What a row can do, for the phone's gestures (design/mobile/PLAN.md §12):
   * a long press opens these in a sheet, and an action marked `swipe` also
   * commits on a left or right swipe. Each must exist as a visible control
   * too; these are shortcuts.
   */
  rowActions?: (row: T) => RowAction[];
  /** The long-press sheet's title for a row (its name). */
  rowTitle?: (row: T) => string;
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
   restyled as a stack of rows set apart by spacing (design/mobile/PLAN.md §6:
   no boxes on a phone): the first column is the row's title, the rest sit
   in two columns under it, each with its header as a small label.
   One DOM for both layouts, so selection, row actions, sorting state and
   the tests see exactly one table. */
const PHONE_CARD =
  "@max-2xl:relative @max-2xl:-mx-2 @max-2xl:rounded-sm @max-2xl:px-2 @max-2xl:py-3.5";
/* A row that opens something: its marked link covers the row, everything
   else interactive sits above that cover. */
const LINKED_ROW =
  "group/row relative cursor-pointer [&_[data-row-link]]:after:absolute [&_[data-row-link]]:after:inset-0 [&_[data-row-link]]:after:content-[''] [&_:is(a,button,input,label,select,summary):not([data-row-link])]:relative [&_:is(a,button,input,label,select,summary):not([data-row-link])]:z-(--hl-z-raised)";
const PHONE_CELL = "@max-2xl:block @max-2xl:h-auto @max-2xl:min-w-0 @max-2xl:p-0 @max-2xl:text-left";
const PHONE_TITLE = "@max-2xl:col-span-2 @max-2xl:text-body @max-2xl:font-medium @max-2xl:text-fg";
const PHONE_LABELLED =
  "@max-2xl:before:mb-0.5 @max-2xl:before:block @max-2xl:before:text-micro @max-2xl:before:font-semibold @max-2xl:before:tracking-label @max-2xl:before:text-fg-muted @max-2xl:before:uppercase @max-2xl:before:content-[attr(data-label)]";

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  selectedIds,
  onSelectionChange,
  sort,
  onSortChange,
  onRowClick,
  linkedRows = false,
  loading,
  empty,
  label = "Table",
  rowActions,
  rowTitle,
  className,
}: DataTableProps<T>) {
  const [menu, setMenu] = useState<{ title: string; actions: RowAction[] } | null>(null);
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
        /* It scrolls sideways only; the page scrolls down. Without this the
           checkboxes' and chips' invisible tap areas (`hl-hit`), a few px
           past the last row, made a one-row table scroll and grow a bar. */
        "overflow-y-hidden",
        /* Below `sm` each row is a card of its own (see PHONE_* below), so
           the frame steps back and nothing scrolls sideways. */
        "@max-2xl:overflow-visible @max-2xl:rounded-none @max-2xl:border-0 @max-2xl:bg-transparent",
        "hl-focusable",
        className,
      )}
    >
      <table className="w-full min-w-[640px] border-collapse text-left @max-2xl:block @max-2xl:min-w-0">
        {/* On a phone the column names are hidden (each card labels its own
            values) but "Select all" stays, as a slim bar above the cards. */}
        <thead
          className={cn(
            "sticky top-0 z-(--hl-z-sticky) bg-surface",
            selectable ? "@max-2xl:static @max-2xl:mb-2 @max-2xl:block @max-2xl:bg-transparent" : "@max-2xl:sr-only",
          )}
        >
          <tr className="border-b border-line-subtle @max-2xl:flex @max-2xl:border-0">
            {selectable && (
              <th scope="col" className="w-9 py-3 pr-1 pl-card @2xl:w-10 @max-2xl:flex @max-2xl:w-auto @max-2xl:items-center @max-2xl:gap-1 @max-2xl:p-0">
                {/* The label is the tap target: 32px around the 20px box (the
                    rounded checkbox in tokens.css), pulled back with a
                    negative margin so the row height does not move. A bare
                    box was under WCAG 2.2's 24px floor and hard to hit on a
                    phone. */}
                <label className="hl-hit -m-1.5 inline-flex size-8 cursor-pointer items-center justify-center align-middle @max-2xl:m-0 @max-2xl:h-9 @max-2xl:w-auto @max-2xl:gap-2 @max-2xl:px-0">
                  <input
                    type="checkbox"
                    aria-label="Select all rows"
                    className="relative z-(--hl-z-raised)"
                    checked={allSelected}
                    onChange={toggleAll}
                  />
                  <span aria-hidden className="text-ui font-normal text-fg-secondary @2xl:hidden">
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
                    "px-card py-3 text-micro leading-4 font-semibold tracking-label text-fg-muted uppercase",
                    col.align === "right" && "text-right",
                    col.align === "center" && "text-center",
                    "@max-2xl:sr-only",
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
            {linkedRows && <th aria-hidden className="w-10 @max-2xl:hidden" />}
          </tr>
        </thead>

        <tbody className="@max-2xl:flex @max-2xl:flex-col @max-2xl:gap-1">
          {loading &&
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={`sk-${i}`} className={cn(PHONE_CARD, "@max-2xl:block @max-2xl:space-y-2")}>
                {selectable && <td className="pr-1 pl-card @max-2xl:hidden" />}
                {columns.map((col) => (
                  <td key={col.key} className="h-10 px-card @max-2xl:block @max-2xl:h-4 @max-2xl:p-0">
                    <span className="hl-skeleton block h-3 w-2/3 rounded-sm" />
                  </td>
                ))}
              </tr>
            ))}

          {!loading && rows.length === 0 && (
            <tr className={cn(PHONE_CARD, "@max-2xl:block")}>
              <td
                colSpan={columns.length + (selectable ? 1 : 0) + (linkedRows ? 1 : 0)}
                className="px-4 py-10 text-center @2xl:py-14 @max-2xl:block @max-2xl:px-0 @max-2xl:py-6"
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
                <GestureRow
                  key={id}
                  actions={rowActions?.(row) ?? []}
                  onMenu={rowActions ? () => setMenu({ title: rowTitle?.(row) ?? id, actions: rowActions(row) }) : undefined}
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
                    "transition-colors duration-(--hl-duration-fast)",
                    PHONE_CARD,
                    "@max-2xl:grid @max-2xl:grid-cols-2 @max-2xl:gap-x-4 @max-2xl:gap-y-2.5",
                    isSelected ? "bg-nav-active" : "hover:bg-hover",
                    onRowClick && "hl-focusable-row cursor-pointer",
                    linkedRows && LINKED_ROW,
                  )}
                >
                  {selectable && (
                    <td
                      className="pr-1 pl-card @max-2xl:absolute @max-2xl:top-2 @max-2xl:right-2 @max-2xl:p-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <label className="hl-hit -m-1.5 inline-flex size-8 cursor-pointer items-center justify-center align-middle">
                        <input
                          type="checkbox"
                          aria-label={`Select row ${id}`}
                          checked={isSelected}
                          onChange={() => toggleRow(id)}
                          className="hl-focusable relative z-(--hl-z-raised) size-4 cursor-pointer accent-[var(--hl-brand-vivid)]"
                        />
                      </label>
                    </td>
                  )}
                  {columns.map((col, c) => (
                    <td
                      key={col.key}
                      data-label={col.mobileLabel ?? (typeof col.header === "string" ? col.header : undefined)}
                      className={cn(
                        /* 14px above and below the cell's content: a 40px row
                           around a 40px avatar tile had none (owner, 19 Dec
                           2026: "so much less padding from the elements"). */
                        "h-10 px-card py-3.5 text-ui text-fg-secondary",
                        col.align === "right" && "text-right",
                        col.align === "center" && "text-center",
                        PHONE_CELL,
                        c === 0 ? cn(PHONE_TITLE, selectable && "@max-2xl:pr-9") : PHONE_LABELLED,
                      )}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                  {linkedRows && (
                    <td aria-hidden className="w-10 pr-card text-fg-muted @max-2xl:absolute @max-2xl:right-2 @max-2xl:bottom-3.5 @max-2xl:p-0">
                      <ChevronRight className="ml-auto size-4 transition-transform duration-(--hl-duration-fast) group-hover/row:translate-x-0.5 group-hover/row:text-fg motion-reduce:transition-none" strokeWidth={1.75} />
                    </td>
                  )}
                </GestureRow>
              );
            })}
        </tbody>
      </table>
      {rowActions && (
        <Sheet open={menu !== null} onClose={() => setMenu(null)} title={menu?.title ?? ""}>
          {menu?.actions.map((action) => (
            <SheetRow
              key={action.label}
              icon={action.icon}
              label={action.label}
              note={action.disabledReason}
              tone={action.tone === "danger" ? "danger" : "default"}
              disabled={Boolean(action.disabledReason)}
              onClick={() => {
                setMenu(null);
                action.onSelect();
              }}
            />
          ))}
        </Sheet>
      )}
    </div>
  );
}

/**
 * A body row that can be long-pressed and swiped on a phone. The cells follow
 * the finger through `--hl-swipe`; the rail behind them (phone layout only)
 * shows the action on the uncovered strip and fills in once release commits.
 */
function GestureRow({
  actions,
  onMenu,
  className,
  children,
  ...rest
}: React.ComponentProps<"tr"> & { actions: RowAction[]; onMenu?: () => void }) {
  const { handlers, side, armed, shown } = useRowGestures({ actions, onMenu, enabled: Boolean(onMenu) });
  return (
    <tr
      {...rest}
      {...handlers}
      className={cn(
        className,
        onMenu &&
          "@max-2xl:isolate @max-2xl:touch-pan-y @max-2xl:[-webkit-touch-callout:none] [&>td:not([data-rail])]:translate-x-(--hl-swipe,0px) [&>td:not([data-rail])]:[transition:var(--hl-swipe-ease,none)]",
      )}
    >
      {children}
      {onMenu && (
        <td
          aria-hidden
          data-rail=""
          className={cn(
            "pointer-events-none absolute inset-0 -z-10 hidden items-center px-5 text-ui font-medium transition-colors duration-(--hl-duration-fast) @max-2xl:flex",
            side === "left" ? "justify-end [clip-path:inset(0_0_0_calc(100%+var(--hl-swipe,0px)))]" : "justify-start [clip-path:inset(0_calc(100%-var(--hl-swipe,0px))_0_0)]",
            shown && armed ? ROW_ACTION_TONE[shown.tone ?? "brand"] : "bg-well text-fg-muted",
            !side && "invisible",
          )}
        >
          {shown && (
            <span className="flex items-center gap-2">
              <shown.icon className="size-4" strokeWidth={1.75} />
              {shown.label}
            </span>
          )}
        </td>
      )}
    </tr>
  );
}
