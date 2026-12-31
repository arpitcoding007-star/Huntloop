"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { PanelLeft } from "lucide-react";
import { cn } from "../utils/cn";
import { Anchor, type LinkComponent } from "../utils/link";
import type { BadgeVariant } from "./Badge";
import { JumpTo, type JumpToGroup, type JumpToItem } from "./JumpTo";
import { Menu } from "./Menu";

/**
 * What a count next to a nav row means.
 *
 * `attention`: something is waiting for the person. `muted`: a fact about the
 * page, claiming nothing.
 */
export type CountTone = "attention" | "muted";

type Icon = ComponentType<{ className?: string; strokeWidth?: number }>;

export interface NavItem {
  label: string;
  href: string;
  icon: Icon;
  /** e.g. AI / NEW / BETA: a trailing tag. */
  badge?: { label: string; variant?: BadgeVariant };
  /** A number at the end of the row. See {@link CountTone}. */
  count?: number;
  /** Defaults to `muted`: a bare number claims nothing until it says so. */
  countTone?: CountTone;
  /**
   * The page does not exist yet. Rendered as a label, not a link: out of the
   * tab order, and titled "not built yet".
   */
  unbuilt?: boolean;
  /** Nothing in it yet: behind the title of its place, not among its tabs. */
  later?: boolean;
  /** The heading this row sits under, in a list that has headings (Settings, More). */
  group?: string;
}

export interface NavSection {
  /** Stable key. */
  id: string;
  /** The row's text. */
  label: string;
  /** One line about it, for the menu it opens (More). */
  description?: string;
  icon: Icon;
  /** Its pages. The row leads to the first; the page itself shows them as tabs. */
  items: NavItem[];
  /** Pages that open from Create or the assistant: found by search, never tabs. */
  quiet?: NavItem[];
  /** The heading above the row: "Discover". */
  heading?: string;
}

export interface SidebarProps {
  /** The list, top to bottom. */
  sections: NavSection[];
  /** Pinned to the foot: Settings. */
  footerSections?: NavSection[];
  /** The current route's nav href; see OrgShell for the prefix rule. */
  activeHref: string;
  /** Hidden, the page takes its room. The way back is the caller's. */
  open?: boolean;
  /** Hides it. Absent, there is no button. */
  onHide?: () => void;
  /** Section ids that open a menu of their pages instead of leading to one. */
  menus?: readonly string[];
  /**
   * The jump-to palette and its ⌘K. The Sidebar hosts it because it knows
   * every destination; the caller may own `open`.
   */
  jumpTo?: {
    onNavigate: (href: string) => void;
    onSearch?: (query: string) => Promise<JumpToItem[]>;
    onActions?: (query: string) => JumpToItem[];
    suggestions?: JumpToGroup[];
    onAsk?: (query: string) => JumpToItem | null;
    commands?: JumpToItem[];
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
  };
  /** Above the list: the workspace, the project, search. */
  header?: ReactNode;
  /** Under the foot's rows: who is signed in. */
  footer?: ReactNode;
  linkComponent?: LinkComponent;
  className?: string;
}

const firstHref = (s: NavSection) => s.items.find((i) => !i.unbuilt)?.href ?? null;
const holds = (s: NavSection, href: string) => s.items.some((i) => i.href === href) || !!s.quiet?.some((i) => i.href === href);

/** The section a page belongs to, tabs and quiet pages alike. */
export const sectionOf = (sections: readonly NavSection[], href: string) => sections.find((s) => holds(s, href));

/**
 * The navigation: one floating list on glass (design/calm/PLAN.md).
 *
 * One level. A row is a place; if the place has several pages, they are tabs
 * at the top of the page itself (PageHeader reads them from `PageChrome`),
 * so there is never a second menu beside the first. The current row is a grey
 * fill, not a blue one: blue is for what you can act on.
 */
