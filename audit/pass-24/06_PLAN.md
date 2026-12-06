# Pass 24 · Plan

> Ordered by consequence, never by taste: security and data integrity, then production breakage, then how much of the core loop depends on the fix, then user-blocking impact, reliability and performance. Items marked **owner** cannot be done from the code. Items that need a migration wait for the owner's approval, as they always have.

## P0: before anything else touches production

| # | Fix | Findings | Effort | Depends on | Who |
|---|---|---|---|---|---|
| 1 | Point local development at its own Supabase project, keep production keys only in Vercel, and add a guard that refuses seeds and ticks when a local environment names the production host | PROD-010 | S + S | — | owner, then code |
| 2 | Make members-only projects private: a restrictive parent-join policy on every child table (`messages`, `activities`, `threads`, `enrollments`, `memories` by scope, `ai_runs.project_id` …), or withdraw the "Members only" option until then | SEC-001, SEC-002 | M | DB-003 tests | code + migration (owner approves) |
| 3 | Let project creation pass its own read policy (`created_by = auth.uid()` arm in `projects_read`/`projects_manage`), with an `insert … returning` test as owner and as a member | DB-001 | S | DB-003 | code + migration |
| 4 | Gate production on CI: the migration workflow waits for CI on the same commit; `main` requires the CI check; Vercel deployment checks on | PROD-001 | S | — | owner (settings) + code (workflow) |

Why these first: 1 and 2 are data exposure (the only intra-tenant leak, and a laptop that can write production). 3 is a shipped feature that fails every time with a wrong message. 4 is how 2 and 3 reached production untested.

## P1: before the first live run

The engine has never run in production. These are the things that would break or mislead on the first real run, so they come before switching it on.

| # | Fix | Findings | Effort | Depends on |
|---|---|---|---|---|
| 5 | Strip unsupported schema keywords (`minimum`, `maximum`, `minItems` > 1, `maxItems`, `minLength`…) in `packages/ai/src/client.ts` before sending; each task's parser already re-checks them. Then run AI-01 once against the real API | AI-101 | S | API key (owner) |
| 6 | Bound the request-path AI calls with a deadline, and time 10 real research and qualify runs at `high` and `medium` | AI-102 | S | 5 |
| 7 | Classify only replies on threads Huntloop or HubSpot started; leave other inbox mail unread by the model | AI-103 | S | — |
| 8 | Keep the fetched pages and check each fact's quote against the text actually read (copy `extract_signals`' excerpt check) | AI-104, AI-108 | M | — |
| 9 | One trigger age rule for every surface: pass the newest trigger's date into `nextAction`, call it timely only inside the 90-day window, show its age in "Based on"; base "Decision maker identified" on the flag or fit score; one clock in the demo; update the two tests that pin the old copy | FLOW-001, MAP-002, FLOW-004, UX-105 | S | — |
| 10 | Enforce the per-company contact cap in `can_contact`, or remove the claim from the help copy and the compliance doc | OUT-001, OUT-002 | S | migration if enforced |
| 11 | Owner switches on the engine: `CRON_SECRET` on Vercel and GitHub, `HUNTLOOP_URL` = apex, `MAILBOX_ENCRYPTION_KEY`, provider keys, Sentry DSN | JOBS-001, JOBS-002, PROD-002 | XS each | 1, 4, 5 |
| 12 | Bound AI spend in money, not runs; count billed failures; make the check atomic | AI-105, AI-112 | M | — |
| 13 | Stop re-running Opus qualification on rule changes; debounce re-qualification on new evidence | AI-106 | S | — |

## P2: this cycle

