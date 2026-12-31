import { notFound } from "next/navigation";
import { canWrite, currentViewer } from "../../../../../lib/data/membership";
import { listAssignments, listMembers } from "../../../../../lib/data/team";
import { getOrganization } from "../../../../../lib/data/organization";
import { DemoFigures } from "../../DemoFigures";
import { AssignmentBoard } from "./AssignmentBoard";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { PageHeader } from "@huntloop/ui";

/**
 * Assignments — master context §14.
 *
 * `canWrite`, not `canAdmin`: `opportunities` is guarded at `'member'` in
 * `0003`, and picking up a piece of work is the ordinary daily action of that
 * role rather than an administrative one. The Members tab next door is the
 * opposite case, and the two sitting side by side is why the distinction is
 * worth stating in both.
 */
export default async function AssignmentsPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;

  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data: assignments, source }, { data: members }, { data: workspace }] = await Promise.all([
    listAssignments(org),
    listMembers(org),
    getOrganization(org),
  ]);

  return (
    <div className="hl-page max-w-[1120px]">
      <PageHeader
        title="Assignments"
        description={<>Which opportunities each person in {workspace?.name ?? "this workspace"} owns.</>}
      />

      {source !== "live" && (
        <div className="mt-section">
          <DemoFigures what="This is example work, not the opportunities on your account." />
        </div>
      )}

      <div className="mt-section">
        <AssignmentBoard
          org={org}
          assignments={assignments}
          members={members}
          canWrite={canWrite(viewer)}
        />
      </div>
    </div>
  );
}

export const metadata = routeMetadata("team.assignments");
