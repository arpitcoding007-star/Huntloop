/**
 * What every chart shares: the colour of a measure, how a value is written,
 * and where the grid lines go.
 *
 * A measure keeps its colour on every screen (tokens.css, "Charts"). A chart
 * is given a format by name rather than a function, because most of them are
 * drawn from a Server Component and a function cannot cross that line.
 */

export type ChartTone = "found" | "contacted" | "replied" | "meetings" | "won" | "failed" | "rest";

export const TONE_VAR: Record<ChartTone, string> = {
  found: "var(--hl-chart-1)",
  contacted: "var(--hl-chart-2)",
  replied: "var(--hl-chart-3)",
  meetings: "var(--hl-chart-4)",
  won: "var(--hl-chart-5)",
  failed: "var(--hl-danger)",
  rest: "var(--hl-chart-6)",
};

/** Slots for a split that is not one of the named measures, in fixed order. */
export const SLOTS: readonly ChartTone[] = ["found", "contacted", "replied", "meetings", "won"];

export type ChartFormat = "count" | "money" | "percent";

const COUNT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const MONEY = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** Money is given in cents, a percentage as a share of one. Unknown is a dash, never a zero. */
export function formatValue(value: number | null | undefined, format: ChartFormat = "count"): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "–";
  if (format === "money") return MONEY.format(value / 100);
  if (format === "percent") return `${Math.round(value * 100)}%`;
  return COUNT.format(value);
}

/** Grid lines at round numbers, zero first. Counts never get a line at half a company. */
export function ticksFor(max: number, format: ChartFormat = "count", lines = 4): number[] {
  if (!(max > 0)) return [0, 1];
  const raw = max / lines;
  const power = 10 ** Math.floor(Math.log10(raw));
  let step = ([1, 2, 5, 10].find((m) => m * power >= raw) ?? 10) * power;
  if (format === "count") step = Math.max(1, Math.ceil(step));
  const out = [0];
  while (out[out.length - 1]! < max) out.push(Number((out[out.length - 1]! + step).toPrecision(12)));
  return out;
}

export interface Change {
  text: string;
  direction: "up" | "down" | "flat";
}

/** Under this many before, a percentage exaggerates: one more on two is "+50%". */
export const MIN_FOR_PERCENT = 10;

/**
 * How a figure moved, or null when there is nothing known to compare with.
 * `money` and shares always have enough behind them for a percentage; a count
 * says the numbers instead while they are small.
 */
export function changeOf(now: number | null, before: number | null, format: ChartFormat = "count"): Change | null {
  if (now === null || before === null) return null;
  if (now === before) return before === 0 ? null : { text: "same as before", direction: "flat" };
  const direction = now > before ? "up" : "down";
  if (format === "percent") {
    const points = Math.round((now - before) * 100);
    return points === 0 ? { text: "same as before", direction: "flat" } : { text: `${points > 0 ? "+" : "−"}${Math.abs(points)} ${Math.abs(points) === 1 ? "point" : "points"}`, direction };
  }
  if (before === 0 || (format === "count" && before < MIN_FOR_PERCENT)) {
    return { text: `from ${formatValue(before, format)}`, direction };
  }
  const pct = Math.round(((now - before) / before) * 100);
  return { text: `${pct > 0 ? "+" : "−"}${Math.abs(pct)}%`, direction };
}
