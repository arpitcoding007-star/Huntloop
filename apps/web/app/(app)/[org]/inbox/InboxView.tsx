"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AssistantIcon,
  GestureItem,
  type RowAction,
  Badge,
  Button,
  Card,
  CardBody,
  EmptyState,
  Field,
  Figure,
  Figures,
  FormMessage,
  Freshness,
  Input,
  Note,
  SectionLabel,
  Select,
  Textarea,
  PHONE_QUERY,
  useMedia,
} from "@huntloop/ui";
import { AlarmClock, AlertTriangle, ArrowUpRight, Check, CircleCheck, Copy, Inbox as InboxIcon, Pencil, RefreshCw, Reply as ReplyIcon, X } from "lucide-react";
import type { Draft, Message, MessageEventKind, Thread } from "../../../../lib/data/inbox";
import { WrittenWith } from "../WrittenWith";
import { PhoneDraftEditor } from "./PhoneDraftEditor";
import {
  approveMessageAction,
  assignThreadAction,
  editDraftAction,
  loadThreadMessagesAction,
  redraftAction,
  rejectDraftAction,
  replyToThreadAction,
  retrySendAction,
  relabelThreadAction,
  setThreadStatusAction,
} from "./actions";
import { trackLoop } from "../../../../lib/loop/bus";
import { sentenceCase } from "../../../../lib/sentence-case";

/** `classify_reply`'s labels; the action checks against the task's own list. */
const REPLY_LABELS = ["positive", "neutral", "negative", "unsubscribe", "out_of_office", "bounce", "wrong_person"] as const;

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;
type MemberOption = { userId: string; label: string };

/**
 * The inbox — `threads` and `messages` from `0004`.
 *
 * ── The failure states are the point ─────────────────────────────────────
 *
 * §78: "record the failure and do not falsely mark the message as sent." So a
 * bounced message is rendered as a bounce, in the danger tone, above the copy
 * rather than below it — not in the same grey as one that simply has no events
 * yet. Those two states look identical in most inboxes, and they mean opposite
 * things: one reached somebody and one did not.
 *
 * ── Why there is no reply box ────────────────────────────────────────────
 *
 * Sending needs a connected mailbox, and there is no OAuth flow and nowhere to
 * encrypt a token. The control says so rather than composing a message with
 * nowhere to send it. See the note in `actions.ts`.
 */

const EVENT_TONE: Record<MessageEventKind, "success" | "warning" | "danger" | "neutral"> = {
  delivered: "success",
  opened: "success",
  clicked: "success",
  replied: "success",
  bounced: "danger",
  failed: "danger",
  complained: "danger",
  unsubscribed: "warning",
};

const STATUSES = ["open", "snoozed", "closed"] as const;

