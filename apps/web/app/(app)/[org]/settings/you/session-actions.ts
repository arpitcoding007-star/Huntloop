"use server";

import { recordAudit } from "../../../../../lib/data/audit";
import { fail, mutate, ok, type ActionResult } from "../../../../../lib/data/org";
import { orgSlugSchema } from "../../../../../lib/validation";

/**
 * "Sign out of other devices" (pass 23, A13): ends every session of the
 * caller's except this one. The Sign out button ends only this one (A4/A5),
 * so this is how somebody who left a laptop signed in somewhere, or lost a
 * phone, ends those sessions without ending their own.
 *
 * Supabase revokes the other sessions' refresh tokens; an access token
 * already issued to one of them lasts until it expires (an hour at most),
 * and the next refresh then fails, which signs that device out.
 */
export async function signOutOtherDevicesAction(org: string): Promise<ActionResult<undefined>> {
  /* The only input; a POST endpoint parses it rather than trusting the type. */
  if (!orgSlugSchema.safeParse(org).success) return fail("That workspace reference isn't valid.");
  return mutate(
    org,
    "signOutOtherDevices",
    async ({ db, orgId }) => {
      const { error } = await db.auth.signOut({ scope: "others" });
      if (error) {
        console.error("[auth] sign-out of other devices refused", error.code ?? "unknown", error.status ?? "");
        return fail("Your other devices could not be signed out. Try again in a minute.");
      }
      await recordAudit(db, orgId, { action: "security.signed_out_elsewhere", targetType: "user" });
      return ok(undefined, "Your other devices are signed out. They’ll need a new sign-in link, within the hour at most.");
    },
    { minRole: "viewer" },
  );
}
