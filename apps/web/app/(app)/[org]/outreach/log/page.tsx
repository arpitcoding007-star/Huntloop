import { notFound } from "next/navigation";
import { canWrite, currentViewer } from "../../../../../lib/data/membership";
import { getOutreachLog, LIMIT, parseLogFilters } from "../../../../../lib/data/outreach-log";
import { DemoFigures } from "../../DemoFigures";
import { OutreachLogTable } from "./OutreachLogTable";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { Card, PageHeader, StackedColumns } from "@huntloop/ui";
import { OutreachTabs } from "../OutreachTabs";

/**
 * Outreach log — every reach-out on every channel, with what came of it.
 * COMMAND.md §8.1b.
 *
 * For teams who sell over LinkedIn and the phone as much as email: the
 * opportunity page shows one account's history, Performance shows rates, and
 * this is the list in between — who was contacted, how, by whom, and whether
 * they answered. Filters are URL parameters so a manager can send "my
 * LinkedIn reach-outs with no response" as a link.
 */
export default async function OutreachLogPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ org }, query] = await Promise.all([params, searchParams]);
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const filters = parseLogFilters(query);
  const { data, source } = await getOutreachLog(org, filters);
  const replyRate = data.total > 0 ? Math.round((data.counts.replied / data.total) * 100) : null;

  return (
    <div className="hl-page max-w-[1200px]">
      <PageHeader
        title="Outreach log"
        description={<>Every reach-out on every channel, newest first. Emails are recorded as they send; log
            LinkedIn messages and calls from Needs you or the opportunity. A touch counts as replied
            when the account answers afterwards on any channel, and as no response after{" "}
            {data.quietAfterBusinessDays} business days of silence.</>}
      />
      <OutreachTabs org={org} current="log" />

      {source !== "live" && (
        <div className="mt-section">
          <DemoFigures what="Example data has no reach-outs, so the log is empty." />
        </div>
      )}

      {data.total === 0 ? (
        <p className="mt-section text-ui text-fg-secondary" role="status">
          No reach-outs in the last {filters.days} days.
        </p>
      ) : (
        <Card className="mt-section">
          <div className="grid gap-6 @3xl:grid-cols-[13rem_minmax(0,1fr)]">
            <div role="status" className="flex gap-10 @3xl:flex-col @3xl:gap-6">
              <p>
                <span className="block text-metric leading-10 font-medium tracking-[-0.03em] text-fg">{data.total}</span>
                <span className="text-ui text-fg-secondary">reach-outs in the last {filters.days} days</span>
              </p>
              <p>
                <span className="block text-metric leading-10 font-medium tracking-[-0.03em] text-fg">{replyRate}%</span>
                <span className="text-ui text-fg-secondary">
                  got a reply ({data.counts.replied} of {data.total})
                </span>
              </p>
            </div>
            <StackedColumns
              caption={`Reach-outs ${data.byDay.weekly ? "by week" : "by day"}, and what came of them`}
              points={data.byDay.points}
              series={[
                { key: "replied", label: "Replied", tone: "won", values: data.byDay.outcomes.replied },
                { key: "waiting", label: "Waiting", tone: "found", values: data.byDay.outcomes.waiting },
                { key: "none", label: "No response", tone: "rest", values: data.byDay.outcomes["no-response"] },
              ]}
            />
          </div>
        </Card>
      )}
      {data.capped && (
        <p className="mt-1 text-caption text-fg-muted">
          Showing the newest {LIMIT}. Narrow the period, channel or person to reach the rest.
        </p>
      )}

      <OutreachLogTable
        org={org}
        rows={data.rows}
        filters={filters}
        people={data.people}
        canWrite={canWrite(viewer)}
        now={new Date().toISOString()}
      />
    </div>
  );
}

export const metadata = routeMetadata("outreach.log");
