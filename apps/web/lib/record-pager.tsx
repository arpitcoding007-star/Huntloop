"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Tooltip } from "@huntloop/ui";
import { isTyping, singleKeysOn } from "./shortcuts";

/*
 * Previous / next on a record page reached from a list (design/navigation/
 * PLAN.md §5.9, M-9). The list saves the ids it is showing, in the order and
 * with the filters it is showing them; the record page offers "‹ 3 of 12 ›"
 * through that order, with `[` and `]`. Reached any other way, there is no
 * pager: one that silently walked a different order would be worse than none.
 */

const key = (list: string) => `hl:list:${list}`;

/** The list side: remember what is on screen, in its order. */
export function useRememberList(list: string, ids: readonly string[]): void {
  const joined = ids.join("\n");
  useEffect(() => {
    try {
      sessionStorage.setItem(key(list), joined);
    } catch {
      /* Storage blocked: no pager, nothing else changes. */
    }
  }, [list, joined]);
}

/** Where `id` sits in a remembered list, and its neighbours. Pure, for tests. */
export function position(ids: readonly string[], id: string): { index: number; total: number; prev?: string; next?: string } | null {
  const index = ids.indexOf(id);
  if (index < 0) return null;
  return { index, total: ids.length, prev: ids[index - 1], next: ids[index + 1] };
}

/** The record side: "‹ 3 of 12 ›", or nothing. */
export function RecordPager({
  list,
  id,
  hrefFor,
  label,
  className = "",
}: {
  list: string;
  id: string;
  hrefFor: (id: string) => string;
  label: string;
  className?: string;
}) {
  const router = useRouter();
  const [ids, setIds] = useState<string[] | null>(null);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(key(list));
      setIds(raw ? raw.split("\n").filter(Boolean) : null);
    } catch {
      setIds(null);
    }
  }, [list]);

  const at = ids ? position(ids, id) : null;

  useEffect(() => {
    if (!at) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || !singleKeysOn()) return;
      if (e.key === "[" && at.prev) router.push(hrefFor(at.prev));
      if (e.key === "]" && at.next) router.push(hrefFor(at.next));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [at, hrefFor, router]);

  if (!at || at.total < 2) return null;
  const button =
    "hl-focusable flex size-7 items-center justify-center rounded-tile text-fg-secondary hover:bg-nav-hover hover:text-fg pointer-coarse:size-8";
  return (
    <nav aria-label={`${label}, ${at.index + 1} of ${at.total}`} className={`flex items-center gap-1 text-caption text-fg-muted ${className}`}>
      {at.prev ? (
        <Tooltip label="Previous" shortcut="[">
          <Link href={hrefFor(at.prev)} aria-label="Previous" aria-keyshortcuts="[" className={button}>
            <ChevronLeft className="size-4" strokeWidth={1.75} />
          </Link>
        </Tooltip>
      ) : (
        <span aria-hidden className={`${button} opacity-40`}>
          <ChevronLeft className="size-4" strokeWidth={1.75} />
        </span>
      )}
      <span className="tabular-nums">
        {at.index + 1} of {at.total}
      </span>
      {at.next ? (
        <Tooltip label="Next" shortcut="]" align="end">
          <Link href={hrefFor(at.next)} aria-label="Next" aria-keyshortcuts="]" className={button}>
            <ChevronRight className="size-4" strokeWidth={1.75} />
          </Link>
        </Tooltip>
      ) : (
        <span aria-hidden className={`${button} opacity-40`}>
          <ChevronRight className="size-4" strokeWidth={1.75} />
        </span>
      )}
    </nav>
  );
}
