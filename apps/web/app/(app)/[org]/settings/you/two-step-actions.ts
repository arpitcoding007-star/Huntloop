"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { recordAudit } from "../../../../../lib/data/audit";
import { fail, mutate, ok, type ActionResult } from "../../../../../lib/data/org";
import { parseForm } from "../../../../../lib/validation";
import {
  authenticatorNameSchema,
  MAX_AUTHENTICATORS,
  TOTP_ISSUER,
  totpCodeSchema,
  verifiedAuthenticators,
} from "../../../../../lib/two-step";

/**
 * Two-step sign-in on Settings → You (ML-2): add an authenticator app,
 * confirm it with a code, remove it with a code.
 *
 * Every write is the caller's own factor in Supabase Auth, so every member
 * may manage theirs, viewers included, as with the profile (`minRole:
 * "viewer"`). Nothing is stored in Huntloop's tables: the secret is shown
 * once, as a QR code and as text, and after that only Supabase holds it.
 */
const OWN = { minRole: "viewer" as const };

const startSchema = z.object({ name: authenticatorNameSchema });
const confirmSchema = z.object({ factorId: z.string().uuid("That set-up has expired. Start again."), code: totpCodeSchema });
const removeSchema = z.object({ factorId: z.string().uuid("Choose an authenticator to remove."), code: totpCodeSchema });

export interface PendingAuthenticator {
  factorId: string;
  /** An `<img>`-ready SVG, base64 so nothing in the markup can end the URL early. */
  qr: string;
  /** The same secret as text, for apps without a camera. */
  secret: string;
}

/** Supabase returns the QR code as raw SVG behind a `utf-8,` data prefix. */
function svgDataUrl(qr: string): string {
  const svg = qr.replace(/^data:image\/svg\+xml;utf-8,/, "");
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

export async function startAuthenticatorAction(org: string, input: unknown): Promise<ActionResult<PendingAuthenticator>> {
  const parsed = parseForm(startSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  return mutate(
    org,
    "startAuthenticator",
    async ({ db }) => {
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) return fail("Your session expired. Sign in again.");
      const factors = auth.user.factors ?? [];
      if (verifiedAuthenticators(factors).length >= MAX_AUTHENTICATORS) {
        return fail(`You already have ${MAX_AUTHENTICATORS} authenticators. Remove one to add another.`);
      }
      /* A set-up that was started and never confirmed protects nothing and
         holds its name; clear it so starting again just works. */
      for (const f of factors) {
        if (f.factor_type === "totp" && f.status !== "verified") await db.auth.mfa.unenroll({ factorId: f.id });
      }
      const name = parsed.value.name;
      if (factors.some((f) => f.status === "verified" && f.friendly_name === name)) {
        return fail(`You already have an authenticator called “${name}”. Give this one another name.`, { name: "Choose another name." });
      }
      const { data, error } = await db.auth.mfa.enroll({ factorType: "totp", friendlyName: name, issuer: TOTP_ISSUER });
      if (error || !data || data.type !== "totp") {
        console.error("[two-step] enroll refused", error?.code ?? "unknown", error?.status ?? "");
        return fail("Set-up could not start. Try again in a minute.");
      }
      return ok({ factorId: data.id, qr: svgDataUrl(data.totp.qr_code), secret: data.totp.secret });
    },
    OWN,
  );
}

export async function confirmAuthenticatorAction(org: string, input: unknown): Promise<ActionResult<undefined>> {
  const parsed = parseForm(confirmSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  return mutate(
    org,
    "confirmAuthenticator",
    async ({ db, orgId }) => {
      /* Verifying also raises this session to `aal2`, so turning it on never
         sends the person straight to the second-step page. */
      const { error } = await db.auth.mfa.challengeAndVerify({ factorId: parsed.value.factorId, code: parsed.value.code });
      if (error) {
        if (error.code === "mfa_verification_failed") {
          return fail("That code didn’t match. Check the app shows Huntloop, then enter the code showing now.", { code: "Try the current code." });
        }
        console.error("[two-step] confirm refused", error.code ?? "unknown", error.status ?? "");
        return fail("That set-up has expired or was removed. Start again.");
      }
      /* ML-33: a change to how someone signs in is the kind of event an
         administrator looks for after the fact. Recorded in the workspace
         where it was made; the factor itself lives in Supabase Auth. */
      await recordAudit(db, orgId, { action: "security.two_step_enabled", targetType: "user", meta: { factor: parsed.value.factorId } });
      revalidatePath(`/${org}/settings/you`);
      return ok(undefined, "Two-step sign-in is on. Next time you sign in, Huntloop asks for a code after the email link.");
    },
    OWN,
  );
}

/**
 * Removing one needs a current code, from any of the person's authenticators.
 * A signed-in laptop left open should not be enough to turn the protection
 * off; Supabase also refuses it unless the session has passed the second step.
 */
export async function removeAuthenticatorAction(org: string, input: unknown): Promise<ActionResult<undefined>> {
  const parsed = parseForm(removeSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  return mutate(
    org,
    "removeAuthenticator",
    async ({ db, orgId }) => {
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) return fail("Your session expired. Sign in again.");
      const mine = verifiedAuthenticators(auth.user.factors);
      if (!mine.some((f) => f.id === parsed.value.factorId)) return fail("That authenticator is already gone.");

      let confirmed = false;
      for (const f of mine) {
        const { error } = await db.auth.mfa.challengeAndVerify({ factorId: f.id, code: parsed.value.code });
        if (!error) {
          confirmed = true;
          break;
        }
      }
      if (!confirmed) return fail("That code didn’t match any of your authenticators.", { code: "Enter the code showing now." });

      const { error } = await db.auth.mfa.unenroll({ factorId: parsed.value.factorId });
      if (error) {
        console.error("[two-step] remove refused", error.code ?? "unknown", error.status ?? "");
        return fail("The authenticator could not be removed. Try again.");
      }
      await recordAudit(db, orgId, {
        action: "security.two_step_removed",
        targetType: "user",
        meta: { factor: parsed.value.factorId, remaining: mine.length - 1 },
      });
      revalidatePath(`/${org}/settings/you`);
      return ok(
        undefined,
        mine.length > 1 ? "Authenticator removed." : "Two-step sign-in is off. Signing in needs only the email link again.",
      );
    },
    OWN,
  );
}
