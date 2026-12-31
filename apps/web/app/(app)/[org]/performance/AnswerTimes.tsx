"use client";

import { Fragment, useSyncExternalStore } from "react";
import { answerTimes, BLOCKS } from "../../../../lib/charts/answer-times";
import { MIN_SEGMENT } from "../../../../lib/performance/compute";

/* Weekday and hour only mean something in the reader's own time zone, which
   the server does not know. The first paint holds the space; the browser fills
   it in. */
const never = () => () => undefined;

/** When answers arrive: one square for each part of each day, darker with more. */
export function AnswerTimes({ at, period }: { at: readonly string[]; period: string }) {
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  const { rows, max, busiest } = answerTimes(inBrowser ? at : []);
  const title =
    at.length === 0 ? "No answers yet." : at.length < MIN_SEGMENT ? `${at.length} ${at.length === 1 ? "answer" : "answers"} so far.` : !inBrowser ? "When answers arrive." : busiest.startsWith("no") ? "Answers come any day." : `${busiest} bring the most answers.`;
  return (
    <>
      <h2 className="c-t3">{title}</h2>
      <p className="c-body c-sec mt-1 mb-3.5">
        {at.length > 0 && at.length < MIN_SEGMENT ? "Too few to call it a pattern. " : ""}Every answer in {period}, in your time zone
      </p>
      <div className="c-heat" role="table" aria-label="Answers by weekday and time of day">
        <div role="row" className="contents">
          <span role="columnheader">
            <span className="sr-only">Day</span>
          </span>
          {BLOCKS.map((b) => (
            <span key={b.label} role="columnheader" data-col-name="">
              {b.label}
            </span>
          ))}
        </div>
        {rows.map((r) => (
          <Fragment key={r.day}>
            <div role="row" className="contents">
              <span role="rowheader" data-row-name="">
                {r.day}
              </span>
              {r.counts.map((n, i) => (
                <div
                  key={i}
                  role="cell"
                  data-cell=""
                  className="hl-tabular"
                  style={n > 0 ? { background: `color-mix(in srgb, var(--hl-brand-vivid) ${n / max > 0.66 ? 100 : n / max > 0.4 ? 44 : 22}%, var(--hl-surface))`, color: n / max > 0.66 ? "var(--hl-btn-primary-ink)" : undefined } : undefined}
                >
                  {n > 0 ? n : <span className="sr-only">0</span>}
                </div>
              ))}
            </div>
          </Fragment>
        ))}
      </div>
    </>
  );
}
