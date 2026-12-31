"use client";

import { useState, useTransition } from "react";
import { Button, Field, FormMessage, Select, Textarea } from "@huntloop/ui";
import { logActivityAction } from "../opportunities/[id]/activity-actions";
import type { Result } from "./types";

/**
 * The one-step version of the opportunity page's Log activity form: what
 * channel, which way, and an optional note. It writes through the same action,
 * so the stage moves forward and replies become outcomes exactly as they do
 * there. The server revalidates this page, so a resolved item leaves the queue
 * because it is resolved, not because the browser hid it.
 */
export function LogTouch({
  org,
  opportunityId,
  company,
  onDone,
  onCancel,
}: {
  org: string;
  opportunityId: string;
  company: string;
  onDone: (res: Result) => void;
  onCancel: () => void;
}) {
  const [channel, setChannel] = useState("linkedin");
  const [direction, setDirection] = useState<"outbound" | "inbound">("outbound");
  const [note, setNote] = useState("");
  const [error, setError] = useState<Result>(null);
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      const res = await logActivityAction(org, opportunityId, {
        kind: channel === "phone" ? "call" : "message",
        channel,
        direction,
        body: note.trim() || undefined,
      });
      if (res.ok) onDone({ ok: true, message: `${company}: ${res.message ?? "Logged."}` });
      else setError({ ok: false, error: res.error });
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Field label="Channel" className="min-w-[120px] flex-1">
          {(field) => (
            <Select {...field} value={channel} onChange={(e) => setChannel(e.target.value)} disabled={pending}>
              <option value="linkedin">LinkedIn</option>
              <option value="email">Email</option>
              <option value="phone">Phone</option>
              <option value="other">Other</option>
            </Select>
          )}
        </Field>
        <Field label="What happened" className="min-w-[120px] flex-1">
          {(field) => (
            <Select
              {...field}
              value={direction}
              onChange={(e) => setDirection(e.target.value === "inbound" ? "inbound" : "outbound")}
              disabled={pending}
             
            >
              <option value="outbound">I reached out</option>
              <option value="inbound">They replied</option>
            </Select>
          )}
        </Field>
      </div>
      <Textarea
        aria-label="Note (optional)"
        placeholder="Note (optional)"
        rows={2}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        disabled={pending}
      />
      <FormMessage result={error} />
      <div className="flex gap-2">
        <Button variant="primary" onClick={submit} disabled={pending}>
          {pending ? "Logging…" : "Log it"}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
