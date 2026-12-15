import { elapsedLabel } from "@huntloop/ui";

const DAY_MS = 86_400_000;
/** A shorter axis would put a two-day-old trigger at the far left, as if it were old. */
const MIN_SPAN_DAYS = 14;

/**
 * Where each dated trigger sits between the axis's start (0) and today (100).
 * Linear, and one scale for all of them, so distance always means time. A
 * date in the future sits at today; a date that cannot be read is dropped.
 */
export function timelineOf<T extends { date: string }>(triggers: readonly T[], now: Date) {
  const dated = triggers
    .map((t) => ({ t, days: Math.max(0, (now.getTime() - Date.parse(t.date)) / DAY_MS) }))
    .filter((x) => Number.isFinite(x.days));
  const span = Math.max(MIN_SPAN_DAYS, ...dated.map((x) => x.days));
  return {
    rows: dated.map(({ t, days }) => ({ ...t, at: Math.round((1 - days / span) * 1000) / 10 })),
    startLabel: elapsedLabel(Math.floor(span)),
  };
}
