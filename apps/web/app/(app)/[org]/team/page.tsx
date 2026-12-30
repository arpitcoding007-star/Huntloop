import { notFound } from "next/navigation";
import { canAdmin, currentViewer } from "../../../../lib/data/membership";
import { listInvitations, listMembers } from "../../../../lib/data/team";
import { listPendingJoinRequests } from "../../../../lib/data/directory";
import { getOrganization } from "../../../../lib/data/organization";
import { DemoFigures } from "../DemoFigures";
import { MemberList } from "./MemberList";
import { JoinRequests } from "./JoinRequests";
import { isEmailConfigured } from "@huntloop/jobs";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { PageHeader } from "@huntloop/ui";

/**
 * Members — master context §38.
 *
 * `canAdmin` rather than `canWrite`: `0001` guards `memberships` with
 * `has_org_role(org_id, 'admin')`, so a member offered a role dropdown here
 * would be refused by Postgres and by nothing before it. See the note in
 * `lib/data/org.ts` on why `mutate` grew a `minRole`.
 */
export default async function TeamPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;

  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data: members, source }, { data: invitations }, { data: workspace }] = await Promise.all([
    listMembers(org),
    listInvitations(org),
    getOrganization(org),
  ]);

  /* Admins only, enforced by RLS rather than by this line: a member's select
     on `join_requests` finds nothing, so the panel renders itself away. The
     check here is what stops the query running at all for the common case. */
  const joinRequests = canAdmin(viewer) ? await listPendingJoinRequests(org) : [];

  return (
    <div className="hl-page max-w-[880px]">
      <PageHeader
        title="Team"
        description={<>Who is in {workspace?.name ?? "this workspace"}, and what each of them can do.</>}
      />

      {source !== "live" && (
        <div className="mt-section">
          <DemoFigures what="These are example members, not the ones on your account." />
        </div>
      )}

      {/* Above the member list: a request is something waiting on a person,
          and the list of people who are already in is not. */}
      <JoinRequests org={org} requests={joinRequests} />

      <div className="mt-section">
        <MemberList
          org={org}
          members={members}
          invitations={invitations}
          canAdmin={canAdmin(viewer)}
          emailConfigured={isEmailConfigured()}
          now={new Date().toISOString()}
        />
      </div>
    </div>
  );
}

export const metadata = routeMetadata("team");
