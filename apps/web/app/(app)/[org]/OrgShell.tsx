"use client";

import { searchRecordsAction } from "./search-actions";
import { getContinueAction, getShellCountsAction, type ShellCounts } from "./shell-actions";
import { NotificationAnnouncer, NotificationBell } from "./NotificationBell";
import { useLiveValue } from "../../../lib/use-live-counts";
import { askAction, paletteActions } from "../../../lib/palette-actions";
import { isTyping, pushRecent, readRecent, singleKeysOn } from "../../../lib/shortcuts";
import { PageCommandsProvider, runFocusCommand, usePageCommandState } from "../../../lib/page-commands";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AssistantIcon,
  Breadcrumbs,
  Sidebar,
  ThemeCycleButton,
  SidebarQuota,
  TopBar,
  TopBarSearch,
  sectionHasPanel,
  useInputModality,
  type JumpToGroup,
  type TopBarSide,
} from "@huntloop/ui";
import type { ShellChrome } from "../../../lib/data/chrome";
import { buildNav } from "../../../lib/navigation/nav";
import { activeNavRoute, hrefFor, trailFor, type SectionId } from "../../../lib/navigation/registry";
import { AccountMenu, useAccountMenu } from "./AccountMenu";
import { CreateMenu, MoreMenu, createVerbs, useHelpMenu } from "./BarMenus";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";
import { ProjectSwitcher, type SwitcherProject } from "./ProjectSwitcher";
import { AssistantPanel } from "./AssistantPanel";
import { UsageChip } from "./UsageChip";
import dynamic from "next/dynamic";
import { BookOpen, Home, Megaphone, MessageSquare, PanelLeftClose, PanelLeftOpen, Plus } from "lucide-react";
import { PullToRefresh, useMedia, type MenuItem } from "@huntloop/ui";
import { PhoneDock, PhoneHeader } from "./_phone/PhoneShell";
import { DockActionProvider, type ResolvedDockAction } from "./_phone/dock-action";

const ASSISTANT_OPEN_KEY = "hl:assistant-open";

/* The corner companion: loaded after the page, never server-rendered, so it
   costs nothing on first paint and never shifts the layout. */
const Companion = dynamic(() => import("./_companion/Companion").then((m) => m.Companion), { ssr: false });

const PANEL_KEY = "hl:sidebar-panel";

/**
 * Client-side nav shell. Icon components (lucide-react) can't cross the
 * server→client boundary as props — React can only serialize plain data
 * from a Server Component into a Client Component, not component
 * references — so the nav is built HERE, from the route registry's plain
 * data, rather than in the server layout and passed down.
 */
/** What the signed-in person may do here, for the bar's menus. */
export interface ShellAccess {
  demo: boolean;
  role: string | null;
  write: boolean;
  admin: boolean;
}

