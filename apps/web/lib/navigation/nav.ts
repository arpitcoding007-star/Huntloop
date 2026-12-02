import type { NavItem, NavSection } from "@huntloop/ui";
import { NAV_ICONS } from "./icons";
import { SECTIONS, hrefFor, routeById, type FlagKey, type SectionDef } from "./registry";

/** What the shell knows that decides what the nav shows. */
export interface NavContext {
  org: string;
  /** Deployment flags that are on. */
  flags: Partial<Record<FlagKey, boolean>>;
  /** Null when it could not be read: no badge, never a false zero. */
  needsYou: number | null;
}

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
  return {
    sections: visible.filter((s) => s.placement === "rail").map(toSection),
    footerSections: visible.filter((s) => s.placement === "foot").map(toSection),
  };
}
