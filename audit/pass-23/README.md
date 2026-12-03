# Pass 23: authentication and account management

**Date:** 2026-12-03 · **Commit:** `ceaac7d` (main, clean) · **Scope:** sign-up, sign-in,
existing-account and email detection, duplicate accounts, email verification, passwords,
recovery, Google sign-in, two-step sign-in, sessions, persistent login, sign-out, account
and workspace switching, invitations, email change, account deletion, and every
auth-related redirect.

**Method:** I read every file on the auth path (listed at the end), ran the auth unit
suites (46/46 pass), and ran two probes against all 87 migrations in the PGlite harness.
One suspected bug was disproved by a probe and is listed as such. I did not test against a
live Supabase project, so anything that depends on dashboard settings is marked
**config, unverified**.

---

## 1. How it is built

| Piece | Design |
|---|---|
| Identity | Supabase Auth. **Passwordless by design**: email magic link + optional Google OAuth. No password is stored, so there is no password creation, strength rule, reset or "forgot password" flow. That is a deliberate decision (`AuthForm.tsx` header), not a gap |
| Sign-up vs sign-in | One server action, `sendMagicLink`. `/signup` sends `shouldCreateUser: true`, `/login` sends `false` |
| Email verification | Implicit: an account only becomes usable by clicking a link sent to the address. Google addresses come pre-verified |
| Duplicate accounts | Supabase keeps one `auth.users` row per email. Emails are trimmed and lower-cased (`emailSchema`). Google and email sign-in for the same address resolve to the same user (Supabase links verified identities automatically) |
| Existing-account detection | Deliberately **not revealed**. Sign-in to an unknown address says "check your email", same as a known one (`sign-in-outcome.ts`) |
| Session | `@supabase/ssr` cookies, PKCE flow, refreshed by `proxy.ts` on each request via `getUser()` (server-verified, not `getSession()`) |
| Two-step | TOTP, up to 2 authenticators; the proxy sends `aal1` sessions to `/login/verify`, and migration 0077 makes RLS require `aal2` too |
| Persistent login | Cookies last 400 days (the SDK default); refresh tokens rotate |
| Sign-out | `POST /auth/signout` only (never GET), with an optional safe `next` |
| Account switching | No multi-account. Changing account = sign out, then sign in. **Workspace** switching: the `WorkspaceSwitcher`, `/orgs`, and a remembered last workspace (`huntloop.org` cookie, re-checked against memberships) |
| Redirects | `safeNextPath` (same-origin paths only, with backslash and control-char rejection) on every `next`. Callback → explicit `next`, else `resolveDestination()` (no org → `/welcome`, one → its home, several → `/orgs`) |

### What is solid (checked, no action needed)

- **Open redirects:** every `next` goes through `safeNextPath`, both before the email goes out and when it comes back. The callback treats "unsafe" the same as "missing", so a rejected path cannot become a surprise destination. `?d=` is put through `canonicalizeDomain` before it is shown.
- **Enumeration:** sign-in, sign-up and rate-limit replies look the same whether or not the account exists, and provider messages are never echoed. (One exception: A6.)
- **Guard design:** the proxy uses `getUser()` (server-verified). Its matcher is an exclusion list, so new routes are guarded by default. Unknown paths give anonymous visitors a 404 rather than a sign-in wall. RLS is the real boundary.
- **Sign-out:** POST only, so `<img>` and prefetch cannot log anyone out. Same-site=Lax means a cross-site POST arrives without the session cookie.
- **Invitations:** the invite token is a capability, but accepting needs the invitee's own session and a matching email (`lower()` compared in `accept_invitation`). Anonymous invitees go to `/signup`, not `/login`, which would otherwise refuse to send them a link. A wrong-account sign-out returns them to the invitation. The page is `noindex` and `no-referrer`.
- **Two-step:** `getUser()` factors mean a factor added on another device applies at once. Half-finished enrolments don't count. Removing a factor needs a current code, and Supabase also requires `aal2`. Rate-limit refusals get their own message. 0077 closes the PostgREST bypass for every tenant table and the 21 SECURITY DEFINER gates.
- **Removed members and deleted workspaces:** the remembered-workspace cookie is re-checked against live memberships, so it can never strand anyone on a 404.
- **Last owner:** a removed owner can't be counted as a co-owner to orphan a workspace. **Probe-disproved:** `delete_own_account`'s own count ignores `deleted_at`, but a later trigger refuses the delete ("A workspace needs at least one owner").
- **Production with no auth configured** answers 503 instead of showing the demo at the real domain.

---

## 2. Findings

