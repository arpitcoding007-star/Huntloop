# Pass 24 · Feature inventory

> Commit `bba9b73`, 7 Dec 2026. Statuses use the program's scale: **Working** · **Partial** · **Broken** · **Mock/Demo-only** · **Dead** (built, not connected) · **Missing**.
>
> **Read every "Working" as "working in code".** Production has never run its engine (JOBS-001). Every AI, data, mailbox and monitoring integration is unconfigured there, so nothing below that depends on the tick, a provider or a model has run against the real service. Offline suites passing against stand-ins do not count as working under rule 7.

## Core loop

| Stage | Capability | Status | Entry point | Backend / tables / providers | Evidence |
|---|---|---|---|---|---|
| Discover | ICP search, sources, scans | Working (code) · not running in prod | `/sources`, onboarding, Hunt now | `schedule_discovery` → `discover_companies` (Apollo); `schedule_scans` → `scan_source` → `extract_signals`; `companies`, `source_documents`, `company_triggers` | every job has a producer; JOBS-001 |
| Discover | Duplicate detection | Partial | — | `resolve_entity`, enqueued only after `discover_companies` | FLOW-003 |
| Discover | CSV import | Working | `/imports` | `companies`, `people`, `contact_points`; preview before write | e2e `modules.spec.ts` imports |
| Discover | Research a company | Working (code) · AI unverified | `/analyze`, public `/discover` | `research_company` (Opus, web fetch) | AI-101, AI-102, AI-104 |
| Qualify | Score and priority | Working (code) · first real call likely fails | automatic after research or scan | `score_opportunity` → `qualify_opportunity` (Opus) + deterministic rules; `opportunity_scores` (append-only, `rule_trace`) | AI-101 (min/max in schema), AI-106 |
| Qualify | Qualified status | Working | — | only hot or warm moves to `qualified` (ML-51) | `score-opportunity.ts:440-447` |
| Qualify | Score explainability | Partial | `ScorePill` | dimensions + explanation; no model label, no scored-at date | TRUST-001 |
| Qualify | Score ageing | Missing | — | no scheduled rescore; "Hot: strong recent trigger" never decays | FLOW-002 |
| Enrich | Company enrichment | Working (code) | follow-ups, first run | `enrich_company` (Apollo); provider budget, cache, ledger | PROV-101, PROV-104 |
| Enrich | People and email | Working (code) | opportunity page | `rank_contacts` → `enrich_person` (Hunter, ZeroBounce); `contact_fit_scores` | PROV-103 (Apollo people endpoint unverified) |
| Enrich | Contact ranking ("who first") | Working (deterministic) | opportunity page | `contact_fit_scores.reason` | PANEL-102 fixed |
| Prioritize | Needs-you queue | Working | `/needs-you`, sidebar badge | `packages/db/src/needs-you.ts` | PERF-101 (built on every page for the badge) |
| Prioritize | Recommended next action | **Partial** | opportunity header, `NextStepBar` | `lib/needs-you/next-action.ts` | FLOW-001: "trigger is fresh" with no age check, reproduced in the demo |
| Prioritize | Why now | Working, labelled inference, dated | opportunity page, Needs you | `opportunities.why_now`, `why_now_written_at` | page.tsx:295 |
| Prioritize | Trigger freshness display | Working (display only) | header chip, list | `Freshness` bands 7/30/90 days | TRUST-003 (no type, source or kind) |
| Prioritize | Stale view and bulk archive | Working | `/opportunities` → Stale | `isStale` 60/90 days | `stale.ts` |
| Reach out | Draft first message | Working (code) · AI likely fails | enrollment | `advance_enrollments` → `personalize_message` (Opus) | AI-101 (`maxItems`) |
| Reach out | Approval before send | Working | Needs you, Drafts | nothing sends until a person approves | demo, `send-message.ts` |
| Reach out | Send (at-most-once, lanes, daily cap, warm-up) | Working (code) · off in prod | — | `schedule_sends` → `send_message`; `0048` | jobs area |
| Reach out | Suppression and cadence (`can_contact`) | Working (code) | — | `0017` | jobs area |
| Reach out | Per-company contact cap | **Missing** (column only, advertised) | — | `max_contacts_per_company` read nowhere | OUT-001 |
| Reach out | One-click unsubscribe (RFC 8058) | Working | `/api/unsubscribe/[token]` | random UUID token; e2e covers the no-database case | routing.spec.ts |
| Track | Mailbox OAuth (Gmail, Outlook) | Working (code) · off in prod | `/api/mailboxes/[provider]/start` | AES-GCM tokens; refuses when encryption is off | OUT-003 (no key rotation) |
| Track | Reply sync and classification | Partial | — | `sync_mailbox` → `classify_reply` (Haiku), rule-first for opt-out and bounce | AI-103 (classifies every inbox message) |
| Track | Pipeline board, activity log, inbox | Working | `/pipeline`, `/outreach/log`, `/inbox` | `activities`, `threads`, `messages` | PERF-105 (inbox payload) |
| Track | HubSpot push | Partial · never run against a real portal | Settings → Integrations | `sync_hubspot`; deals without pipeline/stage | CRM-101, CRM-102, CRM-103 |
| Track | HubSpot read-back | **Missing** | — | `schedule_syncs` schedules mailboxes only | CRM-104 |
| Learn | Analyze → findings → tested change → verdict → revert | Working (code, simulation) | `/learn` | `analyze_performance`, `learning_findings`, experiments (0081), `check_score_drift` (0082) | not run on live data |

