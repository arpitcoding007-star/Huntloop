import type { ReactNode } from "react";
import { cn } from "../utils/cn";

/**
 * A divided list inside a card (design-system roadmap item 2): the
 * `Card flush` + `divide-y` pattern ten screens built by hand, each with its
 * own row padding. `inset` puts the rows at the card inset, for a flush card;
 * leave it off inside `CardBody`, which already carries it.
 */
export function List({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <ul aria-label={label} className={cn("divide-y divide-line-subtle", className)}>
      {children}
    </ul>
  );
}

export interface ListRowProps {
  /** What the row is: a name, usually a link. */
  title: ReactNode;
  /** A line under the title: badges, freshness, a domain. */
  meta?: ReactNode;
  /** An icon or avatar before the title. */
  leading?: ReactNode;
  /** Actions or a value at the end of the row. Wraps under on a phone. */
  trailing?: ReactNode;
  /** Rows at the card inset (a flush card). */
  inset?: boolean;
  /** Let a long title wrap instead of truncating (a sentence, not a name). */
  wrapTitle?: boolean;
  className?: string;
}

export function ListRow({ title, meta, leading, trailing, inset = false, wrapTitle = false, className }: ListRowProps) {
  return (
    <li className={cn("flex flex-wrap items-center gap-3 py-3", inset && "px-card", className)}>
      {leading && <span className="shrink-0">{leading}</span>}
      <div className="min-w-0 flex-1 basis-56">
        <div className={cn("text-ui font-medium text-fg", !wrapTitle && "truncate")}>{title}</div>
        {meta && <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-fg-muted">{meta}</div>}
      </div>
      {trailing && <div className="flex shrink-0 flex-wrap items-center gap-2">{trailing}</div>}
    </li>
  );
}