export function InboxView({
  org,
  threads,
  drafts = [],
  members = [],
  canWrite,
  now,
}: {
  org: string;
  threads: Thread[];
  /** Outbound messages nobody has approved yet, threaded or not (P0-1). */
  drafts?: Draft[];
  members?: MemberOption[];
  canWrite: boolean;
  now: string;
}) {
  const [result, setResult] = useState<Result>(null);

  const needsReply = threads.filter((t) => t.awaitingUs && t.status === "open");
  const failing = threads.filter((t) => t.hasFailure);
  /* Every draft is reviewed in one place — the queue — threaded or not, so
     Edit and Reject are always beside Approve. A draft inside a thread links
     up to its card. */
  const queue = drafts;

  if (threads.length === 0 && queue.length === 0) {
    return (
      <Card>
        <CardBody>
          <EmptyState
            preview="chat"
            icon={InboxIcon}
            title="Nothing here yet"
            description="Replies to your outreach arrive here. Nothing has been sent, so there is nothing to reply to."
          />
        </CardBody>
      </Card>
    );
  }

  return (
    <div className="space-y-stack">
      <Figures className="max-lg:hidden">
        <Figure label="Waiting for approval" value={drafts.length} />
        <Figure label="Conversations" value={threads.length} />
        <Figure label="Waiting on you" value={needsReply.length} />
        <Figure label="With a delivery failure" value={failing.length} />
      </Figures>
      {/* Phone (design/mobile/AUDIT.md §4): one summary line, not four tiles. */}
      <p className="text-ui text-fg-secondary lg:hidden">
        <b className="font-semibold text-fg">{drafts.length}</b> waiting for approval ·{" "}
        <b className="font-semibold text-fg">{needsReply.length}</b> waiting on you · {threads.length}{" "}
        {threads.length === 1 ? "conversation" : "conversations"}
        {failing.length > 0 && (
          <>
            {" "}· <b className="font-semibold text-danger-text">{failing.length}</b> failed
          </>
        )}
      </p>

      {failing.length > 0 && (
        <div data-boxed className="flex items-start gap-2.5 rounded-md border border-danger-border bg-danger-surface px-card py-3">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" strokeWidth={1.75} />
          <div>
            <p className="text-ui text-danger">
              {failing.length}{" "}
              {failing.length === 1 ? "conversation has" : "conversations have"} a
              message that did not reach anybody.
            </p>
            <p className="mt-0.5 text-caption text-fg-secondary">
              A bounce or a complaint is not a silent outcome: the address may
              be wrong, or the mailbox may be in trouble. Treat these as unsent.
            </p>
          </div>
        </div>
      )}

      <FormMessage result={result} />

      {queue.length > 0 && (
        <section aria-labelledby="approval-queue" className="space-y-3">
          <div>
            <h2 id="approval-queue" className="text-micro font-semibold tracking-label text-fg-muted uppercase">
              Waiting for your approval · {queue.length}
            </h2>
            <p className="mt-1 text-caption text-fg-muted">
              Drafted by a campaign that waits for approval. Nothing sends, and the sequence waits, until a
              person approves. Edit the words if they are not right; reject to stop the sequence.
            </p>
          </div>
          {queue.map((d) => (
            <DraftCard key={d.id} org={org} draft={d} canWrite={canWrite} now={now} onResult={setResult} />
          ))}
        </section>
      )}

      {threads.length > 0 && <SectionLabel>Conversations</SectionLabel>}
      <div className="space-y-4">
        {threads.map((t) => (
          <ThreadCard
            key={t.id}
            org={org}
            thread={t}
            members={members}
            canWrite={canWrite}
            now={now}
            onResult={setResult}
          />
        ))}
      </div>
    </div>
  );
}


