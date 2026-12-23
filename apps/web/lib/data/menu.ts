import "server-only";
import { cache } from "react";
import { optional } from "@huntloop/db";
import type { HoldKey } from "../navigation/registry";
import { requestUserId } from "./org";
import { currentViewer } from "./membership";
import { resolveDataSource } from "./source";

/**
 * What this workspace already holds, for the menu: a page whose list is still
 * empty waits under More (registry.ts, `appearsWith`; plan §4, A27-33).
 *
 * Null shows everything: the demo, and a workspace that could not be read. A
 * menu that hid a page because a read failed would look like lost work.
 */
type Ask = (org: string, user: string) => { table: string; where: [string, "eq" | "neq" | "is", unknown][] };

const ASK: Record<Exclude<HoldKey, "network">, Ask> = {
  people: (org) => ({ table: "people", where: [["org_id", "eq", org], ["deleted_at", "is", null]] }),
  lists: (org) => ({ table: "lists", where: [["org_id", "eq", org], ["kind", "eq", "static"], ["deleted_at", "is", null]] }),
  opportunities: (org) => ({ table: "opportunities", where: [["org_id", "eq", org], ["deleted_at", "is", null]] }),
  messages: (org) => ({ table: "messages", where: [["org_id", "eq", org], ["deleted_at", "is", null]] }),
  touches: (org) => ({ table: "activities", where: [["org_id", "eq", org], ["direction", "neq", "internal"], ["deleted_at", "is", null]] }),
  outcomes: (org) => ({ table: "outcomes", where: [["org_id", "eq", org]] }),
  competitors: (org) => ({ table: "competitors", where: [["org_id", "eq", org], ["deleted_at", "is", null]] }),
  experiments: (org) => ({ table: "learning_experiments", where: [["org_id", "eq", org]] }),
  demand: (org) => ({ table: "demand_signals", where: [["org_id", "eq", org]] }),
  /* The team's notes. A person's own are under Preferences. */
  memories: (org) => ({ table: "memories", where: [["org_id", "eq", org], ["scope", "neq", "user"], ["deleted_at", "is", null]] }),
  conversations: (org, user) => ({ table: "conversations", where: [["org_id", "eq", org], ["user_id", "eq", user], ["scope", "eq", "workspace"], ["deleted_at", "is", null]] }),
};

/**
 * What was already found, per person: a workspace that has people goes on
 * having them, so a busy one stops asking after its first page. Kept for the
 * life of the server process; a list emptied since keeps its row until then.
 */
const found = new Map<string, Set<HoldKey>>();
const REMEMBER = 2_000;

export function forgetMenuForTests(): void {
  found.clear();
}

export const menuHolds = cache(async (orgSlug: string): Promise<HoldKey[] | null> => {
  const { db } = await resolveDataSource();
  if (!db) return null;
  const [viewer, userId] = await Promise.all([currentViewer(orgSlug), requestUserId()]);
  if (viewer?.kind !== "member" || !userId) return null;

  const key = `${viewer.orgId}:${userId}`;
  const known = found.get(key) ?? new Set<HoldKey>();
  const open = (Object.keys(ASK) as (keyof typeof ASK)[]).filter((k) => !known.has(k));
  const answers = await Promise.all(
    open.map(async (k) => {
      const { table, where } = ASK[k](viewer.orgId, userId);
      const read = where.reduce(
        (q, [column, op, value]) => (op === "eq" ? q.eq(column, value as never) : op === "neq" ? q.neq(column, value as never) : q.is(column, value as null)),
        db.from(table).select("id"),
      );
      const { data, error } = await optional(read.limit(1), `whether the menu needs ${k}`);
      return error ? null : { k, holds: Boolean(data?.length) };
    }),
  );
  if (answers.some((a) => a === null)) return null;
  for (const a of answers) if (a!.holds) known.add(a!.k);
  if (found.size >= REMEMBER) found.clear();
  found.set(key, known);
  return [...known];
});
