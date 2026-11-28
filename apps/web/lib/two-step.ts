import { z } from "zod";

/**
 * Two-step sign-in: an authenticator-app code after the email link (ML-2).
 *
 * ── What it is built on ──────────────────────────────────────────────────
 *
 * Supabase Auth's own factors (TOTP). The secret lives in `auth.mfa_factors`,
 * which no application role can read; Huntloop never sees it after showing it
 * once as a QR code. A session's access token says how it was signed in: the
 * `aal` claim is `aal1` after the email link and `aal2` once a factor's code
 * has been verified. That claim is what the request guard reads.
 *
 * ── Why this module is pure ──────────────────────────────────────────────
 *
 * The guard in `proxy.ts` and the second-step page both need the same answer
 * to "must this session pass the second step before it may go on?", and the
 * answer has to be right for the edge cases (an unverified factor left over
 * from an abandoned set-up; a token with no `aal` claim at all). One function,
 * tested here, so the two callers cannot disagree.
 *
 * ── What it does not do ──────────────────────────────────────────────────
 *
 * The guard is a convenience, not the security boundary (see `proxy.ts`).
 * With only this, a first-step session could still call the REST API
 * directly with its token. Making the database refuse that is ML-2b, a
 * migration that requires `aal2` in the membership helpers for anyone with a
 * verified factor.
 */

/** Where a first-step session is sent. Under `/login`, which is public. */
export const SECOND_STEP_PATH = "/login/verify";

/** The issuer shown in authenticator apps beside the account. */
export const TOTP_ISSUER = "Huntloop";

/** At most this many authenticators per person: one, and a spare device. */
export const MAX_AUTHENTICATORS = 2;

/** A six-digit code. Spaces are dropped, because apps show "123 456". */
export const totpCodeSchema = z
  .string()
  .transform((s) => s.replace(/\s+/g, ""))
  .pipe(z.string().regex(/^\d{6}$/, "Enter the six-digit code from your authenticator app."));

/** A display name for one authenticator, so a person can tell two apart. */
export const authenticatorNameSchema = z
  .string()
  .trim()
  .min(1, "Name this authenticator, for example “Phone”.")
  .max(40, "Keep the name under 40 characters.");

export interface FactorLike {
  id: string;
  factor_type?: string;
  status?: string;
  friendly_name?: string | null;
  created_at?: string;
}

/** The `aal` claim of an access token, or null when it has none or is unreadable. */
export function tokenAssurance(accessToken: string | null | undefined): "aal1" | "aal2" | null {
  const payload = accessToken?.split(".")[1];
  if (!payload) return null;
  try {
    /* `atob`, not `Buffer`: this runs in the request proxy, which may not be Node. */
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(payload.length / 4) * 4, "=");
    const json = JSON.parse(atob(base64)) as { aal?: unknown };
    return json.aal === "aal1" || json.aal === "aal2" ? json.aal : null;
  } catch {
    return null;
  }
}

/** Authenticator-app factors that finished set-up. Unverified ones protect nothing. */
export function verifiedAuthenticators<F extends FactorLike>(factors: readonly F[] | null | undefined): F[] {
  return (factors ?? []).filter((f) => f.factor_type === "totp" && f.status === "verified");
}

/**
 * Whether this session must pass the second step before it may go on.
 *
 * True only when the person has a verified authenticator **and** the session
 * has not been raised to `aal2`. A token with no `aal` claim is treated as
 * first-step: failing toward the extra step is the safe direction.
 */
export function needsSecondStep(factors: readonly FactorLike[] | null | undefined, accessToken: string | null | undefined): boolean {
  if (verifiedAuthenticators(factors).length === 0) return false;
  return tokenAssurance(accessToken) !== "aal2";
}
