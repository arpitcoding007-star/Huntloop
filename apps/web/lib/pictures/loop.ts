/** The week's six stops, in the order work moves through them. */
export const LOOP_STOPS = ["discovered", "researched", "contacted", "replied", "meetings", "won"] as const;

export type LoopStop = (typeof LOOP_STOPS)[number];
export type LoopCounts = Record<LoopStop, number>;

/** The first stop nothing reached this week, or null when all six were. */
export function nextStop(counts: LoopCounts): LoopStop | null {
  return LOOP_STOPS.find((s) => counts[s] === 0) ?? null;
}
