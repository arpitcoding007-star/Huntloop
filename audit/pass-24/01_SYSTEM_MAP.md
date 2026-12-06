# Pass 24 · System map

> Drawn from the code at `bba9b73` (7 Dec 2026). Route and auth detail is in [02_FEATURES.md](02_FEATURES.md); the live-service state is in [05_ENV.md](05_ENV.md).

## Architecture

One Next.js 16 app (`apps/web`) over six workspace packages. Postgres on Supabase holds every tenant's data behind row-level security; a job queue in the same database does all background work.

```mermaid
flowchart LR
  U[Browser] --> P[proxy.ts<br/>session refresh, aal2 gate]
  P --> W[apps/web<br/>server components, server actions, /api routes]
  W --> UI[packages/ui<br/>design system]
  W --> DB[(Supabase Postgres<br/>RLS on every tenant table)]
  W --> AI[packages/ai<br/>21 tasks, claims, untrusted input]
  W --> Q[packages/jobs<br/>queue + 40 handlers]
  Q --> DB
  Q --> AI
  Q --> PR[packages/providers<br/>Apollo, Hunter, ZeroBounce<br/>budget, cache, ledger]
  Q --> CRM[packages/crm<br/>HubSpot]
  Q --> MB[mailbox<br/>Gmail, Outlook]
  AI --> ANT[Anthropic API]
  T[GitHub Actions<br/>Engine tick, every 5 min] -->|POST + CRON_SECRET| J[/api/jobs/tick/]
  J --> Q
  IN[/api/inngest/] -.->|not configured| Q
```

| Layer | What it is | Where |
|---|---|---|
| Front end | Server components with small client islands; demo fixtures stand in when Supabase is not configured | `apps/web/app/(app)/[org]/**`, `apps/web/lib/data/*`, `apps/web/lib/fixtures/*` |
| Auth | Supabase Auth, magic link and Google, optional TOTP; `proxy.ts` refreshes the session with `getUser()` | `apps/web/proxy.ts`, `apps/web/app/(auth)`, `apps/web/app/auth` |
| Database | 93 migration files through `0093`; RLS on tenant tables, SECURITY DEFINER gates for writes that need them | `packages/db/migrations/` |
| AI | 21 tasks with schema-validated output, claims tagged fact / inference / unknown, untrusted text wrapped before it reaches a prompt, every run recorded | `packages/ai/src/**` |
| Jobs | A Postgres queue claimed by the tick route; schedule-* handlers fan out the per-tenant work | `packages/jobs/src/{queue,runner,registry}.ts`, `handlers/*` |
| Providers | Three adapters behind one call path with a per-org budget, a shared cache and a spend ledger | `packages/providers/src/*` |
| CRM | HubSpot OAuth and a push/pull sync job | `packages/crm/src`, `handlers/sync-hubspot.ts` |
| Outreach | Mailbox OAuth, encrypted tokens, approval before send, one message per step, signed unsubscribe, suppression | `packages/jobs/src/mailbox/`, `handlers/send-message.ts`, `/api/unsubscribe` |
| Deploy | Vercel project `huntloop-web` → `huntloop.pro`; a migration workflow applies `packages/db/migrations` on push to `main` | `.github/workflows/` |

## Data flow: the core loop

```mermaid
flowchart TD
  ICP[ICP + sources<br/>onboarding, settings] --> SD[schedule-discovery]
  SD --> DC[discover-companies<br/>Apollo search]
  SS[schedule-scans] --> SC[scan-source] --> RE[resolve-entity]
  DC --> RE
  RE --> CO[(companies)]
  CO --> EC[enrich-company] --> PC[profile-company / research-company<br/>AI over fetched pages]
  PC --> EV[(evidence, company_triggers)]
  EV --> SO[score-opportunity<br/>rules + qualify-opportunity AI]
  SO --> OP[(opportunities, scores)]
  OP --> EP[enrich-person / rank-contacts<br/>Hunter, ZeroBounce]
  EP --> NA[Needs you + next action<br/>lib/needs-you]
  NA --> DR[personalize-message AI<br/>draft, person approves]
  DR --> SM[schedule-sends → send-message]
  SM --> MBX[mailbox]
  MBX --> SY[sync-mailbox → classify-reply]
  SY --> AP[analyze-performance<br/>schedule-learning]
  AP -->|tested changes, holdout, revert| SO
  OP --> HS[sync-hubspot]
```

Where the chain breaks today: see [00_SUMMARY.md §I](00_SUMMARY.md#i-broken-connections).

## Integration map

| Integration | Direction | Auth | State in production (health, 7 Dec 2026) |
|---|---|---|---|
| Supabase | read/write | service key + user sessions | Configured; schema complete through 0093 |
| Anthropic | out | `ANTHROPIC_API_KEY` | Not configured: every AI task returns its worked example or refuses |
| Apollo | out | key | Not configured |
| Hunter (enrichment) | out | `ENRICHMENT_API_KEY` | Not configured |
| ZeroBounce (verification) | out | `EMAIL_VERIFICATION_API_KEY` | Not configured |
| Gmail / Outlook | both | OAuth, tokens encrypted with `MAILBOX_ENCRYPTION_KEY` | Not configured; credential encryption off |
| HubSpot | both | OAuth | Code present; connection needs keys (see 05_ENV) |
| Resend (product email) | out | key | Not configured |
| Sentry / PostHog | out | DSN / key | Not configured |
| GitHub Actions tick | in | `CRON_SECRET` | Fails: production has no cron secret; heartbeat "never" |
| Inngest | in | signing key | Not configured (dead path today) |
| Firecrawl / web reading | out | (planned) | Not built; plan in `docs/decisions/web-reading.md`, corrected by [08_WEB_READING.md](08_WEB_READING.md) |