Severity: **P1** fix before real users · **P2** fix soon · **P3** polish/hardening.

### P1

**A1. Magic links fail when opened in a different browser or app than the one that asked for them.**
`createServerClient` uses the PKCE flow by default (`@supabase/ssr` sets `flowType: "pkce"`), so the code verifier is a cookie in the browser that submitted the form. Common real cases: requested on a laptop and opened on a phone; requested in mobile Safari and opened in the Gmail app's in-app browser; requested in one browser profile and opened in another. Each one fails at `exchangeCodeForSession` and lands on `/login?error=invalid_link`, whose copy says *"expired or was already used"*, which is wrong. The only acknowledgement is the buyer-path copy (`signup/page.tsx:63`, "Open the sign-in email on this device").
*Fix:* switch the email templates to a token-hash link (`{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=…`) and add a route that calls `verifyOtp({ token_hash, type })`. That works on any device. Keep `/auth/callback` for Google (OAuth PKCE is fine, because it never leaves the browser).

**A2. Corporate link scanners can use up the link before the person clicks it.**
The emailed link is a GET to Supabase's `/verify` endpoint, which spends the one-time token. Microsoft Defender Safe Links, Mimecast and similar tools open every link in an incoming email, and the audience is people at work (the field is labelled "Work email"). The person then gets "expired or already used".
*Fix:* fold this into A1. The token-hash link should open a Huntloop page that shows a **"Sign in"** button, and only a POST calls `verifyOtp`. Scanners don't submit forms. Alternatively, offer the 6-digit `{{ .Token }}` code in the email as a fallback that can be typed in.

**A3. A first-step session can delete the account.** *Probe-confirmed.*
`delete_own_account()` (0029:228) is SECURITY DEFINER and checks only `auth.uid()`. It never calls `mfa_satisfied()`, so 0077 doesn't cover it. Probe: a user with a verified authenticator and an `aal1` token called it, and their `auth.users` row was deleted. So anyone with access to the inbox but not the authenticator can permanently erase the account through PostgREST. The app's own button is behind the proxy, so this needs a direct API call, which is exactly the threat 0077 was written for.
*Fix (migration, needs owner):* `if not public.mfa_satisfied() then raise …` at the top of `delete_own_account`. Then sweep the other SECURITY DEFINER functions that check `auth.uid()` without the helpers (`accept_invitation`, `create_organization`, `claim_research`, and others) and decide for each one. Add the case to `verify-migrations/mfa-0077.ts`.

**A4. Sign-out can leave you signed in while telling you that you are signed out.**
`signout/route.ts:23` calls `signOut()` and ignores the result. The SDK's default scope is `global`. When the server call fails (network blip, Supabase 5xx), the SDK *keeps the local session* and returns an error. The route then redirects to `/login` anyway, and the cookies are still valid. On a shared computer that's a real exposure.
*Fix:* `const { error } = await supabase.auth.signOut({ scope: "local" })` (see A5). If there's still an error, delete every `sb-*` cookie in the response yourself. Always clear the cookies before redirecting.

**A5. Signing out on one device signs you out everywhere.**
The same call uses the SDK's default `global` scope, which revokes every session on every device (the SDK's own docstring warns about this). Nobody chose this on purpose: there's no comment and no copy that tells the user.
*Fix:* `scope: "local"` for the Sign out button. If wanted, add an explicit "Sign out of all other devices" on Settings → You (`scope: "others"`). That also gives people the session-revocation control they currently lack (see A13).

### P2

**A6. Changing your email repeats Supabase's message, which reveals whether an account exists.**
`profile-actions.ts:91` returns `error.message` raw. For an address that's already registered, Supabase says so. Anyone can sign up, open Settings → You and use it to check whether an address has an account, which defeats the care taken in `sign-in-outcome.ts`. Lines 31 and 65 also echo database messages.
*Fix:* map known codes (`email_exists`, rate limits, invalid email) to fixed sentences and log the code, following the pattern in `actions.ts`.

**A7. The most common failures show the wrong explanation.**
`callback/route.ts:42` handles exactly two cases: no `code`, and an exchange error. But:
- **Expired or used link:** Supabase redirects with `error=access_denied&error_code=otp_expired` and **no code**. The user sees *"That sign-in link was incomplete… cut off when it was copied"*.
- **Google cancelled or denied:** same shape, same wrong copy, when it should say "Google sign-in didn't finish".
- **Cross-device (A1):** shown as "expired or already used".
*Fix:* read `error_code` and `error` in the callback and map them to `invalid_link` / `oauth` / a new `other_device` code with honest copy ("Open the link in the browser you requested it from, or request a new one here"). This becomes unnecessary for magic links once A1 is done.