function ThreadCard({
  org,
  thread,
  members,
  canWrite,
  now,
  onResult,
}: {
  org: string;
  thread: Thread;
  members: MemberOption[];
  canWrite: boolean;
  now: string;
  onResult: (r: { ok: true; message?: string } | { ok: false; error: string }) => void;
}) {
  const [pending, start] = useTransition();
  const [replying, setReplying] = useState(false);

  /* A reply goes to whoever wrote last, so a thread with nothing incoming has
     no address to answer. Derived here rather than loaded: the messages are
     already on the client, and asking the server would be asking it something
     the page can already see. */
  const canReply = thread.hasInbound;
  const router = useRouter();
  /* PERF-105: the list carries the latest messages only; the whole
     conversation loads when someone asks for the earlier ones. */
  const [allMessages, setAllMessages] = useState<Message[] | null>(null);
  const [loadingEarlier, startEarlier] = useTransition();
  const shown = allMessages ?? thread.messages;
  const earlier = Math.max(0, thread.messageCount - shown.length);
  const showEarlier = () =>
    startEarlier(async () => {
      const res = await loadThreadMessagesAction(org, thread.id);
      if (res.ok) setAllMessages(res.data);
      else onResult({ ok: false, error: res.error });
    });

  const setStatus = (status: (typeof STATUSES)[number]) =>
    start(async () => {
      const res = await setThreadStatusAction(org, thread.id, status);
      onResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
    });
  /* The phone's gestures (design/mobile/PLAN.md §12): swipe right to reply,
     left to snooze, long-press for these in a sheet. Each is also a control
     on the card (Reply, the status select, the company link). Snoozing is
     undone from the same status select. */
  const actions: RowAction[] = [
    ...(canWrite
      ? [
          {
            label: "Reply",
            icon: ReplyIcon,
            tone: "brand" as const,
            swipe: "right" as const,
            disabledReason: canReply ? undefined : "Nothing has arrived yet, so there is no address to answer.",
            onSelect: () => setReplying(true),
          },
          ...(thread.status !== "snoozed"
            ? [{ label: "Snooze", icon: AlarmClock, tone: "warning" as const, swipe: "left" as const, onSelect: () => setStatus("snoozed") }]
            : [{ label: "Reopen", icon: InboxIcon, tone: "neutral" as const, swipe: "left" as const, onSelect: () => setStatus("open") }]),
          ...(thread.status !== "closed" ? [{ label: "Close", icon: CircleCheck, onSelect: () => setStatus("closed") }] : []),
        ]
      : []),
    ...(thread.opportunityId
      ? [{ label: `Open ${thread.company ?? "the opportunity"}`, icon: ArrowUpRight, onSelect: () => router.push(`/${org}/opportunities/${thread.opportunityId}`) }]
      : []),
  ];

  return (
    <GestureItem actions={actions} title={thread.subject ?? "Conversation"}>
    <Card tone="item" id={`thread-${thread.id}`} className="scroll-mt-6">
      <CardBody className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-body font-medium text-fg">
              {thread.subject ?? "No subject"}
            </h2>
            {/* P0-2: a conversation is about an account. Reading a reply
                without the research behind it is how the answer goes wrong. */}
            {thread.opportunityId && (
              <Link
                href={`/${org}/opportunities/${thread.opportunityId}`}
                className="hl-focusable mt-0.5 inline-flex items-center gap-1 rounded-sm text-caption text-fg-secondary underline decoration-line-strong underline-offset-2 hover:text-fg"
              >
                {thread.company ?? "Open the opportunity"}
                <ArrowUpRight className="size-3" strokeWidth={1.75} />
              </Link>
            )}
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Badge variant={thread.status === "open" ? "brand" : "neutral"}>
                {sentenceCase(thread.status)}
              </Badge>
              {thread.classification &&
                (canWrite ? (
                  <label className="flex items-center gap-1 text-caption text-ai-text">
                    <AssistantIcon className="size-3" strokeWidth={1.75} aria-hidden />
                    <span className="sr-only">Huntloop read this reply as</span>
                    <Select
                      value={thread.classification}
                      disabled={pending}
                      className="mt-0 h-7 pointer-coarse:h-8 w-[140px] text-caption"
                      title="How Huntloop read this reply. Change it if it is wrong."
                      onChange={(e) =>
                        start(async () => {
                          const res = await relabelThreadAction(org, thread.id, e.target.value);
                          onResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
                        })
                      }
                    >
                      {REPLY_LABELS.map((l) => (
                        <option key={l} value={l}>
                          {sentenceCase(l)}
                        </option>
                      ))}
                    </Select>
                  </label>
                ) : (
                  <Badge variant="neutral">{sentenceCase(thread.classification)}</Badge>
                ))}
              {thread.awaitingUs && <Badge variant="warning">Waiting on you</Badge>}
              {thread.hasFailure && <Badge variant="danger">Delivery failed</Badge>}
            </div>
          </div>

          {/* Assignee, status and Reply: one row of 32px controls. On a phone
              the row takes the card's width and the two selects share it,
              rather than each stacking on a line of its own. */}
          <div className="flex w-full flex-wrap items-center gap-2 @2xl:w-auto">
            {canWrite && members.length > 1 && (
              <label className="min-w-0 flex-1 @2xl:flex-none">
                <span className="sr-only">Who handles {thread.subject ?? "this conversation"}</span>
                <Select
                  value={thread.assigneeId ?? ""}
                  disabled={pending}
                  className="mt-0 h-8 w-full text-ui @2xl:w-[150px]"
                  onChange={(e) =>
                    start(async () => {
                      const res = await assignThreadAction(org, thread.id, e.target.value || null);
                      onResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
                    })
                  }
                >
                  <option value="">Nobody</option>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.label}
                    </option>
                  ))}
                </Select>
              </label>
            )}
            {canWrite && (
              <label className="min-w-0 flex-1 @2xl:flex-none">
                <span className="sr-only">Status for {thread.subject ?? "this conversation"}</span>
                <Select
                  value={STATUSES.includes(thread.status as (typeof STATUSES)[number]) ? thread.status : "open"}
                  disabled={pending}
                  className="mt-0 h-8 w-full text-ui @2xl:w-[120px]"
                  onChange={(e) =>
                    start(async () => {
                      const res = await setThreadStatusAction(org, thread.id, e.target.value);
                      onResult(
                        res.ok
                          ? { ok: true, message: res.message }
                          : { ok: false, error: res.error },
                      );
                    })
                  }
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {sentenceCase(s)}
                    </option>
                  ))}
                </Select>
              </label>
            )}
            {canWrite && (
              <Button
                variant="secondary"
                onClick={() => setReplying((open) => !open)}
                pending={
                  canReply
                    ? undefined
                    : "Nothing has arrived in this conversation yet, so there is no address to answer."
                }
              >
                Reply
              </Button>
            )}
          </div>
        </div>

        {earlier > 0 && (
          <Button variant="ghost" size="sm" onClick={showEarlier} disabled={loadingEarlier}>
            {loadingEarlier
              ? "Loading earlier messages…"
              : `Show ${earlier} earlier ${earlier === 1 ? "message" : "messages"}`}
          </Button>
        )}

        <ol className="space-y-3">
          {shown.map((m) => (
            /* On a phone the thread reads like a conversation (PLAN.md §5.4):
               theirs on the left, yours on the right. */
            <li key={m.id} className={m.direction === "inbound" ? "max-lg:flex max-lg:justify-start" : "max-lg:flex max-lg:justify-end"}>
              <MessageRow org={org} message={m} now={now} canWrite={canWrite} onResult={onResult} />
            </li>
          ))}
        </ol>

        {replying && canWrite && canReply && (
          <ReplyBox
            org={org}
            threadId={thread.id}
            onDone={() => setReplying(false)}
            onResult={onResult}
          />
        )}
      </CardBody>
    </Card>
    </GestureItem>
  );
}

