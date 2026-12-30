/**
 * Days (or weeks) for a chart, and which one a date falls in.
 *
 * Calendar days in UTC, cut to the window's own edges, so the points of a line
 * add up to exactly the figure above it. The last one is usually still going
 * and says so: half a day drawn as a whole one reads as a fall.
 *
 * The period before is laid under this one by moving its dates forward by the
 * distance between the two windows. Both are the same length, so each point
 * compares a stretch with an equal stretch.
 */

export interface ChartBucket {
  from: number;
  to: number;
  /** Under the axis: "12 Dec". */
  short: string;
  /** In the readout and the table. */
  long: string;
}

const DAY = 24 * 3600_000;
/** Past this many days a small team's daily counts are spikes, so weeks are drawn. */
export const DAILY_UP_TO = 45;

const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" });
const SHORT = fmt({ day: "numeric", month: "short" });
const LONG = fmt({ weekday: "short", day: "numeric", month: "short" });

export function bucketsOf(window: { from: Date; to: Date }, now: Date): { buckets: ChartBucket[]; weekly: boolean } {
  const start = Math.floor(window.from.getTime() / DAY) * DAY;
  const end = window.to.getTime();
  const weekly = end - window.from.getTime() > DAILY_UP_TO * DAY;
  const step = weekly ? 7 * DAY : DAY;
  const buckets: ChartBucket[] = [];
  for (let from = start; from < end; from += step) {
    const to = Math.min(from + step, end);
    const going = now.getTime() >= from && now.getTime() < from + step;
    buckets.push({
      from: Math.max(from, window.from.getTime()),
      to,
      short: SHORT.format(from),
      long: weekly ? `Week of ${SHORT.format(from)}${going ? ", so far" : ""}` : going ? "Today so far" : LONG.format(from),
    });
  }
  return { buckets, weekly };
}

/** The bucket a time falls in, or -1 when it is outside the window. */
export function bucketAt(buckets: readonly ChartBucket[], time: number): number {
  return buckets.findIndex((b) => time >= b.from && time < b.to);
}

/** Adds up `weight` per bucket. Dates outside the window are left out. */
export function sumByBucket<T>(buckets: readonly ChartBucket[], rows: readonly T[], at: (row: T) => number, weight: (row: T) => number = () => 1): number[] {
  const out = buckets.map(() => 0);
  for (const row of rows) {
    const i = bucketAt(buckets, at(row));
    if (i >= 0) out[i]! += weight(row);
  }
  return out;
}

export const pointsOf = (buckets: readonly ChartBucket[]) => buckets.map(({ short, long }) => ({ short, long }));