**A8. Two-step users skip their last-used workspace, and with several workspaces they skip the picker.**
At `aal1`, RLS hides every membership (0077), so `resolveDestination()` in the callback (`callback/route.ts:73`) concludes "no workspace" and sends the person to `/welcome`. The proxy then sends them to `/login/verify?next=/welcome`. After the code, `/welcome` (`welcome/page.tsx:89`) forwards them to `memberships[0]`. That ignores the `huntloop.org` cookie, the `/orgs` picker and the buyer-workspace home. In practice, every returning two-step user who signs in from `/login` lands in their *oldest* workspace.
*Fix:* in the callback, check `needsSecondStep(user.factors, session.access_token)` first. If it's true, redirect to `/login/verify?next=/orgs`. `/orgs` resolves the right place once memberships are visible (or point `next` at a small `/go` route that calls `resolveDestination()`).

**A9. Signed-in visitors to `/login` and `/signup` get the form again.**
Nothing redirects them or says they're already signed in. Following the "Sign in" link from the landing page while signed in shows a blank form, and submitting it sends a pointless email. That costs one of the 2 per hour on the built-in sender.
*Fix:* in both pages, if `getUser()` returns a user, show "You're signed in as x@y — **Continue** / **Use another account**" (Continue = `resolveDestination()`, the other = a sign-out POST with `next=/login`). Don't auto-redirect, because "Use another account" is how people switch.

**A10. Setup docs leave out the Redirect URLs allow-list.** *Config, unverified.*
If `emailRedirectTo` isn't in Supabase's **Authentication → URL Configuration → Redirect URLs** list, Supabase silently uses the Site URL. The link then lands on `/` with an unused `?code=`, and the person is simply not signed in, with no error at all. `SETUP.md` covers Google and rate limits but never Site URL or Redirect URLs. The buyer host (`authOrigin`) and each preview origin need entries too.
*Fix:* add a "URL configuration" block to SETUP.md Step 5 (`https://<prod>/auth/callback`, the buyer-host callback, `http://localhost:3100/auth/callback`, and the preview wildcard). Also add a check in `scripts/live-check.ts` if the Management API is available.

**A11. Sign-up has no protection against bots or abuse.** *Config.*
Anyone can make `/signup` send email to any address, within Supabase's per-project limits. Once custom SMTP is in place (SETUP.md says it has to be), the only cap is whatever is set in the dashboard. The result is email-bombing third parties, burning sender reputation, and filling `auth.users` with unconfirmed rows.
*Fix:* turn on Supabase's CAPTCHA (Cloudflare Turnstile is free and invisible) and pass `captchaToken` in `signInWithOtp`. Set the SMTP email rate on purpose, as SETUP.md already warns. Schedule a cleanup for unconfirmed users older than N days.

**A12. Session cookies can be read by JavaScript and last 400 days.**
`@supabase/ssr` defaults to `httpOnly: false` (`constants.js:7`) so that a browser client can read them. **The app no longer has a browser client** (`packages/db/src/browser.ts` is imported by nothing), so the exposure has no purpose: any XSS can lift the refresh token and keep the account for as long as the token chain lives. CSP is report-only unless `CSP_ENFORCE=true`.
*Fix:* pass `cookieOptions: { httpOnly: true, secure: production, sameSite: "lax" }` in `createTenantClient` (`server.ts:24`) and in the proxy's `createServerClient` (`proxy.ts:319`). Delete `browser.ts`, or add a lint rule against importing it. Turn on `CSP_ENFORCE` in production once the reports are clean.

**A13. People can't see or end their other sessions, and there's no inactivity limit.** *Config + product.*
There's no "where you're signed in" list (Supabase doesn't expose one to users) and no "sign out other devices" button (A5 adds it). Refresh tokens never expire by default, so a session idle for a year still works. Supabase Pro offers **time-box** and **inactivity timeout**.
*Fix:* decide a policy (e.g. 30-day inactivity timeout, 90-day time-box) and set it in the dashboard. Add `scope: "others"` sign-out. Also sign out other sessions automatically when the email changes or two-step is turned on.

**A14. No self-service recovery from a lost authenticator.**
The only paths are a spare authenticator or emailing an operator (`verify/page.tsx` copy), and there's no operator tool in the repo for removing a factor: it's a dashboard action. That's acceptable at this stage only if it's written down.
*Fix (smallest):* add an operator runbook entry in docs (verify identity → Supabase dashboard → Users → remove factor → audit note). Later: one-time recovery codes generated at enrolment.

