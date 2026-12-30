"use client";

import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "../../utils/cn";
import { formatValue, ticksFor, TONE_VAR, type ChartFormat, type ChartTone } from "./shared";
import { linePath } from "./Sparkline";

export interface ChartPoint {
  /** Under the axis: "12 Dec". */
  short: string;
  /** In the readout and the table: "Sat 12 Dec", "Week of 7 Dec", "Today so far". */
  long: string;
}

export interface TrendChartProps {
  /** What the line counts, in the reader's words: "Replied". */
  label: string;
  points: readonly ChartPoint[];
  /** Null where nothing is known. It is a gap, not a zero. */
  values: readonly (number | null)[];
  /** The same measure one period earlier, point for point. */
  previous?: readonly (number | null)[];
  previousLabel?: string;
  tone?: ChartTone;
  format?: ChartFormat;
  selected?: number | null;
  /** Makes the points pressable, to open what is behind one. */
  onSelect?: (index: number) => void;
  className?: string;
}

/**
 * One measure over time, with the period before it in grey.
 *
 * The plot stretches to its box and the words are ordinary HTML over it, so it
 * needs no measuring, draws on the server and never blurs. The pointer finds
 * the nearest day from anywhere in the plot. From a keyboard the plot is a
 * slider: arrows move the readout, Enter opens the day. The slider's value text
 * is the readout, so a screen reader hears what a pointer sees.
 */
