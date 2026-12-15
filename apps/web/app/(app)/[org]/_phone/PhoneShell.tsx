"use client";

import { useEffect, useMemo, useState, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Home as HomeIcon,
  LayoutGrid,
  Search,
  Send,
  type LucideIcon,
} from "lucide-react";
import {
  AssistantIcon,
  BrandMark,
  Dock,
  Sheet,
  SheetRow,
  cn,
  useBottomClaimed,
  useHideOnScroll,
  useKeyboardOpen,
  type MenuItem,
  type NavSection,
} from "@huntloop/ui";
import type { SectionId, Trail } from "../../../../lib/navigation/registry";
import type { ResolvedDockAction } from "./dock-action";

/* ── The header ────────────────────────────────────────────────────────── */

/**
 * The phone's top bar (design/mobile/PLAN.md §3.1), in the dock's material
 * (owner, 8 Dec): two capsules of smoked glass floating over the page, no
 * bar behind them and no line under it. Like the dock, it is out of the
 * flow: the page starts under it (`<main>`'s `--hl-phone-bar` top
 * padding) and scrolls beneath the capsules, and the gap between them lets
 * taps through.
 *
 *  · Left, where you are. Home: the workspace, which is also its switcher.
 *    A section's page: the mark and the section's name ("Discover"). Once
 *    the page's `h1` scrolls under the bar, the name gives way to the page's
 *    own title, rising in. A pushed screen: `‹ Parent`, the way back.
 *  · Right, search and the bell, each a full 44px target, in one capsule.
 *    The section's name is a button: a tap scrolls back to the top.
 *
 * The capsules are the dock's glass, which follows the theme: light in light
 * mode, dark in dark (owner, 9 Dec 2026).
 */
export function PhoneHeader({
  trail,
  mainRef,
  workspace,
  bell,
  onSearch,
  pathname,
}: {
  trail: Trail | undefined;
  mainRef: RefObject<HTMLElement | null>;
  workspace: ReactNode;
  bell: ReactNode;
  onSearch: () => void;
  pathname: string;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [title, setTitle] = useState("");
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    setScrolled(el.scrollTop > 56);
    const onScroll = () => setScrolled(el.scrollTop > 56);
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [mainRef, pathname]);
  useEffect(() => {
    /* The page's own name once it has rendered: a record's h1 is its name. */
    const read = () => setTitle(document.querySelector("#main h1")?.textContent?.replace(/\s+/g, " ").trim() || trail?.current.label || "");
    read();
    const t = setTimeout(read, 400);
    return () => clearTimeout(t);
  }, [pathname, trail]);

  const parent = trail?.ancestors.filter((a) => a.href).at(-1);
  const section = trail?.section?.label;
  /* What the left capsule says on a section's page: the section, then the
     page once its heading has gone under the bar. */
  const here = scrolled && title ? title : section;
  const capsule = "hl-smoke-float flex h-11 min-w-0 items-center rounded-md";

  return (
    <header
      className={cn(
        "pointer-events-none absolute inset-x-0 top-0 z-(--hl-z-sticky) flex h-(--hl-phone-bar) items-center justify-between gap-2 px-(--hl-gutter) pt-[env(safe-area-inset-top)] lg:hidden print:hidden",
      )}
    >
      <div className="pointer-events-auto flex min-w-0 text-fg">
        {parent?.href ? (
          <Link
            href={parent.href}
            className={cn(capsule, "hl-focusable hl-press gap-0.5 pr-4 pl-1.5 text-ui font-medium")}
          >
            <ChevronLeft className="size-5 shrink-0" strokeWidth={1.9} />
            <span className="truncate">{scrolled && title ? title : parent.label}</span>
          </Link>
        ) : section ? (
          /* A tap goes back to the top of the page, as a phone's title bar
             does; otherwise the capsule looked like a control and did nothing. */
          <button
            type="button"
            onClick={() => mainRef.current?.scrollTo({ top: 0, behavior: "smooth" })}
            aria-label={`${here ?? ""}. Back to top`}
            className={cn(capsule, "hl-focusable hl-press gap-2 pr-4 pl-3")}
          >
            <BrandMark aria-hidden className="size-5 shrink-0" />
            {/* Keyed, so each change of name rises in rather than snapping. */}
            <span key={here} className="truncate text-ui font-semibold tracking-[-0.01em] motion-safe:animate-[hl-crumb-in_var(--hl-duration-base)_ease-out]">
              {here}
            </span>
          </button>
        ) : (
          <div className={cn(capsule, "px-1 [&>button]:h-9 [&>button]:rounded-control")}>{workspace}</div>
        )}
      </div>
      <div className={cn(capsule, "pointer-events-auto shrink-0 text-fg")}>
        <button
          type="button"
          onClick={onSearch}
          aria-label="Search or jump to"
          aria-haspopup="dialog"
          className="hl-focusable hl-press flex size-11 items-center justify-center rounded-md text-fg-secondary active:bg-hover"
        >
          <Search className="size-5" strokeWidth={1.75} />
        </button>
        {/* Only the bell's own trigger (a direct child of its root), never
            what it opens: its sheet renders inside the same element, and a
            descendant rule turned every button in it into a 36px circle. */}
        <div className="[&>div>button]:size-11 [&>div>button]:rounded-md [&>div>button>svg]:size-5 [&>div>span>button]:size-11 [&>div>span>button]:rounded-md [&>div>span>button>svg]:size-5">{bell}</div>
      </div>
    </header>
  );
}

