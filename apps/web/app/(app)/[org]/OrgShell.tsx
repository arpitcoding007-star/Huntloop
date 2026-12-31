"use client";

import { searchRecordsAction } from "./search-actions";
import { getContinueAction, getShellCountsAction, type ShellCounts } from "./shell-actions";
import { NotificationAnnouncer, NotificationBell } from "./NotificationBell";
import { useLiveValue } from "../../../lib/use-live-counts";
import { useOpenFromQuery } from "../../../lib/use-open-from-query";
import { HuntSheet } from "./HuntSheet";
import { askAction, paletteActions } from "../../../lib/palette-actions";
import { isTyping, pushRecent, readRecent, singleKeysOn } from "../../../lib/shortcuts";
import { PageCommandsProvider, runFocusCommand, usePageCommandState } from "../../../lib/page-commands";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  PageChromeProvider,
  SectionList,
  Sidebar,
  SidebarSearch,
  sectionOf,
  useInputModality,
  type JumpToGroup,
  type PageChromeValue,
} from "@huntloop/ui";
import type { ShellChrome } from "../../../lib/data/chrome";
import { buildNav } from "../../../lib/navigation/nav";
import { activeNavRoute, hrefFor, trailFor, type SectionId } from "../../../lib/navigation/registry";
import { AccountMenu, useAccountMenu } from "./AccountMenu";
import { CreateMenu, createVerbs, useHelpMenu } from "./BarMenus";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";
import { ProjectSwitcher, type SwitcherProject } from "./ProjectSwitcher";
import { AssistantPanel } from "./AssistantPanel";
import { useLoopStatus } from "./_companion/LoopGuide";
import { BookOpen, Home, Megaphone, MessageSquare, PanelLeft, Sparkles } from "lucide-react";
import { PullToRefresh, type MenuItem } from "@huntloop/ui";
import { PhoneDock, PhoneHeader } from "./_phone/PhoneShell";