function MessageRow({
  org,
  message,
  now,
  canWrite,
  onResult,
}: {
  org: string;
  message: Message;
  now: string;
  canWrite: boolean;
  onResult: (r: { ok: true; message?: string } | { ok: false; error: string }) => void;
}) {
  const [pending, start] = useTransition();
  const failed =
    message.latestEvent && EVENT_TONE[message.latestEvent.kind] === "danger";
  /* PANEL-303: `error` on an unsent message means it will not go as things
     stand: withdrawn, suppressed or refused. Checked before "queued", which
     is what this row used to say about all of them. */
  const notSent = message.direction === "outbound" && !message.sentAt ? message.notSent ?? null : null;

  return (
    <div
      className={[
        /* No frame inside the thread's card: a reply is the tinted well (it is
           what needs reading), a sent message sits plain, a failure takes the
           danger tint. They used to be three bordered boxes in a bordered card. */
        "rounded-md px-compact py-2.5",
        "max-lg:max-w-[88%] max-lg:min-w-0 max-lg:rounded-md max-lg:px-3.5",
        failed
          ? "bg-danger-surface"
          : message.direction === "inbound"
            ? "bg-well max-lg:rounded-bl-[5px]"
            : "bg-transparent max-lg:rounded-br-[5px] max-lg:bg-brand-surface",
      ].join(" ")}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="neutral">
          {message.direction === "inbound" ? "Received" : "Sent"}
        </Badge>

        {message.aiGenerated && (
          <span className="flex items-center gap-1 text-caption text-ai-text">
            <AssistantIcon className="size-3" strokeWidth={1.75} />
            Drafted by Huntloop
          </span>
        )}

        {/* §62 rule 9: a personalised claim names the evidence behind it, or
            the message does not send. Shown per message because that rule is
            checked per message, and a reader deciding whether to trust a
            claim needs to know whether anything backs it. */}
        {message.aiGenerated && (
          <Badge variant={message.evidenceCount > 0 ? "success" : "warning"}>
            {message.evidenceCount > 0
              ? `${message.evidenceCount} evidence`
              : "No evidence cited"}
          </Badge>
        )}

        {message.latestEvent && (
          <Badge variant={EVENT_TONE[message.latestEvent.kind]}>
            {sentenceCase(message.latestEvent.kind)}
          </Badge>
        )}

        {message.direction === "outbound" && !message.sentAt && (
          /* Two states, not one. Both are "not sent", and only one of them is
             waiting on a person — which is the difference between a queue you
             have to work and a queue you have to wait for.

             Neither says "sent". `messages_sent_has_provider_id` in 0004
             refuses a send time without the provider id that proves it left,
             so an outbound message with no `sent_at` genuinely has not gone. */
          <Badge variant={notSent && message.scheduledAt ? "danger" : message.scheduledAt ? "neutral" : "warning"}>
            {message.scheduledAt
              ? notSent
                ? "Not sent"
                : message.waiting
                  ? "Waiting to send"
                  : "Queued to send"
              : "Awaiting approval"}
          </Badge>
        )}

        {/* OUT-014: a deferral used to leave no trace, so a held message read
            as stuck. It says what it is waiting for, and until when. */}
        {message.direction === "outbound" && !message.sentAt && message.scheduledAt && !notSent && message.waiting && (
          <span className="text-caption text-fg-muted">
            {message.waiting.reason ?? "Held by the engine."} Next try{" "}
            {new Date(message.waiting.until).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}.
          </span>
        )}

        {/* §46's ladder, at the point it acts on. At autonomy 0–1 the engine
            writes a message and stops, and this is the human step it stops
            for — so the control lives on the message rather than on the
            conversation. */}
        {message.direction === "outbound" && !message.sentAt && !message.scheduledAt && (
          <a
            href={`#draft-${message.id}`}
            className="hl-focusable rounded-sm text-caption text-brand-text underline underline-offset-2"
          >
            {canWrite ? "Review in the approval queue" : "In the approval queue"}
          </a>
        )}

        <span className="ml-auto">
          {message.createdAt && (
            <Freshness date={message.createdAt} now={new Date(now)} label="" />
          )}
        </span>
      </div>

      {notSent && message.scheduledAt && (
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <p className="text-caption text-danger-text">{notSent}</p>
          {canWrite && !message.withdrawn && (
            <Button
              size="sm"
              variant="neutral"
              icon={RefreshCw}
              disabled={pending}
              onClick={() =>
                start(async () => {
                  /* A retry puts the message back in the send queue: queued, not sent. */
                  const res = await trackLoop("outreach", retrySendAction(org, message.id), (r) => (r.ok ? "queued" : "error"));
                  onResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
                })
              }
            >
              Try again
            </Button>
          )}
        </div>
      )}

      {message.subject && (
        <p className="mt-1.5 text-ui font-medium text-fg">{message.subject}</p>
      )}
      {message.bodyText && (
        <p className="mt-1 text-ui whitespace-pre-wrap text-fg-secondary">
          {message.bodyText}
        </p>
      )}
    </div>
  );
}

