import { Badge, Card, CardBody, CardHeader } from "@huntloop/ui";
import type { UsageRow } from "../../../../lib/data/usage";
import { usageLevel, usageText } from "../../../../lib/usage-level";

const BADGE = {
  near: { variant: "warning", text: "Close to the limit" },
  at: { variant: "danger", text: "At the limit" },
  unknown: { variant: "neutral", text: "Unknown" },
} as const;

/**
 * Plan and usage (ML-30): every limit the plan sets, with what has been used,
 * so a team sees a limit coming instead of meeting it as a refusal. Monthly
 * counts reset at the start of the month, as the refusal sentence says.
 */
export function UsageCard({ rows, planName }: { rows: UsageRow[]; planName: string | null }) {
  const warned = rows.filter((r) => ["near", "at"].includes(usageLevel(r.used, r.limit, r.readable)));
  return (
    <Card id="usage">
      <CardHeader
        title="Plan and usage"
        description={
          (planName ? `${planName} plan. ` : "") +
          "Monthly counts start again on the 1st. To change the plan, contact support."
        }
      />
      <CardBody className="space-y-3">
        {warned.length > 0 && (
          <p className="text-ui text-fg-secondary">
            {warned.length === 1 ? "One limit is" : `${warned.length} limits are`} at or past four fifths of the plan. When a
            limit is reached, that action is refused until the count resets or the plan changes.
          </p>
        )}
        <dl className="grid gap-3 @2xl:grid-cols-2">
          {rows.map((r) => {
            const level = usageLevel(r.used, r.limit, r.readable);
            const badge = level === "near" || level === "at" || level === "unknown" ? BADGE[level] : null;
            const share = r.readable && r.limit && r.used !== null ? Math.min(1, r.used / r.limit) : null;
            return (
              <div key={r.metric} data-boxed className="flex flex-col rounded-md bg-well px-4 py-4">
                <dt className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-ui text-fg-secondary">
                  <span>{r.label}</span>
                  {badge && (
                    <Badge variant={badge.variant} className="shrink-0 whitespace-nowrap">
                      {badge.text}
                    </Badge>
                  )}
                </dt>
                <dd className="mt-1 text-fg-secondary">
                  {r.readable && r.used !== null ? (
                    <>
                      <span className="text-metric-sm leading-8 font-medium tracking-[-0.02em] text-fg">{r.used.toLocaleString("en-US")}</span>{" "}
                      <span className="text-ui">{usageText(r.used, r.limit, r.readable).replace(/^[\d,.]+ ?/, "")}</span>
                    </>
                  ) : (
                    <span className="text-ui">{usageText(r.used, r.limit, r.readable)}</span>
                  )}
                  {r.readable && r.period ? <span className="text-ui"> {r.period}</span> : null}
                  {share !== null && (
                    <span aria-hidden className="mt-3 block h-2 overflow-hidden rounded-full bg-surface-active">
                      <span
                        className={`block h-full rounded-full ${level === "at" ? "bg-danger" : level === "near" ? "bg-warning" : "bg-brand-vivid"}`}
                        style={{ width: `${Math.max(1, Math.round(share * 100))}%` }}
                      />
                    </span>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      </CardBody>
    </Card>
  );
}
