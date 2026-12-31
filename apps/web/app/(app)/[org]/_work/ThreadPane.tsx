"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowUp, Ellipsis, Sparkles } from "lucide-react";
import { Button, Modal, Select } from "@huntloop/ui";
import type { Message, MessageEventKind, Thread } from "../../../../lib/data/inbox";
import type { NeedsYouItem } from "../../../../lib/data/needs-you";
import { trackLoop } from "../../../../lib/loop/bus";
import { sinceFor } from "../../../../lib/needs-you/headline";
import { sentenceCase } from "../../../../lib/sentence-case";
import { assignThreadAction, loadThreadMessagesAction, relabelThreadAction, replyToThreadAction, retrySendAction, setThreadStatusAction } from "../inbox/actions";
import { Later } from "./Later";
import type { MemberOption, Result } from "./types";

/** `classify_reply`'s labels; the action checks against the task's own list. */
const READ_AS = ["positive", "neutral", "negative", "unsubscribe", "out_of_office", "bounce", "wrong_person"] as const;
const STATUSES = ["open", "snoozed", "closed"] as const;
const FAILED: ReadonlySet<MessageEventKind> = new Set(["bounced", "failed", "complained"]);
const READ_DOT: Record<string, string> = { positive: "bg-dot-good", negative: "bg-dot-hot", unsubscribe: "bg-dot-hot", bounce: "bg-dot-hot", wrong_person: "bg-dot-warm" };

/**
 * One conversation: what was said, theirs on the left and yours on the right,
 * and a place to answer. How Huntloop read the reply is said at the top and
 * can be corrected; who handles it and whether it is done are in Details.
 */
