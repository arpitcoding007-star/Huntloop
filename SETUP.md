# Setup: the bits only you can do

Everything in here needs a human: a password, a click in someone else's
dashboard, or a decision. Nothing in this file can be done from code.

Work top to bottom. Each step says **why**, so if something looks wrong you can
tell whether it matters.

---

## Where this stands right now

Checked against your project on **2026-08-15**. Steps 1, 2 (partly), 3, 4 and 6
are already done. Re-check any time with:

```bash
npm run db:doctor
```

| Step | State |
|---|---|
| 1 · Which project | **Done.** `hnoycsbdddpmsivtmrws`, and it holds nothing but Huntloop. See the note in step 1 |
| 2 · Keys in `.env.local` | **Three of five.** URL, publishable and secret keys are set. `DATABASE_URL` and `ANTHROPIC_API_KEY` are empty |
| 3 · Create the tables | **Behind: 0001–0010 applied, 0011–0029 not** (checked 2026-09-28 with `db:doctor`). Run `npm run db:doctor -- --bundle` and paste `packages/db/pending-migrations.sql` into the SQL editor, one transaction. Also still to check: `select * from cron.job` |
| 4 · Check it worked | **Done.** No orange banner; the app reads real rows |
| 5 · Make a login work | **An account exists for `arpitcoding007@gmail.com`**, created by the seed. Sign in with a magic link. No password was ever set |
| 6 · Set up your organisation | **Done by the seed**, not by hand: `acme`, with three worked opportunities |
| 7 · CI | Runs on push. Branch protection still needs a repo admin |
| 8 · Enforce the CSP | Not started: needs a Sentry DSN first |

**Step 3 is behind again.** Nineteen migrations were written after it was
last applied: onboarding, the workspace directory, CRM, data rights and the
discovery engine all read tables that do not exist on the live project yet,
and each of those screens fails or falls back until the bundle above is run.
After that, what is left is an **`ANTHROPIC_API_KEY`** (step 2). Without one, nothing refuses and
nothing is charged. Each AI screen shows a worked example *labelled as one*,
because `isAiConfigured()` is checked before anything is spent or counted.
That labelling is the §7 rule applied to ourselves: an app with no key must say
it has no key, not invent a company profile.

Add the key and the same screens call Opus for real, metered against the
counters step 3 just created.

---

## Production: one chain, and how to check it

The intended chain is **GitHub `main` → one Vercel project → Supabase
`hnoycsbdddpmsivtmrws` → integrations → `https://huntloop.pro`** (the move from `seefluence.com` is complete).

As of the 2026-09-28 audit it was split: two Vercel projects deployed every
push (`huntloop` in the *huntloop* team, which owns the domain but had never
built successfully from Git, and `huntloop-web` in a personal account, which
built fine but served only `*.vercel.app`). Pick one, give it every variable in
`.env.example`, point the domain at it, and disconnect Git from the other.

What the code now guarantees about production (`VERCEL_ENV=production`):

- **No demo at the real domain.** Missing Supabase variables, an unmigrated
  database, or a half-migrated one answers **503** on app, login and
  onboarding routes instead of fixtures. The landing and legal pages stay up.
  Previews and local builds still get the demo. See `SERVED_WHILE_NOT_READY`
  in `apps/web/proxy.ts`.
- **The job tick is reachable.** `/api/jobs/tick` and `/api/inngest` are no
  longer behind the login redirect; they authenticate their own callers.
- **`/kitchen-sink` is 404.**
- **`GET /api/health`** reports the commit, the database state
  (`unconfigured` / `none` / `partial` / `complete`) and which integrations
  have keys (booleans only, never values) and `jobs.queue`
  (`ok` / `stalled` / `unknown` / `unchecked`): `stalled` when a due job has
  waited over 15 minutes. 200 when the core chain works and the queue is
  moving, 503 when it does not. Point an uptime monitor at it: it is the
  alarm for a tick that never arrives, which the tick cannot raise itself.
  Without `Authorization: Bearer $CRON_SECRET` it answers only `ok`, the
  version and the commit (PROD-007); the status code is the same either way.
- **`npm run db:seed` refuses the production project** unless passed
  `--i-know-this-is-production`.

The job heartbeat is `.github/workflows/tick.yml`. It needs, on the GitHub
repository (owner account. Collaborators cannot set secrets):

```bash
gh secret set CRON_SECRET -R arpitcoding007-star/Huntloop
```

```bash
gh variable set HUNTLOOP_URL -R arpitcoding007-star/Huntloop --body "https://huntloop.pro"
```

