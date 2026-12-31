import Link from "next/link";
import type { Changes } from "../../../../lib/data/changes";
import type { ChangesWindow } from "../../../../lib/changes-window";
import type { ReachOutProgress } from "../../../../lib/data/needs-you";
import { sinceFor } from "../../../../lib/needs-you/headline";

/**
 * Your pace: how many people you have reached this week and how many meetings
 * you have had this month, against the workspace's goals, as two loops round a target (Huntloop's own mark).
 * No goal, no loop to close: the figures stand alone, with the way to set one.
 */
export function PaceCard({ org, progress, canSetGoals }: { org: string; progress: ReachOutProgress; canSetGoals: boolean }) {
  const { week, weeklyGoal, meetings, meetingsGoal } = progress;
  const share = (n: number, goal: number | null) => (goal ? Math.min(100, (n / goal) * 100) : 0);
  const of = (n: number, goal: number | null) => (goal ? `${n} of ${goal}` : String(n));
  /* A sliver for nothing: a round cap at zero is a dot, which says "started
     here" and is what the drawing's empty loop shows. */
  const arc = (r: number, stroke: string, pct: number) => {
    const c = 2 * Math.PI * r;
    return <circle cx="18" cy="18" r={r} fill="none" stroke={stroke} strokeWidth="3.6" strokeLinecap="round" strokeDasharray={`${Math.max(0.01, (pct / 100) * c)} ${c}`} transform="rotate(-90 18 18)" />;
  };
  return (
    <section aria-label="Your pace" className="c-card flex flex-col items-center justify-between gap-[18px]">
      <h2 className="c-hd self-start">Your pace</h2>
      <svg viewBox="0 0 36 36" role="img" aria-label={`Reached out to ${of(week, weeklyGoal)} this week. ${of(meetings, meetingsGoal)} meetings this month.`} className="size-[168px]">
        <circle cx="18" cy="18" r="15.915" fill="none" stroke="var(--hl-btn-neutral-hover)" strokeWidth="3.6" />
        {arc(15.915, "var(--hl-brand-vivid)", share(week, weeklyGoal))}
        <circle cx="18" cy="18" r="11" fill="none" stroke="var(--hl-btn-neutral-hover)" strokeWidth="3.6" />
        {arc(11, "var(--hl-dot-watch)", share(meetings, meetingsGoal))}
        <circle cx="18" cy="18" r="2.6" fill="var(--hl-brand-vivid)" />
      </svg>
      <dl className="flex w-full flex-col gap-2 text-body leading-[1.42]">
        <div className="flex items-center gap-3">
          <dt className="c-st">
            <i aria-hidden className="c-dot bg-brand-vivid" />
            Reached out this week
          </dt>
          <dd className="hl-tabular ml-auto font-semibold">{of(week, weeklyGoal)}</dd>
        </div>
        <div className="flex items-center gap-3">
          <dt className="c-st">
            <i aria-hidden className="c-dot bg-dot-watch" />
            Meetings this month
          </dt>
          <dd className="hl-tabular ml-auto font-semibold">{of(meetings, meetingsGoal)}</dd>
        </div>
        {!weeklyGoal && canSetGoals && (
          <div>
            <Link href={`/${org}/performance#goals`} className="hl-focusable rounded-sm text-ui font-semibold text-brand-text hover:underline">
              Set a goal
            </Link>
          </div>
        )}
      </dl>
    </section>
  );
}

/**
 * What changed: three figures and their last fortnight, this week in blue and
 * the week before in grey. A measure with more rows than were read shows its
 * count alone rather than part of a picture.
 */
