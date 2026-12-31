import Link from "next/link";
import { notFound } from "next/navigation";
import { Group } from "@huntloop/ui";
import { canAdmin, currentViewer } from "../../../../../lib/data/membership";
import { getOrganization } from "../../../../../lib/data/organization";
import { listPlans } from "../../../../../lib/data/plans";
import { getSpend } from "../../../../../lib/data/spend";
import { listUsage } from "../../../../../lib/data/usage";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { usageLevel, usageText } from "../../../../../lib/usage-level";
import { DemoFigures } from "../../DemoFigures";

/**
 * Usage and spend: what is left of the plan and what the AI cost. The same
 * `listUsage` counters enforcement reads, so a limit shown here is the limit
 * that stops an action. The activity log and every AI run stay their own
 * pages; this leads to them.
 */
const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export default async function UsagePage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data: organization }, { data: usage, source }, { data: plans }, { data: spend }] = await Promise.all([
    getOrganization(org),
    listUsage(org),
    listPlans(),
    getSpend(viewer.kind === "member" ? viewer.orgId : org, 30),
  ]);
  const planName = plans.find((p) => p.id === organization?.planId)?.name ?? null;
  /* The one people run into leads; the rest are rows. */
  const lead = usage.find((r) => r.metric.startsWith("opportunit") && r.limit && r.readable && r.used !== null) ?? null;
  const left = lead ? Math.max(0, lead.limit! - lead.used!) : 0;
  const features = [...spend.byFeature].sort((a, b) => b.cents - a.cents);
  const days = spend.trend.cents.map((c) => c ?? 0);
  const most = Math.max(1, ...days);

  return (
    <>
      {source !== "live" && <DemoFigures what="These limits are an example plan, not your workspace's usage." />}

      <div className="c-g2">
        {lead && (
          <section aria-labelledby="left" className="c-card flex flex-col items-center gap-3.5 text-center">
            <span aria-hidden className="c-ring" style={{ width: 150, height: 150 }}>
              <svg viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="15.915" strokeWidth="3.2" />
                <circle cx="18" cy="18" r="15.915" strokeWidth="3.2" strokeDasharray={`${Math.round((lead.used! / lead.limit!) * 100)} 100`} strokeOpacity={lead.used ? 1 : 0} transform="rotate(-90 18 18)" />
              </svg>
              <b style={{ fontSize: 34 }}>{left.toLocaleString("en-US")}</b>
            </span>
            <div>
              <h2 id="left" className="c-hd">
                <span className="sr-only">{left.toLocaleString("en-US")} </span>opportunities left
              </h2>
              <p className="c-sm c-sec">
                {lead.used!.toLocaleString("en-US")} of {lead.limit!.toLocaleString("en-US")} used{planName ? `, ${planName} plan` : ""}
              </p>
            </div>
          </section>
        )}
        <section aria-labelledby="spent" className="c-card flex flex-col gap-1.5">
          <h2 id="spent" className="c-hd">
            Spent on AI
          </h2>
          <p className="c-big">{dollars(spend.totalCents)}</p>
          <p className="c-body c-sec">{spend.truncated ? "At least this, in the last 30 days" : "Last 30 days"}</p>
          <div role="img" aria-label={`AI spend by day for the last 30 days, at most ${dollars(most)} in a day`} className="mt-auto flex h-[76px] items-end gap-1 pt-2">
            {days.map((c, i) => (
              <i key={i} data-thin="" className="c-mark flex-1" style={{ height: `${Math.max(3, (c / most) * 100)}%`, background: c > 0 ? "var(--hl-brand-vivid)" : "var(--hl-btn-neutral)" }} />
            ))}
          </div>
        </section>
      </div>

      {features.length > 0 && (
        <Group title="What it was spent on">
          <div className="px-5 pt-3.5 pb-[18px]">
            {features.map((f) => (
              <div key={f.feature} className="flex flex-col gap-[7px] py-2">
                <p className="c-body flex">
                  <span>{f.feature}</span>
                  <span className="hl-tabular ml-auto font-semibold">{dollars(f.cents)}</span>
                </p>
                <span aria-hidden className="c-bar">
                  <i style={{ width: `${(f.cents / Math.max(1, features[0]!.cents)) * 100}%` }} />
                </span>
              </div>
            ))}
          </div>
          <Link href={`/${org}/analytics`} className="c-li hl-focusable text-brand-text">
            See every AI run
          </Link>
        </Group>
      )}

      <Group id="usage" title={planName ? `What the ${planName} plan includes` : "What your plan includes"} note="Monthly counts start again on the 1st. When one is reached, that action waits until then or a change of plan. To change the plan, contact support.">
        <dl>
          {usage.map((r) => {
            const level = usageLevel(r.used, r.limit, r.readable);
            const share = r.readable && r.limit && r.used !== null ? Math.min(1, r.used / r.limit) : null;
            return (
              <div key={r.metric} className="c-body grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-[7px] px-5 py-3">
                <dt>{r.label}</dt>
                <dd className="hl-tabular text-right font-semibold">
                  {usageText(r.used, r.limit, r.readable)}
                  {r.readable && r.period ? <span className="c-sec font-normal"> {r.period}</span> : null}
                </dd>
                {share !== null && (
                  <dd className="col-span-2 flex items-center gap-3">
                    <span aria-hidden className="c-bar flex-1">
                      <i style={{ width: `${share * 100}%`, background: level === "at" ? "var(--hl-dot-hot)" : level === "near" ? "var(--hl-dot-warm)" : undefined }} />
                    </span>
                    {(level === "near" || level === "at") && (
                      <span className="c-sm c-st">
                        <i aria-hidden className={`c-dot ${level === "at" ? "bg-dot-hot" : "bg-dot-warm"}`} />
                        {level === "at" ? "At the limit" : "Close to the limit"}
                      </span>
                    )}
                  </dd>
                )}
              </div>
            );
          })}
        </dl>
      </Group>

      <Group title="Who changed what" note={canAdmin(viewer) ? "Every change to people, campaigns, mailboxes and settings." : "Only owners and admins can open it."}>
        {canAdmin(viewer) ? (
          <Link href={`/${org}/settings/activity`} className="c-li hl-focusable text-brand-text">
            Open the activity log
          </Link>
        ) : (
          <p className="c-li c-sec">Ask an owner or admin if you need to know who changed something.</p>
        )}
      </Group>
    </>
  );
}

export const metadata = routeMetadata("settings.usage");
