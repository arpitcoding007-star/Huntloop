import Link from "next/link";
import { Card, CardHeader, CompanyMark, Freshness, Sparkline, type ChartTone } from "@huntloop/ui";
import type { Changes } from "../../../../lib/data/changes";
import type { ChangesWindow } from "../../../../lib/changes-window";
import { MarkSeen } from "./MarkSeen";

/**
 * "What changed" (debt #13): signals land on a timer, and until now nothing
 * told a returning person what had arrived while they were away.
 *
 * Renders nothing when nothing changed, apart from recording the visit: a
 * card that says "nothing new" every morning is a card people learn to skip.
 *
 * Phone (design/mobile/AUDIT.md A9): the three figures and the feed share the
 * card's one left edge, the labels fit one line ("found", "triggers",
 * "replies"), and each feed row puts the company and its time on line one and
 * the event under it.
 */
export function ChangesCard({
  org,
  changes,
  window,
  now,
  recentLimit,
  className = "mb-section",
}: {
  org: string;
  changes: Changes;
  window: ChangesWindow;
  now: Date;
  /** Fewer rows where the card sits beside the queue. */
  recentLimit?: number;
  className?: string;
}) {
  const total = changes.opportunities + changes.triggers + changes.replies;
  const seen = <MarkSeen org={org} at={now.toISOString()} />;
  if (total === 0) return seen;

  /* Each figure with its own last fortnight beside it, in the colour that
     measure has on every chart. */
  const stat = (n: number, one: string, many: string, short: string, href: string, line: number[] | null, tone: ChartTone) => (
    <Link
      href={href}
      aria-label={`${n} ${n === 1 ? one : many}`}
      className="hl-focusable -mx-3 flex min-w-0 flex-col rounded-md px-3 py-2 transition-colors duration-(--hl-duration-fast) hover:bg-hover"
    >
      <span className="flex items-end justify-between gap-3">
        <span className="text-metric-sm leading-8 font-medium tracking-[-0.02em] text-fg">{n}</span>
        {line && <Sparkline values={line} tone={tone} className="mb-1.5 h-6 max-w-24 flex-1 @max-2xl:hidden" />}
      </span>
      <span className="truncate text-caption text-fg-secondary">
        <span className="max-lg:hidden">{n === 1 ? one : many}</span>
        <span className="lg:hidden">{short}</span>
      </span>
    </Link>
  );
  const recent = changes.recent.slice(0, recentLimit);

  return (
    <>
      {seen}
      <Card flush className={className}>
        <CardHeader
          title="What changed"
          description={
            <>
              New {window.label}.
              {Object.values(changes.trend).some(Boolean) && <span className="@max-2xl:hidden"> Each line is the last 14 days.</span>}
            </>
          }
        />
        <div className="grid grid-cols-3 gap-6 px-card pt-2 pb-2">
          {stat(changes.opportunities, "opportunity found", "opportunities found", "found", `/${org}/opportunities`, changes.trend.opportunities, "found")}
          {stat(changes.triggers, "trigger recorded", "triggers recorded", "triggers", `/${org}/companies`, changes.trend.triggers, "meetings")}
          {stat(changes.replies, "reply received", "replies received", "replies", `/${org}/needs-you`, changes.trend.replies, "replied")}
        </div>
        {recent.length > 0 && (
          <ul className="px-card pb-3">
            {recent.map((r, i) => (
              <li
                key={`${r.company}-${i}`}
                className={
                  "relative -mx-3 flex items-center gap-x-3 rounded-md px-3 py-2" +
                  (r.companyId ? " transition-colors duration-(--hl-duration-fast) hover:bg-hover" : "")
                }
              >
                <CompanyMark name={r.company} size="sm" />
                <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
                  {r.companyId ? (
                    <Link
                      href={`/${org}/companies/${r.companyId}`}
                      className="hl-focusable truncate rounded-sm text-ui font-semibold text-fg after:absolute after:inset-0 after:rounded-md after:content-['']"
                    >
                      {r.company}
                    </Link>
                  ) : (
                    <span className="truncate text-ui font-semibold text-fg">{r.company}</span>
                  )}
                  <span className="text-ui text-fg-secondary">{r.trigger}</span>
                </span>
                <Freshness date={r.at} now={now} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
