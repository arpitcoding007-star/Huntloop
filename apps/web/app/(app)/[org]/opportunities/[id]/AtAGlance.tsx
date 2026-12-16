import type { ReactNode } from "react";
import { Card, CardBody, CardHeader, ClaimBadge, type ScoreDimension } from "@huntloop/ui";
import { triggerLabel } from "../../../../../lib/data/opportunity-map";
import type { OpportunityDetail } from "../../../../../lib/data/opportunity-map";
import { timelineOf } from "../../../../../lib/pictures/timeline";

/**
 * The verdict's two halves as pictures: when things happened, and what the
 * score rests on. Both draw figures already on file and add none.
 *
 * The timeline took over the "Recent triggers" list, so each row keeps what
 * that list said: the kind of claim, its source, its strength and its age.
 *
 * 16 Dec 2026: the age moved out of the row's right edge, where a phone cut
 * it off, into a column of its own at the left, large, so it is read first.
 * Strength is five square steps beside its number. Score parts lost their
 * pill ends and sit in two columns wherever the card has room.
 */

const DAY_MS = 86_400_000;

/** The age as a large figure and the words under it. */
function ageOf(date: string, now: Date): { figure: string; words: string; recent: boolean } {
  const days = Math.max(0, Math.floor((now.getTime() - Date.parse(date)) / DAY_MS));
  if (days === 0) return { figure: "Today", words: "", recent: true };
  if (days < 60) return { figure: String(days), words: days === 1 ? "day ago" : "days ago", recent: days <= 7 };
  const months = Math.round(days / 30);
  return { figure: String(months), words: "months ago", recent: false };
}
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
  const { rows } = timelineOf(triggers, now);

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
            <ul className="space-y-2" data-testid="trigger-timeline">
              {rows.map((t) => {
                const age = ageOf(t.date, now);
                const steps = t.strength === null ? 0 : Math.round(t.strength / 20);
                return (
                  <li key={`${t.type}-${t.date}`} className="flex gap-3 rounded-md bg-surface-active/50 p-3">
                    <time dateTime={t.date} className="flex w-14 shrink-0 flex-col">
                      <span className={`hl-tabular text-metric-sm leading-7 font-medium ${age.recent ? "text-brand-text" : "text-fg"}`}>{age.figure}</span>
                      {age.words && <span className="text-caption text-fg-muted">{age.words}</span>}
                    </time>
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-ui font-medium text-fg">{triggerLabel(t.type)}</span>
                        {t.kind && t.kind !== "fact" && <ClaimBadge kind={t.kind} />}
                        {t.source && <span className="text-caption text-fg-muted">{t.source}</span>}
                      </p>
                      {t.strength !== null && (
                        <p className="flex items-center gap-2 text-caption text-fg-muted">
                          <span aria-hidden className="flex gap-0.5">
                            {[0, 1, 2, 3, 4].map((k) => (
                              <span key={k} className={`size-2.5 rounded-xs ${k < steps ? "bg-brand-vivid" : "bg-line"}`} />
                            ))}
                          </span>
                          <span className="hl-tabular">Strength {t.strength} of 100</span>
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {whyNow}
        </CardBody>
      </Card>

      <Card flush>
        <CardHeader title="What the score rests on" description="Each part out of 100. How they combine is in the score's own note." />
        <CardBody className="@container">
          <ul className="grid gap-x-8 gap-y-3.5 @md:grid-cols-2" data-testid="score-parts">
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
                  <div aria-hidden className="mt-1.5 h-2 rounded-xs bg-surface-active">
                    <div className="h-full rounded-xs bg-brand-vivid" style={{ width: `${Math.min(100, Math.max(0, d.value))}%` }} />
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
