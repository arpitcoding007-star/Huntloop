"use client";

import { useState, useTransition } from "react";
import { Button, FormMessage } from "@huntloop/ui";
import { setDealValueAction } from "./brief-actions";

/**
 * Optional deal value (0040). Typed by a person, never estimated: it is what
 * Performance sums for pipeline value, so a number nobody said would be a
 * number nobody can defend.
 */
export function DealValue({
  org,
  opportunityId,
  cents,
  canWrite,
}: {
  org: string;
  opportunityId: string;
  cents: number | null;
  canWrite: boolean;
}) {
  const [value, setValue] = useState(cents === null ? "" : String(Math.round(cents / 100)));
  const [saved, setSaved] = useState(value);
  const [result, setResult] = useState<{ ok: true; message?: string } | { ok: false; error: string } | null>(null);
  const [pending, start] = useTransition();
  const demo = opportunityId.startsWith("demo") || !/^[0-9a-f-]{36}$/i.test(opportunityId);

  return (
    <div className="c-fld">
      <label htmlFor="deal-value">Value</label>
      {canWrite && !demo ? (
        <form
          className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const res = await setDealValueAction(org, opportunityId, value);
              if (res.ok) {
                const next = res.data.cents === null ? "" : String(Math.round(res.data.cents / 100));
                setValue(next);
                setSaved(next);
                setResult({ ok: true, message: res.message });
              } else setResult({ ok: false, error: res.error });
            });
          }}
        >
          <input
            id="deal-value"
            inputMode="decimal"
            placeholder="Not set"
            title="In US dollars: 25000 or 25k"
            value={value}
            disabled={pending}
            onChange={(e) => setValue(e.target.value)}
            className="hl-focusable"
          />
          {/* Only once there is something to save. */}
          {value !== saved && (
            <Button type="submit" size="sm" variant="primary" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
          )}
          <FormMessage result={result} className="basis-full" />
        </form>
      ) : (
        <span id="deal-value" className={cents === null ? "c-sec" : ""}>
          {cents === null ? "Not set" : `$${Math.round(cents / 100).toLocaleString()}`}
        </span>
      )}
    </div>
  );
}
