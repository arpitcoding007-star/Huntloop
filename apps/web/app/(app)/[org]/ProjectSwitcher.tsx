"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronsUpDown, Layers, Settings2 } from "lucide-react";
import { Menu, type MenuItem } from "@huntloop/ui";
import { setCurrentProjectAction } from "./settings/projects/actions";

export interface SwitcherProject {
  id: string;
  name: string;
  color: string;
  visibility: "workspace" | "members";
}

/** A project's colour as a small square swatch (no pills, no circles but dots). */
export const PROJECT_SWATCH: Record<string, string> = {
  blue: "bg-[#3f63bd]",
  teal: "bg-[#2a8c8c]",
  green: "bg-[#3d8a4f]",
  amber: "bg-[#b7832f]",
  red: "bg-[#b94a48]",
  violet: "bg-[#7559b3]",
  slate: "bg-[#64748b]",
};

const ALL = "all";

/**
 * Which project you are working in (0090), beside the workspace switcher.
 *
 * Lists, the pipeline, campaigns and the assistant follow the choice; new
 * work goes into it. "All projects" shows everything you can see. The choice
 * is kept per workspace on this device.
 */
export function ProjectSwitcher({
  org,
  projects,
  currentId,
  live,
  hideOnPhone,
}: {
  org: string;
  projects: SwitcherProject[];
  /** Null for "All projects". */
  currentId: string | null;
  /** False in demo mode: the menu shows, choosing does nothing. */
  live: boolean;
  hideOnPhone: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const current = projects.find((p) => p.id === currentId) ?? null;

  const choose = (id: string) =>
    start(async () => {
      if (!live) return;
      const result = await setCurrentProjectAction(org, id);
      if (result.ok) router.refresh();
    });

  const items: MenuItem[] = projects.map((p) => ({
    label: p.visibility === "members" ? `${p.name} · members only` : p.name,
    icon: p.id === currentId ? Check : undefined,
    disabled: !live && p.id !== currentId,
    onSelect: () => choose(p.id),
  }));
  items.push({
    label: "All projects",
    icon: currentId === null ? Check : Layers,
    disabled: !live,
    onSelect: () => choose(ALL),
    separated: true,
  });
  items.push({ label: "Manage projects", icon: Settings2, href: `/${org}/settings/projects`, separated: true });

  const label = current?.name ?? "All projects";

  return (
    <Menu
      label="Projects"
      align="start"
      linkComponent={Link}
      className="w-64"
      header={
        <div className="min-w-0">
          <p className="truncate text-ui font-semibold text-fg">Working in {label}</p>
          <p className="truncate text-caption text-fg-muted">Lists and the assistant follow this choice.</p>
        </div>
      }
      items={items}
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label={`Project: ${label}. Switch project`}
          aria-busy={pending || undefined}
          className={[
            "hl-focusable flex h-8 max-w-[14rem] min-w-0 items-center gap-2 rounded-control pr-1.5 pl-2 transition-colors duration-(--hl-duration-fast) hover:bg-nav-hover aria-expanded:bg-nav-active",
            hideOnPhone ? "max-md:hidden" : "",
            pending ? "opacity-70" : "",
          ].join(" ")}
        >
          <span aria-hidden className="text-fg-faint">/</span>
          {current ? (
            <span aria-hidden className={`size-2 shrink-0 rounded-xs ${PROJECT_SWATCH[current.color] ?? PROJECT_SWATCH.blue}`} />
          ) : (
            <Layers aria-hidden className="size-3.5 shrink-0 text-fg-muted" strokeWidth={1.8} />
          )}
          <span className="max-w-full truncate text-ui font-medium text-fg">{label}</span>
          <ChevronsUpDown aria-hidden className="size-3.5 shrink-0 text-fg-faint" strokeWidth={1.8} />
        </button>
      )}
    />
  );
}
