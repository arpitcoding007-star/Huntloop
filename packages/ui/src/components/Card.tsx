import { Children, isValidElement, type ReactNode } from "react";
import { cn } from "../utils/cn";

export interface CardProps {
  children: ReactNode;
  className?: string;
  /** Removes body padding — for tables and lists that own their own insets. */
  flush?: boolean;
  /** An anchor target, e.g. a deep link to one conversation in a list. */
  id?: string;
  /**
   * `item`: something you act on (a Needs you item, an opportunity, a
   * draft). On a phone, a card is otherwise a flat section on the page, a
   * heading and its content under a hairline; an item keeps its box.
   */
  tone?: "section" | "item";
}

/**
 * The card inset (`--hl-inset-card`: 16px; zero in a flat phone section). Card, CardHeader and
 * CardBody all take it from here, so the three cannot disagree about where
 * a card's text starts.
 */
const INSET = "p-card";

/**
 * Inside a card that is already padded, a part adds no inset of its own.
 * Higher specificity than the part's own padding, so it holds at every
 * breakpoint. A body that follows a header keeps a 12px gap to it.
 */
const IN_PADDED_CARD = "[[data-pad]>&]:p-0";

/**
 * True when every child is a `CardHeader` or a `CardBody`, which carry the
 * inset themselves.
 *
 * Until this existed a card built from its parts without `flush` was padded
 * twice — the card's 20px, then the part's 20px — which put its text 40px in
 * from the border. Sixty-three cards in the app were built that way: on a
 * 375px phone, 80px of a 343px card spent on padding. A card that mixes a
 * header with its own markup stays padded instead, and the header drops its
 * inset (`IN_PADDED_CARD`), so the title and the content under it line up.
 * Deciding it here, rather than asking each caller to remember `flush`,
 * leaves one inset to get right instead of 168.
 */
function onlyParts(children: ReactNode): boolean {
  const kids = Children.toArray(children);
  return (
    kids.length > 0 &&
    kids.every(
      (child) => isValidElement(child) && (child.type === CardHeader || child.type === CardBody),
    )
  );
}

/**
 * --hl-surface on --hl-canvas, one hairline border, radius `lg` (16px) and
 * the reference's wide, faint `shadow-card`. The shadow is low enough in
 * opacity that fourteen cards on one screen still read as one surface rather
 * than a pile of paper, and it resolves to none in dark.
 */
export function Card({ children, className, flush, id, tone = "section" }: CardProps) {
  /* A caller that sets its own padding (the pipeline's compact `p-3`) gets
     exactly that. `cn` concatenates rather than merges, so without this the
     card inset could outrank the caller's `p-3`. */
  const ownPadding = /(^|\s)p[xytrbl]?-/.test(className ?? "");
  const padded = !flush && !onlyParts(children);
  return (
    <section
      id={id}
      data-slot="card"
      data-pad={padded ? "" : undefined}
      data-tone={tone}
      className={cn(
        "min-w-0 rounded-lg border border-transparent bg-surface bg-clip-border shadow-card",
        padded && !ownPadding && INSET,
        className,
      )}
    >
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header
      data-slot="card-header"
      className={cn(
        /* No rule under the header: the reference runs title, description
           and content as one block, separated by space alone.

           Wraps. On a phone the actions drop under the title rather than
           sitting beside it: beside it, a 100px button left the description
           a column one or two words wide. `basis-56` is the width below
           which the text would rather have the row to itself. */
        "flex flex-wrap items-start justify-between gap-x-4 gap-y-2",
        "px-card pt-card",
        IN_PADDED_CARD,
        className,
      )}
    >
      <div className="min-w-0 flex-1 basis-56">
        <h2 className="font-display text-subhead leading-[1.3] font-bold tracking-heading text-fg">
          {title}
        </h2>
        {description && (
          <p className="mt-0.5 text-ui leading-[1.45] text-fg-secondary">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function CardBody({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      data-slot="card-body"
      className={cn(
        INSET,
        /* Under a header the body starts 8px down, not a full inset: the
           header and what it titles read as one block. */
        "[[data-slot=card-header]+&]:pt-head",
        IN_PADDED_CARD,
        "[[data-pad]>[data-slot=card-header]+&]:pt-head",
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * The title of a section of a page — the reference's "Outcomes": sentence
 * case, set in the heading ink. `eyebrow` is the small tracked-caps label,
 * for a label nested inside a card where a heading would outrank the card's
 * own title.
 */
export function SectionLabel({
  children,
  className,
  variant = "heading",
}: {
  children: ReactNode;
  className?: string;
  variant?: "heading" | "eyebrow";
}) {
  return (
    <div
      data-slot={variant === "heading" ? "section-label" : undefined}
      className={cn(
        /* Flush with the page title, never inset. A section heading belongs to
           the page, so it shares the page's left edge with the title, the tabs
           and the card borders; only what is inside a card is inset. It used
           to be indented by the card inset to line up with the text inside the
           cards below, which left the page with two left edges a few pixels
           apart and made every heading look misplaced (owner, 30 Nov 2026). */
        variant === "heading"
          ? "font-display text-section leading-[1.3] font-bold tracking-heading text-fg"
          : "text-caption leading-5 font-medium text-fg-muted",
        className,
      )}
    >
      {children}
    </div>
  );
}
