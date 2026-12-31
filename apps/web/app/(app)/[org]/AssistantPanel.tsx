"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, CircleHelp, Ellipsis, Maximize2, MessagesSquare, SquarePen, X } from "lucide-react";
import { Menu } from "@huntloop/ui";
import { AssistantChat } from "./assistant/AssistantChat";
import { LoopGuide } from "./_companion/LoopGuide";
import {
  getAssistantPanelAction,
  type AssistantPanelData,
} from "./assistant/actions";

const THREAD_KEY = "hl:assistant-thread";

/**
 * The assistant, opened from the tools or ⌘J on every page: glass over the
 * page's right edge (design/calm/mock/3), and most of the screen on a phone.
 *
 * One system, two surfaces: this and the full page read the same
 * conversations through the same server actions with the same permission
 * checks. What is not the conversation itself (starting a new one, an older
 * one, the page's help, the full page) is in its one menu.
 */
export function AssistantPanel({
  org,
  workspace,
  open,
  onClose,
}: {
  org: string;
  /** The workspace's name: what the assistant says it can read. */
  workspace: string;
  open: boolean;
  onClose: () => void;
}) {
  const [thread, setThread] = useState<string | null>(null);
  const [data, setData] = useState<AssistantPanelData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    try {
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

  /* Escape puts it away, unless something over it (a menu, a sheet) took the key. */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("dialog[open],[role=menu]")) return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const choose = (id: string | null) => {
    setHelp(false);
    setData(null);
    setThread(id);
    try {
      if (id && id !== "new") localStorage.setItem(THREAD_KEY, id);
      else localStorage.removeItem(THREAD_KEY);
    } catch {
      /* not remembered */
    }
  };

  if (!open) return null;

  const expandHref = `/${org}/assistant${data?.conversationId ? `?c=${data.conversationId}` : "?c=new"}`;

  const recent = (data?.conversations ?? []).slice(0, 5);
  const guide = (quiet: boolean) => <LoopGuide org={org} workspace={workspace} help={help} quiet={quiet && !help} />;

  return (
    <aside
      aria-label="Assistant"
      className="hl-glass absolute top-3 right-3 bottom-3 z-(--hl-z-drawer) flex w-[400px] max-w-[calc(100%-24px)] flex-col overflow-hidden rounded-xl motion-safe:animate-[hl-enter-side_500ms_var(--hl-ease-emphasis)] max-lg:fixed max-lg:inset-x-0 max-lg:top-[8%] max-lg:right-0 max-lg:bottom-0 max-lg:w-auto max-lg:max-w-none max-lg:rounded-b-none max-lg:pb-(--hl-safe-bottom) c-soft print:hidden"
    >
      <header className="flex shrink-0 items-center gap-2 pt-3.5 pr-3.5 pb-2.5 pl-[18px]">
        <div className="min-w-0 flex-1">
          <h2 className="c-hd truncate">{data?.title ?? "Loop"}</h2>
          <p className="c-xs c-sec">Answers from your workspace only</p>
        </div>
        <Menu
          label="Conversations and help"
          align="end"
          linkComponent={Link}
          className="w-72"
          items={[
            { label: "New chat", icon: SquarePen, onSelect: () => choose("new") },
            { label: help ? "Back to the chat" : "Help with this page", icon: CircleHelp, onSelect: () => setHelp((h) => !h) },
            { label: "Open the full page", icon: Maximize2, href: expandHref },
            ...recent.map((c, i) => ({ label: c.title, icon: c.id === data?.conversationId ? Check : MessagesSquare, onSelect: () => choose(c.id), separated: i === 0 })),
            { label: "All conversations", icon: MessagesSquare, href: `/${org}/assistant`, separated: recent.length === 0 },
          ]}
          trigger={(props) => (
            <button {...props} type="button" aria-label="Conversations and help" className={ICON}>
              <Ellipsis aria-hidden className="size-5" strokeWidth={2} />
            </button>
          )}
        />
        <button type="button" title="Close (⌘J)" aria-label="Close the assistant" onClick={onClose} className={ICON}>
          <X aria-hidden className="size-5" strokeWidth={2} />
        </button>
      </header>

      {error ? (
        <p role="alert" className="c-body px-[18px] py-2.5 text-danger-text">
          {error}
        </p>
      ) : !data ? (
        <div className="flex flex-1 flex-col px-[18px]" aria-busy="true">
          {guide(false)}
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
          helping={help}
          hero={guide(false)}
          quietHero={guide(true)}
          onConversation={(id) => {
            try {
              localStorage.setItem(THREAD_KEY, id);
            } catch {
              /* not remembered */
            }
          }}
        />
      )}
    </aside>
  );
}

const ICON =
  "hl-focusable hl-press grid size-11 shrink-0 place-items-center rounded-full bg-(--hl-btn-tint) text-(--hl-btn-tint-ink) hover:bg-(--hl-btn-tint-hover) aria-expanded:bg-(--hl-btn-tint-hover)";
