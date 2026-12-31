"use client";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge, Button, ConfirmButton, FormMessage, Note, Textarea } from "@huntloop/ui";
import { ArrowUp, ArrowUpRight, Brain, CalendarCheck, Trash2 } from "lucide-react";
import type { AssistantHistoryTurn } from "../../../../lib/data/assistant";
import { askAssistantAction, deleteConversationAction, type AssistantTurn } from "./actions";
import { setNextStepAction } from "../opportunities/[id]/activity-actions";
import { savePreferenceAction } from "../settings/you/actions";
import { WrittenWith } from "../WrittenWith";

const SUGGESTED = [
  "What should I do first?",
  "Where am I losing deals?",
  "Which hot accounts has nobody touched?",
  "How did the last 30 days go?",
];

type Turn =
  | { role: "user"; content: string }
  | ({ role: "assistant" } & AssistantTurn);

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;

function fromHistory(history: AssistantHistoryTurn[]): Turn[] {
  return history.map((t) =>
    t.role === "user"
      ? { role: "user", content: t.content }
      : {
          role: "assistant",
          answer: t.content,
          citations: t.citations,
          unresolved: [],
          actions: t.actions.map((a) => ({
            kind: a.kind as AssistantTurn["actions"][number]["kind"],
            ref: a.ref,
            label: a.label,
            text: a.text,
            href: a.href,
          })),
          example: false,
          messageId: t.id,
          writtenWith: t.writtenWith,
        },
  );
}

/**
 * The conversation. Answers cite records as links; proposed actions are
 * buttons that do nothing until pressed, and then run through the same server
 * actions as the rest of the app (setting a next step, saving a note).
 */
