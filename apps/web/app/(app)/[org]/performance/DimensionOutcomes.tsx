import { Card, CardBody, CardHeader } from "@huntloop/ui";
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

function cell(s: Segment | undefined) {
  if (!s) return <span className="text-fg-muted">–</span>;
  const rate = s.contacted >= MIN_SEGMENT && s.replyRate !== null ? `${Math.round(s.replyRate * 100)}% · ` : "";
  return (
    <span className="hl-tabular">
      <span className="text-fg">{rate}{s.replied} of {s.contacted}</span>
      <span className="text-fg-muted"> replied · {s.won} won</span>
    </span>
  );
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
        <div className="overflow-x-auto" data-testid="dimension-outcomes">
          <table className="w-full min-w-[640px] table-fixed text-left text-caption">
            <thead>
              <tr className="text-fg-muted">
                <th scope="col" className="w-44 py-2 pr-3 font-medium">Dimension</th>
                {BANDS.map((b) => (
                  <th key={b} scope="col" className="py-2 pr-3 font-medium">{HEAD[b]}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {dimensions.map((d) => (
                <tr key={d.key} data-dimension={d.key}>
                  <th scope="row" className="py-2 pr-3 font-medium text-fg">{d.label}</th>
                  {BANDS.map((b) => (
                    <td key={b} className="py-2 pr-3">{cell(d.bands.find((s) => s.key === b))}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardBody>
    </Card>
  );
}
