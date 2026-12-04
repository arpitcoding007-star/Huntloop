import { cn } from "../utils/cn";

export interface BreakdownItem {
  label: string;
  value: number;
}

export interface BreakdownListProps {
  items: BreakdownItem[];
  /** Formats the right-aligned number; defaults to plain integer. */
  formatValue?: (value: number) => string;
  className?: string;
}

/**
 * Label, right-aligned count, and a bar to scale against the largest item.
 *
 * One colour (design/mobile/AUDIT.md A10). The bars used to cycle the chart
 * ramp, which read as categories that meant something; they did not. The
 * scale is stated under the list, and when every count is the same the list
 * says so, because six full-width bars of 1 look like a result and are not.
 */
export function BreakdownList({ items, formatValue, className }: BreakdownListProps) {
  const max = Math.max(1, ...items.map((i) => i.value));
  const fmt = (v: number) => (formatValue ? formatValue(v) : String(v));
  const allEqual = items.length > 1 && items.every((i) => i.value === items[0]!.value);

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <ul className="flex flex-col gap-3.5">
        {items.map((item) => {
          const pct = Math.max(2, (item.value / max) * 100);
          return (
            <li key={item.label} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-2 text-ui">
                <span className="truncate text-fg-secondary">{item.label}</span>
                <span className="hl-tabular shrink-0 font-medium text-fg">{fmt(item.value)}</span>
              </div>
              <div className="h-[5px] w-full overflow-hidden rounded-full bg-surface-active">
                <div
                  className="h-full rounded-full bg-brand-vivid transition-[width] duration-(--hl-duration-base)"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      {items.length > 1 && (
        <p className="text-caption text-fg-muted">
          {allEqual
            ? `Each has ${fmt(items[0]!.value)} so far. The bars will separate as more arrive.`
            : `Bars to scale: the longest is ${fmt(max)}.`}
        </p>
      )}
    </div>
  );
}
