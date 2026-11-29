"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Anchor, type LinkComponent } from "../utils/link";
import { cn } from "../utils/cn";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BreadcrumbsProps {
  /** The section, plain text: sections have no page of their own. */
  section?: string;
  /** The pages above this one, outermost first. Each is a link. */
  ancestors: BreadcrumbItem[];
  /** This page's name. A record page's `h1` replaces it when one is found. */
  current: string;
  /**
   * Whatever changes when the page does (the pathname). The condensed crumb
   * looks for the new page's `h1` again each time it changes.
   */
  pageKey: string;
  /** The scrolling element the `h1` leaves. Defaults to `#main`. */
  scrollRootId?: string;
  linkComponent?: LinkComponent;
  className?: string;
}

/**
 * The location trail in the global bar (design/navigation/PLAN.md §5.3).
 *
 * At rest it names the section and the pages above this one, never the page
 * itself: the `h1` is right there, and a fourth copy of the page's name (R-8)
 * is noise. When the `h1` scrolls out of `<main>`, the page's own name fades
 * in as the last crumb. Screen readers always get the whole trail, with the
 * current crumb marked `aria-current="page"`.
 *
 * Below `md` the trail is one control: `‹ Parent` on a child or record page,
 * and nothing on a top-level page, where the workspace switcher speaks.
 */
export function Breadcrumbs({
  section,
  ancestors,
  current,
  pageKey,
  scrollRootId = "main",
  linkComponent: Link = Anchor,
  className,
}: BreadcrumbsProps) {
  const [heading, setHeading] = useState<string | null>(null);
  const [scrolledPast, setScrolledPast] = useState(false);

  useEffect(() => {
    setHeading(null);
    setScrolledPast(false);
    const root = document.getElementById(scrollRootId);
    if (!root) return;
    /* Without the observer the name still comes from the h1; it just never
       condenses into the trail. */
    const canObserve = typeof IntersectionObserver !== "undefined";

    let io: IntersectionObserver | undefined;
    let watched: Element | null = null;
    const attach = () => {
      const h1 = root.querySelector("h1");
      if (!h1 || h1 === watched) return;
      watched = h1;
      setHeading(h1.textContent?.replace(/\s+/g, " ").trim() || null);
      io?.disconnect();
      if (!canObserve) return;
      io = new IntersectionObserver(
        ([entry]) => setScrolledPast(!!entry && !entry.isIntersecting && entry.boundingClientRect.top < (entry.rootBounds?.top ?? 0)),
        { root },
      );
      io.observe(h1);
    };
    /* A page streams in: its `h1` may arrive after the trail mounts. */
    const mo = new MutationObserver(attach);
    mo.observe(root, { childList: true, subtree: true });
    attach();
    return () => {
      mo.disconnect();
      io?.disconnect();
    };
  }, [pageKey, scrollRootId]);

  const name = middleTruncate(heading ?? current, 32);
  const fullName = heading ?? current;
  const parent = ancestors[ancestors.length - 1];

  return (
    <nav aria-label="Location" className={cn("flex min-w-0 items-center", className)}>
      {parent?.href && (
        <Link
          href={parent.href}
          className="hl-focusable hl-hit -ml-2 inline-flex h-8 min-w-0 items-center gap-1 rounded-md px-2 text-ui text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:bg-toolbar-hover hover:text-fg md:hidden"
        >
          <ChevronLeft aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
          <span className="truncate">{parent.label}</span>
        </Link>
      )}
      <ol className="hidden min-w-0 items-center gap-1 text-ui md:flex">
        {section && (
          /* Once the page's name joins the trail, the section gives way below
             `xl`, where the bar is narrowest beside the sidebar. */
          <li className={cn("min-w-0 shrink truncate text-fg-muted max-w-50", scrolledPast && ancestors.length > 0 && "max-xl:sr-only")}>
            {section}
          </li>
        )}
        {ancestors.map((a) => (
          <li key={a.href ?? a.label} className="flex min-w-0 shrink items-center gap-1">
            {ancestors[0] !== a ? (
              <Separator />
            ) : section ? (
              <Separator className={scrolledPast ? "max-xl:hidden" : undefined} />
            ) : null}
            {a.href ? (
              <Link
                href={a.href}
                className="hl-focusable truncate rounded-sm text-fg-secondary transition-colors duration-(--hl-duration-fast) max-w-50 hover:text-fg"
              >
                {a.label}
              </Link>
            ) : (
              <span className="truncate text-fg-secondary max-w-50">{a.label}</span>
            )}
          </li>
        ))}
        <li
          aria-current="page"
          title={fullName !== name ? fullName : undefined}
          className={cn(
            "flex min-w-0 shrink-0 items-center gap-1 font-medium text-fg",
            "transition-[opacity,translate] duration-(--hl-duration-base) ease-out-hl motion-reduce:transition-none",
            /* Hidden it takes no room (sr-only keeps it for screen readers), so the
               crumbs above it are not squeezed; shown, it rises in. */
            scrolledPast ? "animate-[hl-crumb-in_var(--hl-duration-base)_ease-out] motion-reduce:animate-none" : "sr-only",
          )}
        >
          {section || ancestors.length > 0 ? <Separator /> : null}
          <span className="truncate max-w-50">{name}</span>
        </li>
      </ol>
    </nav>
  );
}

function Separator({ className }: { className?: string }) {
  return <ChevronRight aria-hidden className={cn("size-3.5 shrink-0 text-fg-faint", className)} strokeWidth={1.75} />;
}

/** "Northwind Traders International Holdings" → "Northwind Tra…ings" at 32. */
export function middleTruncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const keep = max - 1;
  const head = Math.ceil(keep / 2);
  return `${text.slice(0, head)}…${text.slice(text.length - (keep - head))}`;
}
