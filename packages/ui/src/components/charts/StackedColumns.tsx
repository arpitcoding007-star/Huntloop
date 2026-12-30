"use client";

import { useState } from "react";
import { cn } from "../../utils/cn";
import { ChartTable } from "./ChartTable";
import { formatValue, ticksFor, TONE_VAR, type ChartFormat, type ChartTone } from "./shared";
import type { ChartPoint } from "./TrendChart";

export interface StackSeries {
  key: string;
  label: string;
  tone: ChartTone;
  values: readonly number[];
}

/**
 * A whole split into the same few parts, day by day. The parts share one
 * scale and touch with a 2px gap; each column is a focus stop, so the split of
 * a day is read from a keyboard too.
 */
export function StackedColumns({
  caption,
  points,
  series,
  format = "count",
  className,
}: {
  caption: string;
  points: readonly ChartPoint[];
  series: readonly StackSeries[];
  format?: ChartFormat;
  className?: string;
}) {
  const [at, setAt] = useState<number | null>(null);
  const totals = points.map((_, i) => series.reduce((s, x) => s + x.values[i]!, 0));
  const ticks = ticksFor(Math.max(0, ...totals), format, 3);
  const top = ticks[ticks.length - 1]!;
  const n = points.length;
  const every = Math.max(1, Math.ceil(n / 6));
  return (
    <div className={cn("@container min-w-0", className)}>
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        {series.map((s) => (
          <li key={s.key} className="inline-flex items-center gap-2 text-ui text-fg-secondary">
            <span aria-hidden className="size-2.5 rounded-xs" style={{ backgroundColor: TONE_VAR[s.tone] }} />
            {s.label}
            <span className="hl-tabular font-semibold text-fg">{formatValue(s.values.reduce((a, b) => a + b, 0), format)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex gap-2">
        <div aria-hidden className="relative h-44 w-9 shrink-0">
          {ticks.map((t) => (
            <span key={t} className="hl-tabular absolute right-0 -translate-y-1/2 text-micro leading-none text-fg-muted" style={{ top: `${100 - (t / top) * 100}%` }}>
              {formatValue(t, format)}
            </span>
          ))}
        </div>
        <div className="relative h-44 min-w-0 flex-1" onPointerLeave={() => setAt(null)}>
          {ticks.map((t) => (
            <span key={t} aria-hidden className="absolute inset-x-0 h-px bg-line-subtle" style={{ top: `${100 - (t / top) * 100}%` }} />
          ))}
          <ul aria-label={caption} className="absolute inset-0 flex">
            {points.map((p, i) => (
              <li key={i} className="flex h-full min-w-0 flex-1 justify-center">
                <button
                  type="button"
                  aria-label={`${p.long}: ${series.map((s) => `${formatValue(s.values[i], format)} ${s.label.toLowerCase()}`).join(", ")}`}
                  onPointerEnter={() => setAt(i)}
                  onFocus={() => setAt(i)}
                  onBlur={() => setAt(null)}
                  className={cn("hl-focusable flex h-full w-full cursor-default flex-col-reverse items-center gap-0.5 rounded-xs", at === i && "bg-hover")}
                >
                  {series.map((s) =>
                    s.values[i]! > 0 ? (
                      <span
                        key={s.key}
                        aria-hidden
                        className="w-[62%] max-w-6 rounded-xs"
                        style={{ height: `calc(${(s.values[i]! / top) * 100}% - 2px)`, minHeight: 2, backgroundColor: TONE_VAR[s.tone] }}
                      />
                    ) : null,
                  )}
                </button>
              </li>
            ))}
          </ul>
          {at !== null && (
            <div
              aria-hidden
              className="pointer-events-none absolute top-0 z-(--hl-z-raised) w-max rounded-md bg-panel px-3 py-2 shadow-popover"
              style={at > n / 2 ? { right: `calc(${100 - (at / n) * 100}% + 8px)` } : { left: `calc(${((at + 1) / n) * 100}% + 8px)` }}
            >
              <p className="text-caption text-fg-secondary">{points[at]!.long}</p>
              {series.map((s) => (
                <p key={s.key} className="flex items-baseline gap-2 text-ui">
                  <span className="h-2.5 w-1 shrink-0 self-center rounded-full" style={{ backgroundColor: TONE_VAR[s.tone] }} />
                  <span className="font-semibold text-fg">{formatValue(s.values[at], format)}</span>
                  <span className="text-caption text-fg-secondary">{s.label.toLowerCase()}</span>
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
      <div aria-hidden className="mt-2 ml-11 flex h-5">
        {points.map((p, i) => (
          <span key={i} className="relative min-w-0 flex-1">
            {(n - 1 - i) % every === 0 && (
              <span className={cn("absolute text-micro whitespace-nowrap text-fg-muted", ((n - 1 - i) / every) % 2 === 1 && "@max-lg:hidden", i === 0 ? "left-0" : i === n - 1 ? "right-0" : "left-1/2 -translate-x-1/2")}>{p.short}</span>
            )}
          </span>
        ))}
      </div>
      <ChartTable
        className="mt-3"
        caption={caption}
        head={["When", ...series.map((s) => s.label)]}
        rows={points.map((p, i) => [p.long, ...series.map((s) => formatValue(s.values[i], format))])}
      />
    </div>
  );
}
