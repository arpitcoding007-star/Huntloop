"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { recordAudit } from "../../../../../lib/data/audit";
import { fail, mutate, ok, type ActionResult } from "../../../../../lib/data/org";
import { parseForm, uuidSchema } from "../../../../../lib/validation";

/**
 * The workspace's assistant switch, and disconnecting one (migration 0106).
 * The database checks the role again and does the disconnecting itself; a
 * disconnection writes its own line in the activity log there.
 */
const accessSchema = z.object({ enabled: z.boolean(), allowWrites: z.boolean() });

export async function setAssistantAccessAction(org: string, input: unknown): Promise<ActionResult<undefined>> {
  const parsed = parseForm(accessSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  const { enabled, allowWrites } = parsed.value;
  return mutate(
    org,
    "setAssistantAccess",
    async ({ db, orgId }) => {
      const { data, error } = await db.rpc("agent_set_access", { p_org: orgId, p_enabled: enabled, p_allow_writes: allowWrites });
      if (error) return fail("That could not be saved. Try again.");
      await recordAudit(db, orgId, {
        action: "assistant.access_changed",
        targetType: "assistant",
        meta: { enabled, allow_writes: allowWrites },
      });
      revalidatePath(`/${org}/settings/assistants`);
      const ended = Number(data ?? 0);
      if (!enabled) {
        return ok(undefined, ended === 0 ? "Assistants are off." : `Assistants are off. ${ended === 1 ? "One was" : `${ended} were`} disconnected.`);
      }
      return ok(undefined, allowWrites ? "Assistants can read, and save drafts and notes." : "Assistants can read only.");
    },
    { minRole: "admin" },
  );
}

export async function disconnectAssistantAction(org: string, id: string): Promise<ActionResult<undefined>> {
  const grant = uuidSchema.safeParse(id);
  if (!grant.success) return fail("That reference isn't valid.");
  return mutate(
    org,
    "disconnectAssistant",
    async ({ db, orgId }) => {
      const { data, error } = await db.rpc("agent_disconnect", { p_org: orgId, p_grant: grant.data });
      if (error) return fail("That could not be saved. Try again.");
      if (data !== true) return fail("You can disconnect your own assistants. An owner or admin can disconnect anybody's.");
      revalidatePath(`/${org}/settings/assistants`);
      return ok(undefined, "Disconnected.");
    },
    // A person's own connection, whatever their role.
    { minRole: "viewer" },
  );
}
