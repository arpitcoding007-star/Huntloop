"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AssistantIcon } from "@huntloop/ui";
import Link from "next/link";
import { ChevronDown, Maximize2, SquarePen, X } from "lucide-react";
import { AssistantChat } from "./assistant/AssistantChat";
import {
  getAssistantPanelAction,
  type AssistantPanelData,
} from "./assistant/actions";

const WIDTH_KEY = "hl:assistant-width";
const THREAD_KEY = "hl:assistant-thread";
const MIN = 320;
const DEFAULT = 400;

/**
 * The AI Assistant panel, opened from the top bar or ⌘J on every page
 * (redesign, SPEC §6.1 and §6.5, screens 29–34).
 *
 * One system, two surfaces: this panel and Learn → AI Assistant read the same
 * conversations through the same server actions (`askAssistantAction`,
 * `getAssistantPanelAction`) with the same permission checks. Expanding opens
 * the full page on the same thread; nothing is copied between them.
 *
 * Docked beside the page (the page reflows, it is never covered) from `lg`;
 * a full-height sheet below it. Resizable from 320px to half the window, and
 * the width is remembered on this device.
 */
export function AssistantPanel({
  org,
  open,
  onClose,
}: {
  org: string;
  open: boolean;
  onClose: () => void;
}) {
  const [width, setWidth] = useState(DEFAULT);
  const [thread, setThread] = useState<string | null>(null);
  const [data, setData] = useState<AssistantPanelData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const dragging = useRef(false);

  useEffect(() => {
    try {
      const w = Number(localStorage.getItem(WIDTH_KEY));
      if (w >= MIN) setWidth(w);
      setThread(localStorage.getItem(THREAD_KEY));
    } catch {
      /* Storage blocked: defaults. */
    }
  }, []);

  const load = useCallback(
    (id: string | null) => {
      setError(null);
      getAssistantPanelAction(org, id)
        .then((res) => {
          if (res.ok) setData(res.data);
          else setError(res.error);
        })
        .catch(() => setError("The assistant couldn't be reached just now."));
    },
    [org],
  );

  useEffect(() => {
    if (open) load(thread);
  }, [open, thread, load]);

  const choose = (id: string | null) => {
    setMenu(false);
    setData(null);
    setThread(id);
    try {
      if (id && id !== "new") localStorage.setItem(THREAD_KEY, id);
      else localStorage.removeItem(THREAD_KEY);
    } catch {
      /* not remembered */
    }
  };

  /* Resizing from the left edge. Pointer capture keeps the drag alive when
     the pointer crosses the page's iframes or text. */
  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragging.current) return;
    const max = Math.max(MIN, Math.floor(window.innerWidth * 0.5));
    setWidth(Math.min(max, Math.max(MIN, window.innerWidth - e.clientX)));
  };
  const onPointerUp = () => {
    if (!dragging.current) return;
    dragging.current = false;
    try {
      localStorage.setItem(WIDTH_KEY, String(width));
    } catch {
      /* not remembered */
    }
  };
  const nudge = (delta: number) => {
    const max = Math.max(MIN, Math.floor(window.innerWidth * 0.5));
    const next = Math.min(max, Math.max(MIN, width + delta));
    setWidth(next);
    try {
      localStorage.setItem(WIDTH_KEY, String(next));
    } catch {
      /* not remembered */
    }
  };

  if (!open) return null;

  const expandHref = `/${org}/assistant${data?.conversationId ? `?c=${data.conversationId}` : "?c=new"}`;

  return (
    /* The chat wears dark mode in both themes, like the rail (owner, 9 Dec
       2026): data-theme scopes the dark tokens to it, and text-fg sets its
       own text colour rather than inheriting the page's. */
    <aside
      data-theme="dark"
      aria-label="AI Assistant"
      style={{ ["--hl-assistant-w" as string]: `${width}px` }}
      className="fixed inset-0 z-(--hl-z-drawer) flex flex-col bg-panel text-fg lg:relative lg:inset-auto lg:my-2 lg:mr-2 lg:w-(--hl-assistant-w) lg:shrink-0 lg:rounded-xl lg:bg-slab lg:shadow-slab lg:[--hl-canvas:var(--hl-slab)] print:hidden"
    >
      {/* A button so it is reachable and announced; arrow keys resize. */}
      <button
        type="button"
        aria-label={`Resize the assistant, ${width} pixels wide. Use the left and right arrow keys.`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") nudge(24);
          if (e.key === "ArrowRight") nudge(-24);
        }}
        className="hl-focusable absolute inset-y-0 -left-1 z-(--hl-z-sticky) hidden w-2 cursor-col-resize lg:block"
      />

      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line-subtle pr-2 pl-4">
        <AssistantIcon aria-hidden className="size-4 text-ai-text" />
        <div className="relative min-w-0 flex-1">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={menu}
            onClick={() => setMenu((m) => !m)}
            className="hl-focusable flex max-w-full items-center gap-1 rounded-sm text-ui font-semibold text-fg"
          >
            <span className="truncate">{data?.title ?? "New chat"}</span>
            <ChevronDown
              aria-hidden
              className="size-3.5 shrink-0 text-fg-muted"
            />
          </button>
          {menu && (
            <ul
              role="listbox"
              aria-label="Your conversations"
              className="absolute top-8 left-0 z-(--hl-z-popover) max-h-80 w-72 overflow-y-auto rounded-md border border-line bg-surface p-1 shadow-lg"
            >
              {(data?.conversations ?? []).length === 0 && (
                <li className="px-2 py-1.5 text-caption text-fg-muted">
                  Your first question starts one.
                </li>
              )}
              {(data?.conversations ?? []).map((c) => (
                <li
                  key={c.id}
                  role="option"
                  aria-selected={c.id === data?.conversationId}
                >
                  <button
                    type="button"
                    onClick={() => choose(c.id)}
                    className={[
                      "hl-focusable block w-full rounded-md px-2 py-1.5 text-left text-ui",
                      c.id === data?.conversationId
                        ? "bg-brand-surface text-brand-text"
                        : "text-fg-secondary hover:bg-hover",
                    ].join(" ")}
                  >
                    <span className="block truncate">{c.title}</span>
                    <span className="block text-micro text-fg-muted">
                      {c.lastMessageAt
                        ? c.lastMessageAt.slice(0, 10)
                        : "No answers yet"}
                    </span>
                  </button>
                </li>
              ))}
              <li className="mt-1 border-t border-line-subtle pt-1">
                <Link
                  href={`/${org}/assistant`}
                  className="hl-focusable block rounded-md px-2 py-1.5 text-ui text-brand-text hover:bg-hover"
                >
                  All conversations in Learn
                </Link>
              </li>
            </ul>
          )}
        </div>
        <button
          type="button"
          title="New chat"
          aria-label="New chat"
          onClick={() => choose("new")}
          className={ICON}
        >
          <SquarePen className="size-4" />
        </button>
        <Link
          href={expandHref}
          title="Open full page"
          aria-label="Open in Learn, full page"
          className={ICON}
        >
          <Maximize2 className="size-4" />
        </Link>
        <button
          type="button"
          title="Close (⌘J)"
          aria-label="Close the assistant"
          onClick={onClose}
          className={ICON}
        >
          <X className="size-4" />
        </button>
      </header>

      <div className="hl-deck-scroll @container min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {error ? (
          <p role="alert" className="text-ui text-danger">
            {error}
          </p>
        ) : !data ? (
          <div className="space-y-3" aria-busy>
            <div className="h-4 w-2/3 animate-pulse rounded bg-hover" />
            <div className="h-20 animate-pulse rounded bg-hover" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-hover" />
          </div>
        ) : (
          <AssistantChat
            key={data.conversationId ?? "new"}
            org={org}
            conversationId={data.conversationId}
            history={data.history}
            usual={data.usual}
            userId={data.userId}
            canAsk={data.canAsk}
            canWrite={data.canWrite}
            aiConfigured={data.aiConfigured}
            compact
            onConversation={(id) => {
              try {
                localStorage.setItem(THREAD_KEY, id);
              } catch {
                /* not remembered */
              }
            }}
          />
        )}
      </div>
    </aside>
  );
}

const ICON =
  "hl-focusable flex size-7 shrink-0 items-center justify-center rounded-tile text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:bg-nav-hover hover:text-fg";
