import { ChevronDown } from "lucide-react";
import { cn } from "../../utils/cn";

export interface ChartTableProps {
  /** Names the table for a screen reader: "Replied, day by day". */
  caption: string;
  head: readonly string[];
  /** The first cell of each row is its heading. */
  rows: readonly (readonly string[])[];
  className?: string;
}

/**
 * Every chart's values, one press away. A chart is for the shape; this is how
 * the numbers are read exactly, without a pointer, or copied.
 */
export function ChartTable({ caption, head, rows, className }: ChartTableProps) {
  return (
    <details className={cn("group/table", className)}>
      <summary className="hl-focusable hl-hit inline-flex cursor-pointer list-none items-center gap-1 rounded-sm text-caption text-fg-muted hover:text-fg [&::-webkit-details-marker]:hidden">
        <ChevronDown aria-hidden className="size-3.5 -rotate-90 transition-transform duration-(--hl-duration-fast) group-open/table:rotate-0" strokeWidth={2} />
        Show the numbers
      </summary>
      {/* Focusable, because it scrolls: a keyboard has no other way to move it. */}
      <div role="region" aria-label={caption} tabIndex={0} className="hl-focusable mt-3 max-h-72 overflow-auto rounded-md bg-well">
        <table className="w-full text-ui">
          <thead className="sticky top-0 bg-well">
            <tr className="text-left text-caption text-fg-muted">
              {head.map((h, i) => (
                <th key={h} scope="col" className={cn("px-3 py-2 font-medium", i > 0 && "text-right")}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]}>
                {r.map((cell, i) =>
                  i === 0 ? (
                    <th key={i} scope="row" className="px-3 py-1.5 text-left font-normal text-fg-secondary">
                      {cell}
                    </th>
                  ) : (
                    <td key={i} className="hl-tabular px-3 py-1.5 text-right text-fg">
                      {cell}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
