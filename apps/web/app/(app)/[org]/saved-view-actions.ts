"use server";

import { currentUserId, fail, mutate, ok, type ActionResult } from "../../../lib/data/org";
import type { SavedView } from "../../../lib/data/saved-views";
import { parseInput, savedViewSchema, uuidSchema } from "../../../lib/validation";
import { projectForWriteFor } from "../../../lib/data/projects";

/**
 * ML-25 — save and delete a person's own views. Read-only members may keep
 * views too (`minRole: "viewer"`): a view changes nothing but their own
 * screen. Row security limits every row to its owner (0075).
 */
export async function saveViewAction(org: string, input: unknown): Promise<ActionResult<SavedView>> {
  const parsed = parseInput(savedViewSchema, input, "saved view");
  if (!parsed.ok) return fail(parsed.error);
  const { page, name, state } = parsed.value;

  return mutate(
    org,
    "saveViewAction",
    async ({ db, orgId }) => {
      const userId = await currentUserId(db);
      if (!userId) return fail("You are not signed in.");
      const { data, error } = await db
        .from("saved_views")
        .insert({ org_id: orgId, user_id: userId, page, name, state, ...(await projectForWriteFor(db, orgId)) })
        .select("id, name, state")
        .single();
      if (error) {
        if (error.code === "23505") return fail(`You already have a view called “${name}”. Pick another name.`);
        if (error.code === "23514") return fail("You have 20 views on this screen already. Delete one first.");
        return fail(`The view could not be saved: ${error.message}`);
      }
      const row = data as { id: string; name: string; state: Record<string, unknown> };
      return ok({ id: String(row.id), name: row.name, state: row.state ?? {} });
    },
    { minRole: "viewer" },
  );
}

export async function deleteSavedViewAction(org: string, id: string): Promise<ActionResult<undefined>> {
  if (!uuidSchema.safeParse(id).success) return fail("That view could not be found.");
  return mutate(
    org,
    "deleteSavedViewAction",
    async ({ db, orgId }) => {
      const { data, error } = await db.from("saved_views").delete().eq("org_id", orgId).eq("id", id).select("id");
      if (error) return fail(`The view could not be deleted: ${error.message}`);
      if (!data?.length) return fail("That view could not be found.");
      return ok(undefined);
    },
    { minRole: "viewer" },
  );
}
