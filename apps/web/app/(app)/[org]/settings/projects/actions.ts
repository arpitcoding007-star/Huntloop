"use server";

import { must } from "@huntloop/db";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { currentUserId, fail, mutate, ok, type ActionResult } from "../../../../../lib/data/org";
import { recordAudit } from "../../../../../lib/data/audit";
import { ALL_PROJECTS, PROJECT_COLORS, projectCookieName } from "../../../../../lib/data/projects";

/**
 * Project writes (0090).
 *
 * Who may do what is the database's rule, said here in words first:
 *   · any member creates a project (it starts open to the workspace);
 *   · its creator or an admin renames it, changes its access or archives it;
 *   · only an owner or admin deletes one, through `delete_project`, which
 *     moves its work to another project before it goes.
 * Choosing which project to work in is a cookie, open to everyone who can
 * see the project, read-only members included.
 */

const uuid = z.string().uuid();
const projectInput = z.object({
  name: z.string().trim().min(1, "Give the project a name.").max(60, "Keep the name under 60 characters."),
  description: z.string().trim().max(500, "Keep the description under 500 characters.").optional().default(""),
  color: z.enum(PROJECT_COLORS as unknown as [string, ...string[]]).default("blue"),
});

const YEAR = 60 * 60 * 24 * 365;

function refresh(org: string) {
  revalidatePath(`/${org}`, "layout");
}

function friendly(message: string): string {
  if (/projects_name_unique|duplicate key/i.test(message)) return "There is already a project with that name.";
  if (/row-level security|42501|permission/i.test(message)) return "You don't have permission to change this project.";
  return message;
}

/** Work in a project, or in "All projects". */
export async function setCurrentProjectAction(org: string, projectId: string): Promise<ActionResult<{ id: string }>> {
  const parsed = z.union([uuid, z.literal(ALL_PROJECTS)]).safeParse(projectId);
  if (!parsed.success) return fail("That project could not be found.");
  return mutate(
    org,
    "setCurrentProject",
    async ({ db, orgId }) => {
      if (parsed.data !== ALL_PROJECTS) {
        /* RLS hides a project the caller may not see, so this is the access check. */
        const { data } = await must(db.from("projects").select("id, archived_at").eq("id", parsed.data).eq("org_id", orgId).maybeSingle(), "your projects");
        if (!data) return fail("That project could not be found.");
        if ((data as { archived_at: string | null }).archived_at) return fail("That project is archived. Restore it first.");
      }
      (await cookies()).set(projectCookieName(orgId), parsed.data, {
        path: "/",
        sameSite: "lax",
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        maxAge: YEAR,
      });
      refresh(org);
      return ok({ id: parsed.data });
    },
    { minRole: "viewer" },
  );
}

export async function createProjectAction(
  org: string,
  input: { name: string; description?: string; color?: string },
): Promise<ActionResult<{ id: string }>> {
  const parsed = projectInput.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return fail(first?.message ?? "Check the project's details.", first ? { [String(first.path[0])]: first.message } : undefined);
  }
  return mutate(org, "createProject", async ({ db, orgId }) => {
    const me = await currentUserId(db);
    if (!me) return fail("You need to be signed in to create a project.");
    const { data, error } = await db
      .from("projects")
      .insert({
        org_id: orgId,
        name: parsed.data.name,
        description: parsed.data.description || null,
        color: parsed.data.color,
        created_by: me,
      })
      .select("id")
      .single();
    if (error || !data) return fail(friendly(error?.message ?? "The project could not be created."));
    const id = String((data as { id: string }).id);
    await recordAudit(db, orgId, { action: "project.created", targetType: "project", targetId: id, meta: { name: parsed.data.name } });
    /* You made it to work in it. */
    (await cookies()).set(projectCookieName(orgId), id, { path: "/", sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production", maxAge: YEAR });
    refresh(org);
    return ok({ id }, `Created ${parsed.data.name}. You're working in it now.`);
  });
}

export async function updateProjectAction(
  org: string,
  projectId: string,
  input: { name: string; description?: string; color?: string; visibility?: string },
): Promise<ActionResult<{ id: string }>> {
  const parsed = projectInput
    .extend({ visibility: z.enum(["workspace", "members"]).default("workspace") })
    .safeParse(input);
  if (!uuid.safeParse(projectId).success) return fail("That project could not be found.");
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return fail(first?.message ?? "Check the project's details.", first ? { [String(first.path[0])]: first.message } : undefined);
  }
  return mutate(org, "updateProject", async ({ db, orgId }) => {
    const { data: current } = await must(db.from("projects").select("is_default, visibility").eq("id", projectId).eq("org_id", orgId).maybeSingle(), "your projects");
    if (!current) return fail("That project could not be found.");
    if ((current as { is_default: boolean }).is_default && parsed.data.visibility !== "workspace") {
      return fail("The main project stays open to everyone: it is where work without a project goes.");
    }
    const { error } = await db
      .from("projects")
      .update({
        name: parsed.data.name,
        description: parsed.data.description || null,
        color: parsed.data.color,
        visibility: parsed.data.visibility,
      })
      .eq("id", projectId)
      .eq("org_id", orgId)
      .select("id")
      .single();
    if (error) return fail(friendly(error.message));
    if ((current as { visibility?: string }).visibility !== parsed.data.visibility) {
      await recordAudit(db, orgId, { action: "project.access_changed", targetType: "project", targetId: projectId, meta: { visibility: parsed.data.visibility } });
    }
    refresh(org);
    return ok({ id: projectId }, "Saved.");
  });
}