### P3

| # | Finding | Fix |
|---|---|---|
| A15 | Account deletion (`PrivacyControls.tsx:371`) navigates to `/login` without signing out. The `sb-*` cookies stay behind (harmless, because `getUser()` fails for a deleted user, but untidy). The sole-owner case now raises the trigger's message, so the action's `/sole owner/` branch never matches and the copy reads "That account could not be deleted: A workspace needs…" | POST to `/auth/signout` after success. Match the trigger's wording too |
| A16 | Changing your email uses `siteUrl()` rather than `authOrigin()` for the redirect, so a buyer-host user confirms on the main host (cookies are per host) | Use `authOrigin(host, siteUrl())`, as in sign-in |
| A17 | The "check your email" copy says "It expires in an hour". That's the Supabase default, but it's set in the dashboard, not in code | Note it in SETUP.md next to A10, or drop the duration |
| A18 | `proxy.ts:340` makes a network `getUser()` call on every matched request, including anonymous visitors to marketing pages. That costs latency, and an auth outage counts as "everyone signed out" | Skip it when there's no `sb-` cookie. Consider `getClaims()` with asymmetric JWT signing keys, which verifies locally |
| A19 | Sign-out leaves the `huntloop.org` cookie, so on a shared device the next person's picker can show "Last used" on a slug that isn't theirs (no access, just the badge) | Clear it in `/auth/signout` |
| A20 | Callback, sign-out, `sendMagicLink` and `verifySecondStep` have **no tests**. The only full-flow test is the live two-step test | Unit-test the callback's branches (no code / error / unsafe next / resolve) and sign-out (error path clears cookies), then one Playwright journey with Supabase's local Inbucket: sign-up → link → `/welcome` → sign out → sign in → dashboard |

---

## 3. Journey matrix

| Journey | State | Notes |
|---|---|---|
| New user, email sign-up, same browser | ✅ | → `/welcome` |
| New user, email sign-up, link opened elsewhere | ❌ | A1, A7 |
| Corporate inbox with link scanner | ❌ | A2 |
| Returning user, sign-in, one workspace | ✅ | → remembered/only workspace |
| Returning user, several workspaces | ✅ | → last used, else `/orgs` |
| Returning user with two-step | ⚠️ | Works, but lands in the oldest workspace (A8) |
| Unknown address on `/login` | ✅ | Says "sent" (enumeration-safe), offers sign-up |
| Existing address on `/signup` | ✅ | Signs them in, no duplicate |
| Google, new or existing address | ✅ | Same account as email. Shown only when `NEXT_PUBLIC_AUTH_GOOGLE=true` |
| Google cancelled | ⚠️ | Wrong copy (A7) |
| Expired/used link | ⚠️ | Wrong copy (A7) |
| Deep link while signed out → sign in → back | ✅ | Path and query kept, validated |
| Invitation, no account | ✅ | → `/signup?next=/invite/…` → accept |
| Invitation, wrong account signed in | ✅ | Sign out returns to the invite |
| Signed-in user opens `/login` | ⚠️ | A9 |
| Sign out | ⚠️ | All devices (A5); can silently fail (A4) |
| Change account | ✅ | Via sign out (no multi-account, by design) |
| Change workspace | ✅ | Switcher, `/orgs` |
| Change email | ⚠️ | Leaks existence (A6); host (A16) |
| Turn on / use / remove two-step | ✅ | RLS-enforced, except A3 |
| Lost authenticator | ⚠️ | Manual only (A14) |
| Delete account | ⚠️ | aal1 can do it (A3); cookies (A15) |
| Removed from a workspace while signed in | ✅ | Cookie re-checked; layout 404s |
| Session expires mid-use | ✅ | Proxy refresh; actions say "Your session expired" |
| Password create / reset | n/a | Passwordless by design |

---

## 4. Fix status (same day)

