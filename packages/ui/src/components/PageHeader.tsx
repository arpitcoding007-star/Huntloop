"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronLeft } from "lucide-react";
import { cn } from "../utils/cn";
import { Anchor } from "../utils/link";
import { Menu } from "./Menu";
import { usePageChrome } from "./PageChrome";
import { SegmentedNav } from "./SegmentedNav";

export interface PageHeaderProps {
  /** The page's name: its `h1`, the trail's condensed crumb and its tab title. */
  title: ReactNode;
  /** Status beside the title: a priority badge, a state. */
  badges?: ReactNode;
  /** One line under the title, at most about 70 characters wide. */
  description?: ReactNode;
  /**
   * A record's facts under its title: domain, industry, size, freshness.
   * Muted, wrapping, a gap between each.
   */
  meta?: ReactNode;
  /** Line the actions up with the title's top (records) or its bottom (lists). */
  align?: "end" | "start";
  /** The page's own actions, at most one primary. They wrap under on phones. */
  actions?: ReactNode;
  /** Other ways to look at this page, behind its title: "Table", "This month". */
  views?: TitleView[];
  className?: string;
}

export interface TitleView {
  label: string;
  href: string;
  current?: boolean;
  /** Starts a group. */
  separated?: boolean;
}

/**
 * The top of a page (design/navigation/PLAN.md §5.9, design-system roadmap
 * item 1). It scrolls away; the location trail in the global bar picks up
 * the title once it has. About forty pages built this by hand, each a little
 * differently: the title's size and the gap under it drifted page by page.
 *
 * No eyebrow: the trail names the section, so a label above the title would
 * say it twice (R-1, R-2).
 */
export function PageHeader({ title, badges, description, meta, align = "end", actions, views, className }: PageHeaderProps) {
  const { tabs: pages, back, linkComponent } = usePageChrome();
  const row = pages?.menu ? undefined : pages?.items.filter((t) => !t.later);
  const tabs = row && row.length > 1 ? { label: pages!.label, items: row } : undefined;
  const Link = linkComponent ?? Anchor;
  return (
    <header className={cn("min-h-14 max-lg:min-h-[52px]", className)}>
      {/* The page above, for a record. Beside the tools, so the title under it
          has the whole width of a phone. */}
      {back && (
        <div data-way-back="" className={cn("flex items-center max-lg:min-h-11 lg:pr-(--hl-tools-w,0px)", back.phoneOnly && "lg:hidden")}>
          <Link href={back.href} className="hl-focusable hl-hit -ml-1.5 inline-flex min-w-0 items-center gap-0.5 rounded-control pr-2 text-body font-medium text-brand-text hover:underline lg:mb-1">
            <ChevronLeft aria-hidden className="size-[22px] shrink-0" strokeWidth={2.2} />
            <span className="truncate">{back.label}</span>
          </Link>
        </div>
      )}
      <div className={cn("flex flex-wrap justify-between gap-x-4 gap-y-3", align === "start" ? "items-start" : "items-end", !tabs && actions ? "lg:pr-(--hl-tools-w,0px)" : "")}>
        <div className="min-w-0 flex-1 basis-80">
          {/* Only the title's own line makes room for the tools; what is under
              it is under them too. */}
          <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1", back && !back.phoneOnly ? "" : back ? "lg:pr-(--hl-tools-w,0px)" : "pr-(--hl-tools-w,0px)")}>
            <h1 className="hl-heading text-fg">{title}</h1>
            <TitleMenu views={views} />
            {badges}
          </div>
          {meta && <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-ui text-fg-muted">{meta}</div>}
          {description && <p className={cn("c-body mt-1 max-w-[70ch] text-pretty text-fg-muted", !back && "max-lg:pr-(--hl-tools-w,0px)")}>{description}</p>}
        </div>
        {/* With tabs, the page's buttons share their line; without, the title's. */}
        {!tabs && actions && <Actions>{actions}</Actions>}
      </div>
      {tabs && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <SegmentedNav label={tabs.label} items={tabs.items} linkComponent={linkComponent} />
          {actions && <Actions>{actions}</Actions>}
        </div>
      )}
    </header>
  );
}