/* ── The dock and its two sheets ─────────────────────────────────────── */

/** Sections on the dock's own tabs. Everything else is under Menu. */
const DOCK_SECTION: Partial<Record<SectionId | "home", string>> = { home: "home", discover: "discover", outreach: "outreach" };

export interface PhoneDockProps {
  org: string;
  sections: NavSection[];
  footerSections: NavSection[];
  activeHref: string;
  /** The section the page is in; `home` for Home. */
  section: SectionId | "home" | undefined;
  needsYou: number | null;
  scroller: RefObject<HTMLElement | null>;
  pathname: string;
  /** The screen's own action, if it gave one. */
  pageAction: ResolvedDockAction | null;
  /** What may be made here, current section first. */
  verbs: { label: string; icon: LucideIcon; href: string; here: boolean }[];
  account: { header: ReactNode; items: MenuItem[] };
  /** Help, What's new, the home page. */
  moreItems: MenuItem[];
  onSearch: () => void;
}

/**
 * The floating dock (design/mobile/PLAN.md §3.2–3.4) with its Menu sheet and
 * its Create sheet. Hides while you scroll down, while the keyboard is up,
 * and while a screen's own action bar holds the bottom.
 */
export function PhoneDock(p: PhoneDockProps) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const scrolledAway = useHideOnScroll(p.scroller, p.pathname);
  const keyboard = useKeyboardOpen();
  const claimed = useBottomClaimed();

  /* A new page closes whatever sheet led to it. */
  const [shownFor, setShownFor] = useState(p.pathname);
  if (shownFor !== p.pathname) {
    setShownFor(p.pathname);
    setMenuOpen(false);
    setCreateOpen(false);
  }

  const ask = `/${p.org}/assistant`;
  const sectionVerb = p.verbs.find((v) => v.here);
  const action: ResolvedDockAction = p.pageAction ??
    (p.section === "discover" && sectionVerb
      ? { label: "Research", icon: sectionVerb.icon, href: sectionVerb.href, description: sectionVerb.label }
      : { label: "Ask", icon: AssistantIcon, href: ask, description: "Ask Huntloop" });

  const active = (p.section && DOCK_SECTION[p.section]) || (p.section ? "menu" : undefined);
  const sectionHref = (id: string, fallback: string) =>
    p.sections.find((s) => s.id === id)?.items[0]?.href ?? fallback;

  return (
    <>
      <Dock
        linkComponent={Link}
        hidden={scrolledAway || keyboard || claimed}
        activeKey={menuOpen ? "menu" : active}
        className="lg:hidden"
        tabs={[
          { key: "home", label: "Home", icon: HomeIcon, href: `/${p.org}/dashboard` },
          { key: "discover", label: "Discover", icon: Compass, href: sectionHref("discover", `/${p.org}/opportunities`) },
          { key: "outreach", label: "Outreach", icon: Send, href: sectionHref("outreach", `/${p.org}/needs-you`), count: p.needsYou },
          { key: "menu", label: "Menu", icon: LayoutGrid, onSelect: () => setMenuOpen(true), opensDialog: true },
        ]}
        action={{
          label: action.label,
          icon: action.icon,
          description: action.description,
          href: action.href,
          onPress: action.onPress,
        }}
        onActionMenu={() => setCreateOpen(true)}
      />
      <MenuSheet {...p} open={menuOpen} onClose={() => setMenuOpen(false)} />
      <Sheet open={createOpen} onClose={() => setCreateOpen(false)} title="Create" description="Everything you can start from here.">
        <SheetRow icon={AssistantIcon} label="Ask Huntloop" note="A question about your pipeline, a company, a person" onClick={() => router.push(ask)} />
        <SheetRow
          icon={Search}
          label="Search or jump to"
          onClick={() => {
            setCreateOpen(false);
            p.onSearch();
          }}
        />
        {p.verbs.length > 0 && <hr className="my-2 border-0" />}
        {p.verbs.map((v) => (
          <SheetRow key={v.href} icon={v.icon} label={v.label} onClick={() => router.push(v.href)} />
        ))}
      </Sheet>
    </>
  );
}

/**
 * Menu (§3.2): every section as a tile, a tap opens its pages within the
 * sheet; then the account, the theme, help and signing out. The dock's four
 * tabs cover the daily loop; this covers everything else in two taps.
 */
