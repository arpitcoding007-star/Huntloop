"use client";

import { useSyncExternalStore } from "react";
import { HeatGrid } from "@huntloop/ui";
import { MIN_SEGMENT } from "../../../../lib/performance/compute";
import { answerTimes, BLOCKS } from "../../../../lib/charts/answer-times";

/* Weekday and hour only mean something in the reader's own time zone, which
   the server does not know. The first paint holds the space; the browser fills
   it in. */
const never = () => () => undefined;

export function AnswerTimes({ at }: { at: readonly string[] }) {
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  if (at.length === 0) {
    return <p className="text-ui text-fg-secondary">No company answered in this period, so there is no pattern to show yet.</p>;
  }
  if (!inBrowser) return <div aria-hidden className="h-72 rounded-md bg-well" />;
  const { rows, max, busiest } = answerTimes(at);
  return (
    <>
      <p className="mb-3 text-ui text-fg">
        {at.length < MIN_SEGMENT
          ? `${at.length} ${at.length === 1 ? "answer" : "answers"} so far: too few to call it a pattern.`
          : `The busiest: ${busiest}.`}
      </p>
      <HeatGrid
        caption="Answers by weekday and time of day"
        columns={BLOCKS.map((b) => b.label)}
        rows={rows.map((r) => ({
          key: r.day,
          label: r.day,
          cells: r.counts.map((n, i) => ({
            level: n > 0 ? n / max : null,
            text: n > 0 ? n : "·",
            title: `${r.day}, ${BLOCKS[i]!.label}: ${n}`,
          })),
        }))}
      />
    </>
  );
}
