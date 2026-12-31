import type { WorkRow } from "../../app/(app)/[org]/_work/types";
import type { Draft, Thread } from "../data/inbox";
import type { NeedsYouItem } from "../data/needs-you";
import { sentenceCase } from "../sentence-case";

/** "Today", "13d": the age at the end of a row. */
export function ageFor(at: string | null | undefined, now: Date): string | null {
  const t = at ? Date.parse(at) : NaN;
  if (!Number.isFinite(t) || t > now.getTime()) return null;
  const days = Math.floor((now.getTime() - t) / 86_400_000);
  return days === 0 ? "Today" : `${days}d`;
}

/**
 * Needs you as rows, in the queue's own order. A reply and a draft open as
 * the message itself; if the message could not be found (it was sent or
 * removed a moment ago) the item still stands, as a link to where it was.
 */
export function rowsFromQueue(items: readonly NeedsYouItem[], drafts: readonly Draft[], threads: readonly Thread[], now: Date): WorkRow[] {
  const draftOf = new Map(drafts.map((d) => [d.id, d]));
  const threadOf = new Map(threads.map((t) => [t.id, t]));
  /* A reply and a draft can be about one conversation. Each stays a row of its own. */
  const taken = new Set<string>();
  return items.map((item): WorkRow => {
    const anchor = item.href.split("#")[1] ?? "";
    const draft = anchor.startsWith("draft-") ? draftOf.get(anchor.slice(6)) : undefined;
    const thread = anchor.startsWith("thread-") ? threadOf.get(anchor.slice(7)) : undefined;
    const id = (draft || thread) && !taken.has(anchor) ? anchor : item.key;
    taken.add(id);
    return {
      id,
      kind: item.kind === "approval" ? "draft" : item.kind === "reply" ? "reply" : "item",
      title: item.title,
      sub: item.kind === "approval" ? "Draft to approve" : item.label,
      when: ageFor(item.at, now),
      draft,
      thread,
      item,
    };
  });
}

/** The inbox as rows: what waits for a person first, then every conversation, newest first. */
export function rowsFromInbox(drafts: readonly Draft[], threads: readonly Thread[], now: Date): WorkRow[] {
  const fromThread = (t: Thread): WorkRow => ({
    id: `thread-${t.id}`,
    kind: "reply",
    title: t.company ?? t.subject ?? "Conversation",
    sub: t.hasFailure ? "A message did not arrive" : t.awaitingUs ? (t.classification ? `${sentenceCase(t.classification)} reply` : "Waiting for you") : (t.subject ?? "No subject"),
    when: ageFor(t.lastMessageAt, now),
    failed: t.hasFailure,
    thread: t,
  });
  const waiting = threads.filter((t) => t.awaitingUs && t.status === "open");
  const rest = threads.filter((t) => !(t.awaitingUs && t.status === "open"));
  return [
    ...waiting.map(fromThread),
    ...drafts.map((d): WorkRow => ({ id: `draft-${d.id}`, kind: "draft", title: d.company ?? d.toEmail ?? "Draft", sub: d.blocked ? "Would not send" : "Draft to approve", when: ageFor(d.createdAt, now), failed: Boolean(d.blocked), draft: d })),
    ...rest.map(fromThread),
  ];
}