export async function archiveProjectAction(org: string, projectId: string, archived: boolean): Promise<ActionResult<{ id: string }>> {
  if (!uuid.safeParse(projectId).success || typeof archived !== "boolean") return fail("That project could not be found.");
  return mutate(org, "archiveProject", async ({ db, orgId }) => {
    const { data: current } = await must(db.from("projects").select("is_default").eq("id", projectId).eq("org_id", orgId).maybeSingle(), "your projects");
    if (!current) return fail("That project could not be found.");
    if ((current as { is_default: boolean }).is_default) return fail("The main project can't be archived.");
    const { error } = await db
      .from("projects")
      .update({ archived_at: archived ? new Date().toISOString() : null })
      .eq("id", projectId)
      .eq("org_id", orgId)
      .select("id")
      .single();
    if (error) return fail(friendly(error.message));
    if (archived) {
      const store = await cookies();
      if (store.get(projectCookieName(orgId))?.value === projectId) store.delete(projectCookieName(orgId));
    }
    refresh(org);
    return ok({ id: projectId }, archived ? "Archived. Its work is kept and still shows under All projects." : "Restored.");
  });
}

export async function deleteProjectAction(org: string, projectId: string, moveTo: string | null): Promise<ActionResult<{ movedTo: string }>> {
  if (!uuid.safeParse(projectId).success || (moveTo !== null && !uuid.safeParse(moveTo).success)) {
    return fail("That project could not be found.");
  }
  return mutate(
    org,
    "deleteProject",
    async ({ db, orgId }) => {
      const { data, error } = await db.rpc("delete_project", { p_project: projectId, p_move_to: moveTo });
      if (error) return fail(friendly(error.message));
      await recordAudit(db, orgId, { action: "project.deleted", targetType: "project", targetId: projectId, meta: { movedTo: data } });
      const store = await cookies();
      if (store.get(projectCookieName(orgId))?.value === projectId) store.delete(projectCookieName(orgId));
      refresh(org);
      return ok({ movedTo: String(data) }, "Deleted. Its work moved to the project you chose.");
    },
    { minRole: "admin" },
  );
}

/** Replaces a members-only project's member list. */
export async function setProjectMembersAction(org: string, projectId: string, userIds: string[]): Promise<ActionResult<{ count: number }>> {
  const parsed = z.array(uuid).max(500).safeParse(userIds);
  if (!uuid.safeParse(projectId).success || !parsed.success) return fail("Those members could not be read.");
  const wanted = [...new Set(parsed.data)];
  return mutate(org, "setProjectMembers", async ({ db, orgId }) => {
    const me = await currentUserId(db);
    const { data: existing, error: readError } = await db.from("project_members").select("user_id").eq("project_id", projectId);
    if (readError) return fail(friendly(readError.message));
    const have = new Set(((existing ?? []) as { user_id: string }[]).map((r) => r.user_id));
    const add = wanted.filter((id) => !have.has(id));
    const remove = [...have].filter((id) => !wanted.includes(id));
    if (add.length) {
      const { error } = await db
        .from("project_members")
        .insert(add.map((user_id) => ({ project_id: projectId, user_id, org_id: orgId, added_by: me })));
      if (error) return fail(friendly(error.message));
    }
    if (remove.length) {
      const { error } = await db.from("project_members").delete().eq("project_id", projectId).in("user_id", remove);
      if (error) return fail(friendly(error.message));
    }
    if (add.length || remove.length) {
      await recordAudit(db, orgId, { action: "project.access_changed", targetType: "project", targetId: projectId, meta: { added: add.length, removed: remove.length } });
    }
    refresh(org);
    return ok({ count: wanted.length }, "Members saved.");
  });
}
