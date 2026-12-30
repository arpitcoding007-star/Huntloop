import { Card, CardBody, CardHeader, HeatGrid, type HeatCell } from "@huntloop/ui";
import { MIN_SEGMENT, type DimensionOutcomes as Dimension, type Segment } from "../../../../lib/performance/compute";

/**
 * Outcomes by score dimension band (ML-22b).
 *
 * The priority breakdown says whether Hot beats Warm; this says which of the
 * eight dimensions behind the score line up with what happened. Each cell is
 * the period's contacted companies whose latest score put that dimension in
 * that band: replies (a rate only from MIN_SEGMENT, the rule every rate on
 * this page follows) and wins. No verdict is drawn here — a person reads the
 * row; the "What the data says" cards are where verdicts live.
 */

const BANDS = ["high", "middle", "low", "unknown"] as const;
const HEAD = { high: "67–100", middle: "34–66", low: "0–33", unknown: "Unknown" };

function cell(s: Segment | undefined): HeatCell {
  if (!s) return { level: null, text: "–", title: "No contacted company had this score here" };
  const enough = s.contacted >= MIN_SEGMENT && s.replyRate !== null;
  return {
    level: enough ? s.replyRate : null,
    text: (
      <>
        <span className="block font-semibold text-fg">{enough ? `${Math.round(s.replyRate! * 100)}%` : `${s.replied} of ${s.contacted}`}</span>
        <span className="block text-caption text-fg-secondary">
          {enough ? `${s.replied} of ${s.contacted} replied` : "replied"} · {s.won} won
        </span>
      </>
    ),
  };
}

export function DimensionOutcomes({ dimensions }: { dimensions: Dimension[] }) {
  /* Nothing to read until some contacted company has a measured dimension. */
  if (!dimensions.some((d) => d.bands.some((b) => b.key !== "unknown"))) return null;
  return (
    <Card flush>
      <CardHeader
        title="Results by score dimension"
        description={`Companies first contacted in this period, by where each dimension of their latest score fell. Rates from ${MIN_SEGMENT} companies.`}
      />
      <CardBody>
        <div data-testid="dimension-outcomes">
          <HeatGrid
            caption="Replies by score dimension"
            corner="Dimension"
            columns={BANDS.map((b) => HEAD[b])}
            rows={dimensions.map((d) => ({ key: d.key, label: d.label, cells: BANDS.map((b) => cell(d.bands.find((s) => s.key === b))) }))}
          />
        </div>
      </CardBody>
    </Card>
  );
}
