import { TONE_VAR, type ChartTone } from "./shared";

/**
 * A rate with how sure we are of it: a mark at the rate, a band over the range
 * it could really be, on a track from 0 to `max`. A small group draws a wide
 * band, so it looks as uncertain as it is. The words beside it carry the
 * numbers, so it is hidden from screen readers.
 */
export function RangeBar({ value, range, max = 1, tone = "found" }: { value: number | null; range: readonly [number, number] | null; max?: number; tone?: ChartTone }) {
  const at = (v: number) => `${Math.min(100, (v / max) * 100)}%`;
  return (
    <span aria-hidden className="relative block h-5 w-full min-w-24">
      <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-surface-active" />
      {range && (
        <span
          className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full opacity-30"
          style={{ left: at(range[0]), right: `calc(100% - ${at(range[1])})`, backgroundColor: TONE_VAR[tone] }}
        />
      )}
      {value !== null && (
        <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface" style={{ left: at(value), backgroundColor: TONE_VAR[tone] }} />
      )}
    </span>
  );
}
