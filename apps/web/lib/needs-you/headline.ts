import type { RankedItem } from "./rank";

/**
 * A queue item as one sentence, for Today's first card. It says who and what
 * state things are in, from the item's own kind; the reason under it
 * (`why`) carries the facts.
 */
export function headlineFor(item: Pick<RankedItem, "kind" | "title" | "classification">): string {
  switch (item.kind) {
    case "reply":
      return item.classification === "wrong_person" ? `${item.title} says it’s someone else.` : `${item.title} is waiting for you.`;
    case "approval":
      return `A draft for ${item.title} is ready.`;
    case "next-step":
      return `${item.title} is next on your list.`;
    case "quiet":
      return `${item.title} has gone quiet.`;
    case "fresh-reason":
      return `There’s a new reason to call ${item.title}.`;
    case "late-stage":
      return `${item.title} has no next step.`;
    case "hot-untouched":
      return `${item.title} is worth a first message.`;
    case "demand-shipped":
      return `${item.title} asked for this. It’s shipped.`;
    case "meeting-review":
      return `How did it go with ${item.title}?`;
    case "exchange-intro":
      return `${item.title} would like an introduction.`;
    case "exchange-message":
      return `${item.title} wrote to you.`;
    default:
      return item.title;
  }
}

/** "Today", "1 day ago", "13 days ago": whole days, in UTC like the queue's own ages. Null when the item has no date. */
export function sinceFor(at: string | null | undefined, now: Date): string | null {
  const t = at ? Date.parse(at) : NaN;
  if (!Number.isFinite(t) || t > now.getTime()) return null;
  const days = Math.floor((now.getTime() - t) / 86_400_000);
  return days === 0 ? "Today" : days === 1 ? "1 day ago" : `${days} days ago`;
}
