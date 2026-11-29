"use client";

import { searchRecordsAction } from "./search-actions";
import { getShellCountsAction, type ShellCounts } from "./shell-actions";
import { NotificationAnnouncer, NotificationBell } from "./NotificationBell";
import { useLiveValue } from "../../../lib/use-live-counts";
import { paletteActions } from "../../../lib/palette-actions";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BrandMark,
  Breadcrumbs,
  Sidebar,
  SidebarCollapseButton,
  SidebarQuota,
  TopBar,
  TopBarSearch,
  sectionHasPanel,
  type TopBarSide,
} from "@huntloop/ui";
import type { ShellChrome } from "../../../lib/data/chrome";
import { buildNav } from "../../../lib/navigation/nav";
import { activeNavRoute, hrefFor, trailFor, type SectionId } from "../../../lib/navigation/registry";
import { AccountMenu } from "./AccountMenu";
import { ChevronsUpDown } from "lucide-react";

const PANEL_KEY = "hl:sidebar-panel";

/**
 * Client-side nav shell. Icon components (lucide-react) can't cross the
 * server→client boundary as props — React can only serialize plain data
 * from a Server Component into a Client Component, not component
 * references — so the nav is built HERE, from the route registry's plain
 * data, rather than in the server layout and passed down.
 */
