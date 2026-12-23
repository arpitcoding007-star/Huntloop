import "server-only";
import { ReadFailed, type TenantClient } from "@huntloop/db";
import { canAdmin, currentViewer } from "./membership";
import { currentUserId, requireOrgId } from "./org";
import { load, type Loaded } from "./source";

/**
 * Standing instructions for the assistant (`assistant_instructions`, 0087).
 *
 * Two per person at most: their own (`user_id` set, private to them by RLS)
 * and the workspace's (`user_id` null, written by admins, read by every
 * member). Learned preferences say how someone tends to like answers; these
 * are what they wrote down on purpose, so they come first.
 */
export interface AssistantInstructions {
  mine: string;
  workspace: string;
  /** Whether the viewer may change the workspace's instruction. */
  canEditWorkspace: boolean;
}

/** The two bodies, for the page. Empty strings mean "none written". */
export async function getAssistantInstructions(orgSlug: string): Promise<Loaded<AssistantInstructions>> {
  const viewer = await currentViewer(orgSlug);
  const canEditWorkspace = canAdmin(viewer);
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "getAssistantInstructions");
      const me = await currentUserId(db);
      if (!me) throw new Error("getAssistantInstructions: no session");
      const read = await readInstructions(db, orgId, me, true);
      return { ...read, canEditWorkspace };
    },
    () => ({ mine: "", workspace: "", canEditWorkspace }),
  );
}

/**
 * Both bodies for one person. A database without 0087 (or a failed read)
 * answers with none rather than failing the caller: the assistant answers
 * without instructions, as it did before they existed.
 */
export async function readInstructions(
  db: TenantClient,
  orgId: string,
  userId: string,
  /** For the form that edits them: blank would be saved over what is there. */
  strict = false,
): Promise<{ mine: string; workspace: string }> {
  const { data, error } = await db
    .from("assistant_instructions")
    .select("user_id, body")
    .eq("org_id", orgId)
    .or(`user_id.is.null,user_id.eq.${userId}`);
  if (error && strict) throw new ReadFailed("your instructions", error);
  if (error || !data) return { mine: "", workspace: "" };
  const rows = data as { user_id: string | null; body: string }[];
  return {
    mine: rows.find((r) => r.user_id === userId)?.body ?? "",
    workspace: rows.find((r) => r.user_id === null)?.body ?? "",
  };
}

/**
 * The instructions as the assistant's preference lines, highest precedence
 * first: the person's own, then the workspace's. The task treats an earlier
 * line as winning a conflict, and a person's own instruction should beat the
 * workspace default for their own answers.
 */
export function instructionLines(instructions: { mine: string; workspace: string }): string[] {
  return [instructions.mine, instructions.workspace].map((s) => s.trim()).filter(Boolean);
}
