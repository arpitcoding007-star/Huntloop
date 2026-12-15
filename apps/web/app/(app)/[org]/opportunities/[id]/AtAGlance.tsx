import type { ReactNode } from "react";
import { Card, CardBody, CardHeader, ClaimBadge, Freshness, type ScoreDimension } from "@huntloop/ui";
import { triggerLabel } from "../../../../../lib/data/opportunity-map";
import type { OpportunityDetail } from "../../../../../lib/data/opportunity-map";
import { timelineOf } from "../../../../../lib/pictures/timeline";

/**
 * The verdict's two halves as pictures: when things happened, and what the
 * score rests on. Both draw figures already on file and add none.
 *
 * The timeline took over the "Recent triggers" list, so each row keeps what
 * that list said: the kind of claim, its source, its strength and its age.
 */
export function AtAGlance({
  triggers,
  dimensions,
  now,
  whyNow,
}: {
  triggers: OpportunityDetail["triggers"];
  dimensions: ScoreDimension[];
  now: Date;
  whyNow: ReactNode;
}) {
  const { rows, startLabel } = timelineOf(triggers, now);

  return (
    <div className="mt-section grid gap-stack @4xl:grid-cols-2">
      <Card flush id="why-now" className="scroll-mt-20">
        <CardHeader title="Why now" description="What changed, and how long ago." />
        <CardBody className="space-y-5">
          {rows.length === 0 ? (
            <p className="text-ui text-fg-muted">
              No triggers on file. Nothing has changed at this company that we can see.
            </p>
          ) : (
            <div>
              <ul className="space-y-4" data-testid="trigger-timeline">
                {rows.map((t) => (
                  <li key={`${t.type}-${t.date}`}>
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <span className="flex min-w-0 flex-wrap items-center gap-x-2">
                        <span className="text-ui text-fg">{triggerLabel(t.type)}</span>
                        {t.kind && t.kind !== "fact" && <ClaimBadge kind={t.kind} />}
                        {t.source && <span className="text-caption text-fg-muted">{t.source}</span>}
                      </span>
                      <Freshness date={t.date} now={now} />
                    </div>
                    {/* From the day it happened to today, on one scale for all rows. */}
                    <div aria-hidden className="relative mt-2 h-2 rounded-full bg-surface-active">
                      <span className="absolute inset-y-0 right-0 rounded-full bg-brand-vivid/35" style={{ left: `${t.at}%` }} />
                      <span
                        className="absolute top-1/2 size-3.5 -translate-y-1/2 rounded-full bg-brand-vivid"
                        style={{ left: `calc(${t.at} * (100% - 0.875rem) / 100)` }}
                      />
                    </div>
                    {t.strength !== null && <p className="hl-tabular mt-1.5 text-caption text-fg-muted">Strength {t.strength} of 100</p>}
                  </li>
                ))}
              </ul>
              <div aria-hidden className="mt-2 flex justify-between text-caption text-fg-muted">
                <span>{startLabel}</span>
                <span>Today</span>
              </div>
            </div>
          )}
          {whyNow}
        </CardBody>
      </Card>

      <Card flush>
        <CardHeader title="What the score rests on" description="Each part out of 100. How they combine is in the score's own note." />
        <CardBody>
          <ul className="space-y-3.5" data-testid="score-parts">
            {dimensions.map((d) => (
              <li key={d.label}>
                <div className="flex items-baseline justify-between gap-3 text-ui">
                  <span className="min-w-0 text-fg-secondary">{d.label}</span>
                  {d.value === "unknown" ? (
                    <span className="shrink-0 text-caption text-fg-muted">Not known yet</span>
                  ) : (
                    <span className="hl-tabular shrink-0 font-medium text-fg">{d.value}</span>
                  )}
                </div>
                {/* A part nobody measured is a dashed line, never an empty bar:
                    an empty bar reads as a score of 0. */}
                {d.value === "unknown" ? (
                  <div aria-hidden className="mt-1.5 flex h-2 items-center">
                    <span className="w-full border-t-2 border-dashed border-line-strong" />
                  </div>
                ) : (
                  <div aria-hidden className="mt-1.5 h-2 rounded-full bg-surface-active">
                    <div className="h-full rounded-full bg-brand-vivid" style={{ width: `${Math.min(100, Math.max(0, d.value))}%` }} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>
    </div>
  );
}