| # | Fix | Findings | Effort |
|---|---|---|---|
| 14 | Database tests for 0089–0091, and create `anon`/`authenticated` before the migrations in the PGlite harness so REVOKE/GRANT blocks are tested | DB-002, DB-003 | M |
| 15 | Checksum applied migrations so an edited file is refused, not skipped | DB-004 | S |
| 16 | Show which account a cross-device link signs into before the button (before the owner switches the templates) | SEC-004 | S |
| 17 | Memory policy fails closed; project export needs the same role as workspace export; Exchange off closes the tables, not just the screens | SEC-005, SEC-003, SEC-006 | S each |
| 18 | Provenance on the three unlabelled decision surfaces: score pill (model label, scored-at date), "What they do" (kind and source), trigger chip (type, source, kind) | TRUST-001, TRUST-002, AI-109, TRUST-003 | M |
| 19 | Age priority and score: a scheduled rescore when the newest trigger crosses the window | FLOW-002 | M |
| 20 | Run `resolve_entity` after every company write path (scans, import, Analyze, competitor prospecting, Exchange) | FLOW-003 | M |
| 21 | HubSpot: idempotent deal create, pipeline and stage on create, scope check at connect, scheduled read-back, erasure and suppression reach HubSpot | CRM-101 to CRM-106 | M |
| 22 | Provider ceilings per capability in money, shape guards on every Apollo response, quota not charged on cache hits; confirm the Apollo people endpoint | PROV-101 to PROV-105 | M |
| 23 | Shell cost: count-only badge, request-cached onboarding state; parallel `getNudge`; slimmer opportunity list and inbox payloads; page evidence counts | PERF-101 to PERF-105 | M |
| 24 | Post-deploy production smoke and an alert on failed ticks; the multi-tick journey in CI | TEST-103, TEST-104 | M |
| 25 | Delete the stray Vercel project; fix the Preview env | PROD-003, PROD-004 (owner) | XS |
| 26 | Person page; full-name contact search | UX-102, UX-103 | M |

## P3: opportunistic

Everything else in [03_FINDINGS.md](03_FINDINGS.md) rated Low: docs that disagree with the code (MAP-001, DB-005, PROD-006), divider lines in app screens (UX-101), touch targets (UX-104), the Edge runtime pin (PROD-011), the Playwright reuse rule (TEST-106), dead helpers (MAP-003, DEBT-102), the drifted query checker (DEBT-101), key rotation (OUT-003), health detail exposure (PROD-007), `.env.example` gaps (PROD-008), the `Secure` cookie flag (SEC-008), and the remaining aal1 reads (SEC-007).

## Dependencies

```mermaid
flowchart LR
  P10[1 · PROD-010 own dev DB] --> ENG[11 · switch the engine on]
  CI[4 · PROD-001 CI gates prod] --> ENG
  T[14 · DB-002/003 tests] --> SEC1[2 · SEC-001 child-table RLS]
  T --> DB1[3 · DB-001 create project]
  CI --> SEC1
  CI --> DB1
  S[5 · AI-101 schemas] --> RUN[AI-01 real run]
  RUN --> D[6 · AI-102 deadlines and effort]
  RUN --> ENG
  FR[9 · FLOW-001 one age rule] --> AGE[19 · FLOW-002 rescore on age]
  FR --> PROV[18 · provenance on decision surfaces]
  SP[12 · spend in money] --> ENG
```

## Checks to move into `scripts/audit.mjs` or the test suites

This is how the program closes findings: by a check that re-runs on every pull request, not by a sentence.

| Finding | Check |
|---|---|
| PROD-010 | `db:doctor` and `/api/health` warn when `environment` is local and the database host is the production host |
| DB-001 | Migration suite: `insert … returning` as owner and as member on every table whose SELECT policy calls a function that reads the same table |
| SEC-001 | Catalogue check: every table with a foreign key to a project-scoped table has a `project_id` restrictive policy or a parent-join restrictive policy |
| DB-002 | Harness creates Supabase roles before the migrations; a test asserts an engine-only function is not executable by `authenticated` |
| DB-004 | Migration runner stores and compares a checksum per file |
| AI-101 | Unit test: walk every task's output schema and fail on any keyword outside the supported set |
| FLOW-001 | Unit test: `nextAction` with a trigger 120 days before `now` never says "fresh" |
| MAP-002 | Fixture test: every date on a fixture page is computed against `FIXTURE_NOW` |
| OUT-001 | Migration test: a third contact at one company is refused when the cap is 2 |
| PROD-001 | `audit.mjs`: `migrate.yml` has `needs:` on CI or a `workflow_run` trigger on CI success |
| PROD-011 | `audit.mjs`: no `runtime = "edge"` under `apps/web/app` |
| TEST-102 | `audit.mjs`: every `page.tsx` under `[org]` appears in the smoke and a11y lists |
| UX-101 | `audit.mjs` DS-09: no `divide-y` or per-row hairline classes in app screens |
| DEBT-101 | Replace `check-queries.mjs` with a run of the real exported select constants against the PGlite schema |

