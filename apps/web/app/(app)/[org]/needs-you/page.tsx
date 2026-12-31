import { notFound } from "next/navigation";
import { listDrafts, listThreads } from "../../../../lib/data/inbox";
import { canSpend, canWrite, currentViewer } from "../../../../lib/data/membership";
import { defaultOwnership, getNeedsYou } from "../../../../lib/data/needs-you";
import { getOnboardingState } from "../../../../lib/data/onboarding";
import { personalize } from "../../../../lib/data/personalization";
import { listMembers } from "../../../../lib/data/team";
import { rowsFromQueue } from "../../../../lib/inbox/rows";
import type { OwnershipFilter } from "../../../../lib/needs-you/rank";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { PageCommands } from "../../../../lib/page-commands";
import { WorkSplit } from "../_work/WorkSplit";
import { ClearSnoozesButton } from "./ClearSnoozesButton";

/**
 * Needs you: the whole queue, most urgent first, each opened beside the list
 * and dealt with there. Whose work it shows is a link, not a toggle in
 * state, so a manager can send a colleague "/needs-you?filter=unassigned".
 */
const FILTERS: { value: OwnershipFilter; label: string }[] = [
  { value: "mine", label: "Mine" },
  { value: "unassigned", label: "Unassigned" },
  { value: "everyone", label: "Everyone" },
];

export default async function NeedsYouPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ filter?: string }> }) {
  const [{ org }, { filter: requested }] = await Promise.all([params, searchParams]);
  const [viewer, onboarding] = await Promise.all([currentViewer(org), getOnboardingState(org)]);
  if (!viewer) notFound();
  const filter = FILTERS.find((f) => f.value === requested)?.value ?? defaultOwnership(personalize(onboarding?.role ?? null, onboarding?.goals ?? [], org).defaultFilter);

  const [{ data }, { data: drafts }, { data: threads }, { data: members }] = await Promise.all([getNeedsYou(org, filter), listDrafts(org), listThreads(org), listMembers(org)]);
  const now = new Date();

  return (
    <>
      <PageCommands
        commands={FILTERS.map((f) => ({ label: f.value === "mine" ? "Show my work" : f.value === "unassigned" ? "Show unassigned work" : "Show everyone's work", href: `/${org}/needs-you?filter=${f.value}` }))}
      />
      <WorkSplit
        org={org}
        title="Needs you"
        subtitle={filter === "everyone" ? "Most urgent first" : filter === "mine" ? "Yours, most urgent first" : "Nobody’s yet, most urgent first"}
        rows={rowsFromQueue(data.items, drafts, threads, now)}
        filters={[
          { value: "all", label: "All", kinds: null },
          { value: "replies", label: "Replies", kinds: ["reply"] },
          { value: "drafts", label: "Drafts", kinds: ["draft"] },
        ]}
        places={[
          ...FILTERS.map((f) => ({ label: f.label, icon: f.value === filter ? ("check" as const) : undefined, href: `/${org}/needs-you?filter=${f.value}` })),
          { label: "Inbox", icon: "inbox", href: `/${org}/inbox`, separated: true },
          { label: "Drafts & campaigns", icon: "send", href: `/${org}/outreach` },
          { label: "Outreach log", icon: "log", href: `/${org}/outreach/log` },
        ]}
        members={members.map((m) => ({ userId: m.userId, label: m.isYou ? "You" : (m.name ?? m.email ?? "A teammate") }))}
        canWrite={canWrite(viewer)}
        canAsk={canSpend(viewer)}
        now={now.toISOString()}
        notice={
          data.snoozedCount > 0 ? (
            <>
              {data.snoozedCount} set aside for later. <ClearSnoozesButton org={org} />
            </>
          ) : undefined
        }
        empty={{
          title: "You’re caught up.",
          text: filter === "mine" ? "Nothing on the accounts you own is waiting. Everyone shows the rest of the workspace." : "New replies and drafts will appear here.",
        }}
      />
    </>
  );
}

export const metadata = routeMetadata("needs-you");
