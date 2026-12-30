import { HeatGrid } from "@huntloop/ui";
import { ANSWER_WITHIN_DAYS, MIN_SEGMENT, type AnswerWeek } from "../../../../lib/performance/compute";

/**
 * Weekly groups of first contacts, and how many of each had answered after 2,
 * 7, 14 and 30 days. Reading across says how long to wait before calling a
 * silence a no; reading down says whether that is changing.
 *
 * A share needs MIN_SEGMENT companies like every rate on this page; under it
 * the cell says the count and takes no tint. A stretch that has not passed yet
 * is "too soon", never a zero.
 */
const COLUMNS = ANSWER_WITHIN_DAYS.map((d) => `${d} days`);

export function AnswerWeeks({ weeks }: { weeks: readonly AnswerWeek[] }) {
  const shown = weeks.filter((w) => w.contacted > 0);
  if (shown.length === 0) {
    return <p className="text-ui text-fg-secondary">Nobody was first contacted in this period, so there is no wait to measure yet.</p>;
  }
  const small = shown.some((w) => w.contacted < MIN_SEGMENT);
  return (
    <>
      <HeatGrid
        caption="How many companies answered, by the week of first contact"
        corner="Week from"
        columns={["Contacted", ...COLUMNS]}
        rows={shown.map((w) => ({
          key: w.label,
          label: w.label,
          cells: [
            { level: null, text: <span className="font-semibold text-fg">{w.contacted}</span> },
            ...w.answered.map((n, i) => {
              const words = `Within ${COLUMNS[i]}`;
              if (n === null) return { level: null, text: <span className="text-caption">too soon</span>, title: `${words}: not all of them have had that long yet` };
              const share = n / w.contacted;
              const enough = w.contacted >= MIN_SEGMENT;
              return { level: enough ? share : null, text: enough ? `${Math.round(share * 100)}%` : `${n}`, title: `${words}: ${n} of ${w.contacted}` };
            }),
          ],
        }))}
      />
      {small && <p className="mt-3 text-caption text-fg-muted">A week with fewer than {MIN_SEGMENT} companies shows how many answered instead of a share.</p>}
    </>
  );
}
