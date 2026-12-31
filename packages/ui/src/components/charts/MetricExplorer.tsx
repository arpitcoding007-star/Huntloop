"use client";

import { useId, useState } from "react";
import { X } from "lucide-react";
import { Anchor, type LinkComponent } from "../../utils/link";
import { formatValue, ticksFor, type ChartFormat } from "./shared";
import type { ChartPoint } from "./TrendChart";

export interface Metric {
  key: string;
  label: string;
  format?: ChartFormat;
  /** How the figure is said over the chart: `["company found", "companies found"]`, or `["spent on AI"]` for money. */
  noun: readonly [string] | readonly [string, string];
  /** The figure for the whole period. Null when it is not known. */
  total: number | null;
  /** Null when there is no known period to compare with. */
  previousTotal?: number | null;
  values: readonly (number | null)[];
  previous?: readonly (number | null)[];
  /** One line under the chart: what is counted, and what is not. */
  note?: string;
  /** What is behind each point. Shorter than the value when there are more. */
  behind?: readonly (readonly { label: string; href?: string; note?: string }[])[];
}

export interface MetricExplorerProps {
  metrics: readonly Metric[];
  points: readonly ChartPoint[];
  /** "day by day", "week by week". */
  grain: string;
  /** "30 days": how the period is said. */
  period: string;
  /** Said instead of a comparison when there is nothing earlier to compare with. */
  noEarlier?: string;
  linkComponent?: LinkComponent;
  initial?: string;
}

/**
 * The figures of a period and the days behind them (design/calm/mock/2).
 *
 * The figures are the choice. The chosen one is said as a sentence, drawn as
 * a bar a day beside the same day of the period before, and sliding along the
 * chart reads each day out: the sentence changes, the other days fade. It is
 * one range input under the pointer, so a keyboard and a screen reader read
 * the days the same way a finger does.
 */
