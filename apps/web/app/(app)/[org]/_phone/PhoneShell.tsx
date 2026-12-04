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
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import {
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
 * The phone's top bar (design/mobile/PLAN.md §3.1). On a top-level screen it
 * carries the workspace; on a pushed screen, the way back. The page's own
 * `h1` is the large title; once it scrolls under this bar, the bar shows
 * the title small and centred, with a hairline beneath. Search and the bell
 * on the right, 44px targets.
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
  return (
    <header
      data-scrolled={scrolled ? "" : undefined}
      className={cn(
        "relative z-(--hl-z-sticky) grid h-[calc(52px+env(safe-area-inset-top))] shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1 bg-slab/85 px-1.5 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden print:hidden",
        "border-b border-transparent transition-colors duration-200 data-scrolled:border-line-subtle",
      )}
    >
      <div className="flex min-w-0 items-center">
        {parent?.href ? (
          <Link
            href={parent.href}
            className="hl-focusable hl-press flex h-11 min-w-0 items-center gap-0.5 rounded-[10px] pr-2 pl-1 text-[15px] text-brand-text"
          >
            <ChevronLeft className="size-6 shrink-0" strokeWidth={1.75} />
            <span className="truncate">{parent.label}</span>
          </Link>
        ) : (
          <div className="min-w-0 pl-1">{workspace}</div>
        )}
      </div>
      <p
        aria-hidden
        className={cn(
          "max-w-[46vw] truncate text-center text-[15px] font-semibold text-fg transition-[opacity,transform] duration-200",
          scrolled ? "opacity-100" : "translate-y-1 opacity-0",
        )}
      >
        {title}
      </p>
      <div className="flex items-center justify-end gap-0.5 pr-0.5">
        <button
          type="button"
          onClick={onSearch}
          aria-label="Search or jump to"
          aria-haspopup="dialog"
          className="hl-focusable hl-press flex size-11 items-center justify-center rounded-[10px] text-fg-secondary active:bg-hover"
        >
          <Search className="size-[21px]" strokeWidth={1.75} />
        </button>
        <div className="[&_a]:size-11 [&_a]:rounded-[10px] [&_svg]:size-[21px]">{bell}</div>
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
      : { label: "Ask", icon: Sparkles, href: ask, description: "Ask Huntloop" });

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
        <SheetRow icon={Sparkles} label="Ask Huntloop" note="A question about your pipeline, a company, a person" onClick={() => router.push(ask)} />
        <SheetRow
          icon={Search}
          label="Search or jump to"
          onClick={() => {
            setCreateOpen(false);
            p.onSearch();
          }}
        />
        {p.verbs.length > 0 && <hr className="mx-3 my-1.5 border-line-subtle" />}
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
  const go = (href: string) => {
    router.push(href);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={shown ? shown.label : "Menu"} hideTitle={!shown} size={shown ? "half" : "auto"}>
      {shown ? (
        <div>
          <SheetRow icon={ChevronLeft} label="All sections" onClick={() => setDrill(null)} />
          <hr className="mx-3 my-1 border-line-subtle" />
          {shown.items.map((item, i) => {
            const heading = item.group && item.group !== shown.items[i - 1]?.group ? item.group : null;
            return (
              <div key={item.href}>
                {heading && <p className="px-3 pt-3 pb-1 font-mono text-[11px] tracking-wider text-fg-faint uppercase">{heading}</p>}
                <SheetRow
                  icon={item.icon}
                  label={item.label}
                  selected={item.href === activeHref}
                  trailing={item.count ? <span className="rounded-[5px] bg-attention px-1.5 text-caption font-semibold text-attention-ink">{item.count}</span> : undefined}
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
                    "hl-focusable hl-press flex h-[84px] flex-col items-start justify-between rounded-[14px] border p-3 text-left",
                    lit ? "border-brand-border bg-brand-surface text-brand-text" : "border-line-subtle bg-surface text-fg",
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
          <hr className="mx-3 my-1.5 border-line-subtle" />
          {[...account.items.slice(0, -1), ...moreItems, ...account.items.slice(-1)].map((item) => (
            <MenuItemRow key={item.label} item={item} go={go} />
          ))}
        </div>
      )}
    </Sheet>
  );
}

/** A Menu item (href, action or inline choice) as a sheet row. */
function MenuItemRow({ item, go }: { item: MenuItem; go: (href: string) => void }) {
  const rule = item.separated ? <hr className="mx-3 my-1.5 border-line-subtle" /> : null;
  if (item.choices) {
    const { options, value, onChange } = item.choices;
    const Icon = item.icon;
    return (
      <>
        {rule}
        <div role="group" aria-label={item.label} className="flex min-h-[52px] items-center gap-3.5 px-3 text-[15px] text-fg">
          {Icon && <Icon className="size-5 shrink-0 text-fg-muted" strokeWidth={1.6} />}
          <span className="flex-1">{item.label}</span>
          <div className="flex gap-1 rounded-[10px] bg-well p-1">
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
                  className={cn("hl-focusable hl-press flex h-9 w-11 items-center justify-center rounded-[8px]", on ? "bg-surface text-fg shadow-raised" : "text-fg-muted")}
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