export function ChangedTiles({ org, changes, window }: { org: string; changes: Changes; window: ChangesWindow }) {
  const tile = (title: string, unit: string, href: string, trend: number[] | null, count: number) => {
    const days = trend && trend.length >= 14 ? trend.slice(-14) : null;
    const value = days ? days.slice(7).reduce((a, b) => a + b, 0) : count;
    const top = Math.max(1, ...(days ?? []));
    const before = days ? days.slice(0, 7).reduce((a, b) => a + b, 0) : null;
    return (
      <Link key={title} href={href} aria-label={`${value} ${unit}${days ? ` in the last 7 days, ${before} in the 7 before` : ` ${window.label}`}`} className="c-card hl-focusable flex flex-col gap-1.5 hover:bg-surface-hover">
        <span className="text-body font-semibold text-brand-text">{title}</span>
        <span className="flex w-full items-end gap-4">
          <span>
            <span className="c-big block">{value}</span>
            <span className="c-sm c-sec">{unit}</span>
          </span>
          {days && (
            <span aria-hidden className="ml-auto flex h-16 w-[46%] items-end gap-1">
              {days.map((n, i) => (
                <i key={i} data-thin="" className={`c-mark flex-1 ${i < 7 ? "bg-(--hl-chart-prev)" : "bg-brand-vivid"}`} style={{ height: `${Math.max(5, (n / top) * 100)}%` }} />
              ))}
            </span>
          )}
        </span>
      </Link>
    );
  };
  const drawn = Object.values(changes.trend).some(Boolean);
  return (
    <section aria-label="What changed">
      <div className="mt-9 mb-3.5 flex flex-wrap items-center gap-x-3">
        <h2 className="c-t3">What changed</h2>
        <span className="c-sm c-sec ml-auto max-md:ml-0">{drawn ? "Last 7 days, with the 7 before in grey" : `New ${window.label}`}</span>
      </div>
      <div className="c-g3">
        {tile("Companies", "found", `/${org}/opportunities`, changes.trend.opportunities, changes.opportunities)}
        {tile("Signals", "recorded", `/${org}/companies`, changes.trend.triggers, changes.triggers)}
        {tile("Replies", "received", `/${org}/needs-you`, changes.trend.replies, changes.replies)}
      </div>
    </section>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

/** The newest signals, and what each mailbox can still send today. */
export function SignalsAndSending({ org, changes, capacity, now }: { org: string; changes: Changes; capacity: { label: string; used: number; limit: number }[]; now: Date }) {
  const recent = changes.recent.slice(0, 3);
  if (recent.length === 0 && capacity.length === 0) return null;
  return (
    <div className={recent.length && capacity.length ? "c-g2 mt-9" : "mt-9"}>
      {recent.length > 0 && (
        <section aria-label="New signals">
          <h2 className="c-t3 mb-3.5">New signals</h2>
          <ul className="c-list">
            {recent.map((r, i) => {
              const body = (
                <>
                  <span aria-hidden className="c-mk">
                    {initials(r.company)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{r.company}</span>
                    <span className="c-sm c-sec block truncate">{r.trigger}</span>
                  </span>
                  <span className="c-sm c-sec shrink-0">{sinceFor(r.at, now)}</span>
                </>
              );
              return (
                <li key={`${r.company}-${i}`}>
                  {r.companyId ? (
                    <Link href={`/${org}/companies/${r.companyId}`} className="c-li hl-focusable">
                      {body}
                    </Link>
                  ) : (
                    <span className="c-li">{body}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {capacity.length > 0 && (
        <section aria-label="Sending today">
          <h2 className="c-t3 mb-3.5">Sending today</h2>
          <ul className="c-list">
            {capacity.map((m) => {
              const full = m.used >= m.limit;
              return (
                <li key={m.label} className="c-li">
                  <span className="flex min-w-0 flex-1 flex-col gap-2">
                    <span className="flex items-center gap-3">
                      <span className="truncate">{m.label}</span>
                      <span className={`c-sm hl-tabular ml-auto shrink-0 ${full ? "font-semibold text-warning-text" : "c-sec"}`}>{full ? "Full until tomorrow" : `${m.limit - m.used} left`}</span>
                    </span>
                    <span role="meter" aria-label={`Sent today from ${m.label}`} aria-valuemin={0} aria-valuemax={m.limit} aria-valuenow={Math.min(m.used, m.limit)} aria-valuetext={`${m.used} of ${m.limit}`} className="c-bar">
                      <i style={{ width: `${m.limit > 0 ? Math.min(100, (m.used / m.limit) * 100) : 0}%`, background: full ? "var(--hl-dot-warm)" : undefined }} />
                    </span>
                  </span>
                </li>
              );
            })}
            <li>
              <Link href={`/${org}/settings/mailboxes`} className="c-li hl-focusable text-brand-text">
                Mailboxes and limits
              </Link>
            </li>
          </ul>
        </section>
      )}
    </div>
  );
}