/**
 * Write a reply, and say plainly what pressing send does.
 *
 * "Queue" rather than "Send", because that is what happens: the action writes
 * an approved message and the runner sends it on the next tick. A button
 * labelled Send on a screen where nothing sends synchronously would be a small
 * lie that gets found out the first time somebody watches for the message to
 * appear as sent — §7, on the screen where the user is most likely to be
 * watching for exactly that.
 */
function ReplyBox({
  org,
  threadId,
  onDone,
  onResult,
}: {
  org: string;
  threadId: string;
  onDone: () => void;
  onResult: (r: { ok: true; message?: string } | { ok: false; error: string }) => void;
}) {
  const [body, setBody] = useState("");
  const [pending, start] = useTransition();

  return (
    <div className="rounded-md border border-line bg-canvas p-3">
      <Field label="Your reply">
        {(field) => (
          <Textarea
            {...field}
            value={body}
            rows={4}
            disabled={pending}
            placeholder="Written by you, and sent as you, not drafted by Huntloop."
            onChange={(e) => setBody(e.target.value)}
          />
        )}
      </Field>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="primary"
          disabled={pending}
          pending={body.trim() ? undefined : "Write something first."}
          onClick={() =>
            start(async () => {
              const res = await replyToThreadAction(org, threadId, body);
              onResult(
                res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error },
              );
              if (res.ok) {
                setBody("");
                onDone();
              }
            })
          }
        >
          {pending ? "Queueing…" : "Queue reply"}
        </Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={onDone}>
          Cancel
        </Button>
        <span className="text-caption text-fg-muted">Only you send replies. Huntloop queues it when you press the button.</span>
      </div>
    </div>
  );
}

