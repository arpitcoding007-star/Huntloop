"use client";

import { useState, useTransition } from "react";
import { MailSearch } from "lucide-react";
import { Button, FormMessage } from "@huntloop/ui";
import { SOURCE_CLASS_LABEL, type RevealResult } from "@huntloop/db/consent";
import { revealWorkEmailAction } from "./actions";
import { trackLoop } from "../../../../../lib/loop/bus";

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;

const PURPOSE: Record<string, string> = {
  sales: "Sales",
  general: "General",
  partnerships: "Partnerships",
  procurement: "Procurement",
};

/**
 * The Reveal Work Email button, with the answer and the company's own
 * channels as alternatives. Free answers show at once; a looked-up one shows
 * on the page when the engine finds it.
 */
export function RevealWorkEmail({ org, personId, pending: initiallyPending }: { org: string; personId: string; pending: boolean }) {
  const [answer, setAnswer] = useState<RevealResult | null>(null);
  const [result, setResult] = useState<Result>(null);
  const [busy, start] = useTransition();

  const reveal = () =>
    start(async () => {
      /* Found now → done; looked up later → queued; neither → nothing found. */
      const r = await trackLoop("findingContacts", revealWorkEmailAction(org, { personId }), (x) =>
        !x.ok ? "error" : x.data.email ? "done" : x.data.outcome === "pending" ? "queued" : x.data.outcome === "limited" ? "error" : "empty",
      );
      if (r.ok) {
        setAnswer(r.data);
        setResult(r.message ? { ok: true, message: r.message } : null);
      } else setResult({ ok: false, error: r.error });
    });

  return (
    <div className="space-y-2">
      {!answer?.email && (
        <Button size="sm" icon={MailSearch} disabled={busy} onClick={reveal}>
          {initiallyPending ? "Looking up… check again" : "Reveal work email"}
        </Button>
      )}
      {answer?.email && (
        <p className="text-ui">
          <span className="font-medium text-fg">{answer.email}</span>
          <span className="text-caption text-fg-muted">
            {" "}
            · {SOURCE_CLASS_LABEL[answer.source ?? ""] ?? "In this workspace"}
            {answer.ownerConfirmed ? " · confirmed by the person" : ""}
            {answer.verification && answer.verification !== "unverified" ? ` · ${answer.verification}` : " · deliverability not checked"}
          </span>
        </p>
      )}
      <FormMessage result={result} />
      {answer && answer.alternatives.length > 0 && !answer.email && (
        <div className="text-caption text-fg-secondary">
          <p className="text-fg-muted">The company&apos;s own channels:</p>
          <ul className="mt-1 space-y-0.5">
            {answer.alternatives.map((a) => (
              <li key={`${a.kind}:${a.value}`}>
                {PURPOSE[a.purpose] ?? a.purpose}:{" "}
                {a.kind === "email" ? (
                  <span className="text-fg">{a.value}</span>
                ) : (
                  <a href={a.value} target="_blank" rel="noopener noreferrer" className="hl-focusable rounded-sm text-brand hover:underline">
                    {a.kind === "booking" ? "booking page" : "contact form"}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
