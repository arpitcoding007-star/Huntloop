"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { cn } from "../../utils/cn";
import { Anchor, type LinkComponent } from "../../utils/link";
import { Button } from "../Button";
import { ChartTable } from "./ChartTable";
import { Delta } from "./Delta";
import { changeOf, formatValue, TONE_VAR, type ChartFormat, type ChartTone } from "./shared";
import { Sparkline } from "./Sparkline";
import { LineKey, TrendChart, type ChartPoint } from "./TrendChart";

export interface Metric {
  key: string;
  label: string;
  tone: ChartTone;
  format?: ChartFormat;
  /** The figure for the whole period. Null when it is not known. */
  total: number | null;
  previousTotal?: number | null;
  values: readonly (number | null)[];
  previous?: readonly (number | null)[];
  /** Which way is good, for the colour of the change. */
  good?: "up" | "down" | "neither";
  /** One line under the chart: what is counted, and what is not. */
  note?: string;
  /** What is behind each point, for opening a day. Shorter than the value when there are more. */
  behind?: readonly (readonly { label: string; href?: string; note?: string }[])[];
}

export interface MetricExplorerProps {
  metrics: readonly Metric[];
  points: readonly ChartPoint[];
  /** "day by day", "week by week". */
  grain: string;
  /** "the 30 days before". */
  previousLabel?: string;
  linkComponent?: LinkComponent;
  initial?: string;
}

/**
 * A figure and its line. The figures are the choice; the chosen one is drawn
 * over time against the period before, and a day opens to show who or what is
 * behind it. This is how every dashboard in Huntloop starts, so a reader learns
 * it once.
 */
export function MetricExplorer({ metrics, points, grain, previousLabel = "the period before", linkComponent, initial }: MetricExplorerProps) {
  const [key, setKey] = useState(initial ?? metrics[0]!.key);
  const [open, setOpen] = useState<number | null>(null);
  const m = metrics.find((x) => x.key === key) ?? metrics[0]!;
  const Link = linkComponent ?? Anchor;
  const empty = m.values.every((v) => !v) && (m.previous ?? []).every((v) => !v);
  const behind = open === null ? null : (m.behind?.[open] ?? []);
  const more = open === null ? 0 : Math.max(0, (m.values[open] ?? 0) - (behind?.length ?? 0));

  return (
    <div className="@container min-w-0">
      <div role="group" aria-label="Choose a figure to draw" className="grid grid-cols-2 gap-2 @2xl:auto-cols-fr @2xl:grid-flow-col @2xl:grid-cols-none">
        {metrics.map((x) => {
          const on = x.key === m.key;
          return (
            <button
              key={x.key}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setKey(x.key);
                setOpen(null);
              }}
              className={cn(
                "hl-press hl-focusable flex min-w-0 flex-col rounded-md px-3 py-3 text-left transition-colors duration-(--hl-duration-fast)",
                "@max-2xl:last:odd:col-span-2",
                on ? "bg-well" : "hover:bg-hover",
              )}
            >
              <span className={cn("flex items-center gap-2 text-ui", on ? "font-medium text-fg" : "text-fg-secondary")}>
                <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: TONE_VAR[x.tone] }} />
                <span className="truncate">{x.label}</span>
              </span>
              <span className="mt-1 flex flex-wrap items-baseline gap-x-2">
                <span className="text-metric leading-10 font-medium tracking-[-0.03em] text-fg">{formatValue(x.total, x.format)}</span>
                <Delta change={changeOf(x.total, x.previousTotal ?? null, x.format)} good={x.good} against={previousLabel} />
              </span>
              <Sparkline values={x.values} tone={x.tone} className="mt-2 @max-2xl:hidden" />
            </button>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-ui font-semibold text-fg">
          {m.label}, {grain}
        </h3>
        <p className="flex flex-wrap items-center gap-x-4 text-caption text-fg-secondary">
          <span className="inline-flex items-center gap-2">
            <LineKey color={TONE_VAR[m.tone]} /> This period
          </span>
          {m.previous && (
            <span className="inline-flex items-center gap-2">
              <LineKey color="var(--hl-chart-before)" /> {previousLabel.charAt(0).toUpperCase() + previousLabel.slice(1)}
            </span>
          )}
        </p>
      </div>
      {empty ? (
        <p className="mt-3 rounded-md bg-well px-4 py-10 text-center text-ui text-fg-secondary">
          Nothing was recorded here in this period, so there is no line to draw yet.
        </p>
      ) : (
        <TrendChart
          className="mt-4"
          label={m.label}
          points={points}
          values={m.values}
          previous={m.previous}
          previousLabel={previousLabel}
          tone={m.tone}
          format={m.format}
          selected={open}
          onSelect={m.behind ? (i) => setOpen(i === open ? null : i) : undefined}
        />
      )}

      {open !== null && behind && (
        <section aria-live="polite" className="mt-4 rounded-md bg-well p-compact">
          <div className="flex items-center justify-between gap-3">
            <h4 className="text-ui font-semibold text-fg">
              {points[open]!.long} · {formatValue(m.values[open], m.format)} {m.label.toLowerCase()}
            </h4>
            <Button size="sm" variant="ghost" icon={X} aria-label="Close this day" onClick={() => setOpen(null)} />
          </div>
          {behind.length === 0 ? (
            <p className="mt-1 text-ui text-fg-secondary">Nothing was recorded on this {grain.startsWith("week") ? "week" : "day"}.</p>
          ) : (
            <ul className="mt-2 grid gap-x-6 gap-y-1 @xl:grid-cols-2 @4xl:grid-cols-3">
              {behind.map((b, i) => (
                <li key={i} className="flex min-w-0 items-baseline justify-between gap-3 py-1 text-ui">
                  {b.href ? (
                    <Link href={b.href} className="hl-focusable hl-hit truncate rounded-sm font-medium text-brand-text hover:underline">
                      {b.label}
                    </Link>
                  ) : (
                    <span className="truncate font-medium text-fg">{b.label}</span>
                  )}
                  {b.note && <span className="shrink-0 text-caption text-fg-secondary">{b.note}</span>}
                </li>
              ))}
              {more > 0 && <li className="py-1 text-ui text-fg-secondary">and {formatValue(more)} more</li>}
            </ul>
          )}
        </section>
      )}

      <div className="mt-4 flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <p className="max-w-[70ch] text-caption text-fg-muted">
          {m.note}
          {m.behind && !empty && `${m.note ? " " : ""}Choose a point to see who is behind it.`}
        </p>
        {!empty && (
          <ChartTable
            className="open:w-full"
            caption={`${m.label}, ${grain}`}
            head={["When", m.label, ...(m.previous ? [previousLabel.charAt(0).toUpperCase() + previousLabel.slice(1)] : [])]}
            rows={points.map((p, i) => [p.long, formatValue(m.values[i], m.format), ...(m.previous ? [formatValue(m.previous[i], m.format)] : [])])}
          />
        )}
      </div>
    </div>
  );
}
