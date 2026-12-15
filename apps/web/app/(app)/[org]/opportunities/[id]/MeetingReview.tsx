"use client";

import { useState, useTransition } from "react";
import { Button, Field, FormMessage, Input, Textarea } from "@huntloop/ui";
import { MEETING_STEP, type MeetingWorth } from "@huntloop/db/meeting-review";
import { reviewMeetingAction, setNextStepAction } from "./activity-actions";
import { dueInstant } from "./NextStepBar";

/**
 * "Did you meet, and was it worth it?" Two clicks and an optional reason,
 * asked once per meeting after it should have taken place.
 */
export function MeetingReview({
  org,
  opportunityId,
  company,
  known,
}: {
  org: string;
  opportunityId: string;
  company: string;
  /** A person logged the meeting, so only its worth is open. */
  known: boolean;
}) {
  const [step, setStep] = useState<"held" | "worth" | "date">(known ? "worth" : "held");
  const [worth, setWorth] = useState<MeetingWorth | null>(null);
  const [note, setNote] = useState("");
  const [date, setDate] = useState("");
  const [result, setResult] = useState<{ ok: true; message?: string } | { ok: false; error: string } | null>(null);
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ ok: true; message?: string } | { ok: false; error: string }>) =>
    start(async () => {
      const res = await fn();
      setResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
    });

  const choices: [MeetingWorth, string][] = [
    ["yes", "Yes"],
    ["partly", "Partly"],
    ["no", "No"],
  ];

  return (
    <section id="meeting-review" aria-labelledby="meeting-review-title" data-boxed className="mt-4 scroll-mt-20 rounded-lg border border-line-subtle bg-surface p-card shadow-card">
      <h2 id="meeting-review-title" className="text-ui font-semibold text-fg">
        {step === "held" ? `Did the meeting with ${company} happen?` : step === "date" ? "When is it?" : `Was meeting ${company} worth it?`}
      </h2>
      <p className="mt-0.5 text-caption text-fg-muted">Your answer teaches matching which companies are worth your time. Only your team sees it.</p>

      {step === "held" && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" disabled={pending} onClick={() => setStep("worth")}>
            Yes, we met
          </Button>
          <Button variant="secondary" disabled={pending} onClick={() => run(() => reviewMeetingAction(org, opportunityId, { held: false, worth: null }))}>
            No, it fell through
          </Button>
          <Button variant="ghost" disabled={pending} onClick={() => setStep("date")}>
            Not yet
          </Button>
        </div>
      )}

      {step === "date" && (
        <form
          className="mt-3 flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => setNextStepAction(org, opportunityId, { text: MEETING_STEP, dueAt: dueInstant(date) }));
          }}
        >
          <Field label="Meeting date" hint="Saved as the next step. You are asked again afterwards.">
            {(a) => <Input {...a} type="date" value={date} disabled={pending} onChange={(e) => setDate(e.target.value)} />}
          </Field>
          <Button type="submit" variant="primary" disabled={pending || !date}>
            {pending ? "Saving…" : "Save the date"}
          </Button>
        </form>
      )}

      {step === "worth" && (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Was it worth it?">
            {choices.map(([value, label]) => (
              <Button key={value} variant={worth === value ? "primary" : "secondary"} aria-pressed={worth === value} disabled={pending} onClick={() => setWorth(value)}>
                {label}
              </Button>
            ))}
          </div>
          {worth && (
            <>
              <Field label={worth === "yes" ? "What made it worth it?" : "What was missing?"} hint="Optional. One line is enough.">
                {(a) => <Textarea {...a} rows={2} maxLength={1000} value={note} disabled={pending} onChange={(e) => setNote(e.target.value)} />}
              </Field>
              <Button variant="primary" disabled={pending} onClick={() => run(() => reviewMeetingAction(org, opportunityId, { held: true, worth, note }))}>
                {pending ? "Saving…" : "Save"}
              </Button>
            </>
          )}
        </div>
      )}
      <FormMessage className="mt-3" result={result} />
    </section>
  );
}
