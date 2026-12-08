"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, mutate, ok, type ActionResult } from "../../../../../lib/data/org";
import { headers } from "next/headers";
import { siteUrl } from "../../../../../lib/site-url";
import { authOrigin } from "../../../../../lib/buyer-host";
import { emailChangeOutcome } from "../../../../../lib/sign-in-outcome";
import { cleanAvatarDataUrl } from "../../../../../lib/avatar";
import { parseForm, profileDetailsSchema, youStepSchema } from "../../../../../lib/validation";
import { hasProfileDetailsSchema } from "../../../../../lib/data/onboarding-schema";
import { hasConsentSchema } from "../../../../../lib/data/consent";

/** The seven layouts the CHECK allowed before 0102. */
const PRE_0102_ROLES = new Set(["founder", "sales", "sdr", "gtm_generalist", "revops", "marketing", "agency"]);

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
      const role =
        PRE_0102_ROLES.has(parsed.value.role) || (await hasProfileDetailsSchema(db)) ? parsed.value.role : "gtm_generalist";
      const { data, error } = await db
        .from("profiles")
        .update({ full_name: parsed.value.fullName, role })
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

/**
 * The optional professional details (0102): title, department, seniority,
 * employment type, specialisations, and whether they may improve matching
 * across workspaces (never name or email; off until turned on here).
 */
export async function saveProfileDetailsAction(org: string, input: unknown): Promise<ActionResult<undefined>> {
  const parsed = parseForm(profileDetailsSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  const v = parsed.value;
  return mutate(
    org,
    "saveProfileDetails",
    async ({ db }) => {
      if (!(await hasProfileDetailsSchema(db))) return fail("These details can be saved once the latest database update is applied.");
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) return fail("Your session expired. Sign in again.");
      /* Whitespace runs collapse to one space. (This read /s+/ until 0105's
         review, which replaced every letter "s" with a space.) */
      const specializations = [...new Set(v.specializations.map((s) => s.trim().replace(/\s+/g, " ")).filter(Boolean))];
      /* 0105: consent is recorded by consent_set, with its history, and
         consent_set keeps network_consent in step. Before 0105 the column is
         written directly, as it was. */
      const engine = await hasConsentSchema(db);
      const { data, error } = await db
        .from("profiles")
        .update({
          job_title: v.jobTitle || null,
          department: v.department,
          seniority: v.seniority,
          employment_type: v.employmentType,
          specializations,
          ...(engine
            ? {}
            : { network_consent: v.networkConsent, network_consent_at: v.networkConsent ? new Date().toISOString() : null }),
        })
        .eq("id", auth.user.id)
        .select("id, network_consent")
        .maybeSingle();
      if (error) return fail(`Your details could not be saved: ${error.message}`);
      if (!data) return fail("Your profile could not be found.");
      if (engine && (data as { network_consent?: boolean }).network_consent !== v.networkConsent) {
        const { error: consentError } = await db.rpc("consent_set", {
          p_purpose: "matchmaking",
          p_granted: v.networkConsent,
          p_scope: null,
          p_fields: null,
          p_surface: "profile",
          p_org: null,
        });
        if (consentError) return fail("Your details were saved, but the matching choice could not be. Try again.");
      }
      revalidatePath(`/${org}/settings/you`);
      return ok(undefined, "Details saved.");
    },
    OWN,
  );
}