export function Sidebar({
  sections,
  footerSections = [],
  activeHref,
  open = true,
  onHide,
  menus = [],
  jumpTo,
  header,
  footer,
  linkComponent: Link = Anchor,
  className,
}: SidebarProps) {
  const all = [...sections, ...footerSections];
  const current = sectionOf(all, activeHref);

  /* ── ⌘K ─────────────────────────────────────────────────────────────── */
  const [ownJumpOpen, setOwnJumpOpen] = useState(false);
  const controlled = jumpTo?.open !== undefined;
  const jumpOpen = controlled ? !!jumpTo?.open : ownJumpOpen;
  const onOpenChange = jumpTo?.onOpenChange;
  const setJumpOpen = useCallback(
    (next: boolean) => (controlled ? onOpenChange?.(next) : setOwnJumpOpen(next)),
    [controlled, onOpenChange],
  );
  const jumpOpenRef = useRef(jumpOpen);
  jumpOpenRef.current = jumpOpen;
  const hasJump = !!jumpTo;
  useEffect(() => {
    if (!hasJump) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.key.toLowerCase() !== "k") return;
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      e.preventDefault();
      setJumpOpen(!jumpOpenRef.current);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hasJump, setJumpOpen]);

  /* Deduplicated by href: a page listed in two places is one destination. */
  const seen = new Set<string>();
  const jumpItems: JumpToItem[] = all
    .flatMap((s) => [...s.items, ...(s.quiet ?? [])].map((item) => ({ item, group: item.group && s.id === "more" ? item.group : s.label })))
    .filter(({ item }) => !item.unbuilt && !seen.has(item.href) && !!seen.add(item.href))
    .map(({ item, group }) => ({ label: item.label, href: item.href, icon: item.icon, group }));

  const row = (s: NavSection) => (
    <SidebarRow key={s.id} section={s} active={s.id === current?.id} exact={firstHref(s) === activeHref} menu={menus.includes(s.id)} Link={Link} />
  );

  return (
    <>
      <nav
        aria-label="Primary"
        inert={!open || undefined}
        className={cn(
          "relative h-full shrink-0 overflow-hidden transition-[width] duration-(--hl-duration-slow) ease-emphasis motion-reduce:transition-none",
          open ? "w-[calc(var(--hl-sidebar-panel)+12px)]" : "w-0",
          className,
        )}
      >
        <div className="hl-glass group/side absolute inset-y-3 left-3 flex w-(--hl-sidebar-panel) flex-col rounded-(--hl-radius-float) px-3 py-3.5 supports-[corner-shape:squircle]:rounded-[38px] supports-[corner-shape:squircle]:[corner-shape:squircle]">
          {onHide && (
            <button
              type="button"
              onClick={onHide}
              aria-label="Hide sidebar"
              title="Hide sidebar"
              className="hl-focusable absolute top-3 right-3 z-(--hl-z-raised) flex size-9 items-center justify-center rounded-full text-fg-muted opacity-0 transition-[color,opacity] group-hover/side:opacity-100 focus-visible:opacity-100 duration-(--hl-duration-fast) hover:bg-nav-hover hover:text-fg"
            >
              <PanelLeft aria-hidden className="size-[18px]" strokeWidth={1.8} />
            </button>
          )}
          {header && <div className="flex shrink-0 flex-col">{header}</div>}
          <ul className="-mx-1 mt-[9px] flex min-h-0 flex-1 flex-col gap-0.5 overflow-x-hidden overflow-y-auto overscroll-contain p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {sections.map((s, i) => (
              <SidebarGroup key={s.id} heading={s.heading !== sections[i - 1]?.heading ? s.heading : undefined}>
                {row(s)}
              </SidebarGroup>
            ))}
          </ul>
          {(footerSections.length > 0 || footer) && (
            <div className="flex shrink-0 flex-col gap-0.5 pt-4">
              {footerSections.length > 0 && <ul>{footerSections.map((s) => <li key={s.id}>{row(s)}</li>)}</ul>}
              {footer}
            </div>
          )}
        </div>
      </nav>

      {jumpTo && (
        <JumpTo
          open={jumpOpen}
          onClose={() => setJumpOpen(false)}
          items={jumpItems}
          onNavigate={jumpTo.onNavigate}
          onSearch={jumpTo.onSearch}
          onActions={jumpTo.onActions}
          suggestions={jumpTo.suggestions}
          onAsk={jumpTo.onAsk}
          commands={jumpTo.commands}
        />
      )}
    </>
  );
}

function SidebarGroup({ heading, children }: { heading?: string; children: ReactNode }) {
  return (
    <>
      {heading && (
        <li aria-hidden className="px-3 pt-[18px] pb-1.5 text-micro font-semibold text-fg-muted">
          {heading}
        </li>
      )}
      <li>{children}</li>
    </>
  );
}

const ROW =
  "hl-focusable group flex h-10 w-full items-center gap-3 rounded-control px-3 text-left text-ui font-medium text-fg supports-[corner-shape:squircle]:rounded-[17px] supports-[corner-shape:squircle]:[corner-shape:squircle]";