export function OrgShell({
  org,
  chrome,
  children,
}: {
  org: string;
  chrome: ShellChrome;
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
  /** Off-canvas drawer — below lg, where 264px of nav would leave ~110px of content. */
  const [navOpen, setNavOpen] = useState(false);
  /** Submitted by the account menu's "Sign out". See the item for why. */
  const signOutForm = useRef<HTMLFormElement>(null);
  /** The jump-to palette. Opened from the top bar's search field; the
      Sidebar still binds ⌘K and supplies the destinations. */
  const [jumpOpen, setJumpOpen] = useState(false);

  // Escape closes the drawer; a nav that can only be dismissed by pointer is
  // a keyboard trap on the one breakpoint where it covers the whole page.
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen]);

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

  /* Stable across renders, because the Sidebar binds ⌘K against it. The
     drawer closes on a jump for the same reason it closes on Escape: below
     lg it covers the page the user just asked to see. */
  const jumpTo = useMemo(
    () => ({
      onNavigate: (href: string) => {
        setNavOpen(false);
        router.push(href);
      },
      onSearch: async (q: string) => {
        const res = await searchRecordsAction(org, q);
        if (!res.ok) throw new Error(res.error);
        return res.data ?? [];
      },
      /* UX-15: verbs for what was typed, each a link to a screen that already
         takes it as a parameter. See `lib/palette-actions.ts`. */
      onActions: (q: string) => paletteActions(org, q),
      open: jumpOpen,
      onOpenChange: setJumpOpen,
    }),
    [router, jumpOpen, org],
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
     everyone lands on. Product and ICP sit in two sections, both with
     panels, so which one is lit does not change the answer. */
  const activeSection = [...sections, ...footerSections].find((s) =>
    s.items.some((i) => i.href === activeHref),
  );
  const side: TopBarSide = !sectionHasPanel(activeSection) ? "auto" : collapsed ? "rail" : "panel";
  /* Where this page is, from the same registry. The section is the one the
     sidebar lit, for the pages that sit in two (Product, ICP). */
  const trail = trailFor(pathname, activeSection?.id as SectionId | undefined);
  const compactSwitcher = side === "rail";
  const feedbackHref = process.env.NEXT_PUBLIC_FEEDBACK_URL;

  /* The drawer closes once a page is chosen: below lg it covers the page. */
  const [drawnAt, setDrawnAt] = useState(pathname);
  if (pathname !== drawnAt) {
    setDrawnAt(pathname);
    setNavOpen(false);
  }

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
    <div className="relative flex h-dvh flex-col overflow-hidden bg-canvas print:block print:h-auto print:overflow-visible print:bg-white">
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

      <TopBar
        className="print:hidden"
        side={side}
        onMenuClick={() => setNavOpen(true)}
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
          <Link
            href="/orgs"
            title="Switch workspace"
            className={[
              "hl-focusable flex h-8 max-w-full min-w-0 items-center gap-2 rounded-md pr-1.5 pl-2 transition-colors duration-(--hl-duration-fast) hover:bg-nav-hover",
              compactSwitcher ? "lg:w-8 lg:justify-center lg:p-0" : "",
              /* On a phone a child or record page shows `‹ Parent` here
                 instead (PLAN.md §5.3); the switcher is one tap away in the
                 drawer. */
              trail && trail.ancestors.length > 0 ? "max-md:hidden" : "",
            ].join(" ")}
          >
            <BrandMark className="size-5 shrink-0 text-fg" />
            <span
              className={[
                "flex min-w-0 flex-col items-start leading-[1.15]",
                compactSwitcher ? "lg:sr-only" : "",
              ].join(" ")}
            >
              <span className="max-w-full truncate text-ui font-semibold tracking-[-0.01em] text-fg">
                {chrome.orgName}
              </span>
              {chrome.planLabel && (
                <span className="max-w-full truncate text-micro text-fg-muted">
                  {chrome.planLabel}
                </span>
              )}
            </span>
            <ChevronsUpDown
              aria-hidden
              className={[
                "size-3.5 shrink-0 text-fg-faint",
                compactSwitcher ? "lg:hidden" : "",
              ].join(" ")}
              strokeWidth={1.8}
            />
          </Link>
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
        command={<TopBarSearch onClick={() => setJumpOpen(true)} />}
        end={
          <>
            {/*
              Was `"#"`, a Feedback link that looked live and went nowhere
              (audit ANL-03), so it renders only while the variable is set.
              Help used to sit beside it under the same rule; it now lives in
              the account menu, with the theme choice.
            */}
            {feedbackHref && (
              <a
                href={feedbackHref}
                className="hl-focusable hidden h-8 items-center rounded-md px-2.5 text-ui text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:bg-toolbar-hover hover:text-fg sm:inline-flex"
              >
                Feedback
              </a>
            )}
            {/* The account menu: identity, workspace, theme, shortcuts, help
                and sign-out in one place, at every width. */}
            <NotificationBell
              org={org}
              counts={counts.unread}
              needsYou={needsYou}
              exchange={chrome.exchange}
              onChanged={refreshCounts}
            />
            <NotificationAnnouncer action={counts.unread?.action ?? null} />
            <AccountMenu
              org={org}
              chrome={chrome}
              onSignOut={() => signOutForm.current?.requestSubmit()}
            />
          </>
        }
      />

      <div className="relative flex min-h-0 flex-1 print:block">
        {/* Scrim — only exists below lg, where the sidebar is an overlay. */}
        {navOpen && (
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setNavOpen(false)}
            className="fixed inset-0 z-(--hl-z-scrim) bg-overlay lg:hidden"
          />
        )}

        <div
          className={[
            "fixed inset-y-0 left-0 z-(--hl-z-drawer) transition-transform duration-(--hl-duration-base) ease-[cubic-bezier(0.16,1,0.3,1)]",
            "motion-reduce:transition-none lg:static lg:z-auto",
            "lg:shrink-0 print:hidden",
            // Scoped to max-lg deliberately: an unprefixed `-translate-x-full`
            // outranks `lg:translate-x-0` in Tailwind's cascade, which would
            // translate the sidebar off-screen on desktop too.
            navOpen ? "" : "max-lg:-translate-x-full",
          ].join(" ")}
        >
          <Sidebar
            sections={sections}
            footerSections={footerSections}
            /* The app-side half of the framework-agnostic `<a>` in packages/ui.
             Without it every item reloaded the whole document — the single
             largest user-perceived performance cost in the app (audit
             PERF-01). */
            linkComponent={Link}
            activeHref={activeHref}
            /* Inside the drawer the panel is always open — hiding it there
               would leave a rail of captions and nowhere to go — and a rail
               tap chooses a section rather than navigating away from it. */
            panelOpen={navOpen || !collapsed}
            railSelects={navOpen}
            jumpTo={jumpTo}
            className="h-full"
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
              /* Only where the sidebar is in flow; inside the drawer the
                 control would fight the drawer's own dismissal. */
              <SidebarCollapseButton
                collapsed={collapsed}
                onToggle={togglePanel}
                className="max-lg:hidden"
              />
            }
          />
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col print:block">
          {/*
          `tabIndex={-1}` is what makes the skip link actually skip. Without
          it, following `#main` moves the scroll position but leaves focus
          where it was, so the next Tab returns to the second nav item and the
          user is back in the sidebar they just escaped.
        */}
          <main
            id="main"
            tabIndex={-1}
            className="relative min-h-0 min-w-0 flex-1 overflow-y-auto print:overflow-visible"
          >
            {children}
          </main>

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
      </div>
    </div>
  );
}
