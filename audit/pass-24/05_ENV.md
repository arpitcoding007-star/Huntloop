# Pass 24 · Environment inventory and production probe

> Names only. No value appears in this pass. Built from `.env.example`, every `process.env.*` read, `packages/db/src/env.ts`, `vercel.json` and the workflow files, then compared with what production and local report through `/api/health`.

## Where each environment points

| Environment | Database host (from `/api/health`) | Cron secret | Encryption | Integrations |
|---|---|---|---|---|
| Production (`huntloop.pro`, Vercel `huntloop-web`, commit `bba9b73`) | `hnoycsbdddpmsivtmrws.supabase.co`, schema complete through 0093 | missing | off | all off |
| Local (`apps/web/.env.local`, port 3100) | **the same production host**, with the service key | set | on | all off |
| Demo (`scripts/dev-demo*.mjs`, CI, Playwright) | none (fixtures) | n/a | n/a | none by design |
| Preview (Vercel) | Unverified: a local copy of its env pulled on 18 Sep shows a site URL on another domain and no database | — | — | — |

The second row is finding **PROD-010**: local development reads and could write the production database.

## Variables

Legend: Req = required for the product to work in production (P), required only for its feature (F), optional (O), platform-set (V), tooling or tests only (T).

| Name | Where read | Req | In .env.example | Purpose |
|---|---|---|---|---|
| NEXT_PUBLIC_SUPABASE_URL | packages/db/src/env.ts, lib/schema.ts | P | yes | Supabase project URL |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | packages/db/src/env.ts | P | yes | Browser/session key |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | env.ts, lib/schema.ts, lib/data/source.ts | O (legacy alias) | **no** | Fallback for publishable key |
| SUPABASE_SECRET_KEY | env.ts, health route | P | yes | Service role for jobs/admin |
| SUPABASE_SERVICE_ROLE_KEY | env.ts, health, lib/ai/seal.ts, db scripts | O (legacy alias) | **no** | Fallback for secret key |
| DATABASE_URL | migrate.ts, data-request.ts, restore-check.ts; GitHub secret | F (migrations) | yes | Direct Postgres for psql migrations |
| MIGRATIONS_BASELINE | migrate.ts; GitHub var | O | yes | Ledger baseline for a hand-migrated DB |
| NEXT_PUBLIC_SITE_URL | lib/site-url.ts, send-message.ts (unsubscribe), inngest | P | yes | Canonical origin; sends wait without it |
| VERCEL_PROJECT_PRODUCTION_URL | lib/site-url.ts, scripts/audit.mjs | V | no | Fallback origin |
| CRON_SECRET | jobs `cronSecret()`, tick route, health; GitHub secret | P (unless Inngest) | yes | Authenticates `/api/jobs/tick` |
| INNGEST_EVENT_KEY / INNGEST_SIGNING_KEY | jobs `isInngestConfigured`, inngest route | O (alt driver) | yes | Inngest driver |
| INNGEST_API_BASE_URL / INNGEST_BASE_URL / INNGEST_ENV | lib/inngest.ts, inngest route | O | yes (commented) | Inngest origin/branch env |
| MAILBOX_ENCRYPTION_KEY | packages/db/src/crypto.ts, health | P (for mail/CRM) | yes | AES-256-GCM key for OAuth tokens |
| GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET | mailbox gmail adapter, health | F | yes | Gmail OAuth |
| MICROSOFT_CLIENT_ID / MICROSOFT_CLIENT_SECRET | mailbox outlook adapter, health | F | yes | Outlook OAuth |
| ANTHROPIC_API_KEY | packages/ai, health | P (AI stages) | yes | Model calls |
| HUNTLOOP_AI_TIMEOUT_MS | packages/ai | O | yes | Per-call deadline |
| APOLLO_API_KEY | discovery provider, health | F | yes | Company discovery |
| ENRICHMENT_API_KEY | enrich_person, health | F | yes | Hunter contact discovery |
| EMAIL_VERIFICATION_API_KEY | verification, health | F | yes | ZeroBounce |
| RESEND_API_KEY / EMAIL_FROM | jobs email, health | F | yes | Product email |
| EMAIL_REPLY_TO | jobs email | O | yes | Reply-to for product email |
| EXCHANGE_EMAIL_FROM | exchange notifications | O | yes | Exchange sender |
| HUNTLOOP_EXCHANGE | exchange gating | F | yes | Exchange on/off |
| HUNTLOOP_BUYER_HOST | proxy | O | yes | Buyer hostname |
| PUBLIC_RESEARCH_ENABLED / _DAILY_LIMIT / _SALT | jobs public-research, marketing pages | F/O | yes | Public company reader |
| WORKSPACE_PURGE_DAYS | enforce-retention.ts | F | yes | Purge of deleted workspaces (≥30) |
| CSP_ENFORCE | lib/csp / proxy | O | yes | Enforce vs report-only CSP |
| SENTRY_DSN / NEXT_PUBLIC_SENTRY_DSN | sentry configs, engine-monitor, health | P (ops) | yes | Errors + engine monitor |
| SENTRY_ORG / SENTRY_PROJECT / SENTRY_AUTH_TOKEN | next.config.ts | O (build) | yes | Source map upload |
| NEXT_PUBLIC_POSTHOG_KEY / _HOST | analytics, health | O | yes | Product analytics |
| NEXT_PUBLIC_TURNSTILE_SITE_KEY | auth/marketing forms | O | yes | Bot check |
| NEXT_PUBLIC_AUTH_GOOGLE | sign-in | O | yes | Google sign-in button |
| NEXT_PUBLIC_FEEDBACK_URL / _HELP_URL / _SUPPORT_URL | topbar | O | yes | Links |
| NEXT_PUBLIC_HUNTLOOP_DEV_BYPASS | IcpStep.tsx:38-40 (dev only, `NODE_ENV==='development'`) | T | yes | Onboarding gate skip in dev |
| VERCEL_GIT_COMMIT_SHA / VERCEL_ENV / VERCEL_REGION / NEXT_PUBLIC_VERCEL_ENV | health, tick worker id, sentry env | V | partly (SHA only) | Platform metadata |
| NODE_ENV / NEXT_RUNTIME / CI / PORT / TEMP / GITHUB_OUTPUT | framework, scripts | V/T | no | Platform/tooling |
| DEMO_PORT / DEMO_PROD_PORT | scripts/dev-demo.mjs | T | no | Local demo ports |
| ACCESS_TOKEN / SUPABASE_URL / SUPABASE_ANON_KEY | scripts/load-rate-limit.mjs | T | no | Load-test script inputs |
| ORG_ID | *.test.ts only | T | no | Test fixture |
| HUNTLOOP_URL | tick.yml (GitHub variable) | P (GH driver) | no | Tick target; currently `www` (JOBS-002) |
| ENGINE_DRIVER | tick.yml (GitHub variable) | O | no | Skip GH tick when Inngest/Vercel drive |

