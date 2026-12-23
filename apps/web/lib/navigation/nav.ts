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
  /** What the workspace holds (`lib/data/menu.ts`). Null shows every page. */
  holds: readonly HoldKey[] | null;
}

/** The one place for the pages that are still waiting. Not a registry section: it has no pages of its own. */
export const MORE_ID = "more";

/**
 * The Sidebar's sections, built from the registry.
 *
 * Runs in the client shell because it attaches icon components, which cannot
 * cross the server→client boundary as props.
 */
export function buildNav(ctx: NavContext): { sections: NavSection[]; footerSections: NavSection[] } {
  const visible = SECTIONS.filter((s) => !s.flag || ctx.flags[s.flag]);
  const toSection = (s: SectionDef): NavSection => ({
    id: s.id,
    label: s.label,
    description: s.description,
    icon: NAV_ICONS[s.icon],
    items: s.items.flatMap((id, index) => {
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
      if (route.unbuilt) item.unbuilt = true;
      /* The heading in force at this row: the nearest group start at or above it. */
      const group = s.items
        .slice(0, index + 1)
        .reduce<string | undefined>((g, prior) => s.groups?.[prior] ?? g, undefined);
      if (group) item.group = group;
      return [item];
    }),
  });
  const rail = visible.filter((s) => s.placement === "rail");
  const waits = (id: string) => {
    const need = routeById(id)?.appearsWith;
    return ctx.holds !== null && need !== undefined && !ctx.holds.includes(need);
  };
  /* One page left over is not worth a place of its own: it goes where it belongs. */
  const waiting = rail.flatMap((s) => s.items.filter(waits));
  const footerSections = visible.filter((s) => s.placement === "foot").map(toSection);
  if (waiting.length < 2) return { sections: rail.map(toSection), footerSections };

  const row = (s: SectionDef, id: string) => toSection({ ...s, items: [id], groups: undefined }).items;
  /* A page alone from its section stands by itself, first; two or more keep
     their section's heading. */
  const alone: NavItem[] = [];
  const grouped: NavItem[] = [];
  for (const s of rail) {
    const items = s.items.filter(waits).flatMap((id) => row(s, id));
    if (items.length === 1) alone.push(...items);
    else grouped.push(...items.map((item) => ({ ...item, group: s.label })));
  }
  const sections = rail
    .map((s) => ({ ...s, items: s.items.filter((id) => !waits(id)) }))
    .filter((s) => s.items.length > 0)
    .map((s) => toSection({ ...s, groups: headings(s.items, SECTIONS.find((d) => d.id === s.id)!) }));
  sections.push({
    id: MORE_ID,
    label: "More",
    description: "Each of these moves into the menu once there is something in it.",
    icon: NAV_ICONS["layout-grid"],
    items: [...alone, ...grouped],
  });
  return { sections, footerSections };
}

/** A section's headings, moved to the first row that is left under each. */
function headings(kept: readonly string[], section: SectionDef): Record<string, string> | undefined {
  if (!section.groups) return undefined;
  const out: Record<string, string> = {};
  let current: string | undefined;
  let given: string | undefined;
  for (const id of section.items) {
    current = section.groups[id] ?? current;
    if (current && current !== given && kept.includes(id)) {
      out[id] = current;
      given = current;
    }
  }
  return out;
}
