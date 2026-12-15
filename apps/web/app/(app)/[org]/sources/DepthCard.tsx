"use client";

import { useState, useTransition } from "react";
import { Button, Card, CardBody, CardHeader, FormMessage } from "@huntloop/ui";
import { DAILY_READS, DEPTHS, DEPTH_TEXT, RUNS_PER_READ, type ResearchDepth } from "@huntloop/db/depth";
import type { DepthView } from "../../../../lib/data/waiting";
import { saveDepthAction } from "./depth-actions";

const money = (cents: number) => `$${(cents / 100).toFixed(cents < 1000 ? 2 : 0)}`;

/** How many of the companies a search finds AI reads, with the cost shown before it is spent. */
export function DepthCard({ org, view, canChange }: { org: string; view: DepthView; canChange: boolean }) {
  const [choice, setChoice] = useState<ResearchDepth>(view.current);
  const [result, setResult] = useState<{ ok: true; message?: string } | { ok: false; error: string } | null>(null);
  const [pending, start] = useTransition();
  const save = (depth: ResearchDepth | null) =>
    start(async () => {
      const res = await saveDepthAction(org, { depth });
      setResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
      if (res.ok && depth === null) setChoice(view.recommended);
    });

  return (
    <Card id="depth" className="mt-section">
      <CardHeader title="How deep to look" description={`Huntloop suggests “${DEPTH_TEXT[view.recommended].label}”. ${view.reason}`} />
      <CardBody className="space-y-4">
        <fieldset disabled={!canChange || pending} className="space-y-3">
          <legend className="sr-only">How deep to look</legend>
          {DEPTHS.map((d) => (
            <div key={d}>
              <label htmlFor={`depth-${d}`} className="flex items-center gap-3 text-ui font-medium text-fg">
                <input
                  id={`depth-${d}`}
                  type="radio"
                  name="depth"
                  value={d}
                  checked={choice === d}
                  aria-describedby={`depth-${d}-what`}
                  onChange={() => setChoice(d)}
                  className="hl-focusable size-4 shrink-0 accent-brand"
                />
                {DEPTH_TEXT[d].label}
              </label>
              <div id={`depth-${d}-what`} className="pl-7">
                <p className="text-ui text-fg-secondary">{DEPTH_TEXT[d].what}</p>
                <p className="text-caption text-fg-muted">
                  {DAILY_READS[d] === 0
                    ? "No AI runs."
                    : `At most ${DAILY_READS[d] * RUNS_PER_READ} AI runs a day, about ${money(DAILY_READS[d] * view.cost.cents)}${view.cost.measured ? " at your average so far" : " (an estimate)"}.`}
                </p>
              </div>
            </div>
          ))}
        </fieldset>
        {view.monthlyReads !== null && (
          <p className="text-ui text-fg-secondary">
            Your plan&rsquo;s AI limit covers reading about {view.monthlyReads.toLocaleString("en-US")} companies a month
            {view.cost.measured ? "" : ", by the same estimate"}. Reading stops there, and the list keeps growing.
          </p>
        )}
        {canChange ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" disabled={pending || choice === view.chosen} onClick={() => save(choice)}>
              {pending ? "Saving…" : "Save"}
            </Button>
            {view.chosen && (
              <Button variant="ghost" disabled={pending} onClick={() => save(null)}>
                Follow Huntloop&rsquo;s suggestion
              </Button>
            )}
          </div>
        ) : (
          <p className="text-caption text-fg-muted">An owner or an admin can change this.</p>
        )}
        <FormMessage result={result} />
      </CardBody>
    </Card>
  );
}
