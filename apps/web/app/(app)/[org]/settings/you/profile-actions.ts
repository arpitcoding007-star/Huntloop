"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, mutate, ok, type ActionResult } from "../../../../../lib/data/org";
import { headers } from "next/headers";
import { siteUrl } from "../../../../../lib/site-url";
import { authOrigin } from "../../../../../lib/buyer-host";
import { emailChangeOutcome } from "../../../../../lib/sign-in-outcome";
import { cleanAvatarDataUrl } from "../../../../../lib/avatar";
import { parseForm, youStepSchema } from "../../../../../lib/validation";

/**
 * Your own name, kind of work and email address. The row is the caller's, so
 * every member may change their own, viewers included (`profile_self_write`).
 */
const OWN = { minRole: "viewer" as const };

export async function saveProfileAction(org: string, input: unknown): Promise<ActionResult<undefined>> {
  const parsed = parseForm(youStepSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  return mutate(
    org,
    "saveProfile",
    async ({ db }) => {
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) return fail("Your session expired. Sign in again.");
      const { data, error } = await db
        .from("profiles")
        .update({ full_name: parsed.value.fullName, role: parsed.value.role })
        .eq("id", auth.user.id)
        .select("id")
        .maybeSingle();
      if (error) return fail(`Your profile could not be saved: ${error.message}`);
      if (!data) return fail("Your profile could not be found.");
      revalidatePath(`/${org}`, "layout");
      return ok(undefined, "Profile saved.");
    },
    OWN,
  );
}

/**
 * Your picture (V-18). The page resizes and re-encodes it to a 256px JPEG;
 * this checks it, strips any metadata the page did not, and stores it. `null`
 * removes it. See `lib/avatar.ts` for why it is a data URL, and migration
 * 0072 for the same bounds in the database.
 */
export async function savePictureAction(org: string, input: unknown): Promise<ActionResult<undefined>> {
  let picture: string | null = null;
  if (input !== null) {
    const cleaned = cleanAvatarDataUrl(input);
    if (!cleaned.ok) return fail(cleaned.error);
    picture = cleaned.dataUrl;
  }
  return mutate(
    org,
    "savePicture",
    async ({ db }) => {
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) return fail("Your session expired. Sign in again.");
      const { data, error } = await db
        .from("profiles")
        .update({ avatar_url: picture })
        .eq("id", auth.user.id)
        .select("id")
        .maybeSingle();
      if (error) return fail(`Your picture could not be saved: ${error.message}`);
      if (!data) return fail("Your profile could not be found.");
      revalidatePath(`/${org}`, "layout");
      return ok(undefined, picture ? "Picture saved." : "Picture removed.");
    },
    OWN,
  );
}

const emailSchema = z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254) });

/** Auth sends the confirmation; nothing changes until it is followed. */
export async function changeEmailAction(org: string, input: unknown): Promise<ActionResult<undefined>> {
  const parsed = parseForm(emailSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  return mutate(
    org,
    "changeEmail",
    async ({ db }) => {
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) return fail("Your session expired. Sign in again.");
      if (auth.user.email?.toLowerCase() === parsed.value.email) return fail("That is already your address.");
      /* The host the person is on (A16): cookies are per host, so a buyer-host
         user confirms on the buyer host, as sign-in already does. */
      const callback = new URL("/auth/callback", authOrigin((await headers()).get("host"), siteUrl()));
      const { error } = await db.auth.updateUser({ email: parsed.value.email }, { emailRedirectTo: callback.toString() });
      /* Never Supabase's text (pass 23, A6): for an address that already has an
         account it says so, which made this form a way to check whether
         anybody is a Huntloop customer. That case reads as a success, worded
         so it stays true. The code is logged. */
      if (error) console.error("[auth] email change refused", error.code ?? "unknown", error.status ?? "");
      const outcome = emailChangeOutcome(error);
      if (outcome !== "sent") return fail(outcome);
      return ok(
        undefined,
        `Check ${parsed.value.email}. If that address can be used, your account changes to it once you follow the link we sent.`,
      );
    },
    OWN,
  );
}
