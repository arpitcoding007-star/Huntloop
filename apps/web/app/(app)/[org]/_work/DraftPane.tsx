"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowUpRight, Copy, Ellipsis, RefreshCw } from "lucide-react";
import { Alert, Button, Field, Input, Menu, Modal, PHONE_QUERY, Textarea, useMedia } from "@huntloop/ui";
import type { Draft } from "../../../../lib/data/inbox";
import type { NeedsYouItem } from "../../../../lib/data/needs-you";
import { approveMessageAction, editDraftAction, redraftAction, rejectDraftAction } from "../inbox/actions";
import { PhoneDraftEditor } from "../inbox/PhoneDraftEditor";
import { WrittenWith } from "../WrittenWith";
import { Later } from "./Later";
import type { Result } from "./types";

/**
 * One draft waiting for a person: read it, change it, approve it or refuse
 * it. Approving asks once more, because it is the only step that sends.
 *
 * What it rests on is said under the words (§62 rule 9), and what the send
 * gate would object to is said above them. After an edit it says so: the
 * evidence covers only what the engine wrote.
 */
export function DraftPane({ org, draft, item, canWrite, onResult, onDone }: { org: string; draft: Draft; item?: NeedsYouItem; canWrite: boolean; now: string; onResult: (r: Result) => void; onDone: (r: Result) => void }) {
  const [mode, setMode] = useState<"read" | "edit" | "reject" | "redraft" | "send">("read");
  const [note, setNote] = useState("");
  const [subject, setSubject] = useState(draft.subject ?? "");
  const [body, setBody] = useState(draft.bodyText ?? "");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  /* On a phone the edit takes the whole screen, with Save and Approve riding on the keyboard. */
  const phone = useMedia(PHONE_QUERY);
  const company = draft.company ?? draft.toEmail ?? "this company";
  const who = draft.person ?? draft.toEmail ?? "No address";

  type Answer = { ok: true; message?: string } | { ok: false; error: string; fieldErrors?: Record<string, string> };
  const say = (res: Answer): Result => (res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
  const back = () => setMode("read");
  const cancelEdit = () => {
    setSubject(draft.subject ?? "");
    setBody(draft.bodyText ?? "");
    setErrors({});
    back();
  };
  const saveEdit = (thenApprove: boolean) =>
    start(async () => {
      const res: Answer = await editDraftAction(org, draft.id, { subject, body });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        onResult(say(res));
        return;
      }
      back();
      if (thenApprove) onDone(say(await approveMessageAction(org, draft.id)));
      else onResult(say(res));
    });
  const finish = (work: () => Promise<Answer>) =>
    start(async () => {
      const res = await work();
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        onResult(say(res));
        if (mode === "send") back();
        return;
      }
      back();
      onDone(say(res));
    });
  const copy = () => {
    const text = [subject ? `Subject: ${subject}` : null, body].filter(Boolean).join("\n\n");
    void Promise.resolve(navigator.clipboard?.writeText(text) ?? Promise.reject(new Error("no clipboard"))).then(
      () => onResult({ ok: true, message: "Copied. If you send it yourself, reject it here so it isn’t sent twice." }),
      () => onResult({ ok: false, error: "Your browser would not copy it. Select the text and copy it by hand." }),
    );
  };

  return (
    <>
      <header id={`draft-${draft.id}`}>
        <p className="c-body c-sec">{draft.blocked ? "This draft would not send" : "Draft for your approval"}</p>
        <h2 className="c-t2 mt-1">{company}</h2>
      </header>

      {draft.blocked && <p className="c-body text-danger-text">{draft.blocked}</p>}
      {/* ML-4: advice for the person approving, who may still send it as it is. */}
      {draft.checks.length > 0 && (
        <div role="status" className="rounded-callout bg-warning-surface px-[18px] py-3.5">
          <p className="c-hd">Check before you approve</p>
          <ul className="c-sm mt-1 list-disc space-y-0.5 pl-5">
            {draft.checks.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      )}

      <article className="c-mail flex flex-col gap-[18px]" aria-label={`Draft to ${company}`}>
        <div className="flex items-center gap-3">
          <span aria-hidden data-round className="c-mk">
            {who
              .split(/[\s@.]+/)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() ?? "")
              .join("")}
          </span>
          <div className="c-sm min-w-0 flex-1">
            <p className="truncate font-semibold">{who}</p>
            {draft.person && <p className="c-sec truncate">{draft.toEmail ?? "No address"}</p>}
          </div>
        </div>
        {draft.subject && <h3 className="c-t3">{draft.subject}</h3>}
        <div className="flex flex-col gap-[18px] text-[1.125rem] leading-[1.5]">
          {(draft.bodyText ?? "").split(/\n\s*\n/).map((p, i) => (
            <p key={i} className="whitespace-pre-wrap">
              {p}
            </p>
          ))}
        </div>
      </article>

      {canWrite && (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" size="lg" disabled={pending} pending={draft.toEmail ? undefined : "This draft has no address, so it cannot be sent."} onClick={() => setMode("send")}>
            Approve
          </Button>
          <Button size="lg" disabled={pending} onClick={() => setMode("edit")}>
            Edit
          </Button>
          <Menu
            label="More for this draft"
            align="start"
            linkComponent={Link}
            trigger={(props) => (
              <button {...props} type="button" aria-label="More for this draft" className="hl-focusable hl-press grid size-[52px] shrink-0 place-items-center rounded-full bg-(--hl-btn-tint) text-(--hl-btn-tint-ink) hover:bg-(--hl-btn-tint-hover)">
                <Ellipsis aria-hidden className="size-5" strokeWidth={2} />
              </button>
            )}
            items={[
              ...(draft.aiGenerated && draft.campaign ? [{ label: "Redraft with a note", icon: RefreshCw, onSelect: () => setMode("redraft") }] : []),
              /* Not on one Huntloop would refuse to send: the refusal is about the person. */
              ...(draft.blocked ? [] : [{ label: "Copy the words", icon: Copy, onSelect: copy }]),
              ...(draft.opportunityId ? [{ label: `Open ${draft.company ?? "the company"}`, icon: ArrowUpRight, href: `/${org}/opportunities/${draft.opportunityId}` }] : []),
            ]}
          />
          {item && <Later org={org} itemKey={item.key} title={item.title} onDone={onDone} />}
          <Button variant="danger" size="lg" disabled={pending} onClick={() => setMode("reject")} className="ml-auto">
            Reject
          </Button>
        </div>
      )}
      {!canWrite && item && (
        <div>
          <Later org={org} itemKey={item.key} title={item.title} onDone={onDone} />
        </div>
      )}
      <div className="c-sm c-sec space-y-1">
        <p>
          Nothing sends until you approve it.
          {draft.edited && " A person has edited it."}
          {draft.aiGenerated &&
            (draft.evidenceCount > 0 ? (
              <>
                {" "}
                It rests on{" "}
                {draft.opportunityId ? (
                  <Link href={`/${org}/opportunities/${draft.opportunityId}#evidence`} className="hl-focusable rounded-sm text-brand-text hover:underline">
                    {draft.evidenceCount} {draft.evidenceCount === 1 ? "piece" : "pieces"} of evidence
                  </Link>
                ) : (
                  `${draft.evidenceCount} ${draft.evidenceCount === 1 ? "piece" : "pieces"} of evidence`
                )}
                .
              </>
            ) : (
              " It cites no evidence."
            ))}
          {draft.campaign && ` From ${draft.campaign}.`}
        </p>
        <WrittenWith org={org} data={draft.writtenWith} subject={{ type: "message", id: draft.id }} />
      </div>

      <Alert
        open={mode === "send"}
        onClose={back}
        title="Send this message?"
        actions={
          <>
            <Button onClick={back} disabled={pending}>
              Cancel
            </Button>
            <Button variant="primary" disabled={pending} onClick={() => finish(() => approveMessageAction(org, draft.id))}>
              {pending ? "Sending…" : "Send"}
            </Button>
          </>
        }
      >
        It goes to {draft.person ? `${draft.person} at ` : ""}
        {draft.toEmail}.
      </Alert>

      {phone && mode === "edit" ? (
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
      ) : (
        <Modal
          open={mode === "edit"}
          onClose={cancelEdit}
          title="Edit draft"
          size="lg"
          action={
            <Button variant="primary" disabled={pending} onClick={() => saveEdit(false)}>
              {pending ? "Saving…" : "Save changes"}
            </Button>
          }
        >
          <Field label="Subject" error={errors.subject}>
            {(field) => <Input {...field} value={subject} maxLength={200} disabled={pending} onChange={(e) => setSubject(e.target.value)} />}
          </Field>
          <Field label="Body" error={errors.body} hint="Sentences you add are yours: the evidence covers only what Huntloop wrote.">
            {(field) => <Textarea {...field} rows={12} value={body} maxLength={8000} disabled={pending} onChange={(e) => setBody(e.target.value)} />}
          </Field>
        </Modal>
      )}
      <Modal
        open={mode === "redraft"}
        onClose={back}
        title="Redraft"
        action={
          <Button variant="primary" disabled={pending || !note.trim()} onClick={() => finish(() => redraftAction(org, draft.id, note))}>
            {pending ? "Asking…" : "Redraft"}
          </Button>
        }
      >
        <Field label="What should change?" hint="For this draft only. Ask for the same thing a few times and Huntloop offers to make it a habit." error={errors.note}>
          {(field) => <Input {...field} value={note} maxLength={500} disabled={pending} placeholder="Shorter, and lead with the hiring news" onChange={(e) => setNote(e.target.value)} />}
        </Field>
      </Modal>
      <Modal
        open={mode === "reject"}
        onClose={back}
        title="Reject this draft?"
        closeLabel="Keep"
        action={
          <Button variant="danger" disabled={pending} onClick={() => finish(() => rejectDraftAction(org, draft.id, reason))}>
            {pending ? "Rejecting…" : "Reject draft"}
          </Button>
        }
      >
        <p className="c-body c-sec">Its sequence stops for {company}, so nothing follows up on it. You can start it again later.</p>
        <Field label="Why (optional)">
          {(field) => <Input {...field} value={reason} maxLength={500} disabled={pending} placeholder="Wrong angle for this company" onChange={(e) => setReason(e.target.value)} />}
        </Field>
      </Modal>
    </>
  );
}
