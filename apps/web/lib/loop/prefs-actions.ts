"use server";

import { resolveDataSource } from "../data/org";
import { parseLoopPrefs, type LoopPrefs } from "./prefs-shared";

/**
 * Loop's settings in the account: the signed-in user's own auth metadata,
 * which only they can write. No table and no migration. Both return quietly
 * when nobody is signed in (demo mode, the public site).
 */

export async function loadLoopPrefsAction(): Promise<LoopPrefs | null> {
  const { db } = await resolveDataSource();
  if (!db) return null;
  const { data } = await db.auth.getUser();
  const raw = (data.user?.user_metadata as Record<string, unknown> | undefined)?.loop;
  if (!raw || typeof raw !== "object") return null;
  return parseLoopPrefs(JSON.stringify(raw));
}

export async function saveLoopPrefsAction(input: unknown): Promise<boolean> {
  const { db } = await resolveDataSource();
  if (!db) return false;
  const { data } = await db.auth.getUser();
  if (!data.user) return false;
  /* Re-parsed, so the metadata only ever holds the known, bounded fields. */
  const prefs = parseLoopPrefs(JSON.stringify(input ?? null));
  const { error } = await db.auth.updateUser({ data: { loop: prefs } });
  return !error;
}
