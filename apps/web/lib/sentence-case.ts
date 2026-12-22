/**
 * A stored value as a person reads it: `meeting_requested` → "Meeting
 * requested". Menus and badges used to show the database's own spelling.
 *
 * For values whose name needs more than this, map them by hand, as
 * `statusLabel` in `lib/data/opportunity-map.ts` does.
 */
export function sentenceCase(value: string): string {
  const words = value.replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
