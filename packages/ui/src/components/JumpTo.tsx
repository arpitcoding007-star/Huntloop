"use client";

import {
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from "react";
import { CornerDownLeft, Search } from "lucide-react";
import { cn } from "../utils/cn";
import { Modal } from "./Modal";

export interface JumpToItem {
  label: string;
  href: string;
  /** The nav group it lives in. Shown beside the label, and searched too. */
  group?: string;
  icon?: ComponentType<{ className?: string; strokeWidth?: number }>;
}

export interface JumpToProps {
  open: boolean;
  onClose: () => void;
  items: JumpToItem[];
  /**
   * Performs the navigation — the app passes its router's `push`, so a jump
   * is a client-side transition rather than a full document load.
   */
  onNavigate: (href: string) => void;
  /**
   * Finds records for a query. Called a moment after typing stops, from two
   * characters; an answer to an older query is dropped.
   */
  onSearch?: (query: string) => Promise<JumpToItem[]>;
  /**
   * Verbs for what was typed (UX-15): "Analyze acme.com", "Opportunities at
   * Acme". Listed after the pages that match and before records, so typing
   * "inbox" and pressing Enter still opens Inbox; a domain matches no page,
   * so "Analyze acme.com" is first exactly when it is what was meant.
   * Synchronous and pure: each is a link, so choosing one is the same
   * client-side jump as choosing a page.
   */
  onActions?: (query: string) => JumpToItem[];
  /**
   * What to offer before anything is typed (design/navigation/PLAN.md §5.4):
   * Continue, Recent, Create, in that order, each shown only when it has
   * something. The pages follow under "Go to". Read when the palette opens.
   */
  suggestions?: JumpToGroup[];
  /**
   * The last row for a question ("Ask Huntloop: …"), or null when the query
   * is not one or the person may not spend. Never runs anything: it opens
   * the assistant with the question filled in.
   */
  onAsk?: (query: string) => JumpToItem | null;
  /**
   * What the current page offers (§5.4 "On this page"): shown before typing
   * and ranked after the pages once something is typed.
   */
  commands?: JumpToItem[];
}

/** The scopes Tab cycles through, and the prefix that picks each. */
export type JumpScope = "all" | "pages" | "commands" | "records";
const SCOPES: { id: JumpScope; label: string }[] = [
  { id: "all", label: "All" },
  { id: "pages", label: "Pages" },
  { id: "commands", label: "Commands" },
  { id: "records", label: "Records" },
];

/**
 * A leading `>` asks for commands and actions only, `#` for companies and
 * opportunities, `@` for people. Returns the scope, the record kind to keep
 * (for `#` and `@`) and the query without its prefix. Pure, for tests.
 */
export function parseQuery(raw: string): { scope: JumpScope | null; kind: "company" | "person" | null; q: string } {
  const t = raw.trimStart();
  if (t.startsWith(">")) return { scope: "commands", kind: null, q: t.slice(1).trim() };
  if (t.startsWith("#")) return { scope: "records", kind: "company", q: t.slice(1).trim() };
  if (t.startsWith("@")) return { scope: "records", kind: "person", q: t.slice(1).trim() };
  return { scope: null, kind: null, q: raw.trim() };
}

export interface JumpToGroup {
  label: string;
  items: JumpToItem[];
}

/**
 * "Search or jump to" — a filter over the destinations the sidebar already
 * lists, followed by the records that match.
 *
 * ── Why it is this small ────────────────────────────────────────────────
 *
 * The Meridian sidebar draws a ⌘K search row, and for most of this app's life
 * the answer to "should the row exist" was no: a search box for a palette
 * that does not exist teaches a habit and then breaks it (audit UX-02, and
 * NAV-03 fails the build on a control with no behaviour). Pages are filtered
 * here; records come from `onSearch`, which the app answers from the database
 * under the reader's own permissions. Without it the palette finds pages only.
 *
 * Built on `Modal`, so focus trapping, Escape, inertness behind it and the
 * top layer all come from the native `<dialog>` rather than being rewritten.
 * The list is the ARIA combobox pattern: focus stays in the input, and the
 * highlighted option is announced through `aria-activedescendant`.
 */
export function JumpTo({ open, onClose, items, onNavigate, onSearch, onActions, suggestions, onAsk, commands = [] }: JumpToProps) {
  const id = useId();
  const listId = `${id}-list`;
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [chosenScope, setChosenScope] = useState<JumpScope>("all");
  const parsed = parseQuery(query);
  /* A prefix wins over the chip, so typing "#" is enough. */
  const scope: JumpScope = parsed.scope ?? chosenScope;
  const q = parsed.q;

  /* A fresh palette every time it opens: a stale query from the last jump
     would hide the very list the user opened it to see. */
  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    setChosenScope("all");
    /* Modal's own effect has already called `showModal()` by now — effects
       run child-first — so the input is focusable. Without this the dialog
       focuses its first tabbable element, which is the Close button. */
    input.current?.focus();
  }, [open]);

  /*
   * Also cleared the moment the palette asks to close, not only when it sees
   * `open` turn true again. The effect above needs a committed render with
   * `open` false in between, and that render can vanish: after a jump the
   * router holds a transition, so React may discard the "closed" render, and
   * an Escape followed quickly by ⌘K arrives as one update from true to
   * true. The effect never fires and the last query comes back. Clearing
   * here does not depend on React showing us the closed state.
   */
  const close = () => {
    setQuery("");
    setActive(0);
    onClose();
  };

  const [records, setRecords] = useState<JumpToItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const q = parseQuery(query).q;
    setRecords([]);
    setFailed(false);
    if (!open || !onSearch || q.length < 2) {
      setSearching(false);
      return;
    }
    let stale = false;
    const slow = setTimeout(() => {
      if (!stale) setSearching(true);
    }, 300);
    const timer = setTimeout(() => {
      onSearch(q)
        .then((found) => {
          if (!stale) setRecords(found);
        })
        .catch(() => {
          if (!stale) setFailed(true);
        })
        .finally(() => {
          if (!stale) setSearching(false);
        });
    }, 200);
    return () => {
      stale = true;
      clearTimeout(timer);
      clearTimeout(slow);
    };
  }, [open, query, onSearch]);

  const actions = useMemo(() => (onActions ? onActions(q) : []), [onActions, q]);
  const ask = useMemo(() => (onAsk && q ? onAsk(q) : null), [onAsk, q]);
  /* Before typing: the suggestion groups, then every page under "Go to".
     After: pages, actions, records, then the question. Each row carries the
     heading it sits under, drawn when the heading changes. */
  const results = useMemo<(JumpToItem & { heading?: string })[]>(() => {
    const groups = [
      ...(suggestions ?? []).slice(0, 2),
      { label: "On this page", items: commands.slice(0, 5) },
      ...(suggestions ?? []).slice(2),
    ];
    if (!query.trim() && scope === "all" && groups.some((g) => g.items.length)) {
      const seen = new Set<string>();
      const rows: (JumpToItem & { heading?: string })[] = [];
      for (const g of groups) {
        for (const item of g.items) {
          if (seen.has(item.href)) continue;
          seen.add(item.href);
          rows.push({ ...item, heading: g.label });
        }
      }
      for (const item of items) if (!seen.has(item.href)) rows.push({ ...item, heading: "Go to" });
      return rows;
    }
    const kept = parsed.kind
      ? records.filter((r) => (parsed.kind === "person" ? /^Person/.test(r.group ?? "") : !/^Person/.test(r.group ?? "")))
      : records;
    const pages = scope === "all" || scope === "pages" ? rank(items, q) : [];
    const cmds = scope === "all" || scope === "commands" ? [...rank(commands, q), ...actions] : [];
    const recs = scope === "all" || scope === "records" ? kept : [];
    const asking = (scope === "all" || scope === "commands") && ask ? [ask] : [];
    return [...pages, ...cmds, ...recs, ...asking];
  }, [actions, ask, commands, items, parsed.kind, q, query, records, scope, suggestions]);
  const what = onSearch ? "Search pages and records" : "Search pages";

  useEffect(() => {
    setActive((i) => Math.min(i, Math.max(results.length - 1, 0)));
  }, [results.length]);

  const go = (item: JumpToItem | undefined) => {
    if (!item) return;
    close();
    onNavigate(item.href);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (results.length ? (i + 1) % results.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[active]);
    } else if (e.key === "Tab" && !parsed.scope) {
      /* Tab changes scope (All, Pages, Commands, Records); Shift+Tab goes back. */
      e.preventDefault();
      const i = SCOPES.findIndex((x) => x.id === chosenScope);
      setChosenScope(SCOPES[(i + (e.shiftKey ? SCOPES.length - 1 : 1)) % SCOPES.length]!.id);
      setActive(0);
    }
  };

  const optionId = (i: number) => `${id}-opt-${i}`;

  return (
    <Modal open={open} onClose={close} title="Jump to" size="md" placement="top" className="max-h-[min(560px,100%)]">
      <div className="-mx-5 -my-4 flex min-h-0 flex-col">
        <label className="flex items-center gap-2.5 border-b border-line-subtle px-5">
          <Search aria-hidden className="size-4 shrink-0 text-fg-muted" strokeWidth={1.7} />
          <input
            ref={input}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={results.length ? optionId(active) : undefined}
            aria-label={what}
            placeholder={what}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            className="h-12 min-w-0 flex-1 bg-transparent text-body text-fg outline-none placeholder:text-fg-muted"
          />
        </label>
        <div role="group" aria-label="Search in" className="flex items-center gap-1 border-b border-line-subtle px-4 py-1.5">
          {SCOPES.map((x) => (
            <button
              key={x.id}
              type="button"
              tabIndex={-1}
              aria-pressed={scope === x.id}
              onClick={() => {
                setChosenScope(x.id);
                setActive(0);
                input.current?.focus();
              }}
              className="h-6 rounded-sm px-2 text-caption text-fg-muted hover:bg-hover hover:text-fg aria-pressed:bg-nav-active aria-pressed:text-fg"
            >
              {x.label}
            </button>
          ))}
          <span className="ml-auto hidden min-w-0 truncate pl-2 text-micro whitespace-nowrap text-fg-faint sm:block">Tab to switch · &gt; commands · # companies · @ people</span>
        </div>

        {results.length ? (
          <ul
            id={listId}
            role="listbox"
            aria-label={onSearch ? "Pages and records" : "Pages"}
            /* Records are still on their way: say so, so assistive tech (and a
               test) can tell "nothing more is coming" from "not yet". */
            aria-busy={searching}
            className="overflow-y-auto p-2"
          >
            {results.map((item, i) => {
              const Icon = item.icon;
              const on = i === active;
              const heading = item.heading && item.heading !== results[i - 1]?.heading ? item.heading : null;
              return (
                <Fragment key={item.href}>
                {heading && (
                  <li role="presentation" aria-hidden className="px-2.5 pt-2 pb-1 text-micro font-semibold tracking-label text-fg-muted uppercase first:pt-0">
                    {heading}
                  </li>
                )}
                {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events --
                   The combobox pattern: focus never leaves the input, which
                   owns Arrow/Enter for every option. An option is never
                   focused, so a key handler on it could never fire. */}
                <li
                  id={optionId(i)}
                  role="option"
                  aria-selected={on}
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(item)}
                  className={cn(
                    "flex h-9 cursor-pointer items-center gap-2.5 rounded-tile px-2.5 text-ui",
                    on ? "bg-nav-active text-fg shadow-nav-active" : "text-fg-secondary",
                  )}
                >
                  {Icon && (
                    <Icon
                      className={cn("size-4 shrink-0", on ? "text-brand-vivid" : "text-fg-faint")}
                      strokeWidth={1.6}
                    />
                  )}
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.group && (
                    <span className="shrink-0 text-caption text-fg-muted">{item.group}</span>
                  )}
                  {on && (
                    <CornerDownLeft aria-hidden className="size-3.5 shrink-0 text-fg-muted" strokeWidth={1.7} />
                  )}
                </li>
                </Fragment>
              );
            })}
          </ul>
        ) : (
          <p id={listId} role="status" className="px-5 py-8 text-center text-ui text-fg-muted">
            {searching ? "Searching…" : failed ? "Record search is unavailable. Pages and commands still work." : onSearch ? `Nothing matches “${query}”.` : `No page matches “${query}”.`}
          </p>
        )}
      </div>
    </Modal>
  );
}

/**
 * Labels that start with the query first, then labels containing it, then
 * items whose group matches — so "in" puts Inbox above Intelligence above
 * everything in "Engage", and typing a group name lists the whole group.
 * Stable within each tier, so the order still reads as the sidebar's.
 */
export function rank(items: JumpToItem[], query: string): JumpToItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  const tier = (item: JumpToItem) => {
    const label = item.label.toLowerCase();
    if (label.startsWith(q)) return 0;
    if (label.split(/\s+/).some((w) => w.startsWith(q))) return 1;
    if (label.includes(q)) return 2;
    if (item.group?.toLowerCase().includes(q)) return 3;
    return -1;
  };
  return items
    .map((item, i) => ({ item, i, t: tier(item) }))
    .filter((r) => r.t >= 0)
    .sort((a, b) => a.t - b.t || a.i - b.i)
    .map((r) => r.item);
}