function MenuSheet({
  open,
  onClose,
  sections,
  footerSections,
  activeHref,
  account,
  moreItems,
}: PhoneDockProps & { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const all = useMemo(() => [...sections, ...footerSections].filter((s) => s.id !== "home" && s.items.length > 0), [sections, footerSections]);
  const [drill, setDrill] = useState<string | null>(null);
  useEffect(() => {
    if (!open) setDrill(null);
  }, [open]);
  const shown = all.find((s) => s.id === drill);
  const tileHrefs = new Set(all.flatMap((s) => s.items.map((i) => i.href)));
  const go = (href: string) => {
    router.push(href);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={shown ? shown.label : "Menu"} hideTitle={!shown} size={shown ? "half" : "auto"}>
      {shown ? (
        <div>
          <SheetRow icon={ChevronLeft} label="All sections" onClick={() => setDrill(null)} />
          <hr className="my-1 border-0" />
          {shown.items.map((item, i) => {
            const heading = item.group && item.group !== shown.items[i - 1]?.group ? item.group : null;
            return (
              <div key={item.href}>
                {heading && <p className="px-3 pt-3 pb-1 font-mono text-micro tracking-wider text-fg-faint uppercase">{heading}</p>}
                <SheetRow
                  icon={item.icon}
                  label={item.label}
                  selected={item.href === activeHref}
                  trailing={item.count ? <span className="rounded-sm bg-attention px-1.5 text-caption font-semibold text-attention-ink">{item.count}</span> : undefined}
                  onClick={() => go(item.href)}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div>
          <div className="px-3 pt-1 pb-3">{account.header}</div>
          <div className="grid grid-cols-3 gap-2 px-1 pb-2">
            {all.map((s) => {
              const Icon = s.icon;
              const lit = s.items.some((i) => i.href === activeHref);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => (s.items.length === 1 ? go(s.items[0]!.href) : setDrill(s.id))}
                  aria-current={lit || undefined}
                  className={cn(
                    "hl-focusable hl-press flex h-[84px] flex-col items-start justify-between rounded-md p-3 text-left",
                    /* Tone, not outline: a tile is a step off the sheet; the
                       section you are in is the brand's. */
                    lit ? "bg-brand-surface text-brand-text" : "bg-surface-hover text-fg",
                  )}
                >
                  <Icon className="size-5" strokeWidth={1.7} />
                  <span className="flex w-full items-center justify-between gap-1 text-ui font-medium">
                    <span className="truncate">{s.label}</span>
                    {s.items.length > 1 && <ChevronRight className="size-3.5 shrink-0 text-fg-faint" />}
                  </span>
                </button>
              );
            })}
          </div>
          <hr className="my-2 border-0" />
          {/* A row whose page a tile above already opens is left out: the
              sheet listed "Workspace settings" and "Integrations" under the
              Settings tile that leads to both. */}
          {[...account.items.slice(0, -1), ...moreItems, ...account.items.slice(-1)]
            .filter((item) => !(item.href && tileHrefs.has(item.href)))
            .map((item) => (
            <MenuItemRow key={item.label} item={item} go={go} />
          ))}
        </div>
      )}
    </Sheet>
  );
}

/** A Menu item (href, action or inline choice) as a sheet row. */
function MenuItemRow({ item, go }: { item: MenuItem; go: (href: string) => void }) {
  const rule = item.separated ? <hr className="my-2 border-0" /> : null;
  if (item.choices) {
    const { options, value, onChange } = item.choices;
    const Icon = item.icon;
    return (
      <>
        {rule}
        <div role="group" aria-label={item.label} className="flex min-h-[52px] items-center gap-3.5 px-3 text-lead text-fg">
          {Icon && <Icon className="size-5 shrink-0 text-fg-muted" strokeWidth={1.6} />}
          <span className="flex-1">{item.label}</span>
          <div className="flex gap-1 rounded-md bg-well p-1">
            {options.map((o) => {
              const OIcon = o.icon;
              const on = value === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={on}
                  aria-label={o.label}
                  onClick={() => onChange(o.value)}
                  className={cn("hl-focusable hl-press flex h-9 w-11 items-center justify-center rounded-control", on ? "bg-surface text-fg shadow-raised" : "text-fg-muted")}
                >
                  <OIcon className="size-4" strokeWidth={1.75} />
                </button>
              );
            })}
          </div>
        </div>
      </>
    );
  }
  return (
    <>
      {rule}
      <SheetRow
        icon={item.icon}
        label={item.label}
        tone={item.tone === "danger" ? "danger" : "default"}
        disabled={item.disabled}
        onClick={() => {
          if (item.href) {
            if (item.external) window.open(item.href, "_blank", "noreferrer");
            else go(item.href);
          } else item.onSelect?.();
        }}
      />
    </>
  );
}

