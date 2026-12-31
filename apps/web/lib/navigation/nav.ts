import type { NavItem, NavSection } from "@huntloop/ui";
import { NAV_ICONS } from "./icons";
import { SECTIONS, hrefFor, routeById, type FlagKey, type HoldKey, type SectionDef } from "./registry";

/** What the shell knows that decides what the nav shows. */
export interface NavContext {
  org: string;
  /** Deployment flags that are on. */
  flags: Partial<Record<FlagKey, boolean>>;
  /** Null when it could not be read: no badge, never a false zero. */
  needsYou: number | null;
  /** How many opportunities the workspace holds. A size, not a call to act, so it is only muted text. */
  opportunities?: number | null;
  /** What the workspace holds (`lib/data/menu.ts`). Null shows every page. */
  holds: readonly HoldKey[] | null;
}

/**
 * The Sidebar's sections, built from the registry.
 *
 * Runs in the client shell because it attaches icon components, which cannot
 * cross the server→client boundary as props.
 */
export function buildNav(ctx: NavContext): { sections: NavSection[]; footerSections: NavSection[] } {
  const visible = SECTIONS.filter((s) => !s.flag || ctx.flags[s.flag]);
  const row = (s: SectionDef, id: string, group?: string): NavItem[] => {
    const route = routeById(id);
    if (!route || (route.flag && !ctx.flags[route.flag])) return [];
    if (!route.icon) throw new Error(`Nav route ${id} has no icon`);
    const item: NavItem = {
      label: route.label,
      href: hrefFor(ctx.org, route),
      icon: NAV_ICONS[route.icon],
    };
    if (route.badge === "ai") item.badge = { label: "AI", variant: "ai" };
    if (route.count === "needsYou" && ctx.needsYou !== null) {
      item.count = ctx.needsYou;
      item.countTone = "attention";
    }
    if (route.count === "opportunities" && ctx.opportunities) item.count = ctx.opportunities;
    if (route.unbuilt) item.unbuilt = true;
    if (group) item.group = group;
    return [item];
  };
  /* The list is the same for everyone, so a place never moves. A page with
     nothing in it yet waits behind its place's title instead of being a tab. */
  const waits = (id: string) => {
    const need = routeById(id)?.appearsWith;
    return ctx.holds !== null && need !== undefined && !ctx.holds.includes(need);
  };
  const toSection = (s: SectionDef): NavSection => {
    /* The heading in force at each row: the nearest group start at or above
       it, whether or not that row itself is shown. */
    let group: string | undefined;
    const items = s.items.flatMap((id) => {
      group = s.groups?.[id] ?? group;
      return row(s, id, group).map((i) => (id !== s.items[0] && waits(id) ? { ...i, later: true } : i));
    });
    const quiet = (s.quiet ?? []).flatMap((id) => row(s, id));
    return {
      id: s.id,
      label: s.label,
      icon: NAV_ICONS[s.icon],
      items,
      ...(s.heading ? { heading: s.heading } : {}),
      ...(quiet.length ? { quiet } : {}),
    };
  };
  const on = (where: SectionDef["placement"]) => visible.filter((s) => s.placement === where).map(toSection);
  return { sections: on("rail"), footerSections: on("foot") };
}