const ASSISTANT_OPEN_KEY = "hl:assistant-open";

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
  /** Sidebar hidden: desktop only, where it is in flow.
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
  const [hunting, setHunting] = useState(false);
  useOpenFromQuery("hunt", () => setHunting(true), access.write && !access.demo);
  const { sections, footerSections } = useMemo(
    () => buildNav({ org, flags: { exchange: chrome.exchange }, needsYou, opportunities: chrome.opportunities, holds: chrome.holds }),
    [org, chrome.exchange, chrome.holds, chrome.opportunities, needsYou],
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

  const activeSection = sectionOf([...sections, ...footerSections], activeHref);
  /* Where this page is, from the same registry. */
  const trail = trailFor(pathname, activeSection?.id as SectionId | undefined);
  const inSettings = activeSection?.id === "settings";

  /*
   * The page's own place, for its header (`PageHeader`): the pages beside it
   * as tabs, and the one above a record as the way back. Settings has a list
   * of its own instead of tabs; on a phone its overview is that list.
   */
  const parent = trail?.ancestors.filter((a) => a.href).at(-1);
  const pageChrome = useMemo<PageChromeValue>(() => {
    const pages = activeSection?.items ?? [];
    const onTab = pages.some((i) => i.href === pathname);
    return {
      linkComponent: Link,
      back:
        parent?.href && !onTab
          ? { href: parent.href, label: parent.label }
          : /* On a phone the list is another page, so each page leads back to it. */
            inSettings && onTab && !pathname.endsWith("/settings/overview")
            ? { href: `/${org}/settings/overview`, label: "Settings", phoneOnly: true }
            : undefined,
      tabs:
        onTab && pages.length > 1 && !inSettings
          ? {
              label: `${activeSection!.label} pages`,
              menu: activeSection!.id !== "companies",
              items: pages.filter((i) => !i.unbuilt).map((i) => ({ href: i.href, label: i.label, current: i.href === activeHref, later: i.later && i.href !== activeHref })),
            }
          : undefined,
    };
  }, [org, activeSection, activeHref, inSettings, parent?.href, parent?.label, pathname]);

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

      <div className="relative flex min-h-0 flex-1 print:block">
        {/*
          Below lg the sidebar is not shown at all: the tab bar and its More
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
            open={!collapsed}
            onHide={togglePanel}
            jumpTo={jumpTo}
            header={
              <>
                {/* The workspace, not the product: which one you are in is
                    what a person in several needs to see, and it doubles as
                    the switcher. */}
                <div className="pr-10">
                  <WorkspaceSwitcher org={org} orgName={chrome.orgName} planLabel={chrome.planLabel} role={access.role} />
                </div>
                {projects && projects.list.length > 1 && (
                  <ProjectSwitcher org={org} projects={projects.list} currentId={projects.currentId} live={projects.live} />
                )}
                <SidebarSearch onClick={() => setJumpOpen(true)} />
              </>
            }
            footer={
              <AccountMenu {...accountProps} extra={help.items} />
            }
          />
        </div>

        <div className="hl-slab relative flex min-h-0 min-w-0 flex-1 print:block [--hl-tools-w:0px] max-lg:[--hl-tools-w:104px] lg:[--hl-tools-w:142px] print:[--hl-tools-w:0px]">
          {/* The way back to a hidden sidebar, where it was. */}
          {collapsed && (
            <button
              type="button"
              onClick={togglePanel}
              aria-label="Show sidebar"
              title="Show sidebar"
              className="hl-glass hl-focusable absolute bottom-5 left-5 z-(--hl-z-sticky) flex size-11 items-center justify-center rounded-full text-fg-secondary hover:text-fg max-lg:hidden print:hidden"
            >
              <PanelLeft aria-hidden className="size-5" strokeWidth={1.8} />
            </button>
          )}

          {/* The tools, floating over the page: make something, ask, and what
              happened. The bell is always last (owner, 9 Dec 2026). */}
          <div className="hl-glass absolute top-6 right-7 z-(--hl-z-sticky) flex items-center rounded-full p-1 max-lg:hidden print:hidden">
            <CreateMenu onHunt={() => setHunting(true)} org={org} access={access} section={trail?.section?.id} exchange={chrome.exchange} />
            {!onAssistantPage && <AssistantButton open={askOpen} onClick={() => toggleAsk()} />}
            <NotificationBell
              org={org}
              counts={counts.unread}
              needsYou={needsYou}
              exchange={chrome.exchange}
              canAdmin={access.admin && !access.demo}
              onChanged={refreshCounts}
            />
          </div>
          <HuntSheet org={org} open={hunting} onClose={() => setHunting(false)} />
          <NotificationAnnouncer action={counts.unread?.action ?? null} />
          {help.dialog}
          <PhoneHeader
            trail={trail}
            mainRef={mainRef}
            pathname={pathname}
            onAsk={onAssistantPage ? undefined : () => toggleAsk(true)}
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

          {inSettings && !onAssistantPage && (
            <div className="hl-deck-scroll w-[292px] shrink-0 overflow-y-auto overscroll-contain pt-7 pr-2 pb-7 pl-6 max-lg:hidden print:hidden">
              <p className="c-t1 px-3 pb-3.5">Settings</p>
              <SectionList section={activeSection} activeHref={activeHref} linkComponent={Link} />
            </div>
          )}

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
            data-settings={inSettings && !onAssistantPage ? "" : undefined}
            className={[
              "hl-deck-scroll @container relative min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain print:overflow-visible",
              /* The last row scrolls clear of the tab bar (PLAN.md §3.4). */
              onAssistantPage ? "" : "max-lg:pb-(--hl-dock-space)",
              "max-lg:pt-[env(safe-area-inset-top,0px)]",
            ].join(" ")}
          >
            <PageChromeProvider value={pageChrome}>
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
            </PageChromeProvider>
          </main>

          {/* The phone's tab bar. Not on the assistant's own page, which is a
              full-screen conversation with its composer at the bottom
              (PLAN.md §5.9). */}
          {!onAssistantPage && (
            <PhoneDock
              org={org}
              sections={sections}
              footerSections={footerSections}
              activeHref={activeHref}
              section={activeSection?.id}
              needsYou={needsYou}
              scroller={mainRef}
              pathname={pathname}
              verbs={createVerbs(org, access, trail?.section?.id, chrome.exchange)}
              workspace={
                <>
                  <WorkspaceSwitcher org={org} orgName={chrome.orgName} planLabel={chrome.planLabel} role={access.role} />
                  {projects && projects.list.length > 1 && (
                    <ProjectSwitcher org={org} projects={projects.list} currentId={projects.currentId} live={projects.live} />
                  )}
                </>
              }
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
        <AssistantPanel org={org} workspace={chrome.orgName} open={askOpen && !onAssistantPage} onClose={() => toggleAsk(false)} />
      </div>
    </div>
  );
}

/** Opens the assistant from the tools. ⌘J does the same from anywhere. */
function AssistantButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  const status = useLoopStatus();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={status.busy ? `AI Assistant. ${status.text}` : "AI Assistant"}
      aria-pressed={open}
      aria-keyshortcuts="Meta+J Control+J"
      title="AI Assistant (⌘J)"
      className="hl-focusable hl-press relative flex size-11 items-center justify-center rounded-full text-fg hover:bg-toolbar-hover aria-pressed:bg-brand-surface aria-pressed:text-brand-text"
    >
      <Sparkles aria-hidden className="size-[21px]" strokeWidth={1.9} />
      {/* Work you started is running: the same thing Loop shows inside. */}
      {status.busy && <span aria-hidden className="absolute top-2 right-2 size-2 rounded-full bg-brand-vivid motion-safe:animate-pulse" />}
    </button>
  );
}