export function OrgShell({
  org,
  chrome,
  access,
  projects,
  children,
}: {
  org: string;
  chrome: ShellChrome;
  access: ShellAccess;
  /** The project switcher (0090). Absent before projects exist. */
  projects?: { list: SwitcherProject[]; currentId: string | null; live: boolean };
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  /** Section panel hidden — desktop only, where the sidebar is in flow.
      Remembered per browser: it is a preference about this screen, not
      state anyone else needs. Read after mount so the server render and
      the first client render agree. */
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    try {
      if (localStorage.getItem(PANEL_KEY) === "hidden") setCollapsed(true);
    } catch {
      /* Storage blocked — the panel simply starts open. */
    }
  }, []);
  const togglePanel = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(PANEL_KEY, next ? "hidden" : "shown");
    } catch {
      /* Not remembered; still toggled. */
    }
  };
  /** Below lg the app is a phone app (design/mobile/PLAN.md): a dock and
      sheets instead of the drawer, and no corner companion. False on the
      server, so the companion only ever loads where it belongs. */
  const desktop = useMedia("(min-width: 1024px)");
  /** The action the current screen gives the dock's centre key. */
  const [pageAction, setPageAction] = useState<ResolvedDockAction | null>(null);
  /** Submitted by the account menu's "Sign out". See the item for why. */
  const signOutForm = useRef<HTMLFormElement>(null);

  /*
   * Fade only what changes (the transition reference): on a new route the
   * page inside the slab eases in over 220ms while the stage, the rail, the
   * panel and the top bar stay exactly where they were. The Web Animations
   * API rather than a remount, so nothing in the page loses its state, and
   * nothing at all under reduced motion. Skipped on first paint.
   */
  const mainRef = useRef<HTMLElement>(null);
  /* Focus rings for keyboard use, not after a tap (utils/modality.ts). */
  useInputModality();
  const firstPath = useRef(true);
  useEffect(() => {
    if (firstPath.current) {
      firstPath.current = false;
      return;
    }
    const el = mainRef.current;
    if (!el || typeof el.animate !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.animate(
      [
        { opacity: 0.3, transform: "translateY(10px) scale(0.995)" },
        { opacity: 1, transform: "none" },
      ],
      /* The shared spring (tokens.css): the page rises and settles. */
      {
        duration: 460,
        easing: getComputedStyle(document.documentElement).getPropertyValue("--hl-spring").trim() || "cubic-bezier(0.16, 1, 0.3, 1)",
      },
    );
  }, [pathname]);
  /** The jump-to palette. Opened from the top bar's search field; the
      Sidebar still binds ⌘K and supplies the destinations. */
  const [jumpOpen, setJumpOpen] = useState(false);
  /** The AI Assistant panel (redesign §6.5). Remembered per browser. */
  const [askOpen, setAskOpen] = useState(false);
  useEffect(() => {
    try {
      /* Reopened only where it docks beside the page; below lg it would cover it. */
      if (localStorage.getItem(ASSISTANT_OPEN_KEY) === "1" && window.matchMedia("(min-width: 1024px)").matches) setAskOpen(true);
    } catch {
      /* starts closed */
    }
  }, []);
  const toggleAsk = (next?: boolean) => {
    setAskOpen((o) => {
      const v = next ?? !o;
      try {
        localStorage.setItem(ASSISTANT_OPEN_KEY, v ? "1" : "0");
      } catch {
        /* not remembered */
      }
      return v;
    });
  };
  /* ⌘J / Ctrl+J opens and closes it from anywhere, even inside a field:
     it is a modifier chord, so it cannot be typed by accident. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "j") {
        e.preventDefault();
        toggleAsk();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  /* The full page is the same conversation; the panel would only repeat it. */
  const onAssistantPage = pathname.split("/").slice(2).join("/") === "assistant";

  /*
   * The sections, their pages and why each is where it is live in the route
   * registry (`lib/navigation/registry.ts`), which the palette, the audit and
   * (next) the location trail read too. Built here rather than in the server
   * layout because it attaches icon components, which cannot cross the
   * server→client boundary as props.
   */
  /* The Needs-you count and the bell's unread counts, kept fresh across
     client navigations (M-6, nav steps 6 and 8). A null Needs-you answer is
     a failed read: keep the last numbers and back off. */
  const rendered = useMemo<ShellCounts>(
    () => ({ needsYou: chrome.needsYou, unread: chrome.unread }),
    [chrome.needsYou, chrome.unread],
  );
  const [counts, refreshCounts] = useLiveValue(
    rendered,
    async () => {
      const next = await getShellCountsAction(org);
      if (next.needsYou === null) throw new Error("count unavailable");
      return next;
    },
    pathname,
  );
  const needsYou = counts.needsYou;
  const { sections, footerSections } = useMemo(
    () => buildNav({ org, flags: { exchange: chrome.exchange }, needsYou }),
    [org, chrome.exchange, needsYou],
  );

  /*
   * The command bar before anything is typed (PLAN.md §5.4): Continue (the
   * top of Needs you, asked when it opens), Recent (this device), Create
   * (what this role may make). Each group shows only when it has something.
   */
  const [suggestions, setSuggestions] = useState<JumpToGroup[]>([]);
  /* What the current page registered for "On this page" (usePageCommands). */
  const [pageCommands, setPageCommands] = usePageCommandState(pathname);
  const section = trailFor(pathname)?.section?.id;
  useEffect(() => {
    if (!jumpOpen) return;
    let live = true;
    const create = createVerbs(org, access, section, chrome.exchange).map((v) => ({ label: v.label, href: v.href, icon: v.icon, group: "Create" }));
    const recent = readRecent(org).filter((r) => r.href !== pathname).map((r) => ({ ...r, group: "Recent" }));
    setSuggestions([{ label: "Recent", items: recent }, { label: "Create", items: create }]);
    getContinueAction(org)
      .then((items) => {
        if (live) setSuggestions([{ label: "Continue", items: items.map((i) => ({ ...i, group: "Needs you" })) }, { label: "Recent", items: recent }, { label: "Create", items: create }]);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [jumpOpen]); // asked once per opening; the rest is read at that moment

  /* Recent: what this page is called once it has rendered, its h1 when it
     has one (a record's name), else the registry's label. */
  useEffect(() => {
    const t = setTimeout(() => {
      const h1 = document.querySelector("#main h1")?.textContent?.replace(/\s+/g, " ").trim();
      const label = h1 || trailFor(pathname)?.current.label;
      if (label) pushRecent(org, { label, href: pathname });
    }, 1200);
    return () => clearTimeout(t);
  }, [org, pathname]);

  /* `/` opens the command bar when focus is not in a field, unless the
     person turned single-key shortcuts off (More → Single-key shortcuts). */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || !singleKeysOn()) return;
      e.preventDefault();
      setJumpOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* Stable across renders, because the Sidebar binds ⌘K against it. The
     drawer closes on a jump for the same reason it closes on Escape: below
     lg it covers the page the user just asked to see. */
  const jumpTo = useMemo(
    () => ({
      onNavigate: (href: string) => {
        /* A page command that focuses the page's own control (§5.4). */
        if (runFocusCommand(href)) return;
        router.push(href);
      },
      onSearch: async (q: string) => {
        const res = await searchRecordsAction(org, q);
        if (!res.ok) throw new Error(res.error);
        return res.data ?? [];
      },
      /* UX-15: verbs for what was typed, each a link to a screen that already
         takes it as a parameter. See `lib/palette-actions.ts`. */
      onActions: (q: string) => paletteActions(org, q, { canSpend: access.write }),
      /* Fills the question in on Ask Huntloop; nothing spends from here. */
      onAsk: (q: string) => askAction(org, q, { canSpend: access.write }),
      suggestions,
      commands: pageCommands.map((c) => ({ ...c, group: "On this page" })),
      open: jumpOpen,
      onOpenChange: setJumpOpen,
    }),
    [router, jumpOpen, org, access.write, suggestions, pageCommands],
  );

  /* The route's own row, or its nearest ancestor's: a detail page
     (/opportunities/alphio-ai) lights its list, and /settings/icp never also
     lights /settings. From the registry's parent chain, so it is the same
     answer the location trail will give. */
  const activeRoute = activeNavRoute(pathname);
  const activeHref = activeRoute ? hrefFor(org, activeRoute) : "";

  /* The bar's left block matches the sidebar at `lg`: both columns, the rail
     alone when the person hid the panel, or its own width on a section with
     no panel (Home), so the workspace name never disappears from the page
     everyone lands on. */
  const activeSection = [...sections, ...footerSections].find((s) =>
    s.items.some((i) => i.href === activeHref),
  );
  const side: TopBarSide = !sectionHasPanel(activeSection) ? "auto" : collapsed ? "rail" : "panel";
  /* Where this page is, from the same registry. The section is the one the
     sidebar lit, should a page ever sit in two. */
  const trail = trailFor(pathname, activeSection?.id as SectionId | undefined);
  const compactSwitcher = side === "rail";

  /* One account menu, opened from the avatar on wider screens and from
     the dock's Menu sheet on a phone. */
  const accountProps = { org, chrome, access, onSignOut: () => signOutForm.current?.requestSubmit() };
  const account = useAccountMenu(accountProps);
  const help = useHelpMenu(org);
  /* Help and the rest of More, for the phone's Menu sheet. */
  const helpHref = process.env.NEXT_PUBLIC_HELP_URL;
  const feedbackHref = process.env.NEXT_PUBLIC_FEEDBACK_URL;
  const phoneMore: MenuItem[] = [
    ...(helpHref ? [{ label: "Help & docs", icon: BookOpen, href: helpHref, external: true, separated: true }] : []),
    ...(feedbackHref ? [{ label: "Send feedback", icon: MessageSquare, href: feedbackHref, external: true }] : []),
    { label: "What’s new", icon: Megaphone, href: `/${org}/whats-new`, separated: !helpHref },
    { label: "Huntloop home page", icon: Home, href: "/" },
  ];

  return (
    /*
      One scroller, not two. The shell is exactly one viewport tall and only
      <main> scrolls. `relative` makes this box the containing block for
      absolutely positioned descendants: without it, every `sr-only` span in a
      page (the fact/inference labels alone number dozens) is positioned
      against the document, escapes the overflow clip, and stretches <html>
      past the viewport — a second scrollbar that drags the whole shell,
      sidebar and top bar included, off-screen. `h-dvh` rather than
      `h-screen` because 100vh on mobile includes the collapsing URL bar,
      which produces the same double scroll on phones.

      Print: the fixed-height scroll container would print one screenful, so
      for paper it becomes ordinary flow and the chrome goes (§9.1c — the
      share report is the page this exists for).
    */
    <div className="hl-app relative flex h-dvh flex-col overflow-hidden bg-canvas print:block print:h-auto print:overflow-visible print:bg-white">
      {/*
        Skip link. Every authenticated page renders ~17 nav items before
        <main>, so without this a keyboard or screen-reader user tabs the
        entire sidebar again on every single page load (audit A11Y-02).

        It must be the first focusable thing in the document, which is why it
        sits above the scrim and the sidebar rather than somewhere tidier.

        Hidden until focused — `sr-only` keeps it in the accessibility tree and
        out of the visual design; `focus:not-sr-only` brings it back with real
        geometry. `display:none` would have removed it from the tab order,
        which is the usual way this gets built and the way that does nothing.
      */}
      <a
        href="#main"
        className="hl-focusable sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-(--hl-z-skip) focus:rounded-md focus:border focus:border-line-subtle focus:bg-surface focus:px-3 focus:py-2 focus:text-ui focus:font-medium focus:text-fg"
      >
        Skip to content
      </a>

      {/* Below lg: the phone's own header (design/mobile/PLAN.md §3.1). */}
      <PhoneHeader
        trail={trail}
        mainRef={mainRef}
        pathname={pathname}
        onSearch={() => setJumpOpen(true)}
        workspace={
          <WorkspaceSwitcher org={org} orgName={chrome.orgName} planLabel={chrome.planLabel} role={access.role} compact={false} hideOnPhone={false} />
        }
        bell={
          <NotificationBell
            org={org}
            counts={counts.unread}
            needsYou={needsYou}
            exchange={chrome.exchange}
            canAdmin={access.admin && !access.demo}
            onChanged={refreshCounts}
          />
        }
      />

      <TopBar
        className="max-lg:hidden print:hidden"
        side={side}
        start={
          /*
           * The workspace, not the product.
           *
           * This used to read "Huntloop" beside the mark, which is the one
           * thing a signed-in user already knows and never needs the
           * top bar to tell them. What they do need, especially anyone in
           * more than one workspace, is which workspace they are looking
           * at and what it is paying for, so the header states both and
           * doubles as the switcher. With the panel hidden it is the mark
           * alone, centred over the rail; the name stays in its accessible
           * name.
           */
          <div className="flex min-w-0 items-center gap-0.5">
            <WorkspaceSwitcher
              org={org}
              orgName={chrome.orgName}
              planLabel={chrome.planLabel}
              role={access.role}
              compact={compactSwitcher}
              hideOnPhone={Boolean(trail && trail.ancestors.length > 0)}
            />
            {projects && projects.list.length > 0 && (
              <ProjectSwitcher
                org={org}
                projects={projects.list}
                currentId={projects.currentId}
                live={projects.live}
                hideOnPhone
              />
            )}
          </div>
        }
        /*
          Opens the jump-to palette the Sidebar builds and binds ⌘K for.
          This was once `() => {}`, a search field for a shortcut nothing
          bound (audit UX-02).
        */
        location={
          trail && (
            <Breadcrumbs
              section={trail.section?.label}
              ancestors={trail.ancestors}
              current={trail.current.label}
              pageKey={pathname}
              linkComponent={Link}
            />
          )
        }
        command={
          <TopBarSearch onClick={() => setJumpOpen(true)} />
        }
        end={
          <>
            {/* The icon strip (PLAN.md §5.10): Create, the bell, More. Then
                the account menu, which is a person, not a tool. Feedback and
                Help moved into More. */}
            <UsageChip org={org} quota={chrome.quota} planLabel={chrome.planLabel} />
            {/* Below `sm` the bar is ☰, the workspace, search, the bell and
                More: the assistant, Create and the account menu open from
                More instead (`phoneExtras`), so nothing is squeezed. */}
            {!onAssistantPage && (
              <button
                type="button"
                onClick={() => toggleAsk()}
                aria-pressed={askOpen}
                aria-keyshortcuts="Meta+J Control+J"
                title="AI Assistant (⌘J)"
                className={[
                  /* Solid Huntloop blue, white words, and the star turning
                     through light colours, the dock key's hl-ai-flow (owner,
                     9 Dec 2026: "make the ai assistant color blue, the ai logo
                     with gradient animating"). Open, it sits a step deeper. */
                  "hl-focusable mr-1 inline-flex h-8 max-sm:hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-control px-3 text-ui font-semibold text-(--hl-btn-primary-ink) transition-[background-color,box-shadow] duration-(--hl-duration-fast)",
                  "[--hl-dock-ai-1:#ffffff] [--hl-dock-ai-2:#c4d5ff] [--hl-dock-ai-3:#ffc9ec]",
                  askOpen ? "bg-(--hl-btn-primary-active)" : "bg-(--hl-btn-primary) hover:bg-(--hl-btn-primary-hover)",
                ].join(" ")}
              >
                <AssistantIcon aria-hidden className="hl-ai-flow size-4" strokeWidth={2} />
                <span className="max-sm:sr-only">AI Assistant</span>
              </button>
            )}
            {/* The bell is always last (owner, 9 Dec 2026: "the notification be
                the rightmost"). From lg the avatar and help live in the rail
                (AccountMenu place="rail"); below it, More and the avatar
                stay here, before the bell. */}
            <div className="flex items-center gap-0.5">
              <div className="contents max-sm:hidden">
                <CreateMenu org={org} access={access} section={trail?.section?.id} exchange={chrome.exchange} />
              </div>
              <div className="contents lg:hidden">
              <MoreMenu
                help={help.items}
                phone={{
                  header: account.header,
                  account: account.items,
                  lead: [
                    ...(onAssistantPage
                      ? []
                      : [{ label: "AI Assistant", icon: AssistantIcon, onSelect: () => toggleAsk(true) }]),
                    ...(createVerbs(org, access, trail?.section?.id, chrome.exchange).length
                      ? [{ label: "Create…", icon: Plus, onSelect: () => setJumpOpen(true) }]
                      : []),
                  ],
                }}
              />
              </div>
              <div className="contents max-sm:hidden lg:hidden">
                <AccountMenu {...accountProps} />
              </div>
              <NotificationBell
                org={org}
                counts={counts.unread}
                needsYou={needsYou}
                exchange={chrome.exchange}
                canAdmin={access.admin && !access.demo}
                onChanged={refreshCounts}
              />
            </div>
            <NotificationAnnouncer action={counts.unread?.action ?? null} />
            {help.dialog}
          </>
        }
      />

      <div className="relative flex min-h-0 flex-1 print:block">
        {/*
          Below lg the sidebar is not shown at all: the dock and its Menu
          sheet are the navigation (design/mobile/PLAN.md §3.2). It stays
          mounted, hidden, because it hosts the command bar and binds ⌘K;
          `invisible` takes its links out of the tab order and the
          accessibility tree, and the command bar's dialog sets itself
          visible again in the top layer.
        */}
        <div className="max-lg:invisible max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:-translate-x-full lg:shrink-0 print:hidden">

          <Sidebar
            sections={sections}
            footerSections={footerSections}
            /* The app-side half of the framework-agnostic `<a>` in packages/ui.
             Without it every item reloaded the whole document — the single
             largest user-perceived performance cost in the app (audit
             PERF-01). */
            linkComponent={Link}
            activeHref={activeHref}
            panelOpen={!collapsed}
            railSelects={false}
            jumpTo={jumpTo}
            className="h-full"
            onPinPanel={collapsed ? togglePanel : undefined}
            panelFooter={
              /* Omitted, not zeroed, when the plan is unlimited or unknown —
               a meter with no maximum is a bar that can only be empty. */
              chrome.quota && (
                <SidebarQuota
                  label={chrome.quota.label}
                  used={chrome.quota.used}
                  limit={chrome.quota.limit}
                />
              )
            }
            railFooter={
              <>
                {/* Day and night, under Settings (owner, 8 Dec). */}
                <ThemeCycleButton />
                {/* The account, at the rail's foot where the panel toggle was
                    (owner, 9 Dec 2026). Its menu holds help and the panel
                    toggle too; with the panel hidden, resting on a section
                    still peeks it, with a pin to keep it open. */}
                <div className="contents max-lg:hidden">
                  <AccountMenu
                    {...accountProps}
                    place="rail"
                    extra={[
                      ...help.items,
                      ...(sectionHasPanel(activeSection)
                        ? [
                            {
                              label: collapsed ? "Show side panel" : "Hide side panel",
                              icon: collapsed ? PanelLeftOpen : PanelLeftClose,
                              onSelect: togglePanel,
                            },
                          ]
                        : []),
                    ]}
                  />
                </div>
              </>
            }
          />
        </div>

        {/* The slab (globals.css): from lg the content column is a raised,
            rounded sheet on the stage, the reference's dashboard frame. */}
        <div className="hl-slab relative flex min-h-0 min-w-0 flex-1 flex-col print:block lg:mx-2 lg:my-2 lg:overflow-hidden">
          {/*
          `tabIndex={-1}` is what makes the skip link actually skip. Without
          it, following `#main` moves the scroll position but leaves focus
          where it was, so the next Tab returns to the second nav item and the
          user is back in the sidebar they just escaped.
        */}
          <main
            id="main"
            ref={mainRef}
            tabIndex={-1}
            className={[
              "hl-deck-scroll @container relative min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain print:overflow-visible",
              /* The last row scrolls clear of the dock (PLAN.md §3.4), and
                 the first starts under the floating header's capsules. */
              onAssistantPage ? "" : "max-lg:pb-(--hl-dock-space)",
              "max-lg:pt-(--hl-phone-bar)",
            ].join(" ")}
          >
            <DockActionProvider onChange={setPageAction}>
              {/* Pull down at the top to refresh, on a touch screen (PLAN.md §4). */}
              <PullToRefresh
                onRefresh={() =>
                  new Promise<void>((done) => {
                    router.refresh();
                    setTimeout(done, 700);
                  })
                }
              >
                <PageCommandsProvider onChange={setPageCommands}>{children}</PageCommandsProvider>
              </PullToRefresh>
            </DockActionProvider>
          </main>
          {/* In the content column, so it can never sit over the sidebar, the
              bar or the assistant panel. Not on the assistant page itself,
              and never on a phone: no pixel art below lg (PLAN.md §6). */}
          {!onAssistantPage && desktop && <Companion org={org} onAsk={() => toggleAsk(true)} />}

          {/* The phone's floating dock. Not on the assistant's own page,
              which is a full-screen conversation with its composer at the
              bottom (PLAN.md §5.9). */}
          {!onAssistantPage && (
            <PhoneDock
              org={org}
              sections={sections}
              footerSections={footerSections}
              activeHref={activeHref}
              section={trail?.section?.id ?? (trail ? "home" : undefined)}
              needsYou={needsYou}
              scroller={mainRef}
              pathname={pathname}
              pageAction={pageAction}
              verbs={createVerbs(org, access, trail?.section?.id, chrome.exchange)}
              account={{ header: account.header, items: account.items }}
              moreItems={phoneMore}
              onSearch={() => setJumpOpen(true)}
            />
          )}

          {/*
          A real form POST rather than a link: sign-out changes state, and a
          GET that any page could trigger is a CSRF. See
          app/auth/signout/route.ts.

          Rendered here rather than inside the menu that submits it: the menu
          unmounts on select, and a form that unmounts in the same tick as
          its own submit does not submit.
        */}
          <form
            ref={signOutForm}
            action="/auth/signout"
            method="post"
            className="hidden"
          >
            <button type="submit" tabIndex={-1}>
              Sign out
            </button>
          </form>
        </div>
        <AssistantPanel org={org} open={askOpen && !onAssistantPage} onClose={() => toggleAsk(false)} />
      </div>
    </div>
  );
}
