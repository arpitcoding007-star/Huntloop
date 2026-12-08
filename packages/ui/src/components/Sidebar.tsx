"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { PanelLeftClose, PanelLeftOpen, Pin } from "lucide-react";
import { cn } from "../utils/cn";
import { useLiquidThumb } from "../utils/liquid";
import { Anchor, type LinkComponent } from "../utils/link";
import { Badge, type BadgeVariant } from "./Badge";
import { JumpTo, type JumpToGroup, type JumpToItem } from "./JumpTo";

/**
 * How a trailing number on a nav row should read.
 *
 * The distinction is the whole reason the prop exists. "8 opportunities"
 * and "2 replies waiting for you" are not the same fact, and painting both
 * as a coloured pill trains the user to ignore the colour — which costs
 * exactly the one the second number needed.
 *
 *  · `attention` — something is waiting on the user. Solid blue pill.
 *  · `muted` — this is simply how many there are. Grey numeral, no pill.
 */
export type CountTone = "attention" | "muted";

type Icon = ComponentType<{ className?: string; strokeWidth?: number }>;

export interface NavItem {
  label: string;
  href: string;
  icon: Icon;
  /** e.g. AI / NEW / BETA — a trailing tag. */
  badge?: { label: string; variant?: BadgeVariant };
  /** A number at the end of the row. See {@link CountTone}. */
  count?: number;
  /** Defaults to `muted`: a bare number claims nothing until it says so. */
  countTone?: CountTone;
  /** Single-key shortcut hint. Display only — binding it is the caller's job. */
  hint?: string;
  /** Bare presence dot with no number. */
  dot?: boolean;
  /**
   * The destination does not exist yet.
   *
   * Renders the item as a non-interactive label instead of a link. The nav is
   * a deliberate surface map, but an item that *looks* like a link and
   * returns a 404 is not a map, it is a broken app.
   */
  unbuilt?: boolean;
  /**
   * A heading this row starts under, in the panel ("Admin", "AI Assistant").
   * Rendered once, above the first row of each run with the same group.
   */
  group?: string;
}

/**
 * One entry in the primary rail, and the contents of the panel beside it.
 *
 * The rail entry links to the section's first built item, so a section is
 * never a dead click: choosing "Hunt" lands on Opportunities and opens the
 * Hunt panel in the same motion. A section with a single item has no panel —
 * a list of one is a heading, not navigation — and the page gets the width.
 */
export interface NavSection {
  /** Stable key. Also what the rail reports as selected. */
  id: string;
  /** The rail caption — one short word. */
  label: string;
  /** The panel's title, when it should say more than the caption. */
  title?: string;
  /** One line under the panel title. */
  description?: string;
  icon: Icon;
  items: NavItem[];
}

export interface SidebarProps {
  /** The rail, top to bottom. */
  sections: NavSection[];
  /** Pinned to the bottom of the rail — Settings. */
  footerSections?: NavSection[];
  /** The current route's nav href — see OrgShell for the prefix rule. */
  activeHref: string;
  /**
   * Whether the secondary panel is shown. The rail always is. Hiding the
   * panel is the "collapse": the page gains 240px and the rail still says
   * where you are.
   */
  panelOpen?: boolean;
  /**
   * Rail taps choose a section instead of navigating. For the mobile drawer,
   * where navigating would close the drawer before the user could pick the
   * page they wanted inside the section.
   */
  railSelects?: boolean;
  /**
   * "Search or jump to". When given, the sidebar binds ⌘K / Ctrl+K and opens
   * {@link JumpTo} over every built destination. Controlled when `open` is
   * passed — the app's top-bar search field opens the same palette.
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
  /** Pinned to the bottom of the panel — the plan meter. */
  panelFooter?: ReactNode;
  /**
   * Pinned to the top of the panel from `lg`: the workspace tile and the
   * search well, as the reference stacks them. The app keeps the same
   * controls in the top bar whenever the panel is not showing.
   */
  panelHeader?: ReactNode;
  /** Pinned to the bottom of the rail, under the footer sections. */
  railFooter?: ReactNode;
  /**
   * Given while the panel is collapsed: the peek (see below) shows a pin
   * that calls this, turning the peeked panel into the pinned one.
   */
  onPinPanel?: () => void;
  /**
   * Router-aware link component, e.g. `next/link`. Defaults to a plain `<a>`.
   * See utils/link.ts — this is the seam that keeps the package
   * framework-agnostic without leaving the app on full page reloads.
   */
  linkComponent?: LinkComponent;
  className?: string;
}

