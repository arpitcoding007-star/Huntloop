import Link from "next/link";
import { Card, CardHeader, Freshness } from "@huntloop/ui";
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
}: {
  org: string;
  changes: Changes;
  window: ChangesWindow;
  now: Date;
}) {
  const total = changes.opportunities + changes.triggers + changes.replies;
  const seen = <MarkSeen org={org} at={now.toISOString()} />;
  if (total === 0) return seen;

  const stat = (n: number, one: string, many: string, short: string, href: string) => (
    <Link
      href={href}
      aria-label={`${n} ${n === 1 ? one : many}`}
      className="hl-focusable flex min-w-0 flex-col rounded-md py-2 transition-colors duration-(--hl-duration-fast) hover:bg-hover lg:-mx-3 lg:px-3"
    >
      <span className="hl-tabular text-heading leading-7 font-semibold text-fg max-lg:text-metric-sm max-lg:leading-8">{n}</span>
      <span className="truncate text-caption text-fg-muted">
        <span className="max-lg:hidden">{n === 1 ? one : many}</span>
        <span className="lg:hidden">{short}</span>
      </span>
    </Link>
  );

  return (
    <>
      {seen}
      <Card flush className="mb-section">
        <CardHeader title="What changed" description={`New ${window.label}.`} />
        <div className="grid grid-cols-3 gap-4 px-card pb-2 lg:gap-6">
          {stat(changes.opportunities, "opportunity found", "opportunities found", "found", `/${org}/opportunities`)}
          {stat(changes.triggers, "trigger recorded", "triggers recorded", "triggers", `/${org}/companies`)}
          {stat(changes.replies, "reply received", "replies received", "replies", `/${org}/needs-you`)}
        </div>
        {changes.recent.length > 0 && (
          <ul className="px-card">
            {changes.recent.map((r, i) => (
              /* A row with a company opens it from anywhere on the row. */
              <li
                key={`${r.company}-${i}`}
                className={
                  "relative -mx-3 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 rounded-md px-3 py-2.5" +
                  (r.companyId ? " transition-colors duration-(--hl-duration-fast) hover:bg-hover" : "")
                }
              >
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
                <Freshness date={r.at} now={now} />
                <span className="col-span-2 mt-0.5 text-ui text-fg-secondary">{r.trigger}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
