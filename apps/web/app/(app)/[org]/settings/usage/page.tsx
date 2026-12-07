import Link from "next/link";
import { notFound } from "next/navigation";
import { canAdmin, currentViewer } from "../../../../../lib/data/membership";
import { getOrganization } from "../../../../../lib/data/organization";
import { listUsage } from "../../../../../lib/data/usage";
import { listPlans } from "../../../../../lib/data/plans";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { DemoFigures } from "../../DemoFigures";
import { UsageCard } from "../UsageCard";

/**
 * Usage & activity (redesign, screens 53 and 57): the page the top bar's
 * usage chip opens. The same `listUsage` counters enforcement reads, so a
 * limit shown here is the limit that stops an action. The activity log stays
 * its own page (admins only); this links to it rather than copying it.
 */
export default async function UsagePage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data: organization }, { data: usage, source }, { data: plans }] = await Promise.all([
    getOrganization(org),
    listUsage(org),
    listPlans(),
  ]);
  const planName = plans.find((p) => p.id === organization?.planId)?.name ?? null;

  return (
    <div className="space-y-stack">
      {source !== "live" && <DemoFigures what="These limits are an example plan, not your workspace's usage." />}
      <UsageCard rows={usage} planName={planName} />
      <section className="rounded-lg border border-line-subtle bg-surface p-4">
        <h2 className="text-ui font-semibold text-fg">Who changed what</h2>
        {canAdmin(viewer) ? (
          <p className="mt-1 text-ui text-fg-secondary">
            Every change to members, campaigns, mailboxes and settings is recorded.{" "}
            <Link href={`/${org}/settings/activity`} className="hl-focusable rounded-sm text-brand-text underline underline-offset-2">
              Open the activity log
            </Link>
          </p>
        ) : (
          <p className="mt-1 text-ui text-fg-secondary">
            The activity log is open to owners and admins. Ask one of them if you need to know who changed something.
          </p>
        )}
      </section>
    </div>
  );
}

export const metadata = routeMetadata("settings.usage");
