import { SECOND_STEP_PATH } from "./two-step";

/**
 * The decisions the sign-in landing routes make, kept pure so they are tested
 * (pass 23, A1/A2/A7/A8). `auth/callback`, the email-link confirm page and its
 * action all ask the same questions; three answers would drift.
 */

/** The `?error=` codes `/login` knows how to explain. Never provider detail. */
export type SignInError = "invalid_link" | "missing_code" | "oauth" | "other_device" | "incomplete";

/**
 * Supabase came back with an error instead of a code.
 *
 * It does that for the two commonest failures: an email link that expired or
 * was used already (`error_code=otp_expired`), and a Google sign-in that was
 * cancelled or refused. Both used to arrive at "no code" and be explained as
 * a link that was cut off when it was copied, which was true of neither.
 */
export function callbackFailure(params: { error?: string | null; errorCode?: string | null }): SignInError | null {
  const { error, errorCode } = params;
  if (!error && !errorCode) return null;
  if (errorCode === "otp_expired" || errorCode === "flow_state_expired" || errorCode === "flow_state_not_found") {
    return "invalid_link";
  }
  return "incomplete";
}

/**
 * Exchanging the code failed. The verifier half of PKCE lives in a cookie of
 * the browser that asked for the link, so a link opened in another browser,
 * another device or a mail app's own browser fails here, and saying "expired"
 * sent people to request link after link that failed the same way.
 */
export function exchangeFailure(code: string | null | undefined): SignInError {
  return code === "pkce_code_verifier_not_found" ? "other_device" : "invalid_link";
}

/**
 * Where to resolve a signed-in person's destination once their memberships
 * are readable. A protected page, so the request guard sends a first-step
 * session to the second step before it runs; see `app/(app)/orgs/page.tsx`.
 */
export const CONTINUE_PATH = "/orgs?continue=1";

/**
 * Where a fresh session goes, or null for "ask `resolveDestination`".
 *
 * A session that still owes the second step goes straight there. Resolving
 * first was the bug (A8): at `aal1` the database hides every membership
 * (0077), so the resolver answered "no workspace", the person was sent to
 * `/welcome`, and after the code `/welcome` forwarded them to their oldest
 * workspace, past the remembered one and past the picker.
 */
export function postSignInPath(safeNext: string, owesSecondStep: boolean): string | null {
  if (owesSecondStep) {
    const verify = new URLSearchParams({ next: safeNext !== "/" ? safeNext : CONTINUE_PATH });
    return `${SECOND_STEP_PATH}?${verify.toString()}`;
  }
  return safeNext !== "/" ? safeNext : null;
}

/** The email-link kinds the confirm page redeems. Anything else is refused. */
const EMAIL_LINK_TYPES = ["email", "magiclink", "signup", "invite", "email_change"] as const;
export type EmailLinkType = (typeof EMAIL_LINK_TYPES)[number];

/**
 * A token-hash email link (A1/A2): `token_hash` and `type`, both shaped as
 * Supabase writes them, or null.
 */
export function emailLinkParams(tokenHash: unknown, type: unknown): { tokenHash: string; type: EmailLinkType } | null {
  if (typeof tokenHash !== "string" || !/^[A-Za-z0-9_-]{10,256}$/.test(tokenHash)) return null;
  if (typeof type !== "string" || !(EMAIL_LINK_TYPES as readonly string[]).includes(type)) return null;
  return { tokenHash, type: type as EmailLinkType };
}
