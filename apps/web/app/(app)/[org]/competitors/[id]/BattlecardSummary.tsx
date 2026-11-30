"use client";

import { useState, useTransition } from "react";
import { Button, ClaimBadge, FormMessage } from "@huntloop/ui";
import { Sparkles } from "lucide-react";
import type { CompetitorSummaryNarrative, PerformanceFact } from "@huntloop/ai";
import { summarizeCompetitorAction } from "../actions";

/**
 * "Write the battlecard" — a few sentences a model writes over what this page
 * already holds about the competitor, on request.
 *
 * Labelled as inference, with every sentence's sources one click away. The
 * task cannot introduce a number the record does not contain, and their own
 * claims reach it marked as claims.
 */
export function BattlecardSummary({ org, id, canAsk }: { org: string; id: string; canAsk: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    source: "live" | "unconfigured";
    narrative: CompetitorSummaryNarrative;
    facts: PerformanceFact[];
  } | null>(null);

  if (!canAsk) return null;

  const factText = (factId: string) => result?.facts.find((f) => f.id === factId)?.text ?? factId;

  return (
    <div className="rounded-lg border border-ai-border bg-ai-surface px-card py-3" data-testid="battlecard-summary">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-ai" strokeWidth={1.75} />
          <span className="text-ui font-medium text-fg">Battlecard</span>
          {result && <ClaimBadge kind="inference" />}
        </div>
        <Button
          size="sm"
          variant="secondary"
          disabled={pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const res = await summarizeCompetitorAction(org, id);
              if (res.ok) setResult({ source: res.source, narrative: res.narrative, facts: res.facts });
              else setError(res.error);
            })
          }
        >
          {pending ? "Writing…" : result ? "Write it again" : "Write the battlecard"}
        </Button>
      </div>

      {!result && !error && (
        <p className="mt-1.5 text-caption text-fg-muted">
          A model reads what is on this page — your team&apos;s notes, the deals won and lost, and what they
          say about themselves — and writes what to know before a call. It cannot add a number.
        </p>
      )}
      {error && <FormMessage result={{ ok: false, error }} className="mt-2" />}

      {result && (
        <div className="mt-2 space-y-3">
          {result.source === "unconfigured" && (
            <p className="text-caption text-fg-muted">
              No model is connected, so this is a worked example: the first two things on file, quoted as
              they are.
            </p>
          )}
          <div className="space-y-1.5">
            {result.narrative.summary.map((line, i) => (
              <Sentence key={i} text={line.text} sources={line.factIds.map(factText)} />
            ))}
          </div>
          {result.narrative.talkingPoints.length > 0 && (
            <div>
              <p className="text-micro font-semibold tracking-label text-fg-muted uppercase">When they come up</p>
              <ul className="mt-1 space-y-1.5">
                {result.narrative.talkingPoints.map((line, i) => (
                  <li key={i}>
                    <Sentence text={line.text} sources={line.factIds.map(factText)} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Sentence({ text, sources }: { text: string; sources: string[] }) {
  return (
    <details className="group">
      <summary className="hl-focusable cursor-pointer list-none rounded-sm text-body leading-[1.55] text-fg marker:hidden">
        {text}{" "}
        <span className="text-micro text-fg-muted underline decoration-dotted underline-offset-2 group-open:hidden">
          based on {sources.length}
        </span>
      </summary>
      <ul className="mt-1 space-y-0.5 border-l border-line-subtle pl-3">
        {sources.map((s) => (
          <li key={s} className="text-caption text-fg-muted">
            {s}
          </li>
        ))}
      </ul>
    </details>
  );
}
