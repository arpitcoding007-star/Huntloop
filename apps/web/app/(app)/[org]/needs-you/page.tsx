import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, PageHeader, SegmentedNav } from "@huntloop/ui";
import { CheckCircle2 } from "lucide-react";
import { canWrite, currentViewer } from "../../../../lib/data/membership";
import { defaultOwnership, getNeedsYou, getReachOutProgress } from "../../../../lib/data/needs-you";
import { getOnboardingState } from "../../../../lib/data/onboarding";
import { personalize } from "../../../../lib/data/personalization";
import type { OwnershipFilter } from "../../../../lib/needs-you/rank";
import { DemoFigures } from "../DemoFigures";
import { NeedsYouList } from "./NeedsYouList";
import { ClearSnoozesButton } from "./ClearSnoozesButton";
import { ReachOutGoal } from "./ReachOutGoal";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { PageCommands } from "../../../../lib/page-commands";
import { LoopArt } from "../../../_components/loop/LoopArt";

/**
 * "Needs you" — the whole queue. COMMAND.md §16.3-B.
 *
 * The dashboard rail shows the top five; this is where the rest live, grouped
 * by the kind of work so a person can clear conversations before follow-ups
 * before workspace housekeeping. The filter is a link, not a toggle in state,
 * so a manager can send a colleague "/needs-you?filter=unassigned".
 */

const FILTERS: { value: OwnershipFilter; label: string }[] = [
  { value: "mine", label: "Mine" },
  { value: "unassigned", label: "Unassigned" },
  { value: "everyone", label: "Everyone" },
];

export default async function NeedsYouPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: Promise<{ filter?: string }>;
}) {
  const { org } = await params;
  const { filter: requested } = await searchParams;

  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const onboarding = await getOnboardingState(org);
  const fallback = defaultOwnership(
    personalize(onboarding?.role ?? null, onboarding?.goals ?? [], org).defaultFilter,
  );
  const filter: OwnershipFilter = FILTERS.some((f) => f.value === requested)
    ? (requested as OwnershipFilter)
    : fallback;

  const [{ data, source }, { data: progress }] = await Promise.all([
    getNeedsYou(org, filter),
    getReachOutProgress(org),
  ]);
  /* Goals are a workspace setting (Performance → Your pace), set by owners and admins. */
  const canSetGoals = viewer.kind === "member" && (viewer.role === "owner" || viewer.role === "admin");

  return (
    <div className="hl-page max-w-[1200px]">
      <PageHeader
        title="Needs you"
        description={<>What deserves a person next, ranked by how urgent and how valuable it is. Every item
            says why it is here. Accounts a sequence is already following up are left to the
            sequence; anything gone quiet after {data.quietAfterBusinessDays} business days without
            a reply shows up here.</>}
        actions={
          <>
            <SegmentedNav
              label="Whose work"
              linkComponent={Link}
              items={FILTERS.map((f) => ({
                href: `/${org}/needs-you?filter=${f.value}`,
                label: f.label,
                current: filter === f.value,
              }))}
            />
          </>
        }
      />
      <PageCommands
        commands={[
          { label: "Show my work", href: `/${org}/needs-you?filter=mine` },
          { label: "Show unassigned work", href: `/${org}/needs-you?filter=unassigned` },
          { label: "Show everyone's work", href: `/${org}/needs-you?filter=everyone` },
        ]}
      />

      {source !== "live" && (
        <div className="mt-section">
          <DemoFigures what="This queue is built from example opportunities, not your workspace." />
        </div>
      )}

      <div className="mt-section">
        <ReachOutGoal org={org} progress={progress} canSetGoals={canSetGoals} />
      </div>

      <div className="mt-section">
        {data.items.length === 0 ? (
          <Card>
            <CardBody>
              <EmptyState
                art={<LoopArt />}
                icon={CheckCircle2}
                title="Nothing needs you right now"
                description={
                  filter === "mine"
                    ? "Nothing on the accounts you own is waiting on you. Switch to Everyone to see the rest of the workspace."
                    : "No replies are waiting, nothing is due, and nothing has gone quiet. New items appear here as they happen."
                }
              />
            </CardBody>
          </Card>
        ) : (
          <NeedsYouList org={org} items={data.items} canWrite={canWrite(viewer)} grouped />
        )}
      </div>

      {data.snoozedCount > 0 && (
        <div className="mt-section flex flex-wrap items-center gap-3 text-ui text-fg-muted">
          <span>
            {data.snoozedCount} {data.snoozedCount === 1 ? "item is" : "items are"} snoozed and will
            come back on their own.
          </span>
          <ClearSnoozesButton org={org} />
        </div>
      )}
    </div>
  );
}

export const metadata = routeMetadata("needs-you");
