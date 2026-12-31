import type { Draft, Thread } from "../../../../lib/data/inbox";
import type { NeedsYouItem } from "../../../../lib/data/needs-you";

export type Result = { ok: true; message?: string } | { ok: false; error: string } | null;
export type MemberOption = { userId: string; label: string };

/** One row of the list, and what opens beside it. */
export interface WorkRow {
  /** Also the address's `#…`, so a link can open on it: `draft-<id>`, `thread-<id>`. */
  id: string;
  kind: "reply" | "draft" | "item";
  title: string;
  sub: string;
  /** "13d", "today". */
  when: string | null;
  /** Something failed to arrive: said in the row, in words. */
  failed?: boolean;
  draft?: Draft;
  thread?: Thread;
  /** The queue's own entry, when the row comes from Needs you: its snooze key and its reason. */
  item?: NeedsYouItem;
}