## Workspace, projects and accounts

| Capability | Status | Entry point | Backend | Evidence |
|---|---|---|---|---|
| Magic link + Google sign-in, TOTP, aal2 in RLS | Working | `/login`, `/signup`, `/login/verify` | Supabase Auth, 0077, 0088 | pass-23 P1s fixed in code |
| Cross-device sign-in (token hash) | Partial (code done; off until the owner changes three email templates) | `/login/confirm` | `confirmEmailLink` | SEC-004 (login CSRF once on) |
| Sign-out (local scope) | Working | POST `/auth/signout` | — | `auth-routes.test.ts` |
| Account deletion needs aal2 | Working | Settings → Privacy | `delete_own_account` (0088) | migration suite |
| Contact erasure incl. plaintext suppression | Working | Settings → Privacy | `erase_contact_for_org` (0093, live) | migration suite |
| **Create a project** | **Broken** | Settings → Projects | `createProjectAction` insert … returning vs `projects_read` | DB-001 (PGlite probe) |
| **Members-only project access** | **Broken** | Settings → Projects | restrictive RLS on 11 parent tables only | SEC-001, SEC-002 |
| Project switcher and filtering | Partial (5 loaders filter) | top bar | `inProject()` | MAP-003 (3 unused helpers) |
| Project export | Working, role gap | `/settings/projects/[id]/export` | 11 tables + memories | SEC-003 |
| AI memory controls | Partial (fails open) | `/memory/settings` | `ai_memory_settings` (0089) | SEC-005 |
| Team, invites, seats | Working | `/team` | ML-59, ML-62 fixed | git log |
| Deleted-workspace purge | Dead (`WORKSPACE_PURGE_DAYS` unset) | engine | `purge_deleted_organizations` | status doc |
| Exchange off switch | Mock/UI-only | `HUNTLOOP_EXCHANGE` | tables and RPCs live for every member | SEC-006 |
| Billing | Missing (open decision #1) | — | — | `docs/decisions/README.md` |
| Person detail page | Missing | contact rows link to the company | — | UX-102 |

## Platform

| Capability | Status | Evidence |
|---|---|---|
| Queue: claim, retries, stalled recovery, idempotent enqueue, per-tenant scope | Working (code), never exercised in prod | jobs area, `0056`, `queue.ts` |
| Engine tick (GitHub Actions) | **Broken** in prod: no `CRON_SECRET`, `HUNTLOOP_URL` points at `www` | JOBS-001, JOBS-002; 15 failed runs 29 Nov–6 Dec |
| Inngest driver | Dead (not configured) | health `inngest:false` |
| Migrations to production | Working, but ungated by CI | PROD-001 |
| Health endpoint | Working (`ok:false`) | `/api/health` |
| Error monitoring (Sentry), product analytics (PostHog) | Missing in prod | PROD-002 |
| Provider budget, cache and ledger | Partial (credit ceiling not money; Free plan cannot finish one run) | PROV-102 |
| AI run ceiling | Partial (counts runs, not money; not atomic) | AI-105 |
| Demo mode | Mock/Demo-only, clearly labelled; two clocks | MAP-002 |
| Kitchen sink, `/dev/onboarded` | Dev-only, 404 in production | `proxy.ts` |
| Bundle budget | Working: 228.6 of 275 kB | `npm run audit:bundle` |
| Browser suite | Working: 484 passed, 12 skipped on a fresh build | TEST-106 |
| Legal pages | Built, gated until 15 facts are supplied | `audit:site` LEGAL-01 warning |
| Web reading (Firecrawl) | Missing (plan only) | [08_WEB_READING.md](08_WEB_READING.md) |

## Routes and their auth

| Surface | Requirement |
|---|---|
| `/(app)/[org]/**` (60 pages) | Proxy session (`getUser`), plus aal2 when TOTP is enrolled. The `[org]` layout membership check returns 404. RLS is the real boundary |
| `/orgs`, `/welcome/**`, `/invite/[token]` | Session; invites also need an email match |
| `/(marketing)/**`, `/login`, `/signup`, `/auth/*`, `/unsubscribe/*`, `/llms.txt`, `/.well-known/security.txt` | Public. `/discover` is public but rate-limited and spend-bounded |
| Server actions (about 45 files) | `mutate(org, …)`: membership, role and org scope. Admin or owner on team, settings, privacy, integrations, ops, learn-approve and Exchange admin |
| `/api/jobs/tick` | `Bearer CRON_SECRET`, otherwise 404 |
| `/api/inngest` | HMAC on POST |
| `/api/mailboxes/[provider]/start\|callback` | Session, member, `canWrite`, rechecked on callback |
| `/api/memory/extract` | Session, member, `canWrite` |
| `/api/unsubscribe/[token]`, `/api/notifications/*unsubscribe` | The token is the authority; no session by design |
| `/api/health`, `/api/csp-report` | Public. Health lists which integrations are off (PROD-007) |
