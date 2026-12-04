"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { parseMemoryPolicy, type MemoryPolicy } from "@huntloop/db/ai-context";
import { currentUserId, fail, mutate, ok, type ActionResult } from "../../../../../lib/data/org";
import { isMissingTable } from "../../../../../lib/data/memory-settings";

const modeSchema = z.enum(["workspace", "product", "conversation", "off"]);
const inputSchema = z.object({
  target: z.enum(["personal", "workspace"]),
  policy: z.object({ default: modeSchema.optional(), tasks: z.record(z.string(), modeSchema).optional() }).strip(),
});

/**
 * Saves a memory policy (0089): the person's own, or the workspace's limit.
 *
 * Whatever arrives goes through `parseMemoryPolicy`, so an unknown task or
 * mode is dropped rather than stored. The personal row is open to every
 * member, read-only ones included, because it is only ever about themselves;
 * the workspace row is admin-only here and in RLS.
 *
 * Select, then update or insert: the unique index is on an expression
 * (`coalesce(user_id, …)`), which PostgREST's upsert cannot name.
 */
export async function saveMemoryPolicyAction(
  org: string,
  target: "personal" | "workspace",
  raw: unknown,
): Promise<ActionResult<MemoryPolicy>> {
  const parsed = inputSchema.safeParse({ target, policy: raw });
  if (!parsed.success) return fail("That setting could not be read.");
  const policy = parseMemoryPolicy(parsed.data.policy);

  return mutate(
    org,
    "saveMemoryPolicy",
    async ({ db, orgId }) => {
      const me = await currentUserId(db);
      if (!me) return fail("You need to be signed in to change this.");
      const userId = target === "personal" ? me : null;

      let query = db.from("ai_memory_settings").select("id").eq("org_id", orgId);
      query = userId ? query.eq("user_id", userId) : query.is("user_id", null);
      const { data: existing, error: readError } = await query.maybeSingle();
      if (isMissingTable(readError)) {
        return fail("Memory settings need a database update (migration 0089) that hasn't been applied yet.");
      }
      if (readError) return fail(`Couldn't read the current setting: ${readError.message}`);

      const row = { policy, updated_by: me, updated_at: new Date().toISOString() };
      const { error } = existing
        ? await db.from("ai_memory_settings").update(row).eq("id", (existing as { id: string }).id)
        : await db.from("ai_memory_settings").insert({ org_id: orgId, user_id: userId, ...row });
      if (error) return fail(`Couldn't save: ${error.message}`);

      revalidatePath(`/${org}/memory/settings`);
      return ok(policy, target === "workspace" ? "Workspace limit saved." : "Saved. It applies from the next request.");
    },
    { minRole: target === "workspace" ? "admin" : "viewer" },
  );
}
