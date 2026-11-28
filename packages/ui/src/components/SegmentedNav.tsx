import { cn } from "../utils/cn";
import { Anchor, type LinkComponent } from "../utils/link";

export interface SegmentedNavItem {
  href: string;
  label: string;
  /** The one item that describes the page being shown. */
  current?: boolean;
}

export interface SegmentedNavProps {
  /** Names the choice for a screen reader: "Whose work", "Period". */
  label: string;
  items: SegmentedNavItem[];
  /** Router-aware link component, e.g. `next/link`. See utils/link.ts. */
  linkComponent?: LinkComponent;
  className?: string;
}

/**
 * A row of links where exactly one is the current view — Mine / Everyone,
 * Last 7 days / Last 30 days. Links rather than buttons because each is a
 * URL: the choice survives a reload and can be shared.
 *
 * It never wraps. Three hand-built copies of this did, and on a phone the
 * period picker broke into two rows of a bordered box with the current
 * option stranded on one of them. Here the row scrolls sideways inside its
 * own frame instead, and the frame is never wider than its container.
 */
export function SegmentedNav({ label, items, linkComponent, className }: SegmentedNavProps) {
  const Link = linkComponent ?? Anchor;
  return (
    <nav
      aria-label={label}
      className={cn(
        "inline-flex max-w-full min-w-0 overflow-x-auto rounded-md border border-line bg-surface p-0.5",
        /* The ring of a focused segment is drawn inside it, so the scroll
           container cannot clip it. */
        "[&>a:focus-visible]:shadow-[inset_0_0_0_2px_var(--hl-brand-vivid)]",
        "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.current ? "page" : undefined}
          className={cn(
            "hl-focusable shrink-0 rounded-sm px-3 py-1.5 text-ui whitespace-nowrap pointer-coarse:py-2 transition-colors duration-(--hl-duration-fast)",
            item.current
              ? "bg-brand-surface font-medium text-brand-text"
              : "text-fg-muted hover:text-fg-secondary",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
