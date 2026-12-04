import { notFound } from "next/navigation";
import { Note } from "@huntloop/ui";
import { canAdmin, canWrite, currentViewer } from "../../../../../lib/data/membership";
import { getProjectState, listProjectMembers } from "../../../../../lib/data/projects";
import { listMembers } from "../../../../../lib/data/team";
import { resolveDataSource } from "../../../../../lib/data/source";
import { currentUserId } from "../../../../../lib/data/org";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { ProjectsManager } from "./ProjectsManager";

/**
 * Settings → Projects (0090).
 *
 * Projects are layers inside the workspace: each has its own products, ICPs,
 * opportunities, campaigns, lists and AI memory, while the team, mailboxes
 * and the do-not-contact list stay shared. Here you make them, choose who can
 * see each one, archive, export and delete them.
 */
export default async function ProjectsSettingsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [state, { data: members }] = await Promise.all([getProjectState(org), listMembers(org)]);
  const { db } = await resolveDataSource();
  const me = db && viewer.kind === "member" ? await currentUserId(db) : null;

  /* Member lists only for the members-only projects, which are few. */
  const memberIds: Record<string, string[]> = {};
  if (db && state.available) {
    await Promise.all(
      state.projects
        .filter((p) => p.visibility === "members")
        .map(async (p) => {
          memberIds[p.id] = await listProjectMembers(db, p.id);
        }),
    );
  }

  return (
    <>
      {!state.available && viewer.kind === "member" && (
        <div className="mb-section">
          <Note tone="warning">
            Projects need a database update that hasn&apos;t been applied yet. Until then everything is in one place, as before.
          </Note>
        </div>
      )}
      {viewer.kind === "demo" && (
        <div className="mb-section">
          <Note tone="info">This is a demo workspace, so projects are shown but can&apos;t be changed.</Note>
        </div>
      )}
      <ProjectsManager
        org={org}
        projects={state.projects}
        currentId={state.current?.id ?? null}
        members={members.map((m) => ({ userId: m.userId, name: m.name ?? m.email ?? "A teammate", role: m.role, isYou: m.isYou }))}
        memberIds={memberIds}
        me={me}
        live={state.available}
        canCreate={canWrite(viewer)}
        isAdmin={canAdmin(viewer)}
      />
    </>
  );
}

export const metadata = routeMetadata("settings.projects");