const firstHref = (s: NavSection) => s.items.find((i) => !i.unbuilt)?.href ?? null;
/** A one-page section has no panel: a list of one is a heading, not navigation. */
export const sectionHasPanel = (s: NavSection | undefined) => !!s && s.items.length > 1;
const hasPanel = sectionHasPanel;

/**
 * Two-level navigation: a 76px rail of sections, and a 240px panel listing
 * the selected section's pages.
 *
 * ── Why two levels ──────────────────────────────────────────────────────
 *
 * Seventeen destinations in one column made every page start with a scroll
 * through the whole product. The rail holds the seven stages of the loop —
 * few enough to learn by position — and the panel holds only what belongs to
 * the stage you are in.
 *
 * ── Quiet by default ────────────────────────────────────────────────────
 *
 * Exactly two things are louder than ink: where you are (a tinted capsule
 * and brand ink) and what needs you (a blue count). Everything else stays
 * grey, so both still mean something.
 */
export function Sidebar({
  sections,
  footerSections = [],
  activeHref,
  panelOpen = true,
  railSelects = false,
  jumpTo,
  panelFooter,
  panelHeader,
  railFooter,
  onPinPanel,
  linkComponent: Link = Anchor,
  className,
}: SidebarProps) {
  const all = [...sections, ...footerSections];

  /*
   * Which section owns the current page.
   *
   * A page can sit in two sections — ICP is both a Company page and a
   * Settings page — so the section the user came from wins while it still
   * contains the page. Otherwise the first section that does. Without the
   * sticky rule, choosing ICP under Settings would jump the rail to Company.
   *
   * A rail tap in `railSelects` mode previews a section without leaving the
   * page; it wins the tie too, since a page picked from a previewed panel was
   * picked *from* that section. Cleared when the route moves, so a preview
   * can never outlive the drawer it was made in.
   *
   * Derived during render (React's "adjust state on prop change" pattern)
   * rather than in effects, so the rail never paints one frame behind.
   */
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [stickyId, setStickyId] = useState<string | null>(null);
  const [seenHref, setSeenHref] = useState(activeHref);
  const owners = all.filter((s) => s.items.some((i) => i.href === activeHref));
  const routeSection =
    owners.find((s) => s.id === previewId) ?? owners.find((s) => s.id === stickyId) ?? owners[0];
  const [peekId, setPeekId] = useState<string | null>(null);
  if (activeHref !== seenHref) {
    setSeenHref(activeHref);
    setPreviewId(null);
    setPeekId(null);
  }
  if (routeSection && routeSection.id !== stickyId) setStickyId(routeSection.id);
  const shown = all.find((s) => s.id === previewId) ?? routeSection;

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

  /* Deduplicated by href: a page listed in two sections is one destination. */
  const seen = new Set<string>();
  const jumpItems: JumpToItem[] = all
    .flatMap((s) => s.items.map((item) => ({ item, group: s.title ?? s.label })))
    .filter(({ item }) => !item.unbuilt && !seen.has(item.href) && !!seen.add(item.href))
    .map(({ item, group }) => ({ label: item.label, href: item.href, icon: item.icon, group }));

  const panelVisible = panelOpen && hasPanel(shown);

  /* The rail's selection is a liquid tile that flows between icons
     (utils/liquid.ts), one per capsule: it never leaves its capsule to
     cross the gap (owner, 9 Dec 2026: "the animation shall not bounce to
     the bottom dock, the docks shall have everything inside them"). Moving
     to the other capsule, it appears where it lands. */
  const railRef = useRef<HTMLDivElement>(null);
  const railTopRef = useRef<HTMLDivElement>(null);
  const railThumbRef = useRef<HTMLSpanElement>(null);
  const railListRef = useRef<HTMLUListElement>(null);
  const railFootRef = useRef<HTMLDivElement>(null);
  const railFootThumbRef = useRef<HTMLSpanElement>(null);
  useLiquidThumb(railTopRef, railThumbRef, "y", shown?.id ?? null, [railListRef]);
  useLiquidThumb(railFootRef, railFootThumbRef, "y", shown?.id ?? null);

  /* ── Peek ───────────────────────────────────────────────────────────────
     With the panel hidden (collapsed, or a page with no panel), resting the
     mouse on a rail icon slides that section's panel out over the page.
     Desktop mouse only: touch has the drawer, the keyboard has the links.

     The guard against the wrong section: once a peek is open, the pointer
     will cross other icons on its way to the panel, and a hand drifting
     down a few pixels must not swap what it was reaching for. So a switch
     waits for a short dwell, and while the pointer is still travelling
     inside the triangle from it to the panel's left edge ("menu aim") it
     does not switch at all until the pointer stops. */
  const canPeek = !panelVisible && !railSelects;
  const peek = canPeek ? all.find((s) => s.id === peekId) : undefined;
  const peekOpen = !!peek && hasPanel(peek);
  const peekRef = useRef<HTMLDivElement>(null);
  const openTimer = useRef<number | undefined>(undefined);
  const closeTimer = useRef<number | undefined>(undefined);
  const trail = useRef<{ x: number; y: number }[]>([]);
  const hoverId = useRef<string | null>(null);
  const peekNow = useRef<string | null>(null);
  peekNow.current = peekOpen ? peek!.id : null;

  const clearOpen = () => {
    window.clearTimeout(openTimer.current);
    openTimer.current = undefined;
  };
  const clearClose = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = undefined;
  };
  useEffect(
    () => () => {
      window.clearTimeout(openTimer.current);
      window.clearTimeout(closeTimer.current);
    },
    [],
  );
  useEffect(() => {
    if (!peekOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPeekId(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [peekOpen]);

  /* Following a link inside the peek closes it. Delegated on the panel (a
     native listener: the panel is not itself a control, and Enter on a link
     fires the same click, so keyboard users get it too). */
  useEffect(() => {
    const el = peekRef.current;
    if (!el) return;
    const onClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("a")) setPeekId(null);
    };
    el.addEventListener("click", onClick);
    return () => el.removeEventListener("click", onClick);
  }, []);

  const wideMouse = (e: { pointerType: string }) =>
    e.pointerType === "mouse" && window.matchMedia("(min-width: 64rem)").matches;

  /** Is the pointer still heading for the open peek? */
  const aiming = () => {
    const el = peekRef.current;
    const pts = trail.current;
    if (!el || pts.length < 2) return false;
    const r = el.getBoundingClientRect();
    const prev = pts[0]!;
    const cur = pts[pts.length - 1]!;
    if (cur.x >= r.left || cur.x <= prev.x) return false;
    const slope = (a: { x: number; y: number }, b: { x: number; y: number }) => (b.y - a.y) / (b.x - a.x);
    const top = { x: r.left, y: r.top - 40 };
    const bottom = { x: r.left, y: r.bottom + 40 };
    return slope(cur, top) < slope(prev, top) && slope(cur, bottom) > slope(prev, bottom);
  };

  const onRailEnter = (s: NavSection, e: { pointerType: string }) => {
    if (!canPeek || !wideMouse(e)) return;
    hoverId.current = s.id;
    clearClose();
    clearOpen();
    const target = hasPanel(s) ? s.id : null;
    if (target === peekNow.current) return;
    const switching = peekNow.current !== null;
    const attempt = (delay: number) => {
      const from = trail.current[trail.current.length - 1];
      openTimer.current = window.setTimeout(() => {
        if (hoverId.current !== s.id) return;
        const moved = trail.current[trail.current.length - 1] !== from;
        if (switching && moved && aiming()) return attempt(120);
        setPeekId(target);
      }, delay);
    };
    attempt(switching ? 200 : 140);
  };
  const onRailLeave = (s: NavSection) => {
    if (hoverId.current === s.id) hoverId.current = null;
    clearOpen();
  };
  const navPointer = {
    onPointerMove: (e: ReactPointerEvent) => {
      if (e.pointerType !== "mouse") return;
      trail.current = [...trail.current.slice(-2), { x: e.clientX, y: e.clientY }];
    },
    onPointerEnter: () => clearClose(),
    onPointerLeave: (e: ReactPointerEvent) => {
      if (e.pointerType !== "mouse") return;
      hoverId.current = null;
      clearOpen();
      clearClose();
      closeTimer.current = window.setTimeout(() => setPeekId(null), 300);
    },
  };

  const renderRail = (s: NavSection) => {
    const href = firstHref(s);
    const selected = s.id === shown?.id;
    return (
      <RailItem
        key={s.id}
        section={s}
        href={href}
        selected={selected}
        peeked={peekOpen && peek!.id === s.id}
        onPointerEnter={(e) => onRailEnter(s, e)}
        onPointerLeave={() => onRailLeave(s)}
        current={s.id === routeSection?.id}
        Link={Link}
        onSelect={
          railSelects && hasPanel(s)
            ? (e) => {
                e.preventDefault();
                setPreviewId(s.id);
              }
            : undefined
        }
      />
    );
  };

  /* The section's title and pages: the pinned panel and the peek share it. */
  const panelBody = (s: NavSection, pin?: ReactNode) => (
    <div className="flex h-full w-(--hl-sidebar-panel) flex-col lg:w-[calc(var(--hl-sidebar-panel)-0.5rem)]">
      {panelHeader && !pin && (
        <div className="flex shrink-0 flex-col gap-2 px-3 pt-3 max-lg:hidden">{panelHeader}</div>
      )}
      <div className={cn("relative shrink-0 px-5 pb-3", panelHeader && !pin ? "pt-5 lg:pt-4" : "pt-5", pin ? "pr-12" : undefined)}>
        <h2 className="truncate text-section leading-[1.2] font-semibold tracking-[-0.022em] text-fg">
          {s.title ?? s.label}
        </h2>
        {s.description && <p className="mt-1 text-caption leading-[1.45] text-fg-muted">{s.description}</p>}
        {pin}
      </div>
      <PanelList section={s} activeHref={activeHref} Link={Link} />
      {panelFooter && <div className="shrink-0 px-3 pt-2 pb-3">{panelFooter}</div>}
    </div>
  );

  return (
    <>
      <nav aria-label="Primary" className={cn("relative flex h-full", className)} {...navPointer}>
        {/* ── Rail ── */}
        {/* The rail: two capsules floating on the stage, in the side panel's
            own material (the slab, its shadow, its selected-row chip), so the
            rail and panel read as one piece. It follows the theme: white in
            light mode, dark in dark (owner, 9 Dec 2026: "make all in white for
            the light mode, dark elements in dark mode"). The section in use
            is its icon in Huntloop blue. Below `lg` it is the drawer's plain
            column. */}
        <div
          ref={railRef}
          className="relative flex h-full w-(--hl-sidebar-rail) shrink-0 flex-col items-center bg-surface max-lg:border-r max-lg:border-line-subtle lg:my-2 lg:ml-2 lg:h-[calc(100%-1rem)] lg:w-[calc(var(--hl-sidebar-rail)-0.5rem)] lg:gap-2 lg:bg-transparent"
        >
          {/* From lg the rail is two capsules, as in the reference: the
              sections up top, hugging their content, and the footer
              (settings, the panel toggle) as its own capsule at the foot. */}
          <div
            ref={railTopRef}
            className="relative flex min-h-0 w-full flex-1 flex-col lg:flex-none lg:rounded-[calc(var(--hl-radius-control)+8px)] lg:bg-slab lg:shadow-slab"
          >
            <span
              ref={railThumbRef}
              aria-hidden
              data-axis="y"
              className="hl-liquid rounded-md bg-nav-active lg:rounded-tile lg:bg-raised lg:shadow-raised"
            />
            <ul
              ref={railListRef}
              className="flex min-h-0 w-full flex-1 flex-col items-center gap-0.5 overflow-x-hidden overflow-y-auto overscroll-contain pt-2.5 pb-2 lg:gap-1.5 lg:py-2"
              /* The rail scrolls only on very short windows, and a scrollbar
                 would eat a third of its width when it does. */
              style={{ scrollbarWidth: "none" }}
            >
              {sections.map(renderRail)}
            </ul>
          </div>
          <span aria-hidden className="max-lg:hidden flex-1" />
          {(footerSections.length > 0 || railFooter) && (
            <div
              ref={railFootRef}
              className="relative flex w-full shrink-0 flex-col items-center gap-0.5 pt-1.5 pb-2.5 lg:gap-1.5 lg:rounded-[calc(var(--hl-radius-control)+8px)] lg:bg-slab lg:shadow-slab lg:py-2"
            >
              <span
                ref={railFootThumbRef}
                aria-hidden
                data-axis="y"
                className="hl-liquid rounded-md bg-nav-active lg:rounded-tile lg:bg-raised lg:shadow-raised"
              />
              <span aria-hidden className="mb-1 block h-px w-8 bg-line-subtle lg:hidden" />
              {footerSections.length > 0 && (
                <ul className="flex w-full flex-col items-center gap-0.5">
                  {footerSections.map(renderRail)}
                </ul>
              )}
              {railFooter}
            </div>
          )}
        </div>

        {/* ── Panel ──
            Width animates so the page slides rather than jumps; the inner
            column keeps its width so text never reflows mid-transition. */}
        <div
          className={cn(
            "h-full shrink-0 overflow-hidden bg-sidebar",
            /* From `lg` the panel is a floating card beside the rail. */
            /* The same sheet as the content slab beside it: same value, same
               radius, same shadow, same top and bottom edges. */
            "lg:my-2 lg:h-[calc(100%-1rem)] lg:rounded-[calc(var(--hl-radius-control)+8px)] lg:bg-slab",
            "transition-[width] duration-(--hl-duration-base) ease-out-hl motion-reduce:transition-none",
            panelVisible
              ? "w-(--hl-sidebar-panel) lg:shadow-slab max-lg:border-r max-lg:border-line-subtle lg:ml-2 lg:w-[calc(var(--hl-sidebar-panel)-0.5rem)]"
              : /* Closed, it is zero wide but its shadow's ring would still draw a line beside the rail (owner, 9 Dec 2026). */
                "w-0",
          )}
          aria-hidden={!panelVisible || undefined}
          inert={!panelVisible || undefined}
        >
          {shown && hasPanel(shown) && panelBody(shown)}
        </div>

        {/* ── Peek ── the same panel, floating over the page beside the
            rail; it slides in from under the rail and fades. Kept mounted
            once used, so the slide out plays too. */}
        <div
          ref={peekRef}
          className={cn(
            "absolute top-2 bottom-2 left-[calc(var(--hl-sidebar-rail)+0.5rem)] z-(--hl-z-drawer) overflow-hidden rounded-[calc(var(--hl-radius-control)+8px)] bg-slab shadow-modal max-lg:hidden",
            "transition-[opacity,transform] duration-[200ms,460ms] ease-(--hl-spring) motion-reduce:transition-none",
            peekOpen ? "translate-x-0 opacity-100" : "pointer-events-none -translate-x-3 opacity-0",
          )}
          aria-hidden={!peekOpen || undefined}
          inert={!peekOpen || undefined}
        >
          {peek &&
            hasPanel(peek) &&
            panelBody(
              peek,
              onPinPanel && (
                <button
                  type="button"
                  title="Keep the sidebar open"
                  aria-label="Keep the sidebar open"
                  onClick={() => {
                    setPreviewId(peek.id);
                    setPeekId(null);
                    onPinPanel();
                  }}
                  className="hl-focusable absolute top-4 right-3 flex size-8 items-center justify-center rounded-control text-fg-muted transition-colors duration-(--hl-duration-fast) hover:bg-nav-hover hover:text-fg"
                >
                  <Pin className="size-4" strokeWidth={1.7} />
                </button>
              ),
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

/* ── Rail item ───────────────────────────────────────────────────────────
   An icon in a capsule with a caption beneath — the caption is what lets a
   76px rail be learned rather than hovered. The selected section fills the
   capsule; the label goes to full ink. A summons anywhere in the section
   survives as a dot on the icon, so it is visible from every other page. */

function RailItem({
  section,
  href,
  selected,
  peeked = false,
  onPointerEnter,
  onPointerLeave,
  current,
  Link,
  onSelect,
}: {
  section: NavSection;
  href: string | null;
  selected: boolean;
  /** Its panel is the one peeking: it holds the hover look meanwhile. */
  peeked?: boolean;
  onPointerEnter?: (e: ReactPointerEvent) => void;
  onPointerLeave?: (e: ReactPointerEvent) => void;
  current: boolean;
  Link: LinkComponent;
  onSelect?: (e: { preventDefault: () => void }) => void;
}) {
  const Icon = section.icon;
  const summons = section.items.some(
    (i) => !i.unbuilt && ((i.count ?? 0) > 0 && i.countTone === "attention"),
  );

  const body = (
    <>
      <span
        data-liquid-on={selected ? "" : undefined}
        className={cn(
          "relative flex h-8 w-11 items-center justify-center rounded-md lg:size-11 lg:rounded-tile",
          "transition-[background-color,color,box-shadow] duration-(--hl-duration-base) ease-out-hl",
          /* The icon tile springs: a nudge up on hover, a squeeze on press. */
          "motion-safe:[transition:background-color_180ms_var(--hl-ease-out),color_180ms_var(--hl-ease-out),box-shadow_180ms_var(--hl-ease-out),transform_460ms_var(--hl-spring)]",
          "motion-safe:group-hover:-translate-y-px motion-safe:group-active:scale-[0.9]",
          /* Below lg the drawer keeps the blue wash. From lg, on the slab,
             the selected section is the signature blue on its icon over the
             panel's raised chip; no marker on the capsule's edge (owner, 8 Dec). */
          selected
            ? "bg-nav-active text-brand-text lg:bg-raised lg:text-(--hl-smoke-lit)"
            : peeked
              ? "bg-nav-hover text-fg"
              : "text-fg-muted group-hover:bg-nav-hover group-hover:text-fg",
        )}
      >
        <Icon className="size-[19px]" strokeWidth={selected ? 1.9 : 1.6} />
        {summons && (
          <span
            aria-hidden
            className="absolute top-1.5 right-1.5 size-[6px] rounded-full bg-attention shadow-[0_0_8px_1px_var(--hl-attention)]"
          />
        )}
      </span>
      <span
        className={cn(
          /* Icons only in the floating capsule, as in the reference; the
             name stays for screen readers and as the link's title. The
             drawer below lg keeps the caption. */
          "max-w-full truncate px-1 text-micro leading-none tracking-[-0.005em] lg:sr-only",
          selected ? "font-semibold text-fg" : "font-medium text-fg-muted group-hover:text-fg",
        )}
      >
        {section.label}
      </span>
    </>
  );

  const shared = "group flex w-[68px] flex-col items-center gap-1 rounded-control py-[5px] lg:w-auto lg:rounded-tile lg:py-0";

  if (!href) {
    return (
      <li onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave}>
        <span
          title={`${section.label}: not built yet`}
          aria-disabled="true"
          className={cn(shared, "cursor-default opacity-60")}
        >
          {body}
        </span>
      </li>
    );
  }

  return (
    <li className="relative z-(--hl-z-raised)" onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave}>
      <Link
        href={href}
        aria-current={current ? "page" : undefined}
        title={section.title ?? section.label}
        className={cn(shared, "hl-focusable")}
        onClick={onSelect}
      >
        {body}
      </Link>
    </li>
  );
}

/* ── Panel list ────────────────────────────────────────────────────────
   The section's pages. The current row's raised chip is one liquid surface
   that flows from row to row as the page changes (utils/liquid.ts). */

function PanelList({ section: s, activeHref, Link }: { section: NavSection; activeHref: string; Link: LinkComponent }) {
  const listRef = useRef<HTMLUListElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  useLiquidThumb(listRef, thumbRef, "y", `${s.id} ${activeHref}`);
  return (
    <ul
      ref={listRef}
      aria-label={s.title ?? s.label}
      className="relative flex min-h-0 flex-1 flex-col gap-px overflow-y-auto overscroll-contain px-3 pb-3"
    >
      <span ref={thumbRef} aria-hidden data-axis="y" className="hl-liquid rounded-md bg-raised shadow-raised" />
      {s.items.map((item, i) => (
        <Fragment key={item.href}>
          {item.group && item.group !== s.items[i - 1]?.group && (
            <li
              aria-hidden
              className="px-2 pt-3 pb-1 font-mono text-micro font-medium tracking-label text-fg-muted uppercase"
            >
              {item.group}
            </li>
          )}
          <PanelRow item={item} active={item.href === activeHref && !item.unbuilt} Link={Link} />
        </Fragment>
      ))}
    </ul>
  );
}

/* ── Panel row ───────────────────────────────────────────────────────────
   32px tall at radius 8, a 16px icon and a 13.5px label: the density of a
   Finder or Mail sidebar, which is the density of a list you scan rather
   than read. One component for links and unbuilt labels, so the two cannot
   drift apart. */

function PanelRow({
  item,
  active,
  Link,
}: {
  item: NavItem;
  active: boolean;
  Link: LinkComponent;
}) {
  const Icon = item.icon;
  const count = typeof item.count === "number" && item.count > 0 ? item.count : 0;

  /* One trailing mark, never two — a row carrying three is how a nav stops
     being scannable. */
  const trailing = item.unbuilt ? (
    <span className="shrink-0 text-micro tracking-[0.06em] text-fg-muted uppercase">Soon</span>
  ) : item.badge ? (
    <Badge variant={item.badge.variant ?? "ai"} size="sm">
      {item.badge.label}
    </Badge>
  ) : count ? (
    <CountPill value={count} tone={item.countTone ?? "muted"} />
  ) : item.hint ? (
    <kbd className="shrink-0 font-mono text-micro font-normal text-fg-muted">{item.hint}</kbd>
  ) : item.dot ? (
    <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-attention" />
  ) : null;

  const inner = (
    <>
      <Icon
        className={cn(
          "size-4 shrink-0 transition-colors duration-(--hl-duration-fast)",
          active ? "text-fg" : "text-fg-muted group-hover:text-fg",
        )}
        strokeWidth={active ? 1.9 : 1.7}
      />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {trailing}
    </>
  );

  const shared = cn(
    "hl-press group relative flex h-9 items-center gap-2.5 rounded-md px-3 text-ui tracking-[-0.006em]",
  );

  if (item.unbuilt) {
    /* A span, not a disabled link: there is no destination to disable. Out
       of the tab order for the same reason. `title` names it at every width. */
    return (
      <li>
        <span
          title={`${item.label}: not built yet`}
          aria-disabled="true"
          className={cn(shared, "cursor-default text-fg-muted/70")}
        >
          {inner}
        </span>
      </li>
    );
  }

  return (
    <li>
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        data-liquid-on={active ? "" : undefined}
        className={cn(
          shared,
          "hl-focusable z-(--hl-z-raised)",
          active
            ? /* The reference's current row: a white chip lifted off the
                 panel, ink label, no colour. Blue is kept for counts. */
              "bg-raised font-medium text-fg shadow-raised"
            : "text-fg-secondary hover:bg-nav-hover hover:text-fg",
        )}
      >
        {inner}
      </Link>
    </li>
  );
}

function CountPill({ value, tone }: { value: number; tone: CountTone }) {
  if (tone === "muted") {
    return <span className="hl-tabular shrink-0 text-caption text-fg-muted">{value}</span>;
  }
  return (
    <span key={value} className="hl-badge-pop hl-tabular flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-attention px-1 text-micro font-semibold text-attention-ink shadow-[0_0_8px_-1px_var(--hl-attention)]">
      {value}
    </span>
  );
}

/* ── Footer pieces ───────────────────────────────────────────────────────
   Exported because the app composes the footer, but the shapes belong to
   the design system. */

/** The plan/usage readout at the bottom of the panel. */
export function SidebarQuota({
  label,
  used,
  limit,
  className,
}: {
  label: string;
  used: number;
  limit: number;
  className?: string;
}) {
  const pct = limit > 0 ? Math.min(100, Math.max(0, (used / limit) * 100)) : 0;
  const text = `${used.toLocaleString()} / ${limit.toLocaleString()}`;

  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-callout bg-raised px-3 py-2.5 shadow-raised",
        className,
      )}
    >
      <div className="flex items-baseline justify-between gap-2 text-caption">
        <span className="truncate font-medium text-fg">{label}</span>
        <span className="hl-tabular shrink-0 text-fg-muted">{text}</span>
      </div>
      {/* `role="meter"`: a level within a known range, not task progress. */}
      <div
        role="meter"
        aria-label={label}
        aria-valuenow={used}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuetext={text}
        className="h-[5px] w-full overflow-hidden rounded-full bg-surface-active"
      >
        {/* A floor once anything is used: 8 of 1,000 is real usage, and a
            0.8% bar is invisible. Zero stays empty. */}
        <div
          className={cn(
            "h-full rounded-full bg-brand-vivid transition-[width] duration-(--hl-duration-slow) ease-out-hl motion-reduce:transition-none",
            used > 0 && "min-w-[5px]",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/** Shows or hides the section panel. Lives at the foot of the rail. */
export function SidebarCollapseButton({
  collapsed,
  onToggle,
  className,
}: {
  collapsed: boolean;
  onToggle: () => void;
  className?: string;
}) {
  const label = collapsed ? "Show sidebar" : "Hide sidebar";
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      title={label}
      aria-expanded={!collapsed}
      className={cn(
        "hl-focusable flex h-8 w-11 shrink-0 items-center justify-center rounded-md text-fg-muted lg:size-11 lg:rounded-tile",
        "transition-colors duration-(--hl-duration-fast) hover:bg-nav-hover hover:text-fg",
        className,
      )}
    >
      {collapsed ? (
        <PanelLeftOpen className="size-[17px]" strokeWidth={1.6} />
      ) : (
        <PanelLeftClose className="size-[17px]" strokeWidth={1.6} />
      )}
    </button>
  );
}
