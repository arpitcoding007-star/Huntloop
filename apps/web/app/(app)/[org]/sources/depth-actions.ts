"use server";

import { revalidatePath } from "next/cache";
import { DEPTH_TEXT, type ResearchDepth } from "@huntloop/db/depth";
import { parseOrgProfile, serializeOrgProfile } from "@huntloop/db/org-profile";
import { recordAudit } from "../../../../lib/data/audit";
import { fail, mutate, ok, type ActionResult } from "../../../../lib/data/org";
import { depthSchema, parseForm } from "../../../../lib/validation";

/** The workspace's research depth, or null to follow the suggestion. Admins only: it decides spending. */
export async function saveDepthAction(org: string, input: { depth: ResearchDepth | null }): Promise<ActionResult<undefined>> {
  const parsed = parseForm(depthSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  const { depth } = parsed.value;
  return mutate(
    org,
    "saveDepth",
    async ({ db, orgId }) => {
      const { data, error: readError } = await db
        .from("organizations")
        .select("settings")
        .eq("id", orgId)
        .is("deleted_at", null)
        .maybeSingle();
      if (readError) return fail(`That could not be read: ${readError.message}`);
      const profile = parseOrgProfile(data?.settings);
      profile.engine.depth = depth;
      const { error } = await db
        .from("organizations")
        .update({ settings: serializeOrgProfile(profile) })
        .eq("id", orgId)
        .is("deleted_at", null);
      if (error) return fail(`That could not be saved: ${error.message}`);
      await recordAudit(db, orgId, {
        action: "organization.updated",
        targetType: "organization",
        targetId: orgId,
        meta: { section: "depth", depth: depth ?? "suggested" },
      });
      revalidatePath(`/${org}/sources`);
      revalidatePath(`/${org}/matches`);
      return ok(
        undefined,
        depth ? `Saved: ${DEPTH_TEXT[depth].label}. It applies from the next run.` : "Saved. Huntloop picks the depth from your profile.",
      );
    },
    { minRole: "admin" },
  );
}
