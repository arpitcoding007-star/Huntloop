import { cn } from "../utils/cn";
import { Anchor, type LinkComponent } from "../utils/link";
import { SlideIndicator } from "./SlideIndicator";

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
        /* The reference's period picker: a pressed-in track with the current
           segment a raised chip sitting in it. */
        "group/seg relative inline-flex max-w-full min-w-0 overflow-x-auto rounded-[calc(var(--hl-radius-control)+2px)] border border-line-subtle bg-well p-0.5 shadow-inset",
        /* The ring of a focused segment is drawn inside it, so the scroll
           container cannot clip it. */
        "[&>a:focus-visible]:shadow-[inset_0_0_0_2px_var(--hl-brand-vivid)]",
        "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      {/* The raised chip glides between segments on a spring, from
          wherever it last sat, even across the page change. */}
      <SlideIndicator
        memoryKey={`seg:${label}`}
        activeKey={items.find((i) => i.current)?.href}
        className="rounded-control bg-surface shadow-raised"
      />
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.current ? "page" : undefined}
          data-active={item.current ? "true" : undefined}
          className={cn(
            /* A finger gets the 44px target (AUDIT §5.3), not a taller label. */
            "hl-press hl-focusable relative inline-flex shrink-0 items-center rounded-control px-3.5 py-1.5 text-ui whitespace-nowrap pointer-coarse:min-h-11 pointer-coarse:py-0 transition-colors duration-(--hl-duration-fast)",
            item.current
              ? /* Its own fill until the indicator has arrived under it. */
                "bg-surface font-medium text-fg shadow-raised group-data-slid/seg:bg-transparent group-data-slid/seg:shadow-none"
              : "text-fg-muted hover:text-fg-secondary",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
