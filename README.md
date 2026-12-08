# Huntloop

AI-native sales intelligence. Most tools help salespeople *find* prospects; Huntloop
exists to explain **why a prospect is worth contacting right now**.

> **SIGNAL → CONTEXT → INTENT → OPPORTUNITY**

The unit of the product is a **qualified opportunity with evidence**, not a lead. Three
rules follow from that and are load-bearing everywhere in this repo:

1. **Fact ≠ inference ≠ unknown.** Every claim carries which one it is. An inference is
   never silently promoted to a fact, and "we don't know" is a valid answer.
2. **Scores are explainable.** Eight named dimensions, each shown, with no invented
   weights presented as the model's arithmetic. An unmeasured dimension reads UNKNOWN,
   never zero.
3. **Why now.** A strong opportunity has a recent trigger, and old evidence stops
   counting as current.

And one property that compounds over time: **it measures its own learning.** Every
change Huntloop learns from outcomes is approved by a person, tested against a
held-back group, judged statistically, and kept only if the data agrees. A change that
hurts (including one that raises bounces, unsubscribes or spam complaints) is switched
off automatically, habits learned from people's edits are tested the same way, a weekly
check says when scores stop predicting replies, and the next analysis is told what worked
and what failed. See [The learning loop](docs/architecture/learning-loop.md). Built and validated
in simulation; not yet run on live customer data.

**New here?** Start with the [master system guide](HUNTLOOP_MASTER_SYSTEM_GUIDE.md): every screen, button and job in plain language, with what is built and what is only planned.

### Documents, in precedence order

1. **[HuntLoop - Master Product, Technical & Engineering Context.md](HuntLoop%20-%20Master%20Product,%20Technical%20&%20Engineering%20Context.md)**: governing product intent. What the product *is*.
2. [Project_Creation.md](Project_Creation.md): execution spec: phases, cost model, UI states, API shape. Authoritative where it does not contradict the above.

The code always outranks both on the question of what exists. A requirement
described in a document is not evidence that it is implemented.

What is built today: every destination in the sidebar. All **nineteen** read
through `apps/web/lib/data/*`, so each one is either showing rows from your
database or rendering `DemoFigures` to say it is not. There is no third state
where invented numbers are presented as real. Nothing is marked "Soon";
`NAV-01` fails the build if a nav item points at a route that does not exist.

What is *not* built is the part that needs something outside the app: nothing
scans a source until a clock calls `/api/jobs/tick`, and there is no payment
path at all. Sending and inviting **do** work, `send_message` drives the
Gmail and Outlook adapters, and `inviteMemberAction` enforces the seat quota.
See [audit/BACKLOG.md](audit/BACKLOG.md).

## Stack

| Layer | Choice |
|---|---|
| Frontend | Next.js 16 (App Router, Turbopack), TypeScript, Tailwind v4 |
| Backend | Supabase: Postgres + Auth + Storage, tenant isolation via RLS |
| Jobs | Durable queue in Postgres, driven by `/api/jobs/tick` |
| AI | Claude (Anthropic) |

## Layout

```
apps/web            Next.js app: marketing + product + admin
packages/ui         Design system: tokens + components
packages/db         Migrations, RLS policies, Supabase clients
```

The design system's color and chrome derive from Supabase; the dashboard
information architecture derives from Kima BD OS. Tokens are canonical in
`packages/ui/src/tokens.css`. See [Design system](docs/architecture/design-system.md).

Semantic rule:

- **green**: system state, primary action, and a **source-verified fact**
- **violet**: a model produced this, which includes every **inference**
- **gray**: **unknown**: nothing on file

The epistemic half of that rule is not decoration. Colour is the fastest place an
inference could quietly become a fact, so the palette carries the distinction too.

Priority (`HOT` / `WARM` / `WATCH` / `IGNORE`) is a fifth, ranked scale that aliases
existing hues. It always ships with the word and a dot shape as well as the colour, so
nothing in this UI is communicated by colour alone.

## Local development

Requires Node 22.12+. The version in `package.json`'s `engines` field. The
floor is 22.12 because Sentry 11 supports Node 22 only from 22.12, and it is
above 20 because `packages/ai` and `packages/db` run their test suites through
`node --experimental-strip-types`, which lands in 22.6.

```bash
npm install
cp .env.example apps/web/.env.local   # then fill it in
npm run dev
```

- App: http://localhost:3100
- Design system gallery: http://localhost:3100/kitchen-sink

```bash
npm run typecheck   # all workspaces
npm run build       # production build
```

```bash
npm test
```

`npm test` runs the migrations against a real Postgres, PGlite, in-process, so
no server or Docker is needed, and asserts the rules the schema is supposed to
enforce: a fact cannot exist without a source, an unmeasured score dimension
stays NULL rather than becoming 0, a scoped memory cannot be subject-less, and
**org A cannot read or write org B**. That last one runs as a non-superuser role
so RLS genuinely applies; run it before every merge.

It also fails the build if anything under `apps/` imports the service-role
client, which bypasses RLS and is the one thing that can turn the tenant
boundary back into a matter of discipline.

Branching, commit conventions, what CI gates, and which paths need a pull
request are in [CONTRIBUTING.md](CONTRIBUTING.md).

## Connecting Supabase

The app runs on demo data until Supabase is connected and migrated. Follow
[SETUP.md](SETUP.md): it covers the steps that need a human: choosing a
project, copying keys, running the migrations, and creating your first login.

Three commands do the parts that don't:

```bash
npm run db:doctor       # which migrations this project has actually had applied
npm run db:seed         # one worked organisation, three opportunities
npm run db:seed -- --reset
```

