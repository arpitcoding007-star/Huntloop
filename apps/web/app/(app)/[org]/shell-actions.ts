"use server";

import { currentViewer } from "../../../lib/data/membership";
import { countDefaultNeedsYou } from "../../../lib/data/needs-you";
import { countUnread } from "../../../lib/data/feed";
import type { UnreadCounts } from "../../../lib/notifications/model";
import { orgSlugSchema, parseInput } from "../../../lib/validation";

/** The live numbers the shell shows. Null is "could not be read": no badge, never a false zero. */
export interface ShellCounts {
  needsYou: number | null;
  /** The bell's numbers (0073). */
  unread: UnreadCounts | null;
}

/**
 * The shell's counts, asked again by `OrgShell` while the tab is visible
 * (design/navigation/PLAN.md §5.6 "Freshness", nav step 6).
 *
 * The layout reads the same number once, but a layout survives client
 * navigation, so without this the sidebar showed the count from the last full
 * page load (M-6). The bell's unread counts ride along: two head counts.
 *
 * A read, so any member may ask. Membership is checked first; row-level
 * security would return nothing for anyone else anyway.
 */
export async function getShellCountsAction(org: string): Promise<ShellCounts> {
  const slug = parseInput(orgSlugSchema, org, "organisation");
  if (!slug.ok) return { needsYou: null, unread: null };
  const viewer = await currentViewer(slug.value);
  if (!viewer) return { needsYou: null, unread: null };
  const [needsYou, unread] = await Promise.all([
    countDefaultNeedsYou(slug.value).catch(() => null),
    countUnread(slug.value).catch(() => null),
  ]);
  return { needsYou, unread };
}
