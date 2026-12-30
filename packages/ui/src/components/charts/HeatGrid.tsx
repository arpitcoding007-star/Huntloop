import type { ReactNode } from "react";
import { cn } from "../../utils/cn";

export interface HeatCell {
  /** 0 to 1 against the darkest cell. Null draws no colour: not known, or too few to say. */
  level: number | null;
  /** What the cell says. The value is always written, so the colour is only a guide. */
  text: ReactNode;
  /** The words behind it, for a pointer and a screen reader. */
  title?: string;
}

/**
 * A table whose cells are tinted by their value, one blue from faint to
 * strong. A real table with real headings: the tint speeds up the scan and is
 * never the only way to read a cell. The strongest tint stays pale enough for
 * the page's own ink, so contrast does not depend on the value.
 */
export function HeatGrid({
  caption,
  corner,
  columns,
  rows,
  className,
}: {
  caption: string;
  corner?: string;
  columns: readonly string[];
  rows: readonly { label: ReactNode; key: string; cells: readonly HeatCell[] }[];
  className?: string;
}) {
  return (
    <div role="region" aria-label={caption} tabIndex={0} className={cn("hl-focusable overflow-x-auto rounded-sm", className)}>
      <table className="w-full border-separate border-spacing-1 text-ui">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="text-caption text-fg-muted">
            <th scope="col" className="pr-3 pb-1 text-left font-medium">
              {corner ?? <span className="sr-only">Group</span>}
            </th>
            {columns.map((c) => (
              <th key={c} scope="col" className="px-1 pb-1 text-center font-medium whitespace-nowrap">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} data-row={r.key}>
              <th scope="row" className="py-1 pr-3 text-left font-normal whitespace-nowrap text-fg-secondary">
                {r.label}
              </th>
              {r.cells.map((c, i) => (
                <td
                  key={i}
                  title={c.title}
                  className={cn("hl-tabular min-w-12 rounded-sm px-2 py-2 text-center", c.level === null ? "bg-well text-fg-muted" : "text-fg")}
                  style={c.level === null ? undefined : { backgroundColor: `color-mix(in srgb, var(--hl-chart-1) ${Math.round(8 + c.level * 44)}%, var(--hl-surface))` }}
                >
                  {c.text}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