`db:doctor` exists because migrations are applied by hand, one file at a time,
and a half-applied schema does not announce itself. The app's own probe checks
one table and will happily report a project missing the rate-limit migration as
fully migrated. It is not hypothetical; it is the state this repo's configured
project was found in.

`db:seed` writes rows shaped to exercise the states the interface has to tell
apart: a fresh trigger with a named decision maker, a contact with no verified
address, and an opportunity with no buyer and three score dimensions left
unmeasured. It is idempotent and scoped to one organisation.

## Status

Every screen is built, and so are the engine, twenty-one AI tasks, the data
providers, mailbox sending and reply reading, HubSpot sync and the Exchange.
All of it is tested against stand-ins. Production runs none of it yet: no
clock, AI, data, mailbox or email service is configured there. The current
picture, and what only the owner can unblock, is in
[docs/status](docs/status/README.md).

Production runs release 0.14.0 with all 105 migrations applied (8 December
2026). The newest parts are the shared company record (Knowledge Network,
migrations 0101 to 0104, off until `HUNTLOOP_KN_INGEST=on`) and the data
consent and contribution engine (0105): purpose-by-purpose permissions in
Settings → Your data & visibility, confirmed addresses, Reveal work email and
Find professionals. How contact data is gathered, shared and withdrawn is in
[docs/data-intelligence](docs/data-intelligence/HUNTLOOP_DATA_INTELLIGENCE_MASTER_PLAN.md).

Four things have never run, and it is worth knowing which:

- **No AI task has called the real API.** Every one is tested against a
  scripted client. Add `ANTHROPIC_API_KEY` and they run for the first time.
- **No load test.** The rate limiter is proven by database-level tests and by
  nothing driving it through HTTP.
- **The Content-Security-Policy is report-only.** It carries a per-request
  nonce and passes its whole suite under `CSP_ENFORCE=true`; enforcing it in
  production is a deliberate later step. See SETUP.md step 8.
- **Nothing has ever been charged.** There is no payment path. The pricing
  page says so on the page rather than offering a button that would not work.

### Before this is offered to anyone

An earlier design, UX, privacy and compliance audit of the whole repository
(`PROJECT_AUDIT.md`, archived at the `pre-cleanup` tag) reviewed the promises. The engineering came out well; the gap it found
is that the product's public promises were ahead of its deployment. Most of
that is now closed: retention and erasure have controls, the quotas the
pricing page names are enforced, an email cannot leave without an unsubscribe
link and a postal address, but one thing is not, and cannot be from inside
this repository:

**The legal pages are drafts.** `/privacy`, `/terms` and `/acceptable-use`
exist and everything in them about what the software does is accurate and
checked. Fifteen facts only the business can supply (entity name, registered
address, jurisdiction, contact addresses, the lawful basis for prospect data
and others listed by `LEGAL-01`)
are marked `REQUIRES LEGAL REVIEW` rather than guessed. Until they are filled
in, `apps/web/lib/legal.ts` keeps the pages out of the index and out of the
footer, and `LEGAL-02` fails the build if that stops being true. Fill in
`IDENTITY` and they publish themselves.

### Verifying it

```bash
npm run verify          # typecheck · lint · tests · audit · build · bundle budget
npx playwright test     # browser tests, desktop and mobile
```

See [docs/status](docs/status/README.md) for where things stand,
[audit/FINDINGS.md](audit/FINDINGS.md) for the audit program's findings, and [docs/OPERATIONS.md](docs/OPERATIONS.md) for backups,
schema drift, and the API-surface decision.

## Deploying to Vercel

This is an npm-workspaces monorepo, so the defaults do not work:

| Setting | Value |
|---|---|
| Framework Preset | **Next.js** (not "Other") |
| Root Directory | **`apps/web`** (not `./`) |
| Install Command | leave default: Vercel installs from the workspace root |

Add every variable from `.env.example` under Project → Settings →
Environment Variables. `SUPABASE_SECRET_KEY` must never carry the
`NEXT_PUBLIC_` prefix.

Set `NEXT_PUBLIC_SITE_URL` to the production origin. Without it, canonical and
Open Graph URLs fall back to the per-deployment Vercel host, or to
`localhost:3100`: and get published that way. See `apps/web/lib/site-url.ts`.

### The heartbeat

Something has to call `/api/jobs/tick` on a schedule. Nothing in the
engine runs without it: the sweepers that notice an overdue source, a due
send, an unread reply or a stale signal are all enqueued by that endpoint, so
a deployment without the cron is one that processes whatever it is handed and
never notices anything. An engine that looks healthy in every log line and
does nothing.

Today the clock is `.github/workflows/tick.yml`, which calls the endpoint
every five minutes. `apps/web/vercel.json` has no `crons` block, because
Vercel's Hobby plan allows one run a day. The workflow needs:

- **`CRON_SECRET`**, set on the Vercel project and as a GitHub secret. The
  route refuses to run without it rather than skipping the check. See the
  reasoning in `api/jobs/tick/route.ts`.
- **`HUNTLOOP_URL`**, a GitHub variable holding the production origin
  (`https://huntloop.pro`; the `www` host redirects and fails).

GitHub runs a five-minute schedule only every few hours, so treat it as a
stopgap. Drive the same endpoint from Inngest (`INNGEST_EVENT_KEY` and
`INNGEST_SIGNING_KEY`; `/api/inngest` serves the identical tick) or from a
paid Vercel plan's cron. The steps are in
[The heartbeat](docs/operations/heartbeat.md).

## Credits

Created and designed by **Chandra Mani Sharma**, the product thinking,
design, architecture and connecting of the overall Huntloop system, including
the Huntloop mark. Third-party licences are in [NOTICE](NOTICE).
