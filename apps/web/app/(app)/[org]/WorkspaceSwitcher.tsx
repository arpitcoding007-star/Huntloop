"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, ChevronsUpDown, LayoutGrid } from "lucide-react";
import { BrandMark, Menu, type MenuItem } from "@huntloop/ui";
import { matchRoute, routeById } from "../../../lib/navigation/registry";
import { byRecent, readRecentWorkspaces, touchWorkspace } from "../../../lib/shortcuts";
import { listMyWorkspacesAction, type WorkspaceChoice } from "./shell-actions";

const ROLE: Record<string, string> = { owner: "Owner", admin: "Admin", member: "Member", viewer: "Viewer" };

/**
 * The workspace switcher (design/navigation/PLAN.md §5.2, M-3): a menu, not
 * a page. It used to be a link to /orgs, so switching took two page loads
 * and its chevron promised a menu that was not there.
 *
 * The list is asked for when the pointer reaches the trigger or it takes
 * focus, so it is usually there by the time the menu opens. Choosing a
 * workspace keeps the page you are on (`/acme/opportunities` →
 * `/globex/opportunities`); a record page goes to the list above it, since
 * the record belongs to this workspace.
 */
export function WorkspaceSwitcher({
  org,
  orgName,
  planLabel,
  role,
}: {
  org: string;
  orgName: string;
  planLabel: string | null;
  role: string | null;
}) {
  const pathname = usePathname();
  /* idle: not asked yet · none: nobody signed in (demo), so no list to show */
  const [list, setList] = useState<WorkspaceChoice[] | "idle" | "none" | "loading" | "failed">("idle");
  const asked = useRef(false);
  /* This workspace is now the most recently opened one on this device. */
  useEffect(() => touchWorkspace(org), [org]);

  const preload = () => {
    if (asked.current) return;
    asked.current = true;
    setList("loading");
    listMyWorkspacesAction()
      .then((l) => setList(l ? byRecent(l, readRecentWorkspaces()) : "none"))
      .catch(() => {
        asked.current = false;
        setList("failed");
      });
  };

  /* The same page in another workspace: this route, or the nearest one above
     it without a record id, so a record never crosses over. */
  let route = matchRoute(pathname);
  while (route && route.path.includes("[")) route = route.parent ? routeById(route.parent) : undefined;
  const samePage = (slug: string) => `/${slug}${route?.path ?? "/dashboard"}`;
  const roleName = role ? ROLE[role] : null;

  const items: MenuItem[] = [];
  if (list === "loading" || list === "idle") {
    items.push({ label: "Loading your workspaces…", disabled: true });
  } else if (list === "failed") {
    items.push({ label: "Couldn’t load your workspaces", disabled: true });
  } else if (Array.isArray(list)) {
    for (const w of list.slice(0, 7)) {
      items.push({
        label: `${w.name} · ${ROLE[w.role] ?? w.role}`,
        icon: w.slug === org ? Check : undefined,
        href: w.slug === org ? pathname : samePage(w.slug),
      });
    }
  }
  items.push({ label: "All workspaces", icon: LayoutGrid, href: "/orgs", separated: items.length > 0 });

  return (
    <Menu
      label="Workspaces"
      align="start"
      linkComponent={Link}
      className="w-72"
      header={
        <div className="min-w-0">
          <p className="truncate text-ui font-semibold text-fg">{orgName}</p>
          <p className="truncate text-caption text-fg-muted">
            {[planLabel, roleName ? `Your role: ${roleName}` : null].filter(Boolean).join(" · ")}
          </p>
        </div>
      }
      items={items}
      trigger={(props) => (
        <button
          type="button"
          {...props}
          onPointerEnter={preload}
          onFocus={preload}
          onClick={() => {
            preload();
            props.onClick();
          }}
          aria-label={`Workspace: ${orgName}. Switch workspace`}
          className="hl-focusable flex group/ws h-[38px] w-full min-w-0 items-center gap-2.5 rounded-control px-3 text-left transition-colors duration-(--hl-duration-fast) hover:bg-nav-hover aria-expanded:bg-nav-active"
        >
          <BrandMark className="size-7 shrink-0 text-fg" />
          <span className="min-w-0 truncate text-[1.1875rem] font-bold tracking-[-0.02em] text-fg">{orgName}</span>
          <ChevronsUpDown aria-hidden className="size-3.5 shrink-0 text-fg-muted opacity-0 transition-opacity group-hover/ws:opacity-100 group-focus-visible/ws:opacity-100 max-lg:opacity-100" strokeWidth={2} />
        </button>
      )}
    />
  );
}
