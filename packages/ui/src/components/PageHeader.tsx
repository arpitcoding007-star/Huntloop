"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "../utils/cn";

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
  className?: string;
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
export function PageHeader({ title, badges, description, meta, align = "end", actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-wrap justify-between gap-x-4 gap-y-3",
        align === "start" ? "items-start" : "items-end",
        className,
      )}
    >
      <div className={cn("min-w-0", meta ? "" : "max-w-[70ch]")}>
        {badges ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="hl-heading text-fg">{title}</h1>
            {badges}
          </div>
        ) : (
          <h1 className="hl-heading text-fg">{title}</h1>
        )}
        {meta && <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-ui text-fg-muted">{meta}</div>}
        {description && <p className="mt-1 max-w-[70ch] text-ui text-fg-muted">{description}</p>}
      </div>
      {/* `min-w-0 max-w-full`: a flex item's minimum is its content, so a wide
          control here (Performance's period switcher) pushed the header past a
          375px screen instead of scrolling in its own frame.
          On a phone the actions are one full-width row under the title: icon
          buttons keep their size and the primary takes the rest, so the row
          ends on the page's edge instead of wrapping wherever it runs out.
          `flex-1` lets the primary shrink, and on a phone the 44px touch floor
          replaced the usual "no smaller than its content": tokens.css keeps
          it at its label's width (`page-actions`, ML-41). */}
      {actions && (
        <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2 @max-2xl:w-full @max-2xl:[&_[data-variant=primary]]:flex-1" data-slot="page-actions">
          {actions}
        </div>
      )}
    </header>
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
          "data-stuck:border-line-subtle data-stuck:bg-canvas",
          className,
        )}
      >
        {leading && <div className="flex min-w-0 shrink-0 items-center overflow-x-auto">{leading}</div>}
        {children && <div className="flex min-w-0 basis-40 flex-1 flex-wrap items-center gap-2">{children}</div>}
        {trailing && <div className="ml-auto flex shrink-0 items-center gap-2">{trailing}</div>}
      </div>
    </>
  );
}
