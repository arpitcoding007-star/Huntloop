"use server";

import { revalidatePath } from "next/cache";
import { fail, mutate, ok, type ActionResult } from "../../../../../lib/data/org";
import { assistantInstructionSchema, parseForm } from "../../../../../lib/validation";

/**
 * Save, or clear with an empty body, one standing instruction (0087).
 *
 * Your own: any member, viewers included, because it only shapes answers
 * given to you. The workspace's: admins only. RLS enforces both
 * (`assistant_instructions_write_own`, `_write_workspace`); the role check
 * here is what turns a refusal into a sentence.
 */
export async function saveInstructionsAction(org: string, input: unknown): Promise<ActionResult<undefined>> {
  const parsed = parseForm(assistantInstructionSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  const { scope, body } = parsed.value;

  return mutate(
    org,
    "saveAssistantInstructions",
    async ({ db, orgId }) => {
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) return fail("Your session expired. Sign in again.");
      const userId = scope === "mine" ? auth.user.id : null;

      /* One row per scope (the unique index coalesces a null user_id). An
         upsert cannot name an expression index as its conflict target, so:
         update the row if it exists, insert if it does not, delete to clear.
         Never delete-then-insert, where a failed insert loses what was there. */
      const own = <Q extends { eq: (c: string, v: string) => Q; is: (c: string, v: null) => Q }>(q: Q): Q =>
        userId ? q.eq("user_id", userId) : q.is("user_id", null);

      if (!body) {
        const { error } = await own(db.from("assistant_instructions").delete().eq("org_id", orgId));
        if (error) return fail(`Those instructions could not be cleared: ${error.message}`);
      } else {
        const { data: updated, error } = await own(
          db
            .from("assistant_instructions")
            .update({ body, updated_by: auth.user.id, updated_at: new Date().toISOString() })
            .eq("org_id", orgId),
        ).select("id");
        if (error) return fail(`Those instructions could not be saved: ${error.message}`);
        if (!updated?.length) {
          const { error: insertError } = await db
            .from("assistant_instructions")
            .insert({ org_id: orgId, user_id: userId, body, updated_by: auth.user.id });
          if (insertError) return fail(`Those instructions could not be saved: ${insertError.message}`);
        }
      }

      revalidatePath(`/${org}/assistant/preferences`);
      return ok(undefined, body ? "Instructions saved. The assistant follows them from your next question." : "Instructions cleared.");
    },
    { minRole: scope === "mine" ? "viewer" : "admin" },
  );
}
