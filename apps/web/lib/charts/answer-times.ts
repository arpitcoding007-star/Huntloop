/** Answers by weekday and stretch of the day, in the time zone of whoever runs this. */

export const BLOCKS = [
  { label: "Before 9", from: 0, to: 9 },
  { label: "9–12", from: 9, to: 12 },
  { label: "12–15", from: 12, to: 15 },
  { label: "15–18", from: 15, to: 18 },
  { label: "After 18", from: 18, to: 24 },
] as const;

/* Monday first; `getDay` starts on Sunday. */
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const FULL = ["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"] as const;

export function answerTimes(at: readonly string[]) {
  const rows = DAYS.map((day) => ({ day, counts: BLOCKS.map(() => 0) }));
  for (const iso of at) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) continue;
    rows[(d.getDay() + 6) % 7]!.counts[BLOCKS.findIndex((b) => d.getHours() >= b.from && d.getHours() < b.to)]!++;
  }
  const totals = rows.map((r) => r.counts.reduce((a, b) => a + b, 0));
  const best = Math.max(...totals);
  /* Two days level are both named; more than two is no pattern worth a name. */
  const top = FULL.filter((_, i) => totals[i] === best);
  return {
    rows,
    max: Math.max(1, ...rows.flatMap((r) => r.counts)),
    busiest: top.length <= 2 ? top.join(" and ") : "no one day stands out",
  };
}