/**
 * The other pages of this place, behind the title: "Performance ⌄". For the
 * places whose page already has a row of its own, so there are never two rows
 * of segments on one screen. Draws nothing where a place has one page.
 */
export function TitleMenu({ views = [] }: { views?: TitleView[] }) {
  const { tabs, linkComponent } = usePageChrome();
  const pages = tabs?.menu ? tabs.items : (tabs?.items.filter((t) => t.later) ?? []);
  if (pages.length + views.length === 0) return null;
  const label = tabs?.menu ? tabs.label : pages.length > 0 ? `More ${tabs!.label.toLowerCase()}` : "Views";
  return (
    <Menu
      label={label}
      align="start"
      linkComponent={linkComponent}
      items={[
        ...pages.map((t) => ({ label: t.label, href: t.href, icon: t.current ? Check : undefined })),
        ...views.map((v, i) => ({ label: v.label, href: v.href, icon: v.current ? Check : undefined, separated: v.separated ?? (i === 0 && pages.length > 0) })),
      ]}
      trigger={(props) => (
        <button {...props} type="button" aria-label={label} className="hl-focusable hl-press -ml-1.5 grid size-9 shrink-0 place-items-center rounded-full text-fg-muted hover:bg-hover hover:text-fg aria-expanded:bg-hover">
          <ChevronDown aria-hidden className="size-5" strokeWidth={2.4} />
        </button>
      )}
    />
  );
}

/* `min-w-0 max-w-full`: a flex item's minimum is its content, so a wide
   control here (Performance's period switcher) pushed the header past a
   375px screen instead of scrolling in its own frame. */
function Actions({ children }: { children: ReactNode }) {
  return (
    <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2 has-[>[data-fill]]:max-lg:w-full" data-slot="page-actions">
      {children}
    </div>
  );
}

export interface PageToolbarProps {
  /** Tabs or segments. They scroll in their own frame and never wrap. */
  leading?: ReactNode;
  /** Filters and search-in-page. */
  children?: ReactNode;
  /** A count, a period, previous and next, then an icon strip. */
  trailing?: ReactNode;
  className?: string;
}

/**
 * The page's context toolbar (§5.9): under the header, and stuck to the top
 * of `<main>` once the page scrolls. At rest it has no fill or border; stuck,
 * it takes the canvas and a hairline, so rows scrolling under it stay
 * legible. Stuck-ness comes from a sentinel and an `IntersectionObserver`,
 * never a scroll listener.
 */
export function PageToolbar({ leading, children, trailing, className }: PageToolbarProps) {
  const sentinel = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const root = el.closest("main");
    const io = new IntersectionObserver(([e]) => setStuck(!!e && !e.isIntersecting), {
      root,
      threshold: 0,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <div ref={sentinel} aria-hidden className="h-px" />
      <div
        data-stuck={stuck || undefined}
        className={cn(
          "sticky top-0 z-(--hl-z-sticky) -mx-(--hl-gutter) flex min-h-11 flex-wrap items-center gap-2 px-(--hl-gutter) py-1.5",
          "border-b border-transparent transition-colors duration-(--hl-duration-fast) motion-reduce:transition-none",
          "data-stuck:bg-canvas data-stuck:pr-[max(var(--hl-gutter),var(--hl-tools-w,0px))]",
          className,
        )}
      >
        {leading && <div className="flex max-w-full min-w-0 shrink-0 items-center overflow-x-auto">{leading}</div>}
        {children && <div className="flex min-w-0 basis-40 flex-1 flex-wrap items-center gap-2">{children}</div>}
        {trailing && <div className="ml-auto flex shrink-0 items-center gap-2">{trailing}</div>}
      </div>
    </>
  );
}
