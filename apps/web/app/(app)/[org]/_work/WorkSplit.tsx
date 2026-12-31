"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check, ChevronLeft, Inbox, ListFilter, ListTodo, ScrollText, Send } from "lucide-react";
import { FormMessage, Menu } from "@huntloop/ui";
import { LoopArt } from "../../../_components/loop/LoopArt";
import { DraftPane } from "./DraftPane";
import { ItemPane } from "./ItemPane";
import { ThreadPane } from "./ThreadPane";
import type { MemberOption, Result, WorkRow } from "./types";

/* By name: a page is a Server Component, and a component cannot cross that boundary. */
const ICON = { check: Check, inbox: Inbox, needs: ListTodo, send: Send, log: ScrollText };

/**
 * A list of things waiting, and the one you are dealing with beside it
 * (design/calm/mock/1-screens.jpg). Needs you and Inbox are both this, so a
 * draft is approved and a reply is answered the same way in either.
 *
 * The open row is in the address (`#draft-…`), so a link can open on it and
 * a phone's Back closes it. When a row is dealt with it leaves, and the next
 * one opens. The list is one tab stop: j and k (or the arrows) move, Home and
 * End jump, s opens Later.
 */
export function WorkSplit({
  org,
  title,
  subtitle,
  rows,
  filters,
  places,
  members,
  canWrite,
  canAsk,
  now,
  notice,
  empty,
  after,
}: {
  org: string;
  title: string;
  subtitle: string;
  rows: WorkRow[];
  /** The segments over the list. The first shows everything. */
  filters: { value: string; label: string; kinds: readonly WorkRow["kind"][] | null }[];
  /** What the filter button opens: whose work, and the pages beside this one. */
  places: { label: string; href: string; icon?: keyof typeof ICON; separated?: boolean }[];
  members: MemberOption[];
  canWrite: boolean;
  canAsk: boolean;
  now: string;
  /** Said above the list: what went wrong, what is hidden. */
  notice?: ReactNode;
  empty: { title: string; text: string };
  /** Under what is open: one question at most. */
  after?: ReactNode;
}) {
  const [filter, setFilter] = useState(filters[0]!.value);
  /* Dealt with here; the server catches up on its next answer. */
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const [result, setResult] = useState<Result>(null);
  const [open, setOpen] = useState<string | null>(null);

  const kinds = filters.find((f) => f.value === filter)?.kinds ?? null;
  const shown = useMemo(() => rows.filter((r) => !gone.has(r.id) && (!kinds || kinds.includes(r.kind))), [rows, gone, kinds]);
  const current = shown.find((r) => r.id === open) ?? shown[0] ?? null;
  const onPhone = open !== null && current?.id === open;

  /* The address names the open row, both ways. */
  useEffect(() => {
    const read = () => setOpen(decodeURIComponent(window.location.hash.slice(1)) || null);
    read();
    window.addEventListener("hashchange", read);
    window.addEventListener("popstate", read);
    return () => {
      window.removeEventListener("hashchange", read);
      window.removeEventListener("popstate", read);
    };
  }, []);
  const choose = useCallback((id: string) => {
    setOpen(id);
    setResult(null);
    /* A phone's list is another screen, so Back has somewhere to go. */
    const push = window.matchMedia("(max-width: 1023.98px)").matches;
    window.history[push ? "pushState" : "replaceState"](null, "", `#${id}`);
  }, []);
  const close = () => {
    setOpen(null);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  };

  /** A row is finished with: it leaves, and what happened is said. */
  const finish = useCallback((id: string, res: Result) => {
    setResult(res);
    if (res?.ok) {
      setGone((s) => new Set(s).add(id));
      setOpen(null);
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, []);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !(e.target as HTMLElement).hasAttribute("data-work-row")) return;
    const buttons = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-work-row]")];
    const at = buttons.indexOf(e.target as HTMLElement);
    const go = (i: number) => {
      const next = buttons[Math.max(0, Math.min(buttons.length - 1, i))];
      next?.focus();
      /* Beside each other, moving is choosing. On a phone it would leave the list. */
      if (next && window.matchMedia("(min-width: 1024px)").matches) choose(next.dataset.workRow!);
    };
    if (e.key === "j" || e.key === "ArrowDown") go(at + 1);
    else if (e.key === "k" || e.key === "ArrowUp") go(at - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(buttons.length - 1);
    else if (e.key === "s") document.querySelector<HTMLElement>("[data-work-later]")?.click();
    else return;
    e.preventDefault();
  };

  const pane = { org, canWrite, now, onResult: setResult };

  return (
    <div className="c-split" data-open={onPhone}>
      <section className="c-pane" aria-label={title}>
        <h1 className="c-t1 px-3 pb-1">{title}</h1>
        <p className="c-sm c-sec px-3 pb-3.5">{subtitle}</p>
        <div className="flex items-center gap-2 px-1.5 pb-3">
          <div role="group" aria-label="Show" className="inline-flex min-w-0 gap-0.5 overflow-x-auto rounded-button bg-(--hl-btn-neutral) p-[3px] [scrollbar-width:none]">
            {filters.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={f.value === filter}
                onClick={() => setFilter(f.value)}
                className={`hl-focusable hl-press min-h-[38px] rounded-button px-4 text-[0.9375rem] whitespace-nowrap ${f.value === filter ? "bg-segment font-semibold shadow-raised" : "font-medium"}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <Menu
            label="Whose work, and more"
            align="end"
            linkComponent={Link}
            className="w-60"
            items={places.map((p) => ({ ...p, icon: p.icon && ICON[p.icon] }))}
            trigger={(props) => (
              <button {...props} type="button" aria-label="Whose work, and more" className="hl-focusable hl-press ml-auto grid size-11 shrink-0 place-items-center rounded-full text-brand-text hover:bg-hover aria-expanded:bg-hover">
                <ListFilter aria-hidden className="size-5" strokeWidth={2} />
              </button>
            )}
          />
        </div>
        {notice && <div className="c-sm c-sec px-3 pb-3">{notice}</div>}
        {/* Keys act only on a focused row, each a button of its own. */}
        {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
        <div className="c-plain" onKeyDown={onKey}>
          {shown.map((r) => (
            <button
              key={r.id}
              type="button"
              data-work-row={r.id}
              tabIndex={r === current ? 0 : -1}
              aria-current={r === current ? "true" : undefined}
              aria-keyshortcuts="j k ArrowDown ArrowUp Home End s"
              onClick={() => choose(r.id)}
              className="c-li hl-focusable max-lg:!bg-transparent max-lg:!shadow-none"
            >
              <span aria-hidden className="c-mk">
                {initials(r.title)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{r.title}</span>
                <span className={`c-sm block truncate ${r.failed ? "text-danger-text" : "c-sec"}`}>{r.sub}</span>
              </span>
              {r.when && <span className="c-sm c-sec shrink-0">{r.when}</span>}
            </button>
          ))}
          {shown.length === 0 && <p className="c-body c-sec px-3 py-6">{rows.length === gone.size ? "All done here." : "Nothing of this kind."}</p>}
        </div>
      </section>

      <section className="c-pane2" aria-label={current?.title ?? "Nothing open"}>
        <div key={current?.id ?? "none"} className="flex flex-col gap-5">
          <button type="button" onClick={close} className="hl-focusable -ml-1.5 inline-flex min-h-11 items-center gap-2 self-start rounded-control pr-3 text-ui font-semibold text-brand-text lg:hidden">
            <ChevronLeft aria-hidden className="size-[22px]" strokeWidth={2.2} />
            {title}
          </button>
          <FormMessage result={result} />
          {!current ? (
            <div className="flex flex-col items-center gap-3 py-[18vh] text-center">
              <LoopArt size={88} />
              <h2 className="c-t2">{empty.title}</h2>
              <p className="c-body c-sec max-w-[38ch]">{empty.text}</p>
            </div>
          ) : current.draft ? (
            <DraftPane {...pane} draft={current.draft} item={current.item} onDone={(r) => finish(current.id, r)} />
          ) : current.thread ? (
            <ThreadPane {...pane} thread={current.thread} item={current.item} members={members} canAsk={canAsk} onDone={(r) => finish(current.id, r)} />
          ) : (
            <ItemPane {...pane} item={current.item!} canAsk={canAsk} onDone={(r) => finish(current.id, r)} />
          )}
          {after}
        </div>
      </section>
    </div>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
