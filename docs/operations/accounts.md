# Accounts: sign-in protection, sessions and lost authenticators

What an operator sets up and does for Huntloop's sign-in. The design (email
links and Google, no passwords, an optional authenticator app) is in
`apps/web/app/(auth)/AuthForm.tsx` and the audit that shaped this page is
[audit/pass-23](../../audit/pass-23/README.md). The first-time dashboard steps
(Redirect URLs, email templates, rate limits) are in [SETUP.md](../../SETUP.md),
Step 5.

## Bot check on sign-up and sign-in (Cloudflare Turnstile)

Without it, anyone can make `/signup` send email to any address, up to the
project's email limit, which after the move to custom SMTP is whatever you set.
Turnstile is free and usually invisible.

1. Cloudflare dashboard → **Turnstile** → **Add widget**. Hostnames: the
   production domain, the buyer domain if `HUNTLOOP_BUYER_HOST` is set, and
   `localhost` if you want it in development. Mode: **Managed**.
2. Supabase → **Authentication → Attack Protection** → enable CAPTCHA
   protection, provider **Turnstile**, paste the **secret key**.
3. Vercel → set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` to the **site key**, then
   redeploy (it is inlined at build time).

Do 2 and 3 in the same window. Step 2 alone refuses every sign-in ("The check
that you're not a bot didn't finish"); step 3 alone shows a widget whose answer
nobody checks. The CSP opens `frame-src` and `connect-src` to
`challenges.cloudflare.com` only while the site key is set.

Google sign-in is not covered: Supabase does not take a CAPTCHA token for
OAuth, and Google does its own checks.

## Session lifetime

Defaults, unchanged by the app: the session cookie lasts 400 days, the access
token an hour, and the refresh token until it is used or revoked. So a device
that is never signed out stays signed in.

**Recommended** (Supabase → **Authentication → Sessions**, Pro plan):

| Setting | Value | Why |
|---|---|---|
| Inactivity timeout | 30 days | A laptop untouched for a month signs in again |
| Time-box user sessions | 90 days | Even an active session proves the inbox again each quarter |
| Single session per user | Off | People use a laptop and a phone |

People can also end their own sessions: **Settings → You → Signed-in devices →
Sign out of other devices** (`scope: "others"`). The Sign out button ends only
the current browser. Revoking a session stops its refresh; an access token
already issued lasts out its hour.

## A person who lost their authenticator

The second-step page tells them to use a spare authenticator if they added one,
and otherwise to contact Huntloop. There are no recovery codes, so this is a
manual, rare, high-trust action.

1. **Confirm it is them, out of band.** The request must come from the
   account's email address *and* be confirmed another way: a reply from a
   workspace owner who knows them, or a call to a number already on record.
   Someone who controls only the inbox is exactly who two-step is meant to stop,
   so an email alone is not enough.
2. Supabase → **Authentication → Users** → find the address → **MFA factors**
   → delete the authenticator. (SQL equivalent, service role:
   `delete from auth.mfa_factors where user_id = '<id>';`.)
3. End their existing sessions (service role):
   `delete from auth.sessions where user_id = '<id>';`. Their refresh tokens
   stop working; any access token already issued lasts out its hour.
4. Record it: a row in that workspace's audit trail is not possible from the
   dashboard, so note the request, who confirmed it and when in the support
   ticket.
5. Tell them to sign in with the email link and set up an authenticator again,
   with a spare this time (Settings → You allows two).

The database enforces the second step (`0077`, `0088`), so removing the factor
is what lets them in: there is no app-side switch to flip.
