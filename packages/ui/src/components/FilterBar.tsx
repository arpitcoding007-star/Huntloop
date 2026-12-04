"use client";

import type { ReactNode } from "react";
import { ChevronDown, Search } from "lucide-react";
import { cn } from "../utils/cn";

export interface FilterScope {
  value: string;
  label: string;
}

export interface FilterBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** The "Email address ⌄" dropdown from the Supabase Users toolbar. */
  scopes?: FilterScope[];
  scope?: string;
  onScopeChange?: (scope: string) => void;
  /** Right-hand slot: refresh, column picker, primary action. */
  actions?: ReactNode;
  /** Shown in place of the search field when rows are selected. */
  selectionCount?: number;
  selectionActions?: ReactNode;
  /**
   * How many rows the query leaves. Shown in the well while there is a
   * query, popping as it changes: the reference's search, which answers
   * "6 matches" as you type.
   */
  matches?: number;
  /** Hide the scope select below `lg`: the page offers it in its filter sheet instead. */
  foldScopes?: boolean;
  className?: string;
}

export function FilterBar({
  value,
  onChange,
  placeholder = "Search…",
  scopes,
  scope,
  onScopeChange,
  actions,
  selectionCount = 0,
  selectionActions,
  matches,
  foldScopes,
  className,
}: FilterBarProps) {
  const counting = matches !== undefined && value.trim() !== "";
  if (selectionCount > 0) {
    return (
      <div
        className={cn(
          "flex h-12 items-center justify-between gap-3 rounded-lg border border-brand-border bg-brand-surface px-3",
          className,
        )}
      >
        <span className="hl-tabular text-ui font-medium text-brand-text">
          {selectionCount} selected
        </span>
        <div className="flex items-center gap-2">{selectionActions}</div>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-2 @2xl:gap-3", className)}>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {scopes && scopes.length > 0 && (
          <div className={cn("relative shrink-0", foldScopes && "max-lg:hidden")}>
            <select
              aria-label="Search field"
              value={scope}
              onChange={(e) => onScopeChange?.(e.target.value)}
              className={cn(
                "hl-focusable h-8 appearance-none rounded-control border border-line bg-field pr-7 pl-3",
                "text-ui text-fg-secondary transition-colors duration-(--hl-duration-fast)",
                "hover:border-line-strong focus:border-line-strong",
              )}
            >
              {scopes.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden
              className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-fg-muted"
              strokeWidth={1.75}
            />
          </div>
        )}

        {/* The well stretches while it has focus or a query: the field you
            are using takes the room. */}
        <div
          className={cn(
            "relative min-w-0 flex-1 basis-40 transition-[max-width] duration-(--hl-duration-slow) ease-emphasis motion-reduce:transition-none",
            "@2xl:max-w-[360px] @2xl:focus-within:max-w-[460px]",
            value && "@2xl:max-w-[460px]",
          )}
        >
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-fg-muted"
            strokeWidth={1.75}
          />
          <input
            type="search"
            value={value}
            placeholder={placeholder}
            // A placeholder is not an accessible name — it disappears on
            // input and axe flags the field as unlabelled without this.
            aria-label={placeholder}
            onChange={(e) => onChange(e.target.value)}
            className={cn(
              "hl-focusable h-8 w-full rounded-control border border-line bg-field pl-8",
              counting ? "pr-24" : "pr-3",
              "text-ui text-fg placeholder:text-fg-muted",
              "transition-colors duration-(--hl-duration-fast) hover:border-line-strong focus:border-line-strong",
            )}
          />
          {counting && (
            <span
              key={matches}
              aria-live="polite"
              className={cn(
                "hl-tabular pointer-events-none absolute top-1 right-1 flex h-6 items-center gap-1.5 rounded-[6px] px-2.5 text-micro font-medium shadow-raised",
                "motion-safe:animate-[hl-pop_380ms_var(--hl-ease-emphasis)]",
                matches ? "bg-raised text-fg" : "bg-raised text-fg-muted",
              )}
            >
              <span aria-hidden className={cn("size-1.5 rounded-full", matches ? "bg-brand-vivid" : "bg-fg-faint")} />
              {matches === 1 ? "1 match" : `${matches} matches`}
            </span>
          )}
        </div>
      </div>

      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
