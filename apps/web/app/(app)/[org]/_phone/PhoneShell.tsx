"use client";

import { useEffect, useState, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChartColumn, ChevronLeft, Ellipsis, Flame, Home as HomeIcon, ListTodo, Search, Sparkles, type LucideIcon } from "lucide-react";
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
import type { Trail } from "../../../../lib/navigation/registry";

/* ── The header ────────────────────────────────────────────────────────── */

/**
 * The top of a phone screen: the tools in a glass capsule at the right
 * (the assistant and the bell; search is in More), and nothing else. The page starts with
 * its own large title beside them. Once that title has scrolled away, a
 * second capsule rises in at the left with the page's name; a tap goes back
 * to the top, or, on a record, to the page above.
 */
export function PhoneHeader({
  trail,
  mainRef,
  bell,
  onAsk,
  pathname,
}: {
  trail: Trail | undefined;
  mainRef: RefObject<HTMLElement | null>;
  bell: ReactNode;
  /** Absent on the assistant's own page. */
  onAsk?: () => void;
  pathname: string;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [title, setTitle] = useState("");
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    setScrolled(el.scrollTop > 72);
    const onScroll = () => setScrolled(el.scrollTop > 72);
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
  const capsule = "hl-glass relative flex h-[52px] min-w-0 items-center rounded-full";
  const tool = "hl-focusable hl-press flex size-11 items-center justify-center rounded-full text-fg active:bg-hover";

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-(--hl-z-sticky) flex items-start justify-between gap-2 px-(--hl-gutter) pt-[calc(env(safe-area-inset-top)+14px)] lg:hidden print:hidden">
      <div className="pointer-events-auto flex min-w-0 text-fg">
        {scrolled && title ? (
          parent?.href ? (
            <Link href={parent.href} aria-label={`Back to ${parent.label}`} className={cn(capsule, "hl-focusable hl-press gap-0.5 pr-5 pl-2 text-body font-semibold motion-safe:animate-[hl-crumb-in_var(--hl-duration-base)_ease-out]")}>
              <ChevronLeft aria-hidden className="size-[22px] shrink-0 text-brand-text" strokeWidth={2.2} />
              <span className="truncate">{title}</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => mainRef.current?.scrollTo({ top: 0, behavior: "smooth" })}
              aria-label={`${title}. Back to top`}
              className={cn(capsule, "hl-focusable hl-press px-5 text-body font-semibold motion-safe:animate-[hl-crumb-in_var(--hl-duration-base)_ease-out]")}
            >
              <span className="truncate">{title}</span>
            </button>
          )
        ) : null}
      </div>
      {/* Not on a record: the way back and the record have the screen. */}
      <div className={cn(capsule, "pointer-events-auto shrink-0 px-1", parent?.href && "hidden", "[body:has(.c-split[data-open=true])_&]:hidden")}>
        {onAsk && (
          <button type="button" onClick={onAsk} aria-label="AI Assistant" aria-haspopup="dialog" className={tool}>
            <Sparkles aria-hidden className="size-[21px]" strokeWidth={1.9} />
          </button>
        )}
        {bell}
      </div>
    </header>
  );
}

/* ── The tab bar and its More sheet ──────────────────────────────────── */

/** The places on the bar's own tabs. Everything else is under More. */
const TAB_OF: Partial<Record<string, string>> = { home: "home", opportunities: "opportunities", needs: "needs", performance: "performance" };

export interface PhoneDockProps {
  org: string;
  sections: NavSection[];
  footerSections: NavSection[];
  activeHref: string;
  /** The place the page is in. */
  section: string | undefined;
  needsYou: number | null;
  scroller: RefObject<HTMLElement | null>;
  pathname: string;
  /** What may be made here, current section first. */
  verbs: { label: string; icon: LucideIcon; href: string; here: boolean }[];
  /** The workspace and project switchers. */
  workspace: ReactNode;
  account: { header: ReactNode; items: MenuItem[] };
  /** Help, What's new, the home page. */
  moreItems: MenuItem[];
  onSearch: () => void;
}