/**
 * One draft waiting for a person: read it, fix it, approve it or refuse it.
 *
 * The evidence badge sits beside the words for the same reason it does in a
 * thread (§62 rule 9): whether anything backs a claim is the question a
 * reviewer is answering. After an edit it says so, because sentences a person
 * added are not covered by the evidence the engine cited.
 */
/**
 * The words, for someone sending from their own mail app: before a mailbox is
 * connected there was no way to use a draft except retyping it. Not offered
 * on a draft Huntloop would refuse to send, since the refusal is about the
 * person, not about how it is sent.
 */
function CopyDraft({
  draft,
  onCopied,
  onFailed,
}: {
  draft: { subject: string | null; bodyText: string | null };
  onCopied: () => void;
  onFailed: () => void;
}) {
  return (
    <Button
      size="sm"
      variant="neutral"
      icon={Copy}
      onClick={() => {
        const text = [draft.subject ? `Subject: ${draft.subject}` : null, draft.bodyText].filter(Boolean).join("\n\n");
        void Promise.resolve(navigator.clipboard?.writeText(text) ?? Promise.reject(new Error("no clipboard"))).then(onCopied, onFailed);
      }}
    >
      Copy
    </Button>
  );
}

function DraftCard({
  org,
  draft,
  canWrite,
  now,
  onResult,
}: {
  org: string;
  draft: Draft;
  canWrite: boolean;
  now: string;
  onResult: (r: Result) => void;
}) {
  const [mode, setMode] = useState<"read" | "edit" | "reject" | "redraft">("read");
  const [note, setNote] = useState("");
  const [subject, setSubject] = useState(draft.subject ?? "");
  const [body, setBody] = useState(draft.bodyText ?? "");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  /* On a phone the edit takes the whole screen, with Save and Approve riding
     on the keyboard (PhoneDraftEditor); wider screens edit in place. */
  const phone = useMedia(PHONE_QUERY);
  /* While the phone editor is open the card underneath keeps its read-mode
     buttons, so focus can return to Edit when it closes. */
  const bar = phone && mode === "edit" ? "read" : mode;

  const report = (res: { ok: true; message?: string } | { ok: false; error: string; fieldErrors?: Record<string, string> }) => {
    onResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
    if (!res.ok) setErrors(res.fieldErrors ?? {});
    return res.ok;
  };
  const cancelEdit = () => {
    setSubject(draft.subject ?? "");
    setBody(draft.bodyText ?? "");
    setErrors({});
    setMode("read");
  };
  const saveEdit = (thenApprove: boolean) =>
    start(async () => {
      if (!report(await editDraftAction(org, draft.id, { subject, body }))) return;
      setMode("read");
      if (thenApprove) report(await approveMessageAction(org, draft.id));
    });

  return (
    <Card tone="item" id={`draft-${draft.id}`} className="scroll-mt-6">
      <CardBody className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {draft.aiGenerated && (
            <span className="flex items-center gap-1 text-caption text-ai-text">
              <AssistantIcon className="size-3" strokeWidth={1.75} />
              Drafted by Huntloop
            </span>
          )}
          {draft.aiGenerated && (
            <Badge variant={draft.evidenceCount > 0 ? "success" : "warning"}>
              {draft.evidenceCount > 0 ? `${draft.evidenceCount} evidence` : "No evidence cited"}
            </Badge>
          )}
          {draft.edited && <Badge variant="neutral">Edited by a person</Badge>}
          <Badge variant={draft.blocked ? "danger" : "warning"}>{draft.blocked ? "Would not send" : "Awaiting approval"}</Badge>
          <span className="ml-auto">
            {draft.createdAt && <Freshness date={draft.createdAt} now={new Date(now)} label="" />}
          </span>
        </div>

        {draft.blocked && <p className="text-ui text-danger">{draft.blocked}</p>}

        {/* ML-4: what the send gate and the banned-phrase list would say.
            Advice for the person approving, who may still send it as it is;
            only an unattended send is held back by these. Recomputed when an
            edit is saved, since the page reloads its drafts. */}
        {draft.checks.length > 0 && (
          <Note tone="warning">
            <p className="font-medium">Check before you approve</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-fg-secondary">
              {draft.checks.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </Note>
        )}

        <div className="text-caption text-fg-muted">
          To <span className="font-mono text-fg-secondary">{draft.toEmail ?? "no address"}</span>
          {draft.company && (
            <>
              {" "}at{" "}
              {draft.opportunityId ? (
                <Link
                  href={`/${org}/opportunities/${draft.opportunityId}`}
                  className="hl-focusable rounded-sm text-fg-secondary underline decoration-line-strong underline-offset-2 hover:text-fg"
                >
                  {draft.company}
                </Link>
              ) : (
                draft.company
              )}
            </>
          )}
          {draft.campaign && <> · {draft.campaign}</>}
        </div>

        {mode === "edit" && phone && (
          <PhoneDraftEditor
            to={draft.toEmail}
            subject={subject}
            body={body}
            errors={errors}
            pending={pending}
            canApprove={Boolean(draft.toEmail)}
            onSubject={setSubject}
            onBody={setBody}
            onCancel={cancelEdit}
            onSave={() => saveEdit(false)}
            onSaveAndApprove={() => saveEdit(true)}
          />
        )}
        {mode === "edit" && !phone ? (
          <div className="space-y-2">
            <Field label="Subject" error={errors.subject}>
              {(field) => (
                <Input {...field} value={subject} maxLength={200} disabled={pending} onChange={(e) => setSubject(e.target.value)} />
              )}
            </Field>
            <Field label="Body" error={errors.body} hint="Sentences you add are yours: the cited evidence covers only what the engine wrote.">
              {(field) => (
                <Textarea {...field} rows={8} value={body} maxLength={8000} disabled={pending} onChange={(e) => setBody(e.target.value)} />
              )}
            </Field>
          </div>
        ) : (
          <div>
            {draft.subject && <p className="text-ui font-medium text-fg">{draft.subject}</p>}
            {draft.bodyText && (
              <p className="mt-1 text-ui whitespace-pre-wrap text-fg-secondary">{draft.bodyText}</p>
            )}
          </div>
        )}

        {mode === "reject" && (
          <Field label="Why (optional)" hint="Kept with the draft. Its sequence is paused so nothing follows up on it.">
            {(field) => (
              <Input {...field} value={reason} maxLength={500} disabled={pending} placeholder="Wrong angle for this company" onChange={(e) => setReason(e.target.value)} />
            )}
          </Field>
        )}

        {mode === "redraft" && (
          <Field
            label="What should change?"
            hint="For this draft only. Huntloop rewrites it on its next run; ask for the same thing a few times and it offers to make it a habit."
            error={errors.note}
          >
            {(field) => (
              <Input {...field} value={note} maxLength={500} disabled={pending} placeholder="Shorter, and lead with the hiring news" onChange={(e) => setNote(e.target.value)} />
            )}
          </Field>
        )}

        <WrittenWith org={org} data={draft.writtenWith} subject={{ type: "message", id: draft.id }} />

        {canWrite && (
          <div className="flex flex-wrap items-center gap-2">
            {bar === "read" && (
              <>
                <Button
                  size="sm"
                  variant="primary"
                  icon={Check}
                  disabled={pending}
                  pending={draft.toEmail ? undefined : "This draft has no recipient address, so it cannot be sent."}
                  onClick={() => start(async () => void report(await approveMessageAction(org, draft.id)))}
                >
                  {pending ? "Approving…" : "Approve"}
                </Button>
                <Button size="sm" variant="neutral" icon={Pencil} disabled={pending} onClick={() => setMode("edit")}>
                  Edit
                </Button>
                {draft.aiGenerated && draft.campaign && (
                  <Button size="sm" variant="neutral" icon={RefreshCw} disabled={pending} onClick={() => setMode("redraft")}>
                    Redraft with a note
                  </Button>
                )}
                <Button size="sm" variant="neutral" icon={X} disabled={pending} onClick={() => setMode("reject")}>
                  Reject
                </Button>
                {!draft.blocked && (
                  <CopyDraft
                    draft={draft}
                    onCopied={() =>
                      onResult({ ok: true, message: "Copied. If you send it yourself, reject it here so it isn’t sent twice." })
                    }
                    onFailed={() => onResult({ ok: false, error: "Your browser would not copy it. Select the text and copy it by hand." })}
                  />
                )}
                {/* OS-3: who sends is never in doubt. Approval happens here, by a person, and nowhere else. */}
                <span className="text-caption text-fg-muted">Only you can approve this. Nothing is sent until you do.</span>
              </>
            )}
            {bar === "edit" && (
              <>
                <Button
                  size="sm"
                  variant="primary"
                  disabled={pending}
                  onClick={() => saveEdit(false)}
                >
                  {pending ? "Saving…" : "Save changes"}
                </Button>
                <Button size="sm" variant="ghost" disabled={pending} onClick={cancelEdit}>
                  Cancel
                </Button>
              </>
            )}
            {bar === "redraft" && (
              <>
                <Button
                  size="sm"
                  variant="primary"
                  disabled={pending || !note.trim()}
                  onClick={() => start(async () => void report(await redraftAction(org, draft.id, note)))}
                >
                  {pending ? "Sending…" : "Redraft"}
                </Button>
                <Button size="sm" variant="ghost" disabled={pending} onClick={() => setMode("read")}>
                  Cancel
                </Button>
              </>
            )}
            {bar === "reject" && (
              <>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={pending}
                  onClick={() => start(async () => void report(await rejectDraftAction(org, draft.id, reason)))}
                >
                  {pending ? "Rejecting…" : "Reject draft"}
                </Button>
                <Button size="sm" variant="ghost" disabled={pending} onClick={() => setMode("read")}>
                  Cancel
                </Button>
              </>
            )}
          </div>
        )}
      </CardBody>
    </Card>
  );
}
