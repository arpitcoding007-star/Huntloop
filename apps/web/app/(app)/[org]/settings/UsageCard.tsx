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
          <p className="text-[13px] text-fg-secondary">
            {warned.length === 1 ? "One limit is" : `${warned.length} limits are`} at or past four fifths of the plan. When a
            limit is reached, that action is refused until the count resets or the plan changes.
          </p>
        )}
        <dl className="divide-y divide-line-subtle rounded-[8px] border border-line">
          {rows.map((r) => {
            const level = usageLevel(r.used, r.limit, r.readable);
            const badge = level === "near" || level === "at" || level === "unknown" ? BADGE[level] : null;
            const share = r.readable && r.limit && r.used !== null ? Math.min(1, r.used / r.limit) : null;
            return (
              /* Two lines on a phone, one from `sm`: the label with its badge,
                 then the bar and the count. The count never wraps, and the
                 bar takes whatever width is left, so "845 of 1,000 this
                 month" cannot break across lines or push the badge sideways. */
              <div key={r.metric} className="flex flex-col gap-1.5 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-4">
                <dt className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-fg">
                  <span>{r.label}</span>
                  {badge && (
                    <Badge variant={badge.variant} className="shrink-0 whitespace-nowrap">
                      {badge.text}
                    </Badge>
                  )}
                </dt>
                <dd className="flex items-center gap-3 text-[13px] tabular-nums text-fg-secondary">
                  {share !== null && (
                    <span aria-hidden className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-hover sm:w-24 sm:flex-none">
                      <span
                        className={`block h-full rounded-full ${level === "at" ? "bg-danger" : level === "near" ? "bg-warning" : "bg-brand"}`}
                        style={{ width: `${Math.round(share * 100)}%` }}
                      />
                    </span>
                  )}
                  <span className="min-w-[8.75rem] shrink-0 whitespace-nowrap text-right">
                    {usageText(r.used, r.limit, r.readable)}
                    {r.readable && r.period ? ` ${r.period}` : ""}
                  </span>
                </dd>
              </div>
            );
          })}
        </dl>
      </CardBody>
    </Card>
  );
}