export function AssistantChat({
  org,
  conversationId,
  title = null,
  focus = null,
  products = [],
  history,
  usual = [],
  userId,
  canAsk,
  canWrite,
  aiConfigured,
  initialQuestion = "",
  onConversation,
  compact = false,
  hero,
  quietHero,
  helping = false,
}: {
  org: string;
  /** The open conversation, or null for a new one (0045). */
  conversationId: string | null;
  title?: string | null;
  /** The open conversation's product focus. */
  focus?: string | null;
  /** Products a new conversation may focus on; empty hides the picker. */
  products?: { id: string; name: string }[];
  history: AssistantHistoryTurn[];
  /** Questions this person asks again and again (K5). */
  usual?: { text: string; days: number }[];
  userId: string | null;
  canAsk: boolean;
  canWrite: boolean;
  aiConfigured: boolean;
  /** From the command bar's "Ask Huntloop": filled in, not sent. */
  initialQuestion?: string;
  /**
   * The top-bar panel hosts this too (SPEC §6.5). It is told about a new
   * conversation instead of the page address changing under the person.
   */
  onConversation?: (id: string) => void;
  /** In the panel: no title row, fewer suggestions. */
  compact?: boolean;
  /** In the middle while nothing has been asked. */
  hero?: ReactNode;
  /** Over a conversation that has started: what is running. */
  quietHero?: ReactNode;
  /** The hero is the page's help, so the suggestions step aside. */
  helping?: boolean;
}) {
  const router = useRouter();
  const [turns, setTurns] = useState<Turn[]>(() => fromHistory(history));
  const [question, setQuestion] = useState(initialQuestion);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [productId, setProductId] = useState("");
  /* The conversation this view writes to. A new one gets its id from the
     first stored answer, and later questions continue it. */
  const [current, setCurrent] = useState<string | null>(conversationId);

  const ask = (q: string) => {
    const text = q.trim();
    if (!text) return;
    setError(null);
    setTurns((t) => [...t, { role: "user", content: text }]);
    setQuestion("");
    start(async () => {
      const res = await askAssistantAction(org, text, {
        conversationId: current,
        productId: current ? null : productId || null,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setTurns((t) => [...t, { role: "assistant", ...res.data }]);
      /* A stored answer in a new conversation: put it in the address and the
         list. A worked example is not stored, so there is nothing to open. */
      if (!current && res.data.messageId && res.data.conversationId) {
        setCurrent(res.data.conversationId);
        if (onConversation) onConversation(res.data.conversationId);
        else router.replace(`/${org}/assistant?c=${res.data.conversationId}`);
      }
    });
  };

  const empty = turns.length === 0;
  const suggestions = [...(usual.length > 0 ? usual.slice(0, 2).map((q) => ({ text: q.text, title: `You asked this on ${q.days} different days` })) : []), ...SUGGESTED.map((text) => ({ text, title: undefined }))].slice(0, compact ? 3 : 5);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="hl-deck-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-[18px] py-2.5">
        {!compact && (title || focus) && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              {title && <h2 className="c-t2">{title}</h2>}
              {focus && <p className="c-sm c-sec">Only about {focus}</p>}
            </div>
            {conversationId && (
              <ConfirmButton
                icon={Trash2}
                label="Delete conversation"
                confirmLabel="Delete it"
                pending={pending}
                onConfirm={() =>
                  start(async () => {
                    const res = await deleteConversationAction(org, conversationId);
                    if (res.ok) router.replace(`/${org}/assistant?c=new`);
                    else setError(res.error);
                  })
                }
              />
            )}
          </div>
        )}
        {!aiConfigured && <Note tone="warning">AI isn’t switched on yet, so answers are a worked example built from your queue rather than a reply to your question.</Note>}

        {empty ? hero : quietHero}
        {!empty && (
          <ol className="flex flex-col gap-3" aria-live="polite">
            {turns.map((t, i) =>
              t.role === "user" ? (
                <li key={i} className="c-bub" data-me="">
                  {t.content}
                </li>
              ) : (
                <li key={i} className="flex flex-col gap-1.5">
                  <AssistantAnswer org={org} turn={t} userId={userId} canWrite={canWrite} />
                  {t.messageId && <WrittenWith org={org} data={t.writtenWith} subject={{ type: "conversation_message", id: t.messageId }} />}
                </li>
              ),
            )}
            {pending && (
              <li className="c-sm c-sec" role="status">
                Reading your workspace…
              </li>
            )}
          </ol>
        )}
        {error && (
          <p role="alert" className="c-body text-danger-text">
            {error}
          </p>
        )}

        {canAsk && empty && !helping && (
          <div className="mt-auto flex flex-col items-start gap-2 pt-3">
            {products.length > 0 && (
              <label className="c-sm flex items-center gap-2">
                About
                <select value={productId} disabled={pending} onChange={(e) => setProductId(e.target.value)} className="hl-focusable min-h-11 rounded-control bg-(--hl-btn-neutral) px-3 font-semibold text-brand-text">
                  <option value="">the whole workspace</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {suggestions.map((s) => (
              <Button key={s.text} title={s.title} disabled={pending} onClick={() => ask(s.text)} className="h-auto min-h-11 text-left whitespace-normal">
                {s.text}
              </Button>
            ))}
          </div>
        )}
      </div>

      {canAsk ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
          className="flex shrink-0 items-end gap-2 px-3.5 pt-3 pb-4"
        >
          <textarea
            aria-label="Your question"
            rows={1}
            value={question}
            maxLength={2000}
            disabled={pending}
            placeholder="Ask about your pipeline"
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                ask(question);
              }
            }}
            className="hl-focusable field-sizing-content max-h-40 min-h-[46px] min-w-0 flex-1 resize-none rounded-callout bg-(--hl-btn-neutral) px-4 py-[11px] text-ui leading-[1.45] text-fg placeholder:text-fg-muted"
          />
          <button type="submit" aria-label="Ask" disabled={pending || !question.trim()} className="hl-focusable hl-press grid size-[46px] shrink-0 place-items-center rounded-full bg-(--hl-btn-primary) text-(--hl-btn-primary-ink) hover:bg-(--hl-btn-primary-hover) disabled:cursor-default">
            <ArrowUp aria-hidden className="size-[22px]" strokeWidth={2.4} />
          </button>
        </form>
      ) : (
        <p className="c-sm c-sec shrink-0 px-[18px] pt-3 pb-5">{canWrite ? "Asking isn’t switched on yet." : "Your role is read-only, so you cannot ask the assistant."}</p>
      )}
    </div>
  );
}