export function TrendChart({
  label,
  points,
  values,
  previous,
  previousLabel = "The period before",
  tone = "found",
  format = "count",
  selected = null,
  onSelect,
  className,
}: TrendChartProps) {
  const [at, setAt] = useState<number | null>(null);
  const plot = useRef<HTMLDivElement>(null);
  const fade = useId();
  const n = points.length;
  const ticks = ticksFor(Math.max(0, ...values.map((v) => v ?? 0), ...(previous ?? []).map((v) => v ?? 0)), format);
  const top = ticks[ticks.length - 1]!;
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * 100 : 50);
  const y = (v: number) => 100 - (v / top) * 100;
  const color = TONE_VAR[tone];
  const shown = at ?? selected;
  const words = (i: number) =>
    `${points[i]!.long}: ${formatValue(values[i], format)} ${label.toLowerCase()}` +
    (previous ? `, ${formatValue(previous[i], format)} ${previousLabel.toLowerCase()}` : "");

  const nearest = (e: PointerEvent) => {
    const box = plot.current!.getBoundingClientRect();
    return Math.min(n - 1, Math.max(0, Math.round(((e.clientX - box.left) / box.width) * (n - 1))));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const from = at ?? selected ?? n - 1;
    const to = { ArrowLeft: from - 1, ArrowDown: from - 1, ArrowRight: from + 1, ArrowUp: from + 1, Home: 0, End: n - 1 }[e.key];
    if (to !== undefined) {
      e.preventDefault();
      setAt(Math.min(n - 1, Math.max(0, to)));
    } else if ((e.key === "Enter" || e.key === " ") && onSelect) {
      e.preventDefault();
      onSelect(from);
    }
  };

  /* About six dates fit under a phone's plot and ten under a desktop's; the
     rest are in the readout. Counted back from the newest, which matters most. */
  const every = Math.max(1, Math.ceil(n / 6));

  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex gap-2">
        <div aria-hidden className="relative h-56 w-9 shrink-0 @2xl:h-64">
          {ticks.map((t) => (
            <span
              key={t}
              className="hl-tabular absolute right-0 -translate-y-1/2 text-micro leading-none whitespace-nowrap text-fg-muted"
              style={{ top: `${y(t)}%` }}
            >
              {format === "money" && t >= 1000 ? `$${Math.round(t / 100)}` : formatValue(t, format)}
            </span>
          ))}
        </div>
        <div
          ref={plot}
          role="slider"
          tabIndex={0}
          aria-label={`${label} over time${onSelect ? ". Press Enter to open a day" : ""}`}
          aria-valuemin={0}
          aria-valuemax={n - 1}
          aria-valuenow={shown ?? n - 1}
          aria-valuetext={words(shown ?? n - 1)}
          onKeyDown={onKeyDown}
          onFocus={(e) => e.currentTarget.matches(":focus-visible") && setAt(selected ?? n - 1)}
          onBlur={() => setAt(null)}
          onPointerMove={(e) => setAt(nearest(e))}
          onPointerDown={(e) => setAt(nearest(e))}
          onPointerLeave={() => setAt(null)}
          onClick={onSelect ? (e) => onSelect(nearest(e as unknown as PointerEvent)) : undefined}
          className={cn("hl-focusable relative h-56 min-w-0 flex-1 touch-pan-y rounded-xs @2xl:h-64", onSelect && "cursor-pointer")}
        >
          {ticks.map((t) => (
            <span key={t} aria-hidden className="absolute inset-x-0 h-px bg-line-subtle" style={{ top: `${y(t)}%` }} />
          ))}
          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <defs>
              <linearGradient id={fade} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={color} stopOpacity="0.16" />
                <stop offset="1" stopColor={color} stopOpacity="0" />
              </linearGradient>
            </defs>
            {values.every((v) => v !== null) && n > 1 && (
              <path d={`${linePath(values, top)}L100 100L0 100Z`} fill={`url(#${fade})`} />
            )}
            {previous && (
              <path d={linePath(previous, top)} fill="none" stroke="var(--hl-chart-before)" strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            )}
            <path d={linePath(values, top)} fill="none" stroke={color} strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {shown !== null && (
            <>
              <span aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-line-strong" style={{ left: `${x(shown)}%` }} />
              {previous?.[shown] != null && <Dot left={x(shown)} top={y(previous[shown]!)} color="var(--hl-chart-before)" />}
              {values[shown] != null && <Dot left={x(shown)} top={y(values[shown]!)} color={color} />}
            </>
          )}
          {at !== null && (
            <div
              aria-hidden
              className="pointer-events-none absolute top-0 z-(--hl-z-raised) w-max max-w-56 rounded-md bg-panel px-3 py-2 shadow-popover"
              style={x(at) > 50 ? { right: `calc(${100 - x(at)}% + 12px)` } : { left: `calc(${x(at)}% + 12px)` }}
            >
              <p className="text-caption text-fg-secondary">{points[at]!.long}</p>
              <p className="mt-1 flex items-baseline gap-2 text-ui">
                <LineKey color={color} />
                <span className="font-semibold text-fg">{formatValue(values[at], format)}</span>
                <span className="text-caption text-fg-secondary">{label.toLowerCase()}</span>
              </p>
              {previous && (
                <p className="flex items-baseline gap-2 text-ui">
                  <LineKey color="var(--hl-chart-before)" />
                  <span className="font-semibold text-fg">{formatValue(previous[at], format)}</span>
                  <span className="text-caption text-fg-secondary">{previousLabel.toLowerCase()}</span>
                </p>
              )}
            </div>
          )}
        </div>
      </div>
      <div aria-hidden className="relative mt-2 ml-11 h-5">
        {points.map((p, i) =>
          (n - 1 - i) % every === 0 ? (
            <span
              key={i}
              className={cn(
                "absolute text-micro whitespace-nowrap text-fg-muted",
                /* Every other one steps aside on a phone, where six touch. */
                ((n - 1 - i) / every) % 2 === 1 && "@max-lg:hidden",
                i === 0 ? "" : i === n - 1 ? "-translate-x-full" : "-translate-x-1/2",
              )}
              style={{ left: `${x(i)}%` }}
            >
              {p.short}
            </span>
          ) : null,
        )}
      </div>
    </div>
  );
}

function Dot({ left, top, color }: { left: number; top: number; color: string }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface"
      style={{ left: `${left}%`, top: `${top}%`, backgroundColor: color }}
    />
  );
}

/** A short stroke of the line's own colour, for a legend or a readout. */
export function LineKey({ color }: { color: string }) {
  return <span aria-hidden className="h-0.5 w-3.5 shrink-0 self-center rounded-full" style={{ backgroundColor: color }} />;
}