/** One row. Most lead to their first page; a place that is only a list (More) opens a menu. */
function SidebarRow({ section: s, active, exact, menu, Link }: { section: NavSection; active: boolean; exact: boolean; menu: boolean; Link: LinkComponent }) {
  const Icon = s.icon;
  const href = firstHref(s);
  const waiting = s.items.reduce((n, i) => n + (!i.unbuilt && i.countTone === "attention" ? (i.count ?? 0) : 0), 0);
  /* A size (210 opportunities) is said the same quiet way, without the word. */
  const size = waiting > 0 ? 0 : (s.items.find((i) => i.count && i.countTone !== "attention")?.count ?? 0);
  const body = (
    <>
      <Icon aria-hidden className="size-[21px] shrink-0 text-(--hl-nav-icon)" strokeWidth={1.9} />
      <span className="min-w-0 flex-1 truncate">{s.label}</span>
      {waiting > 0 && (
        <span key={waiting} className="hl-badge-pop hl-tabular shrink-0 text-[15px] text-fg-muted">
          {waiting}
          <span className="sr-only"> waiting</span>
        </span>
      )}
      {size > 0 && <span className="hl-tabular shrink-0 text-[15px] text-fg-muted">{size.toLocaleString("en-US")}</span>}
    </>
  );
  const cls = cn(ROW, "transition-colors duration-(--hl-duration-fast)", active ? "bg-nav-active font-semibold" : "hover:bg-nav-hover");
  if (menu) {
    return (
      <Menu
        label={s.label}
        align="start"
        linkComponent={Link}
        className="w-72"
        header={s.description ? <p className="text-caption text-fg-muted">{s.description}</p> : undefined}
        items={s.items.map((i, n) => ({ label: i.label, icon: i.icon, href: i.href, separated: n > 0 && i.group !== s.items[n - 1]?.group }))}
        trigger={(props) => (
          <button type="button" {...props} className={cn(cls, "aria-expanded:bg-nav-active")}>
            {body}
          </button>
        )}
      />
    );
  }
  if (!href) {
    /* A span, not a disabled link: there is no destination to disable. */
    return (
      <span title={`${s.label}: not built yet`} aria-disabled="true" className={cn(ROW, "cursor-default text-fg-muted")}>
        {body}
      </span>
    );
  }
  return (
    <Link href={href} aria-current={active ? (exact ? "page" : "true") : undefined} className={cls}>
      {body}
    </Link>
  );
}

/**
 * A place's pages as a list beside them, for the one place with too many for
 * tabs (Settings). Coloured tiles, because twenty grey rows are one row
 * twenty times; the colour names the group, never a state.
 */
export function SectionList({ section: s, activeHref, linkComponent: Link = Anchor, className }: { section: NavSection; activeHref: string; linkComponent?: LinkComponent; className?: string }) {
  const groups = [...new Set(s.items.map((i) => i.group))];
  return (
    <nav aria-label={s.label} className={className}>
      <ul className="flex flex-col gap-0.5">
        {s.items.map((item, i) => {
          const Icon = item.icon;
          const active = item.href === activeHref;
          return (
            <li key={item.href}>
              {item.group && item.group !== s.items[i - 1]?.group && <p className="px-3 pt-4 pb-1 text-micro font-semibold text-fg-muted">{item.group}</p>}
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(ROW, "h-12 transition-colors duration-(--hl-duration-fast)", active ? "bg-nav-active font-semibold" : "hover:bg-nav-hover")}
              >
                <span aria-hidden className="grid size-[30px] shrink-0 place-items-center rounded-[9px] text-white" style={{ background: item.group ? TILES[groups.indexOf(item.group) % TILES.length] : LEAD_TILES[i % LEAD_TILES.length] }}>
                  <Icon className="size-[17px]" strokeWidth={2} />
                </span>
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
/* The first few each have their own colour (design/calm/mock/3); the rest share one per heading. */
const LEAD_TILES = ["var(--hl-tile-1)", "var(--hl-tile-2)", "var(--hl-tile-3)", "var(--hl-tile-1)", "var(--hl-tile-4)", "var(--hl-tile-7)"];
const TILES = ["var(--hl-tile-1)", "var(--hl-tile-2)", "var(--hl-tile-3)", "var(--hl-tile-4)", "var(--hl-tile-5)", "var(--hl-tile-6)", "var(--hl-tile-7)"];
