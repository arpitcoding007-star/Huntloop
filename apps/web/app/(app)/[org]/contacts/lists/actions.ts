"use server";

import { revalidatePath } from "next/cache";
import { fail, mutate, ok, type ActionResult } from "../../../../../lib/data/org";
import { listNameSchema, parseForm, parseInput, uuidSchema } from "../../../../../lib/validation";

/**
 * Hand-picked lists of people (0086). Members create lists and add or remove
 * people; deleting a list is its owner's or an admin's (RLS `lists_owner_update`
 * holds that, and a refusal comes back as "could not be deleted").
 */

export async function createListAction(org: string, input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = parseForm(listNameSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  return mutate(org, "createList", async ({ db, orgId }) => {
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) return fail("Your session expired. Sign in again.");
    const { data, error } = await db
      .from("lists")
      .insert({ org_id: orgId, owner_id: auth.user.id, name: parsed.value.name, entity: "people", kind: "static", source: "manual" })
      .select("id")
      .single();
    if (error) {
      /* 23505: `lists_name_unique` — another list (or a saved filter copied
         across by 0086) already has this name, ignoring case. */
      if (error.code === "23505") return fail("A list with that name already exists.", { name: "Pick another name." });
      return fail(`That list could not be created: ${error.message}`);
    }
    revalidatePath(`/${org}/contacts/lists`);
    return ok({ id: String((data as { id: string }).id) }, "List created.");
  });
}

export async function deleteListAction(org: string, listId: string): Promise<ActionResult<undefined>> {
  const id = parseInput(uuidSchema, listId, "list");
  if (!id.ok) return fail(id.error);
  return mutate(org, "deleteList", async ({ db, orgId }) => {
    const { data, error } = await db
      .from("lists")
      .update({ deleted_at: new Date().toISOString() })
      .eq("org_id", orgId)
      .eq("id", id.value)
      .is("deleted_at", null)
      .select("id");
    if (error) return fail(`That list could not be deleted: ${error.message}`);
    if (!data?.length) return fail("That list could not be deleted. Only its owner or an admin can delete it.");
    revalidatePath(`/${org}/contacts/lists`);
    return ok(undefined, "List deleted. The people on it are untouched.");
  });
}

export async function addToListAction(org: string, listId: string, personId: string): Promise<ActionResult<undefined>> {
  const list = parseInput(uuidSchema, listId, "list");
  const person = parseInput(uuidSchema, personId, "person");
  if (!list.ok || !person.ok) return fail("That reference isn't valid.");
  return mutate(org, "addToList", async ({ db, orgId }) => {
    const { data: auth } = await db.auth.getUser();
    const { error } = await db
      .from("list_members")
      .insert({ org_id: orgId, list_id: list.value, person_id: person.value, added_by: auth.user?.id ?? null });
    /* Already on it: the outcome the person wanted, so not an error. */
    if (error && error.code !== "23505") return fail(`They could not be added: ${error.message}`);
    revalidatePath(`/${org}/contacts/lists/${list.value}`);
    revalidatePath(`/${org}/contacts/${person.value}`);
    return ok(undefined, "Added to the list.");
  });
}

export async function removeFromListAction(org: string, listId: string, personId: string): Promise<ActionResult<undefined>> {
  const list = parseInput(uuidSchema, listId, "list");
  const person = parseInput(uuidSchema, personId, "person");
  if (!list.ok || !person.ok) return fail("That reference isn't valid.");
  return mutate(org, "removeFromList", async ({ db, orgId }) => {
    const { error } = await db
      .from("list_members")
      .delete()
      .eq("org_id", orgId)
      .eq("list_id", list.value)
      .eq("person_id", person.value);
    if (error) return fail(`They could not be taken off the list: ${error.message}`);
    revalidatePath(`/${org}/contacts/lists/${list.value}`);
    revalidatePath(`/${org}/contacts/${person.value}`);
    return ok(undefined, "Taken off the list.");
  });
}
