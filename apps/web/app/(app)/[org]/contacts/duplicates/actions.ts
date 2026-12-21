"use server";

import { revalidatePath } from "next/cache";
import { fail, mutate, ok, type ActionResult } from "../../../../../lib/data/org";
import { mergeRefusal } from "../../../../../lib/data/duplicate-people.shared";
import { uuidSchema } from "../../../../../lib/validation";

/**
 * Deciding a pair (0107). The rules live in the database: same workspace, same
 * company, both still there, nobody met through the Exchange. These carry the
 * decision and say the refusal in words.
 */

function refresh(org: string) {
  revalidatePath(`/${org}/contacts`, "layout");
  revalidatePath(`/${org}/opportunities`, "layout");
}

/** One person: `keepId` stays, and what the other row holds moves to it. */
export async function mergePeopleAction(
  org: string,
  keepId: string,
  otherId: string,
): Promise<ActionResult<{ mergeId: string }>> {
  return mutate(org, "mergePeople", async ({ db, orgId }) => {
    const keep = uuidSchema.safeParse(keepId);
    const other = uuidSchema.safeParse(otherId);
    if (!keep.success || !other.success) return fail("That reference isn't valid.");

    const { data, error } = await db.rpc("merge_people_for_org", {
      p_org: orgId,
      p_winner: keep.data,
      p_loser: other.data,
      p_reason: "Reviewed duplicate",
    });
    if (error) return fail(mergeRefusal(error.message));
    refresh(org);
    return ok({ mergeId: String(data) }, "Merged. Addresses, history and deals are together on one contact.");
  });
}

/** Two people. Stored, so the pair is not suggested again. */
export async function keepPeopleApartAction(org: string, one: string, other: string): Promise<ActionResult<undefined>> {
  return mutate(org, "keepPeopleApart", async ({ db, orgId }) => {
    const a = uuidSchema.safeParse(one);
    const b = uuidSchema.safeParse(other);
    if (!a.success || !b.success) return fail("That reference isn't valid.");

    const { error } = await db.rpc("keep_people_apart", { p_org: orgId, p_one: a.data, p_other: b.data });
    if (error) return fail(mergeRefusal(error.message));
    refresh(org);
    return ok(undefined, "Kept as two people. This pair won't be suggested again.");
  });
}

export async function undoPersonMergeAction(org: string, mergeId: string): Promise<ActionResult<undefined>> {
  return mutate(org, "undoPersonMerge", async ({ db, orgId }) => {
    const id = uuidSchema.safeParse(mergeId);
    if (!id.success) return fail("That reference isn't valid.");

    const { error } = await db.rpc("unmerge_people_for_org", { p_org: orgId, p_merge: id.data });
    if (error) return fail(mergeRefusal(error.message));
    refresh(org);
    return ok(undefined, "Undone. They are two contacts again, each with their own details.");
  });
}