/**
 * The tab bar: Today, Discover, Needs you, Results and More. Hides while you
 * scroll down, while the keyboard is up, and while a screen's own action bar
 * holds the bottom.
 */
export function PhoneDock(p: PhoneDockProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const scrolledAway = useHideOnScroll(p.scroller, p.pathname);
  const keyboard = useKeyboardOpen();
  const claimed = useBottomClaimed();

  /* A new page closes the sheet that led to it. */
  const [shownFor, setShownFor] = useState(p.pathname);
  if (shownFor !== p.pathname) {
    setShownFor(p.pathname);
    setMenuOpen(false);
  }

  const active = p.section ? (TAB_OF[p.section] ?? "menu") : undefined;

  return (
    <>
      <Dock
        linkComponent={Link}
        hidden={scrolledAway || keyboard || claimed}
        activeKey={menuOpen ? "menu" : active}
        className="lg:hidden"
        tabs={[
          { key: "home", label: "Today", icon: HomeIcon, href: `/${p.org}/dashboard` },
          { key: "opportunities", label: "Discover", icon: Flame, href: `/${p.org}/opportunities` },
          { key: "needs", label: "Needs you", icon: ListTodo, href: `/${p.org}/needs-you`, count: p.needsYou },
          { key: "performance", label: "Results", icon: ChartColumn, href: `/${p.org}/performance` },
          { key: "menu", label: "More", icon: Ellipsis, onSelect: () => setMenuOpen(true), opensDialog: true },
        ]}
      />
      <MenuSheet {...p} open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}

/**
 * More: every place the bar has no tab for, what you can make, and then you:
 * the workspace, the project, the account, the theme and signing out.
 */
function MenuSheet({ open, onClose, sections, footerSections, activeHref, verbs, workspace, account, moreItems, onSearch }: PhoneDockProps & { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const rest = sections.filter((s) => !TAB_OF[s.id] && s.items.length > 0);
  const go = (href: string) => {
    router.push(href);
    onClose();
  };
  const shown = new Set([...rest, ...footerSections].flatMap((s) => s.items.map((i) => i.href)));
  const placeRow = (s: NavSection) => {
    return <SheetRow key={s.id} icon={s.icon} label={s.label} selected={s.items.some((i) => i.href === activeHref)} onClick={() => go(s.items[0]!.href)} />;
  };

  return (
    <Sheet open={open} onClose={onClose} title="More" hideTitle>
      <div className="flex flex-col gap-4 px-2 pt-1">
        <div className="px-3">{account.header}</div>
        <Group>
          {rest.flatMap(placeRow)}
          <SheetRow
            icon={Search}
            label="Search or jump to"
            onClick={() => {
              onClose();
              onSearch();
            }}
          />
          {footerSections.map(placeRow)}
        </Group>
        {verbs.length > 0 && (
          <Group label="New">
            {verbs.map((v) => (
              <SheetRow key={v.href} icon={v.icon} label={v.label} onClick={() => go(v.href)} />
            ))}
          </Group>
        )}
        <Group label="Workspace">{workspace}</Group>
        <Group label="You">
          {/* A page a row above already opens is left out. */}
          {[...account.items.slice(0, -1), ...moreItems, ...account.items.slice(-1)]
            .filter((item) => !(item.href && shown.has(item.href)))
            .map((item) => (
              <MenuItemRow key={item.label} item={{ ...item, separated: false }} go={go} />
            ))}
        </Group>
      </div>
    </Sheet>
  );
}

function Group({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <section aria-label={label}>
      {label && <p className="px-3 pb-1.5 text-caption font-semibold text-fg-muted">{label}</p>}
      <div className="overflow-hidden rounded-callout bg-well p-1">{children}</div>
    </section>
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
          <div className="flex gap-0.5 rounded-button bg-(--hl-btn-neutral) p-[3px]">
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
                  className={cn("hl-focusable hl-press flex h-9 w-11 items-center justify-center rounded-button", on ? "bg-segment text-fg shadow-raised" : "text-fg-muted")}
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

