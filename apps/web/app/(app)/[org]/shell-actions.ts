"use server";

import { currentViewer } from "../../../lib/data/membership";
import { countDefaultNeedsYou } from "../../../lib/data/needs-you";
import { orgSlugSchema, parseInput } from "../../../lib/validation";

/** The live numbers the shell shows. Null is "could not be read": no badge, never a false zero. */
export interface ShellCounts {
  needsYou: number | null;
}

/**
 * The shell's counts, asked again by `OrgShell` while the tab is visible
 * (design/navigation/PLAN.md §5.6 "Freshness", nav step 6).
 *
 * The layout reads the same number once, but a layout survives client
 * navigation, so without this the sidebar showed the count from the last full
 * page load (M-6). The notification counts join this action with the
 * notification centre (step 7).
 *
 * A read, so any member may ask. Membership is checked first; row-level
 * security would return nothing for anyone else anyway.
 */
export async function getShellCountsAction(org: string): Promise<ShellCounts> {
  const slug = parseInput(orgSlugSchema, org, "organisation");
  if (!slug.ok) return { needsYou: null };
  const viewer = await currentViewer(slug.value);
  if (!viewer) return { needsYou: null };
  try {
    return { needsYou: await countDefaultNeedsYou(slug.value) };
  } catch {
    return { needsYou: null };
  }
}