## The 10 missing tests that would catch the most damage

1. The engine journey through `/api/jobs/tick` in the live suite: discover → score → draft → approve → send → reply (TEST-104).
2. A production smoke after every deploy, with an alert on failed ticks (TEST-103).
3. A database test per migration from 0089 on, including `insert … returning` and members-only reads (DB-003).
4. A schema-keyword test over every AI task (AI-101).
5. A request budget per shell navigation (PERF-101).
6. Evidence counts past the 1,000-row cap (PERF-104).
7. Dark-theme contrast across every app route (TEST-101).
8. A route-coverage gate for the smoke and accessibility lists (TEST-102).
9. A per-export server-action guard (TEST-105).
10. Sign-in callback and rate-limit rendering in the live suite (the rest of TEST-02c).

## Slowest routes (estimated; live mode, 40–80 ms per database round trip)

| Route | Estimate | Why |
|---|---|---|
| `/[org]/opportunities/[id]` | 0.6–1.2 s | shell cost + two loader waves + a serial `getNudge` + timeline wave (PERF-101, PERF-102) |
| `/[org]/opportunities` | 0.5–1.5 s | 500 rows with every score revision and trigger, then up to 4 serial evidence batches (PERF-103) |
| `/[org]/inbox` | 0.4–1.0 s, plus a megabyte-scale payload | every message body in 200 threads (PERF-105) |
| `/[org]/dashboard` | 0.5–0.9 s | shell + 9 parallel loaders + a third uncached onboarding read |
| Any `/[org]/*` | +0.25–0.6 s floor | the Needs-you gather built for the sidebar badge (PERF-101) |

Measured in the demo build (fixtures, no database): every one of the 24 app routes answered in 230–650 ms.

## Do not change

These work, are tested, and several were hard-won. A fix near them should keep them as they are.

**Data and security**
- `mfa_satisfied()` inside `user_org_ids()`/`has_org_role()` (0077) and the 0088 gates.
- `check-admin-imports.ts` and its five-file allow-list; `OrgScope` for jobs.
- `fill_project_id` with the `<t>_same_org` triggers (0092).
- `erase_contact` reachable only through the admin-gated `erase_contact_for_org`.
- `purge_deleted_organizations` refusing session callers and requiring 30 days or more.
- `safeNextPath` on every `next`; POST-only sign-out; `getUser()` in the proxy; the 404-not-403 membership guard; the proxy's exclusion-list matcher and `HIDDEN_IN_PRODUCTION`.
- `mutate()` role tiers; the seed's refusal to run against the production project ref.

**Engine and outreach**
- `claim_job_executions` with `for update skip locked` and per-org fair lanes (0056); stalled-job requeue; the `SWEEPERS` allow-list.
- The `send_message` order, from the withdrawn check through the `send_attempted_at` compare-and-swap; "Delivery unknown" is permanent; idempotency key `send:<messageId>`.
- The warm-up ramp (0048); unsubscribe as POST-acts, GET-confirms; rule-first `preclassify` for opt-outs and bounces.
- AES-256-GCM token storage that refuses without a key; the tick route's 503, 404 and constant-time compare.
- One transaction per migration file plus its ledger row.

**Providers and AI**
- `callProvider`'s order (breaker → cache → pause → reserve → call → ledger → cache-write); never caching failures; the org-scoped cache; `reserve_provider_credit`/`settle_provider_credit`.
- `wrapUntrusted` with a random fence; `web_fetch` as the only model tool, limited to the company's domains.
- The `ai_runs` row written before the call; billed failures recorded; `maxRetries: 0`; refusals surfaced.
- `assertValidClaim` and `extract_signals`' excerpt-in-document check (the pattern AI-104 should copy).

**Product surfaces**
- `nextAction` as a pure function that returns its inputs beside its sentence. That is what made FLOW-001 visible. Fix the inputs, keep the design.
- `opportunity_scores` append-only with `model_score`, `score` and `rule_trace`; a user-set priority survives a rescore.
- `Freshness` and `isStale` as pure, tested functions; `Prose` with inference labels and "Not established"; `ClaimBadge`'s fact, inference and unknown colours.
- `load()`'s live/demo split that never falls back on an error; the honest 500-row notice; Needs-you failing loudly.
- Native `<dialog>` modals; the bundle budget; the select-column checker.
