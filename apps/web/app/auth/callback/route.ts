import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createTenantClient } from "@huntloop/db";
import { safeNextPath } from "../../../lib/safe-next";
import { callbackFailure, emailLinkParams, exchangeFailure } from "../../../lib/auth-callback";
import { landingPath } from "../../../lib/data/landing";

/**
 * Where the magic link and the OAuth redirect land.
 *
 * Exchanges the one-time code for a session, sets the cookies, then forwards
 * the user on.
 *
 * ── The forwarding used to be the bug ────────────────────────────────────
 *
 * `NAV-01`. This route forwarded to `safeNextPath(next)`, which returns `"/"`
 * when there is no `next` — and `app/page.tsx` redirected `"/"` to `/login`.
 * So the last step of a successful sign-up was a redirect back to the sign-in
 * page. An explicit `next` still wins — it is how an invitation link survives
 * a round trip through email, and how a deep link a user bookmarked comes back
 * to them. Only the *absent* case resolves (`lib/data/landing.ts`).
 *
 * ── Token-hash email links (pass 23, A1/A2) ──────────────────────────────
 *
 * The email templates link here with `token_hash` and `type` appended to the
 * redirect address. That link is not redeemed on a GET: mail scanners open
 * every link in a message, and a GET that spends the token signs the scanner
 * in and leaves the person an "already used" link. It forwards to the confirm
 * page, where a button does it, and that works in any browser on any device,
 * which the PKCE `code` does not. See SETUP.md, Step 5.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next");

  /** Same-origin *paths* only — see `lib/safe-next.ts`. */
  const safeNext = safeNextPath(next);

  const emailLink = emailLinkParams(searchParams.get("token_hash"), searchParams.get("type"));
  if (emailLink) {
    const confirm = new URL("/login/confirm", origin);
    confirm.searchParams.set("token_hash", emailLink.tokenHash);
    confirm.searchParams.set("type", emailLink.type);
    if (safeNext !== "/") confirm.searchParams.set("next", safeNext);
    return NextResponse.redirect(confirm);
  }

  if (!code) {
    /* An expired link and a cancelled Google sign-in both arrive here with
       an error and no code. No detail goes into the URL either way. */
    const failure = callbackFailure({ error: searchParams.get("error"), errorCode: searchParams.get("error_code") });
    return NextResponse.redirect(`${origin}/login?error=${failure ?? "missing_code"}`);
  }

  const store = await cookies();
  const supabase = createTenantClient({
    getAll: () => store.getAll().map((c) => ({ name: c.name, value: c.value })),
    setAll: (all) => {
      for (const c of all) store.set(c.name, c.value, c.options);
    },
  });

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    // The kind only, never the reason text, in the URL.
    return NextResponse.redirect(`${origin}/login?error=${exchangeFailure(error.code)}`);
  }

  /*
   * `safeNextPath` returns "/" for both "no next was given" and "the next
   * given was unsafe", and those are not told apart: both fall through to the
   * resolver, which only ever returns paths this app owns.
   */
  return NextResponse.redirect(`${origin}${await landingPath(supabase, safeNext)}`);
}