export function ThreadPane({
  org,
  thread,
  item,
  members,
  canWrite,
  canAsk,
  now,
  onResult,
  onDone,
}: {
  org: string;
  thread: Thread;
  item?: NeedsYouItem;
  members: MemberOption[];
  canWrite: boolean;
  canAsk: boolean;
  now: string;
  onResult: (r: Result) => void;
  onDone: (r: Result) => void;
}) {
  const [pending, start] = useTransition();
  const [details, setDetails] = useState(false);
  const [body, setBody] = useState("");
  /* PERF-105: the latest messages only; the rest when someone asks. */
  const [whole, setWhole] = useState<Message[] | null>(null);
  const shown = whole ?? thread.messages;
  const earlier = Math.max(0, thread.messageCount - shown.length);
  const name = thread.company ?? thread.subject ?? "Conversation";
  const at = new Date(now);
  type Answer = { ok: true; message?: string } | { ok: false; error: string };
  const say = (res: Answer): Result => (res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
  const act = (work: () => Promise<Answer>) => start(async () => onResult(say(await work())));

  return (
    <>
      <header id={`thread-${thread.id}`} className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="c-body c-sec c-st">
            {thread.classification && <i aria-hidden className={`c-dot ${READ_DOT[thread.classification] ?? "bg-fg-muted"}`} />}
            {thread.hasFailure ? "A message did not arrive" : thread.classification ? `${sentenceCase(thread.classification)} reply` : thread.hasInbound ? "Reply" : "No answer yet"}
          </p>
          <h2 className="c-t2 mt-1">{name}</h2>
        </div>
        {(canWrite || thread.opportunityId) && (
          <button type="button" onClick={() => setDetails(true)} aria-label={`Details of the conversation with ${name}`} aria-haspopup="dialog" className="hl-focusable hl-press grid size-11 shrink-0 place-items-center rounded-full bg-(--hl-btn-tint) text-(--hl-btn-tint-ink) hover:bg-(--hl-btn-tint-hover)">
            <Ellipsis aria-hidden className="size-5" strokeWidth={2} />
          </button>
        )}
      </header>

      {earlier > 0 && (
        <Button
          size="sm"
          variant="ghost"
          className="self-center"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await loadThreadMessagesAction(org, thread.id);
              if (res.ok) setWhole(res.data);
              else onResult({ ok: false, error: res.error });
            })
          }
        >
          {`Show ${earlier} earlier ${earlier === 1 ? "message" : "messages"}`}
        </Button>
      )}
      <ol className="flex flex-col gap-3">
        {shown.map((m) => (
          <Bubble key={m.id} org={org} message={m} them={thread.person ?? name} now={at} canWrite={canWrite} onResult={onResult} />
        ))}
      </ol>

      {canWrite && (
        <form
          className="c-list p-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!body.trim()) return;
            start(async () => {
              const res: Answer = await replyToThreadAction(org, thread.id, body);
              if (res.ok) setBody("");
              /* In Needs you an answered reply is dealt with; in the inbox it stays. */
              (res.ok && item ? onDone : onResult)(say(res));
            });
          }}
        >
          <label htmlFor={`reply-${thread.id}`} className="c-xs c-sec block px-2.5 py-1.5">
            Your reply
          </label>
          <textarea
            id={`reply-${thread.id}`}
            rows={4}
            value={body}
            disabled={pending || !thread.hasInbound}
            placeholder={thread.hasInbound ? `Write to ${thread.person?.split(" ")[0] ?? name}` : "They haven’t written yet, so there is no address to answer."}
            onChange={(e) => setBody(e.target.value)}
            className="hl-focusable w-full resize-y rounded-control bg-transparent px-2.5 py-1 text-body"
          />
          <div className="flex flex-wrap items-center gap-2">
            {canAsk && thread.opportunityId && (
              <Button variant="ghost" icon={Sparkles} href={`/${org}/opportunities/${thread.opportunityId}?ask=write#ask`} linkComponent={Link} className="text-brand-text hover:text-brand-text">
                Suggest a reply
              </Button>
            )}
            <span className="ml-auto" />
            <Button type="submit" variant="primary" icon={ArrowUp} disabled={pending || !body.trim()}>
              {pending ? "Sending…" : "Send"}
            </Button>
          </div>
        </form>
      )}
      {/* Setting aside is about one's own queue, so someone who only reads may do it too. */}
      {(canWrite || item) && (
        <div className="c-sm c-sec flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="min-w-0 flex-1">{canWrite ? "You write it and it goes as you, within a few minutes." : "Your role reads conversations. A member can answer."}</p>
          {item && <Later org={org} itemKey={item.key} title={item.title} onDone={onDone} />}
        </div>
      )}

      <Modal open={details} onClose={() => setDetails(false)} title="Details" closeLabel="Close">
        <div className="c-list">
          {thread.opportunityId && (
            <Link href={`/${org}/opportunities/${thread.opportunityId}`} className="c-li hl-focusable font-semibold text-brand-text">
              Open {thread.company ?? "the opportunity"}
            </Link>
          )}
          {thread.subject && (
            <div className="c-fld">
              <span className="c-l">Subject</span>
              <span className="min-w-0 px-2">{thread.subject}</span>
            </div>
          )}
          {canWrite && thread.classification && (
            <div className="c-fld">
              <label htmlFor="read-as">Read as</label>
              <Select id="read-as" value={thread.classification} disabled={pending} title="How Huntloop read this reply. Change it if it is wrong." onChange={(e) => act(() => relabelThreadAction(org, thread.id, e.target.value))}>
                {READ_AS.map((l) => (
                  <option key={l} value={l}>
                    {sentenceCase(l)}
                  </option>
                ))}
              </Select>
            </div>
          )}
          {canWrite && members.length > 1 && (
            <div className="c-fld">
              <label htmlFor="handled-by">Handled by</label>
              <Select id="handled-by" value={thread.assigneeId ?? ""} disabled={pending} onChange={(e) => act(() => assignThreadAction(org, thread.id, e.target.value || null))}>
                <option value="">Nobody</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </div>
          )}
          {canWrite && (
            <div className="c-fld">
              <label htmlFor="thread-status">Status</label>
              <Select id="thread-status" value={STATUSES.find((s) => s === thread.status) ?? "open"} disabled={pending} onChange={(e) => act(() => setThreadStatusAction(org, thread.id, e.target.value))}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {sentenceCase(s)}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}

/** One message and what became of it, in one line under it. */
function Bubble({ org, message: m, them, now, canWrite, onResult }: { org: string; message: Message; them: string; now: Date; canWrite: boolean; onResult: (r: Result) => void }) {
  const [pending, start] = useTransition();
  const mine = m.direction === "outbound";
  const failed = m.latestEvent !== null && FAILED.has(m.latestEvent.kind);
  /* PANEL-303: an unsent message with a reason will not go as things stand.
     Said before "queued", which is what it used to say about all of them. */
  const notSent = mine && !m.sentAt ? (m.notSent ?? null) : null;
  const when = (sinceFor(m.sentAt ?? m.createdAt, now) ?? "").toLowerCase();
  const state = !mine
    ? null
    : m.sentAt
      ? m.latestEvent
        ? sentenceCase(m.latestEvent.kind).toLowerCase()
        : null
      : !m.scheduledAt
        ? "waiting for approval"
        : notSent
          ? "not sent"
          : m.waiting
            ? "waiting to send"
            : "queued to send";
  return (
    <li className="flex flex-col gap-1.5">
      <div className="c-bub" data-me={mine ? "" : undefined}>
        {m.bodyText ?? m.subject}
      </div>
      <p className={`c-xs ${failed || (notSent && m.scheduledAt) ? "text-danger-text" : "c-sec"} ${mine ? "text-right" : ""}`}>
        {[mine ? "You" : them, when, state].filter(Boolean).join(", ")}
        {m.aiGenerated && (m.evidenceCount > 0 ? `. Drafted by Huntloop from ${m.evidenceCount} ${m.evidenceCount === 1 ? "piece" : "pieces"} of evidence` : ". Drafted by Huntloop, no evidence cited")}
        {mine && !m.sentAt && !m.scheduledAt && (
          <>
            .{" "}
            <a href={`#draft-${m.id}`} className="hl-focusable rounded-sm text-brand-text underline underline-offset-2">
              Review it
            </a>
          </>
        )}
      </p>
      {/* OUT-014: a held message says what it is waiting for, and until when. */}
      {mine && !m.sentAt && m.scheduledAt && !notSent && m.waiting && (
        <p className="c-xs c-sec text-right">
          {m.waiting.reason ?? "Held by the engine."} Next try {new Date(m.waiting.until).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}.
        </p>
      )}
      {notSent && m.scheduledAt && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <p className="c-xs text-danger-text">{notSent}</p>
          {canWrite && !m.withdrawn && (
            <Button
              size="sm"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  /* A retry puts it back in the queue: queued, not sent. */
                  const res = await trackLoop("outreach", retrySendAction(org, m.id), (r) => (r.ok ? "queued" : "error"));
                  onResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
                })
              }
            >
              Try again
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
