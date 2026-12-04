import "server-only";
import { cache } from "react";
import type { RunMemory } from "@huntloop/ai";
import type { TenantClient } from "@huntloop/db";
import { readsMemory, resolveAiContext, type AiContext, type AiContextInput } from "@huntloop/db/ai-context";
import { resolveDataSource } from "../data/source";
import { projectIdForOrg } from "../data/projects";

/**
 * What a request-path AI run may remember (0089) — the web side of
 * `resolveAiContext`. Every wrapper in `lib/ai` calls this before the model call
 * and passes the result as `memory`; none reads `memories` itself.
 *
 * The asker is the signed-in person, so their own memory choice applies
 * under the workspace's limit. Demo mode has no database and no memory.
 */

/** The signed-in user's id, once per request. */
const viewerId = cache(async (): Promise<string | null> => {
  const { db } = await resolveDataSource();
  if (!db) return null;
  try {
    const { data } = await db.auth.getUser();
    return data?.user?.id ?? null;
  } catch {
    return null;
  }
});

/** The resolved context, for callers that render memory themselves (the assistants). */
export async function aiContextFor(
  db: TenantClient,
  input: Omit<AiContextInput, "userId"> & { userId?: string | null },
): Promise<(AiContext & { projectId: string | null }) | null> {
  if (!readsMemory(input.task)) return null;
  try {
    const userId = input.userId === undefined ? await viewerId() : input.userId;
    /* The project being worked in (0090), unless the caller named one. */
    const projectId = input.projectId === undefined ? await projectIdForOrg(db, input.orgId) : input.projectId;
    return { ...(await resolveAiContext(db, { ...input, userId, projectId })), projectId };
  } catch {
    /* Memory that cannot be read is not a reason to refuse the run. */
    return null;
  }
}

/**
 * The `memory` argument for a task run: the notes in the prompt, and the ids
 * and mode on the run's record. Undefined in demo mode or for a task that
 * reads no memory.
 */
export async function memoryFor(
  db: TenantClient | null,
  input: Omit<AiContextInput, "userId"> & { userId?: string | null },
): Promise<RunMemory | undefined> {
  if (!db) return undefined;
  const context = await aiContextFor(db, input);
  if (!context) return undefined;
  return {
    mode: context.mode,
    ids: context.memoryIds,
    projectId: context.projectId,
    block: { guidance: context.guidance, reference: context.reference },
  };
}

/** The record-only form, for tasks that put memory in their own input. */
export function recordOnly(context: (AiContext & { projectId?: string | null }) | null): RunMemory | undefined {
  return context ? { mode: context.mode, ids: context.memoryIds, projectId: context.projectId ?? null } : undefined;
}