`CRON_SECRET` must be the same value as on the production Vercel project.

---

## Before you start

Open a terminal in the project folder and check the app still works:

```bash
npm run verify
```

That runs six things: types, lint, tests, the audit, the build, and the bundle
budget. It should end without errors. If it doesn't, stop and say so, don't
carry on top of a broken build.

---

## Step 1: Decide which Supabase project to use

**Done: but read this once, because it was the riskiest step in the file.**

Your `apps/web/.env.local` points at project `hnoycsbdddpmsivtmrws`.

The build plan mentions you already run Supabase in production for another
product (TruChat). If that were the same project, running Huntloop's migrations
would have added about 40 tables into a live database, which is very hard to
undo.

**It is not.** The project was inspected before anything was written to it, and
every table in it belongs to Huntloop. If you ever point this repo at a
different project, do that check again first. `npm run db:doctor` lists what
is there.

<details>
<summary>If you do want a separate project instead</summary>

Go to [supabase.com/dashboard](https://supabase.com/dashboard) → **New
project**. Name it `huntloop-dev`. Choose a region near you. Save the database
password somewhere safe. You cannot see it again later. Then redo steps 2, 3
and 6 against it.

</details>

---

## Step 2: Copy four values into `.env.local`

**Partly done.** Three of the four are already in `apps/web/.env.local`:
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and
`SUPABASE_SECRET_KEY`. **`DATABASE_URL` is the one still missing**, and it is
the one that lets a command line create tables, which is why step 3 is still a
copy-and-paste job.

In the Supabase dashboard for the project you chose:

1. Click **Project Settings** (the gear, bottom left).
2. Click **API**.
3. Copy these two:
   - **Project URL** → paste after `NEXT_PUBLIC_SUPABASE_URL=`
   - **`publishable` / `anon` key** → paste after
     `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=`
   - **`secret` / `service_role` key** → paste after `SUPABASE_SECRET_KEY=`
4. Now click **Database** (still under Project Settings).
5. Find **Connection string**, choose the **URI** tab.
6. Copy it → paste after `DATABASE_URL=`
7. In that pasted line, replace `[YOUR-PASSWORD]` with the database password
   from Step 1.

The file lives at `apps/web/.env.local`.

> **Why `DATABASE_URL` is separate:** the two keys talk to Supabase's web API,
> which can read and write rows but cannot *create tables*. Creating tables
> needs a direct database connection. That's this fourth value, and it's the
> one currently missing.

⚠️ **Never paste any of these into a chat, a ticket, or a screenshot.** The
`secret` key ignores all the security rules and can read every customer's data.

### And one more, for the AI

Huntloop's research runs on Claude. Without a key, the screens that use a model
work but show a labelled worked example instead of a real answer, they never
pretend otherwise.

1. Go to [console.anthropic.com](https://console.anthropic.com) → **API keys**
   → **Create key**
2. Paste it after `ANTHROPIC_API_KEY=` in the same `.env.local`

> **This one costs money**, unlike the Supabase keys on a free project.
> Researching one company is a few cents. There is no budget cap in the code
> yet, that is on the plan and not built, so treat the key as spendable and
> don't put it on a shared machine.

The same warning applies: never paste it anywhere.

---

## Step 3: Create the tables

> **Not done. `0007`, `0008`, `0009` and `0010` have never been applied to the
> live project.**
>
> This section said "all five are applied" for most of this project's life, and
> it was true when written. It stopped being true four migrations ago and
> nobody noticed, because `db:doctor` was itself hard-coded to five files, so
> it printed *All 5 migrations applied* against a database missing half its
> schema. A green tick asserting something nobody had checked, which is exactly
> the failure this tool exists to catch in others.
>
> `db:doctor` now reads the directory and fails if a file on disk has no probe,
> so this cannot recur. **Run it before believing anything in this file.**

Check the real state any time:

```bash
npm run db:doctor
```

It prints one line per migration and names any that are missing.

To apply what is missing, in the Supabase dashboard:

1. Click **SQL Editor** in the left sidebar.
2. Click **New query**.
3. Open the first missing file under `packages/db/migrations/` in your editor.
4. Select all of it, copy, paste into the SQL Editor, click **Run**.
5. It should say *Success*.
6. Repeat for each remaining file, **in numerical order**.

Then re-run `npm run db:doctor`. It should report every migration applied.

What each of the outstanding ones adds, so the order is obviously not
arbitrary:

| File | What it adds | What does not work without it |
|---|---|---|
| `0007` | `profiles`, `invitations`, usage counters and quota functions | Inviting a teammate; every quota check falls back to unlimited |
| `0008` | Engine columns, the claimable job queue, unsubscribe and suppression | The whole background engine. `claim_job_executions` does not exist, so the tick claims nothing |
| `0009` | Service-role halves of the accounting functions | The engine cannot meter itself: it has no session, so the public functions refuse it |
| `0010` | Scoring-rule effects, learning runs and findings, the backlog cap | Scoring rules, the Learn screen, and memory ingestion |

`0005` and `consume_rate_limit()` *have* been driven against the live project:
it exists, it refuses a caller it cannot identify, `prune_rate_limits()` runs,
and the refused call wrote no counter row. So the deployed function is this
repo's function, not just a name PostgREST exposes. That claim is about `0005`
alone and does not extend to the four above.

> **`0005` is not optional.** It creates the counters that cap how many AI
> calls an organisation can make per hour, and the `consume_rate_limit()`
> function the app calls before every model call. Without it, a deployment
> *with an AI key* **refuses those calls** rather than making them uncapped:
> each one is a real, paid model call, and a spend cap that isn't there is not
> a cap. Without a key it never gets that far; see step 2.

> **Why the order matters:** later files point at tables the earlier ones make.
> Run `0003` first and it fails, because the thing it references isn't there
> yet. `0006` needs `prune_rate_limits()`, which `0005` creates.

**One extra check after `0006`. Still outstanding.** Run this in the SQL
editor:

```sql
select * from cron.job;
```

You should see a job named `prune-rate-limits`. That half of `0006` has never
been exercised by any test, the test database has no `pg_cron`, and it cannot
be checked from the command line either: `cron.job` is not reachable through
PostgREST, which is why `db:doctor` prints `[?]` against `0006` rather than
`[ok]`. This is the only place it gets confirmed. If the list is empty, `0006`
printed a notice instead of scheduling, and the counter table will grow
forever.

**If a step fails:** stop. Don't run the next one. Copy the red error message
and send it over. Half-applied migrations are much easier to fix immediately
than after another has run on top, which is exactly the state this project was
found in, and what `npm run db:doctor` now exists to catch.

---

## Step 4: Check it worked

**Already true**, but here is the test.

Restart the app:

```bash
npm run dev
```

Open <http://localhost:3100/acme/opportunities>.

**Before Step 3** there was an orange bar at the top saying *"Supabase is
connected, but the migrations haven't been applied yet."*

**Now** that bar is gone and you should see three companies, Alphio AI,
Northwind Logistics, Cormorant Health, with priorities, scores and trigger
ages. Those are real rows, put there by `npm run db:seed`.

> The app deliberately tells you when it's showing pretend data. It will never
> show you made-up numbers without saying so. No banner means the numbers came
> from your database.

> **The banner cannot tell you about `0005`.** It reports whether the schema
> exists at all, and `0001`–`0004` were enough to satisfy it. That gap is what
> `npm run db:doctor` is for.

---

## Step 4b: The seeded data, and how to remove it

`npm run db:seed` writes one organisation (`acme`) with three worked
opportunities, chosen to exercise the states the interface has to tell apart:
a fresh trigger with a named decision maker, an older one with a contact but no
verified address, and a stale one with no buyer identified and several score
dimensions deliberately left unmeasured.

```bash
npm run db:seed                       # re-run any time; it replaces its own rows
npm run db:seed -- --reset            # remove the organisation and everything in it
npm run db:seed -- --slug other       # a second org, for testing the 404 guard
```

It touches nothing outside the organisation it names. `--reset` deletes that
organisation and lets the database's cascades remove the rest; it leaves the
login account alone, because that may be a real account.

**It is demonstration data, and it is not labelled as such inside the app**: 
those rows look exactly like real ones, because that is what makes them useful
for checking the screens. Run `--reset` before you put real customers in.

---

## Step 5: Make a login work

**An account already exists for `arpitcoding007@gmail.com`.** The seed created
it, marked the address confirmed, and made it the **owner** of `acme`, that
membership is what lets you see the seeded opportunities at all, because
without one the app answers 404 for every page under `/acme`.

**No password was ever set**, and there is no password field in this app by
design. To sign in:

1. Go to <http://localhost:3100/login>
2. Type `arpitcoding007@gmail.com`, click the button
3. Click the link in your inbox

If you would rather that account did not exist, delete it under
**Authentication → Users** in the Supabase dashboard and sign up normally
below. `npm run db:seed -- --reset` does *not* remove it, deleting someone's
login is not something a seed script should decide.

To create any other account:

1. Go to <http://localhost:3100/signup>
2. Type your email, click **Create account**
3. Check your inbox for a sign-in link and click it
4. Then run `npm run db:seed -- --email that@address` to join it to `acme`

**If no email arrives:** Supabase's built-in email sender only allows a few
messages per hour and often lands in spam. Check spam first. If it's still
missing, go to **Authentication → Providers** in the dashboard and confirm
**Email** is switched on.

**To make "Continue with Google" work** (optional):

1. Dashboard → **Authentication** → **Providers** → **Google** → toggle on
2. It asks for a Client ID and Secret. Get those from
   [console.cloud.google.com](https://console.cloud.google.com) →
   *APIs & Services* → *Credentials* → *Create OAuth client ID* → *Web
   application*
3. In Google, set the **Authorised redirect URI** to the callback URL Supabase
   shows you on that same Providers page
4. Paste the Client ID and Secret back into Supabase and save

### URL configuration and email templates: check these before going live

**Redirect URLs.** Under **Authentication → URL Configuration**, set **Site
URL** to the production origin and add every address a sign-in can come back
to under **Redirect URLs**:

| Add | Why |
|---|---|
| `https://<production domain>/auth/callback` | Production |
| `https://<buyer domain>/auth/callback` | Only if `HUNTLOOP_BUYER_HOST` is set: cookies are per host, so its sign-ins come back to it |
| `https://*-<your team>.vercel.app/auth/callback` | Preview deployments |
| `http://localhost:3100/auth/callback` | Development |

A redirect address that is missing from this list fails *silently*: Supabase
sends the person to the Site URL instead, the code is never exchanged, and
they are simply not signed in, with no error anywhere.

**Email templates** (pass 23, A1/A2). Under **Authentication → Emails**,
change the link in three templates so that it ends at Huntloop's confirm page
instead of spending the token on Supabase's side:

| Template | Link |
|---|---|
| Magic link | `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email` |
| Confirm signup | `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email` |
| Change email address | `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email_change` |

`{{ .RedirectTo }}` is the `/auth/callback?next=…` address the app asked for,
so the `&` is right. The default `{{ .ConfirmationURL }}` link has two faults
this fixes. It only works in the browser that asked for it (the PKCE
verifier is a cookie there), so a link opened on a phone or in a mail app's
own browser fails. And it is spent by a GET, so the corporate mail filters
that open every link in a message (Microsoft Defender Safe Links, Mimecast)
use it up before the person clicks. The new link opens `/login/confirm`, where
a **Sign in** button redeems it, in any browser. Until the templates change,
the old links keep working exactly as before.

The emails say a link lasts an hour. That is **Email OTP Expiration** under
**Authentication → Providers → Email** (3600 seconds by default). Keep the
two in step.

**Bot check and session lifetime.** Turning on Cloudflare Turnstile for
sign-up and sign-in (`NEXT_PUBLIC_TURNSTILE_SITE_KEY` plus a dashboard
switch, which go together), the recommended session timeouts, and what to do
for somebody who lost their authenticator are in
[docs/operations/accounts.md](docs/operations/accounts.md).

### Sign-in rate limits: check these before going live

Sending a magic link is an unauthenticated action that causes an email to be
sent, so it needs a limit. **Supabase already enforces one**, which is why
there is no code for this in the repo. A second limiter in the app would
duplicate it and do a worse job, because a serverless function cannot reliably
identify the caller's IP.

Defaults worth knowing:

| | Default |
|---|---|
| Emails per hour (built-in sender) | **2** |
| OTP / magic links per hour, project-wide | 30 |
| Per-user window between requests | 60 seconds |
| Verification attempts per hour, per IP | 360 |

Adjust under **Authentication → Rate Limits**.

> **The one that will bite you.** The built-in email sender's limit of 2 per
> hour is unusable for real signups, so you will move to custom SMTP, and at
> that moment the email cap becomes *yours* to set. Set it deliberately when
> you do. The protection does not disappear loudly; it disappears by becoming
> whatever your SMTP provider's ceiling happens to be.

---

## Step 6: Set up your organisation

**Already done for `acme`, by the seed.** This step is how you would make a
real one: and worth walking through once, because it is the flow your future
users see.

Signing up creates a *user*. It does not create a *company* for that user to
belong to. Go to <http://localhost:3100/welcome> and follow the four steps:

1. **Organisation**: type a name. Watch the URL preview underneath; that
   becomes your web address and can't be changed afterwards.
2. **Your company**: paste your website. Huntloop shows what it understood.
   Fix anything wrong; everything later is built on this.
3. **Ideal customer**: who to hunt for, what makes them ready to buy, and who
   is never a fit. All editable.
4. **Sources**: where to look. Remove any you don't want, add your own.

That's it. You land on the Command Center.

> **No SQL needed.** Earlier versions of this guide asked you to paste a query
> here; the sign-up screen now does it, running as *you*, so the same security
> rules that protect everything else apply to it too.

> **Nothing in steps 2–4 is saved yet.** The choices aren't written to the
> database; step 1 is the only one that is, once the migrations are applied.
> Step 2 now has a real brain if you added an AI key. A model actually reads
> your site: but the result lives only in the page you're looking at.

> **Why a 404 and not "access denied"** if you visit an org you're not in: if
> the app said *"that organisation exists but you can't see it"*, anyone could
> guess names and work out who your customers are. A 404 gives nothing away.

---

## Step 7: Turn on CI (optional but worth it)

There's a file at `.github/workflows/ci.yml` that runs all the checks whenever
you push code.

It works automatically **if** your code is on GitHub. If it isn't yet:

1. Make an empty repository on GitHub, **private**
2. Follow the "push an existing repository" commands GitHub shows you
3. Push. Then look at the **Actions** tab. You should see the checks running

No secrets or setup needed. The tests use a pretend database that runs inside
the test itself.

---

## Step 8: Turn the Content-Security-Policy on (after a week, not today)

The app already sends a full CSP with a per-request nonce. It ships in
**observation mode**: violations are reported and nothing is blocked. That is
deliberate, and the delay before enforcing it is the point of this step.

A wrong CSP does not fail loudly. It blocks one script on one route, the page
renders perfectly, and nothing responds to a click. So it watches first.

**Where the reports go.** Browsers POST them to `/api/csp-report`, which
forwards them to Sentry as warnings tagged `csp_directive`. No Sentry DSN means
no reports. Set `SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN` first or this step
proves nothing.

**When to flip it.** After roughly a week of real use with no reports you did
not expect. Then set, in your hosting environment:

```bash
CSP_ENFORCE=true
```

**Before you flip it,** run the browser suite against an enforcing build, this
is the rehearsal, and it is the same check CI runs in observation mode:

```bash
CSP_ENFORCE=true npx playwright test e2e/csp.spec.ts
```

That suite asserts the things a static reading cannot: that the nonce reaches
Next's inline hydration scripts, that a real page renders with no violation,
and that the app still hydrates under the policy. It has already caught two
failures that looked fine on paper. Statically prerendered pages cannot carry
a per-request nonce (which is why `app/layout.tsx` sets `force-dynamic`), and
`upgrade-insecure-requests` is ignored in report-only mode and warns about it
on every page load.

**If something breaks after enforcing**, unset `CSP_ENFORCE` and redeploy. You
are back to observation mode in one deploy, with the violation in Sentry
naming the directive.

---

## What still won't work after all this

Being straight with you, because a half-working thing that looks finished is
worse than a thing that says what it is. Re-checked against the code on
19 Nov 2026; the earlier version of this table described September.

**Built and tested:** every sidebar destination; onboarding (your company, ICP,
sources), which saves as it goes; discovery (the **Hunt now** button and the
scheduled sweep); scoring, why-now and evidence; the AI agent on each
opportunity; sending through Gmail or Outlook with an approval gate,
suppression and one-click unsubscribe; inbox sync; HubSpot sync; the Command
Center, Performance and Ops, all reading your database.

What that does **not** yet mean:

| Thing | State |
|---|---|
| **Live vendors** | Anthropic, Apollo, Hunter, ZeroBounce, HubSpot, Gmail, Outlook, Resend and Inngest are tested against scripted clients only. None has been run against a real account. Add one key at a time and watch the first calls. |
| **Without an AI key** | Every model screen shows a worked example **labelled as one**. Nothing is charged and nothing is saved as if it were real. |
| **Without a heartbeat** | Nothing runs on a schedule, and queued work (sends, syncs, follow-ups, research) waits until something drives the tick. Configure one: [The heartbeat](docs/operations/heartbeat.md). |
| **Billing** | Not built, by decision. Plans and limits exist and are enforced; nothing takes payment. |
| **Buyer side (the Exchange)** | Not built, by decision, until the demand test has run. |
| **Legal pages** | Exist but stay unpublished until the facts in `apps/web/lib/legal.ts` are filled in. |

Current status: docs/status (archived at the `pre-cleanup` tag).

---

## If you get stuck

Send:

1. Which step number you were on
2. The exact red error text (screenshot is fine)
3. What `npm run verify` says

**Never send:** the contents of `.env.local`, or anything labelled *secret* or
*service_role*.