export function MetricExplorer({ metrics, points, grain, period, noEarlier, linkComponent, initial }: MetricExplorerProps) {
  const [key, setKey] = useState(initial ?? metrics[0]!.key);
  const [compare, setCompare] = useState(true);
  const [open, setOpen] = useState<number | null>(null);
  const id = useId();
  const m = metrics.find((x) => x.key === key) ?? metrics[0]!;
  const Link = linkComponent ?? Anchor;
  const canCompare = m.previousTotal !== null && m.previousTotal !== undefined;
  const before = canCompare && compare ? m.previous : undefined;
  const empty = m.values.every((v) => !v) && (m.previous ?? []).every((v) => !v);
  const say = (n: number | null | undefined) => `${formatValue(n, m.format)} ${m.format === undefined || m.format === "count" ? (n === 1 ? m.noun[0] : (m.noun[1] ?? m.noun[0])) : m.noun[0]}`;

  const behind = open === null ? [] : (m.behind?.[open] ?? []);
  const more = open === null ? 0 : Math.max(0, (m.values[open] ?? 0) - behind.length);
  const sentence = `${say(open === null ? m.total : m.values[open])}.`;
  const under = open !== null ? points[open]!.long : !canCompare ? (noEarlier ?? "There is nothing earlier to compare with yet.") : difference(m, period);

  /* Three lines: none, half, the top. A count's top is a multiple of four, so the half is a whole company. */
  const most = Math.max(...[...m.values, ...(m.previous ?? [])].map((v) => v ?? 0));
  const round = m.format === "money" || m.format === "percent" ? ticksFor(Math.max(m.format === "percent" ? 0.1 : 1, most), m.format, 2) : [];
  const top = round.at(-1) ?? Math.max(4, Math.ceil(most / 4) * 4);
  const ticks = round.length ? round : [0, top / 2, top];
  const height = (v: number | null | undefined) => `${((v ?? 0) / top) * 100}%`;
  const axis = [...new Set([0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * (points.length - 1))))];

  return (
    <div className="min-w-0">
      <div role="group" aria-label="Choose a figure to draw" className="c-kps" style={{ gridTemplateColumns: `repeat(${metrics.length}, minmax(0, 1fr))` }}>
        {metrics.map((x) => (
          <button
            key={x.key}
            type="button"
            aria-pressed={x.key === m.key}
            onClick={() => {
              setKey(x.key);
              setOpen(null);
            }}
            className="c-kp hl-focusable"
          >
            <span className="c-sm font-semibold">{x.label}</span>
            <span className="c-mid mt-1 mb-0.5">{formatValue(x.total, x.format)}</span>
            <span className="c-sm c-sec">{change(x, period)}</span>
          </button>
        ))}
      </div>

      <div className="mt-[26px] flex items-start gap-5">
        <div className="min-w-0 flex-1">
          <h2 className="c-t2">{sentence}</h2>
          <p className="c-body c-sec mt-1" aria-live="polite">
            {under}
          </p>
        </div>
        {m.previous && (
          <label className="c-sm flex min-h-11 items-center gap-2.5 max-md:hidden" style={canCompare ? undefined : { opacity: 0.4 }}>
            Compare
            <input type="checkbox" role="switch" checked={compare && canCompare} disabled={!canCompare} onChange={(e) => setCompare(e.target.checked)} />
          </label>
        )}
      </div>

      {empty ? (
        <p className="c-body c-sec mt-4 grid h-[210px] place-items-center rounded-callout bg-well px-6 text-center">Nothing was recorded in this period.</p>
      ) : (
        <>
          <div className="c-plot">
            {ticks.map((t) => (
              <div key={t} aria-hidden className="c-gd" style={{ bottom: `${(t / top) * 100}%` }}>
                <span className="hl-tabular">{formatValue(t, m.format)}</span>
              </div>
            ))}
            <div aria-hidden className="c-cols">
              {points.map((p, i) => (
                <span key={p.long} style={{ opacity: open === null || open === i ? 1 : 0.35 }}>
                  {before && <i data-before="" style={{ height: height(before[i]) }} />}
                  <i style={{ height: height(m.values[i]) }} />
                </span>
              ))}
            </div>
            <input
              type="range"
              min={0}
              max={points.length - 1}
              value={open ?? points.length - 1}
              onChange={(e) => setOpen(Number(e.target.value))}
              /* The last day is where the slider rests, so moving to it is not a change. */
              onPointerDown={() => open === null && setOpen(points.length - 1)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setOpen(null);
                else if (e.key === "Enter") setOpen(open === null ? points.length - 1 : null);
              }}
              aria-label={`Choose a ${grain.startsWith("week") ? "week" : "day"} to see its figure`}
              aria-valuetext={open === null ? `${say(m.total)} in all` : `${points[open]!.long}: ${say(m.values[open])}`}
              aria-describedby={`${id}-behind`}
            />
          </div>
          <div aria-hidden className="c-ax">
            {axis.map((i) => (
              <span key={i}>{points[i]!.short}</span>
            ))}
          </div>
        </>
      )}

      {/* Who is behind the chosen day. Nothing here until one is chosen. */}
      <div id={`${id}-behind`}>
        {open !== null && m.behind && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {behind.map((b, i) =>
              b.href ? (
                <Link key={i} href={b.href} className="c-chip hl-focusable">
                  {b.label}
                  {b.note && <span className="c-sec font-normal">{b.note}</span>}
                </Link>
              ) : (
                <span key={i} className="c-chip">
                  {b.label}
                  {b.note && <span className="c-sec font-normal">{b.note}</span>}
                </span>
              ),
            )}
            {more > 0 && <span className="c-sm c-sec px-1">and {formatValue(more)} more</span>}
          </div>
        )}
        {open !== null && (
          <button type="button" onClick={() => setOpen(null)} className="hl-focusable mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-control text-ui font-semibold text-brand-text">
            <X aria-hidden className="size-4" strokeWidth={2.2} />
            Show the whole period
          </button>
        )}
      </div>

      {m.note && <p className="c-xs c-sec mt-4 max-w-[70ch]">{m.note}</p>}
      {/* The same figures as a table, for a screen reader. Sighted readers
          slide along the chart, or export them. */}
      <table className="sr-only">
        <caption>{`${m.label}, ${grain}`}</caption>
        <thead>
          <tr>
            {["When", m.label, ...(canCompare && m.previous ? ["The period before"] : [])].map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {points.map((p, i) => (
            <tr key={p.long}>
              <th scope="row">{p.long}</th>
              <td>{formatValue(m.values[i], m.format)}</td>
              {canCompare && m.previous && <td>{formatValue(m.previous[i], m.format)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Under a figure: "Up from 5". Never a percentage, and never a change without something to compare with. */
function change(m: Metric, period: string): string {
  const { total, previousTotal: was } = m;
  if (total === null || was === null || was === undefined) return `in ${period}`;
  const [a, b] = [formatValue(total, m.format), formatValue(was, m.format)];
  return a === b ? "Same as before" : `${total > was ? "Up" : "Down"} from ${b}`;
}

/** The same, as a sentence under the headline. */
function difference(m: Metric, period: string): string {
  if (m.total === null) return "Not known for this period.";
  const d = m.total - m.previousTotal!;
  if (formatValue(m.total, m.format) === formatValue(m.previousTotal, m.format)) return `The same as the ${period} before.`;
  if (m.format === "percent") return `${d > 0 ? "Up" : "Down"} from ${formatValue(m.previousTotal, m.format)} in the ${period} before.`;
  return `${formatValue(Math.abs(d), m.format)} ${d > 0 ? "more" : m.format === "money" ? "less" : "fewer"} than the ${period} before.`;
}