function AssistantAnswer({ org, turn, userId, canWrite }: { org: string; turn: AssistantTurn; userId: string | null; canWrite: boolean }) {
  return (
    <div className="c-bub flex flex-col gap-3">
      {turn.example && <Badge variant="warning">Worked example</Badge>}
      <p>{turn.answer}</p>
      {turn.citations.length > 0 && (
        <div className="whitespace-normal">
          <p className="c-xs c-sec">Based on</p>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {turn.citations.map((c) => (
              <li key={c.ref}>
                {c.href ? (
                  <Link href={c.href} className="c-src hl-focusable hover:underline">
                    {c.title}
                  </Link>
                ) : (
                  <span className="c-sm c-sec">{c.title}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {turn.unresolved.length > 0 && (
        <div className="whitespace-normal">
          <p className="c-xs c-sec">Not in your records</p>
          <ul className="c-sm mt-1 list-disc pl-4">
            {turn.unresolved.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        </div>
      )}
      {turn.actions.length > 0 && (
        <div className="flex flex-wrap gap-2 whitespace-normal">
          {turn.actions.map((a, i) => (
            <ProposedAction key={`${a.kind}-${i}`} org={org} action={a} userId={userId} canWrite={canWrite} />
          ))}
        </div>
      )}
    </div>
  );
}

/** One proposed action. Nothing happens until it is pressed. */
function ProposedAction({
  org,
  action,
  userId,
  canWrite,
}: {
  org: string;
  action: AssistantTurn["actions"][number];
  userId: string | null;
  canWrite: boolean;
}) {
  const [result, setResult] = useState<Result>(null);
  const [text, setText] = useState(action.text ?? "");
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();

  if (action.kind === "open") {
    return action.href ? (
      <Button size="sm" variant="secondary" icon={ArrowUpRight} href={action.href} linkComponent={Link}>
        {action.label}
      </Button>
    ) : null;
  }

  if (!canWrite) return null;

  const opportunityId = action.ref?.startsWith("opportunity:") ? action.ref.slice("opportunity:".length) : null;

  const run = () =>
    start(async () => {
      const res =
        action.kind === "set_next_step" && opportunityId
          ? await setNextStepAction(org, opportunityId, { text, dueAt: null })
          : action.kind === "remember" && userId
            ? /* Your own, private (K2): it lands under Settings → You. */
              await savePreferenceAction(org, { content: text, category: "context", appliesTo: [] })
            : null;
      if (!res) return;
      setResult(res.ok ? { ok: true, message: res.message ?? "Done." } : { ok: false, error: res.error });
      if (res.ok) setEditing(false);
    });

  if (result?.ok) return <FormMessage result={result} />;

  return (
    <div className="w-full space-y-2 @2xl:w-auto">
      {editing ? (
        <div className="flex flex-wrap items-end gap-2">
          <Textarea
            aria-label={action.label}
            rows={2}
            value={text}
            disabled={pending}
            onChange={(e) => setText(e.target.value)}
            className="min-w-[260px] flex-1"
          />
          <Button size="sm" variant="primary" disabled={pending || !text.trim()} onClick={run}>
            {pending ? "Saving…" : "Confirm"}
          </Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </div>
      ) : (
        <Button
          size="sm"
          variant="secondary"
          icon={action.kind === "remember" ? Brain : CalendarCheck}
          onClick={() => setEditing(true)}
        >
          {action.label}
        </Button>
      )}
      <FormMessage result={result} />
    </div>
  );
}
