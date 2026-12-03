import "server-only";
import type { TenantClient } from "@huntloop/db";
import { postSignInPath } from "../auth-callback";
import { needsSecondStep } from "../two-step";
import { resolveDestination } from "./destination";

/**
 * Where a session that was established a moment ago goes: the auth callback
 * (Google, and the older code links) and the email-link confirm action share
 * this, so a first-step session is sent to the second step before anything
 * asks the database which workspaces it may see (pass 23, A8).
 */
export async function landingPath(db: TenantClient, safeNext: string): Promise<string> {
  const {
    data: { user },
  } = await db.auth.getUser();
  const {
    data: { session },
  } = await db.auth.getSession();
  const direct = postSignInPath(safeNext, needsSecondStep(user?.factors, session?.access_token));
  if (direct) return direct;
  return (await resolveDestination()).path;
}
