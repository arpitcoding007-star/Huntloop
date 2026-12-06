import "server-only";
import type { TenantClient } from "@huntloop/db";
import { parseMemoryPolicy, type MemoryPolicy } from "@huntloop/db/ai-context";
import { currentUserId, requireOrgId } from "./org";
import { load, type Loaded } from "./source";

/**
 * Learn → Memory → Memory settings (0089): the workspace's limit and this
 * person's own choice, as stored. The decision itself is made by
 * `resolveAiContext`; this only reads what it reads.
 */
export interface MemorySettings {
  workspace: MemoryPolicy;
  personal: MemoryPolicy;
  /** False until migration 0089 is applied: nothing can be saved yet. */
  available: boolean;
}

/** PostgREST's "no such table" (42P01 from Postgres, PGRST205 from the schema cache). */
export function isMissingTable(error: { code?: string } | null | undefined): boolean {
  return Boolean(error && (error.code === "42P01" || error.code === "PGRST205"));
}

export async function getMemorySettings(orgSlug: string): Promise<Loaded<MemorySettings>> {
  return load(
    async (db: TenantClient) => {
      const orgId = await requireOrgId(orgSlug, "getMemorySettings");
      const userId = await currentUserId(db);
      /* Two rows at most: the workspace's (no user) and this person's. Not
         every member's, which this page never shows. */
      const { data, error } = await db
        .from("ai_memory_settings")
        .select("user_id, policy")
        .eq("org_id", orgId)
        .or(userId ? `user_id.is.null,user_id.eq.${userId}` : "user_id.is.null")
        .limit(2);
      if (isMissingTable(error)) return { workspace: {}, personal: {}, available: false };
      if (error) throw new Error(`getMemorySettings: ${error.message}`);
      const rows = (data ?? []) as { user_id: string | null; policy: unknown }[];
      return {
        workspace: parseMemoryPolicy(rows.find((r) => r.user_id === null)?.policy),
        personal: parseMemoryPolicy(rows.find((r) => userId && r.user_id === userId)?.policy),
        available: true,
      };
    },
    () => ({ workspace: {}, personal: {}, available: false }),
  );
}
