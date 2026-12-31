"use client";

import { useState, useTransition } from "react";
import { FormMessage } from "@huntloop/ui";
import { refreshWhyNowAction } from "./actions";

/**
 * Asks for "why now" to be worked out from the evidence on file and saved
 * (TRUST-301, 0054). One model call, so it is shown only to members who may
 * spend, and the action refuses everyone else anyway.
 */
export function WhyNowButton({
  org,
  opportunityId,
  hasText,
}: {
  org: string;
  opportunityId: string;
  hasText: boolean;
}) {
  const [result, setResult] = useState<{ ok: true; message?: string } | { ok: false; error: string } | null>(null);
  const [pending, start] = useTransition();

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await refreshWhyNowAction(org, opportunityId);
            setResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
          })
        }
        className="hl-focusable hl-hit rounded-sm font-semibold text-brand-text hover:underline disabled:opacity-60"
      >
        {pending ? "Working it out…" : hasText ? "Work it out again" : "Work out why now"}
      </button>
      <FormMessage result={result} className="basis-full" />
    </>
  );
}
