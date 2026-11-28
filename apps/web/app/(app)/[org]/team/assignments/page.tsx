import { notFound } from "next/navigation";
import { canWrite, currentViewer } from "../../../../../lib/data/membership";
import { listAssignments, listMembers } from "../../../../../lib/data/team";
import { DemoFigures } from "../../DemoFigures";
import { AssignmentBoard } from "./AssignmentBoard";
import { routeMetadata } from "../../../../../lib/navigation/registry";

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

  const [{ data: assignments, source }, { data: members }] = await Promise.all([
    listAssignments(org),
    listMembers(org),
  ]);

  return (
    <div className="hl-page max-w-[1000px]">
      <header>
        <h1 className="hl-heading text-fg">Assignments</h1>
        <p className="mt-1 text-ui text-fg-muted">
          Which opportunities each person in {org} owns.
        </p>
      </header>

      {source !== "live" && (
        <div className="mt-6">
          <DemoFigures what="This is example work, not the opportunities on your account." />
        </div>
      )}

      <div className="mt-6">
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
