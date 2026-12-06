import { Card, CardBody, CardHeader, Note } from "@huntloop/ui";
import type { IcpOutcomesView } from "../../../../../lib/data/icp-outcomes";

/**
 * How closed deals went, by criterion of the active profile (ML-20). Counts,
 * and a win rate from ten closed deals; the last row is the deals that
 * matched no criterion, where a profile is most likely to be wrong.
 */
export function CriterionOutcomes({ view }: { view: IcpOutcomesView }) {
  return (
    <Card flush>
      <CardHeader
        title="How closed deals went, by criterion"
        description={`${view.closed} won or lost deals found for ${view.icpName} or added without a profile. Industries and regions match by name, size by employee count; free-text segments are not compared. Win rates from 10 deals.`}
      />
      <CardBody>
        {view.offProfile && (
          <div className="mb-4">
            <Note tone="quiet">{view.offProfile}</Note>
          </div>
        )}
        <div className="overflow-x-auto" data-testid="criterion-outcomes">
          <table className="w-full min-w-[480px] text-left text-caption">
            <thead>
              <tr className="text-fg-muted">
                <th scope="col" className="py-2 pr-3 font-medium">Criterion</th>
                <th scope="col" className="py-2 pr-3 font-medium">Won</th>
                <th scope="col" className="py-2 pr-3 font-medium">Lost</th>
                <th scope="col" className="py-2 pr-3 font-medium">Win rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {view.rows.map((r) => (
                <tr key={`${r.criterion}-${r.value}`}>
                  <th scope="row" className="py-2 pr-3 font-normal">
                    <span className="text-fg-muted">{r.criterion} · </span>
                    <span className="text-fg">{r.value}</span>
                  </th>
                  <td className="hl-tabular py-2 pr-3 text-fg">{r.won}</td>
                  <td className="hl-tabular py-2 pr-3 text-fg">{r.lost}</td>
                  <td className="hl-tabular py-2 pr-3 text-fg-muted">{r.winRate === null ? "–" : `${Math.round(r.winRate * 100)}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardBody>
    </Card>
  );
}
