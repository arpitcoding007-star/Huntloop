"use server";

import { currentViewer } from "../../../lib/data/membership";
import { countDefaultNeedsYou, getDefaultNeedsYou } from "../../../lib/data/needs-you";
import { countUnread } from "../../../lib/data/feed";
import type { UnreadCounts } from "../../../lib/notifications/model";
import { orgSlugSchema, parseInput } from "../../../lib/validation";
import { listMemberships } from "../../../lib/data/destination";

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

/** One row of the workspace switcher. */
export interface WorkspaceChoice {
  slug: string;
  name: string;
  role: string;
}

/**
 * The workspaces the signed-in person belongs to, for the switcher menu
 * (PLAN.md §5.2). Asked when the menu is about to open, not with every page:
 * most people have one workspace and never open it. Null when there is
 * nobody signed in or nothing to read (demo).
 */
export async function listMyWorkspacesAction(): Promise<WorkspaceChoice[] | null> {
  const memberships = await listMemberships();
  if (!memberships) return null;
  return memberships.slice(0, 50).map((m) => ({ slug: m.slug, name: m.name, role: m.role }));
}

/** A command bar suggestion: where it goes and what it says. */
export interface Suggestion {
  label: string;
  href: string;
}

/**
 * The command bar's "Continue" group (PLAN.md §5.4): the first three items of
 * this person's Needs-you queue, asked when the palette opens.
 */
export async function getContinueAction(org: string): Promise<Suggestion[]> {
  const slug = parseInput(orgSlugSchema, org, "organisation");
  if (!slug.ok || !(await currentViewer(slug.value))) return [];
  try {
    const { data } = await getDefaultNeedsYou(slug.value);
    return data.items.slice(0, 3).map((i) => ({ label: `${i.label}: ${i.title}`, href: i.href }));
  } catch {
    return [];
  }
}

/**
 * The top bar's usage popover (redesign, screen 53): every plan limit,
 * from `listUsage`, which reads the same counters enforcement reads. Asked
 * when the popover opens, not on every navigation.
 */
export async function getUsageAction(
  org: string,
): Promise<{ rows: import("../../../lib/data/usage").UsageRow[]; live: boolean } | null> {
  const slug = parseInput(orgSlugSchema, org, "organisation");
  if (!slug.ok) return null;
  if (!(await currentViewer(slug.value))) return null;
  const { listUsage } = await import("../../../lib/data/usage");
  const { data, source } = await listUsage(slug.value);
  return { rows: data, live: source === "live" };
}