Flags: read but not in `.env.example`: `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `VERCEL_PROJECT_PRODUCTION_URL`, the GitHub-side `HUNTLOOP_URL` and `ENGINE_DRIVER`, plus tooling vars. In `.env.example` but never read: none. GitHub repo has secret `DATABASE_URL` only (no `CRON_SECRET`) and variable `HUNTLOOP_URL` only.

---

## Production probe (read-only, 7 Dec 2026)

- `GET https://huntloop.pro/api/health` (2026-12-07): `ok:false`, `production:true`, `version 0.7.9`, `commit bba9b73` (= repo HEAD), `siteUrl https://huntloop.pro`, `database.schema complete`, `requiredMigration 0093` (= latest file `0093_erasure_drops_plaintext_suppression.sql`), `serviceKey true`, `jobs.queue ok`, `jobs.heartbeat never`, `cronSecret false`, `inngest false`, `credentialEncryption false`, all integrations false (anthropic, apollo, enrichment, emailVerification, gmail, outlook, sentry, posthog, email).
- `GET https://www.huntloop.pro/api/health` → `308` to the apex.
- `gh run list`: CI green on bba9b73 (9m50s); CI cancelled on 797a371 and a0f7d65, which were deployed anyway. Migrate ran green for 0093. "Engine tick" failed on all 15 listed scheduled runs (2026-11-29 → 2026-12-06), at intervals of 4–9 hours, not 5 minutes.
- Commit statuses for bba9b73: `Vercel – huntloop-web success`, `Vercel – huntloop failure`.
- Branch protection on `main`: exists (no force push, `enforce_admins`), with no required status checks and no required reviews. Repo is **public**.
- Vercel project linked locally: `huntloop-web`, Node `24.x`, region `syd1`. Engines `>=22.12`, CI Node 24: consistent.
- UNVERIFIED (dashboard needed): Supabase region vs `syd1` (Supabase → Project Settings → General); `cron.job` contents for 0006 (DB-05b: SQL editor `select * from cron.job`); whether Vercel "Deployment Checks" are on (Vercel → huntloop-web → Settings → Git); the Preview `NEXT_PUBLIC_SITE_URL` (PROD-004); env vars on the stray `huntloop` project.

---


## Actions that only the owner can take, by variable

| Variable or setting | Where | Unblocks |
|---|---|---|
| `CRON_SECRET` | Vercel production **and** GitHub Actions secret | the engine tick (JOBS-001) |
| `HUNTLOOP_URL` = `https://huntloop.pro` | GitHub Actions variable | the tick reaching the app without a redirect (JOBS-002) |
| `MAILBOX_ENCRYPTION_KEY` | Vercel production | mailbox and HubSpot connections |
| `ANTHROPIC_API_KEY` | Vercel production | every AI stage; first run AI-01 to settle AI-101 and AI-102 |
| `APOLLO_API_KEY`, `ENRICHMENT_API_KEY`, `EMAIL_VERIFICATION_API_KEY` | Vercel production | discovery, contacts, verification |
| `GOOGLE_*`, `MICROSOFT_*` OAuth clients | Vercel production | mailbox connection |
| `RESEND_API_KEY`, `EMAIL_FROM` | Vercel production | product email |
| `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` | Vercel production | error monitoring and the engine-stopped alert (PROD-002) |
| `WORKSPACE_PURGE_DAYS` | Vercel production | deleted-workspace purge |
| A separate development Supabase project | `apps/web/.env.local` | PROD-010 |