| # | Status | Where |
|---|---|---|
| A1, A2 | **Code done; owner switches it on** by changing three email templates (SETUP.md Step 5). `/auth/callback` forwards `token_hash` links to `/login/confirm`, where a POST button calls `verifyOtp`. Old links keep working until then | `app/auth/callback/route.ts`, `app/(auth)/login/confirm/*`, `confirmEmailLink` in `app/(auth)/actions.ts` |
| A3 | **Migration written, not applied** (`0088_mfa_remaining_gates.sql`): `delete_own_account`, `advance_onboarding` and `write_audit_log` refuse first-step sessions of enrolled people. 7 new checks in `verify-migrations/mfa-0088.ts`, suite 919/919 | Owner go-ahead before push |
| A4, A5, A19 | Fixed: `signOut({ scope: "local" })`, then every `sb-*-auth-token*` cookie and `huntloop.org` deleted whatever the server answered | `app/auth/signout/route.ts`, `lib/sign-out.ts` |
| A6, A16 | Fixed: `emailChangeOutcome` (an existing address reads as success, worded to stay true), and the redirect uses `authOrigin` | `settings/you/profile-actions.ts`, `lib/sign-in-outcome.ts` |
| A7 | Fixed: `error_code=otp_expired` → `invalid_link`, other provider errors → `incomplete`, `pkce_code_verifier_not_found` → `other_device`, each with its own copy | `lib/auth-callback.ts`, `login/page.tsx` |
| A8 | Fixed: a session that owes the second step goes to `/login/verify?next=/orgs?continue=1`, and `/orgs?continue=1` runs the resolver after the code | `lib/data/landing.ts`, `orgs/page.tsx` |
| A9 | Fixed: `SignedInNotice` on `/login` and `/signup` (Continue / Use another account) | `app/(auth)/SignedInNotice.tsx` |
| A10, A17 | Documented (Redirect URLs, the buyer host, OTP expiry) | `SETUP.md` Step 5 |
| A12 | Fixed: `httpOnly: true` in `createTenantClient` and the proxy. `browser.ts` is still in the package but imported by nothing | `packages/db/src/server.ts`, `proxy.ts` |
| A15 | Fixed: deletion signs this browser out, and the last-owner trigger's refusal reads plainly | `settings/privacy/actions.ts` |
| A20 | Fixed at route level: `lib/auth-routes.test.ts` runs both route handlers through every branch (callback failures, safe/unsafe next, token-hash forward; sign-out scope, cookie deletion on a server refusal, invite/another-account returns). A browser journey against a real Supabase is still not automated | `lib/auth-routes.test.ts`, `auth-callback.test.ts`, `sign-out.test.ts` |
| A11 | **Code done; owner switches it on**: Turnstile on both forms (and the resend form), token passed as `captchaToken`, `captcha_failed` explained, CSP opened only while the key is set | `app/(auth)/Turnstile.tsx`, `lib/csp.ts`, docs/operations/accounts.md |
| A13 | Fixed in the app: **Sign out of other devices** (Settings → You, audited as `security.signed_out_elsewhere`). Timeouts are a dashboard setting; recommended values in the runbook | `settings/you/SessionsCard.tsx`, `session-actions.ts` |
| A14 | Runbook written: out-of-band identity check, factor and session removal, record-keeping | docs/operations/accounts.md |
| A18 | Fixed: the proxy calls `getUser()` only when an `sb-*-auth-token` cookie is present | `proxy.ts`, `hasSessionCookie` in `lib/sign-out.ts` |

## 5. Recommended order (as written before the fixes)

1. **A4 + A5** (one line in `signout/route.ts` plus cookie clearing): no migration.
2. **A1 + A2 + A7**: token-hash confirm page with a POST button, new email templates (dashboard), honest error codes. The biggest effect on real sign-in success.
3. **A3**: migration (owner applies), plus the SECURITY DEFINER sweep and a test in `mfa-0077.ts`.
4. **A6, A8, A9, A12**: code only, small.
5. **A10, A11, A13, A14**: dashboard settings and docs, owner actions.
6. **A20** tests, then the P3s.

## Files read

`apps/web/proxy.ts`, `app/(auth)/{actions.ts,auth-state.ts,AuthForm.tsx,layout.tsx,login/page.tsx,login/verify/*,signup/page.tsx}`,
`app/auth/{callback,signout}/route.ts`, `app/_components/SignOutButton.tsx`, `app/invite/[token]/*`, `app/(app)/orgs/page.tsx`,
`app/(onboarding)/welcome/{page,layout}.tsx`, `app/(app)/[org]/settings/you/{profile-actions,two-step-actions}.ts`,
`app/(app)/[org]/settings/privacy/actions.ts` (+ `PrivacyControls.tsx` call site), `app/(app)/[org]/team/actions.ts` (removal),
`lib/{safe-next,sign-in-outcome,two-step,protected-routes,buyer-host,site-url,csp,validation}.ts`, `lib/data/destination.ts`,
`packages/db/src/server.ts`, migrations `0001`, `0007`, `0029`, `0077`, `SETUP.md` §5, `@supabase/ssr` 0.12.7 and `auth-js` 2.119.2 sources.
