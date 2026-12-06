# Pass 24 · Summary

> Commit `bba9b73` (v0.7.9), 7 Dec 2026, the same commit production runs. Full system audit across every area, plus research on reading the web and on competitors. **86 findings: 2 Critical, 9 High, 41 Medium, 34 Low.** Typecheck, lint, 643 web tests, every package suite, 79 site checks, the bundle budget and 484 browser tests all pass. [README](README.md) has the method and what was not verified.

## A. What Huntloop is today

A multi-tenant Next.js and Supabase app that finds companies matching an ideal-customer profile, researches and scores them with Claude, ranks who to contact, drafts outreach that a person must approve, sends it from the user's own mailbox, reads replies, and proposes tested changes to its own scoring from the outcomes. Every claim it shows is meant to carry a kind (fact, inference, unknown) and a source.

**In code, that loop is built end to end and well tested against stand-ins. In production, none of it runs.** The engine tick has never succeeded, and no AI, data, mailbox, email or monitoring service is configured (JOBS-001). What a production user can do today is sign in, set up a workspace and profile, import a list, and look at screens that fill only once the engine runs. Without a database the app serves a clearly labelled demo, which is what CI and the browser suite test.

## B. Architecture

Browser → `proxy.ts` (session refresh, aal2 gate) → Next.js server components and server actions → Supabase Postgres behind RLS on every tenant table → a Postgres job queue, claimed by `/api/jobs/tick` → 40 handlers that call Claude (21 tasks), Apollo, Hunter, ZeroBounce, HubSpot and Gmail/Outlook → back into the same tables. Deployed on Vercel (`huntloop-web` → `huntloop.pro`); migrations applied by a GitHub workflow on push to `main`; the tick is meant to come from a GitHub Actions schedule. Diagrams in [01_SYSTEM_MAP.md](01_SYSTEM_MAP.md).

## C. Feature inventory

[02_FEATURES.md](02_FEATURES.md) rolls up to:

- **Working in code:** discovery, scans, research, qualification, contact ranking, the Needs-you queue, why-now, drafting with approval, the send path, suppression, unsubscribe, mailbox OAuth, pipeline and inbox, the learning loop, auth and two-step sign-in, erasure, team and invites, the queue itself.
- **Partial:** the recommended next action (FLOW-001), score explainability, duplicate detection, reply classification, HubSpot push, provider and AI ceilings, project filtering, AI memory controls, cross-device sign-in.
- **Broken:** creating a project (DB-001), members-only project access (SEC-001), the production engine tick (JOBS-001, JOBS-002).
- **Missing:** the per-company contact cap (advertised), score ageing, HubSpot read-back, a person page, error monitoring in production, billing, web reading.
- **Dead or UI-only:** Inngest (unconfigured), the workspace purge (unset), the Exchange off switch.

## D. Critical (2)

- **JOBS-001 · The engine has never run in production.** `/api/health` reports heartbeat "never", no cron secret and no Inngest; all 15 scheduled tick runs from 29 Nov to 6 Dec failed. Every integration is off and credential encryption is off. Owner action; the code is ready. (Still open from OPS-04.)
- **AI-101 · Most AI tasks will likely fail on their first real call** (LIKELY). `client.ts` sends each task's output schema raw, and those schemas use `minimum`, `maximum`, `minItems` above 1 and `maxItems`, which structured outputs does not support. The SDK strips them only inside its `betaJSONSchemaOutputFormat` helper, which this code does not use (confirmed in the installed SDK). Qualification, drafting, signal extraction and reply classification are affected; only company and competitor research have clean schemas. One real call settles it.

## E. High (9)

- **PROD-010** Local development runs against the production database with the service key and the only cron secret.
- **SEC-001** A members-only project's email bodies, activities, AI memories and run logs are readable by everyone in the workspace (intra-tenant; live in production).
- **DB-001** Creating a project fails for everyone, owners included, with "You don't have permission".
- **FLOW-001** "Reach out now, while the trigger is fresh" is said about triggers of any age, beside a "Stale" chip on the same header; "Decision maker identified" is true when anyone at all is on file. Reproduced in the demo.
- **AI-102** Opus at high effort with up to 5 page reads must finish inside a 55 s request; request paths have no deadline (UNVERIFIED until timed).
- **AI-103** Reply classification reads every message in a connected inbox, sending unrelated mail to Anthropic and using up the monthly run ceiling.
- **AI-104** A cited "fact" is checked only by its domain; the read pages are thrown away, so an invented quote on the company's own site is stored as fact and reused in emails.
- **OUT-001** The per-company contact cap is advertised and documented but enforced nowhere.
- **PROD-001** CI gates neither production deploys nor production migrations (0093 reached production 8 minutes before CI finished; a commit with cancelled CI was deployed).

## F. Medium (41)

Headlines: priority and score never age (FLOW-002); three decision surfaces show model output without a kind or source (TRUST-001/002/003, AI-109); duplicate detection runs after discovery only (FLOW-003); the AI ceiling counts runs, not money (AI-105) and rule changes re-run Opus (AI-106); HubSpot gaps (CRM-101 to 104); provider ceilings that stop the Free plan finishing one run (PROV-102); untested migrations 0089–0091 and a test harness where every REVOKE is a no-op (DB-002, DB-003); login CSRF once cross-device links go on (SEC-004); memory policy fails open (SEC-005); every app page pays for the Needs-you gather (PERF-101); no production smoke after deploy (TEST-103). Full list in [03_FINDINGS.md](03_FINDINGS.md).

## G. Low (34)

Stale docs, small security hardening (`Secure` cookie flag, aal1 reads, raw DB messages), dead helpers, design-rule drift (divider lines in app screens), touch targets, the Edge runtime pin, the Playwright reuse rule, `.env.example` gaps.

## H. Missing systems

- A running engine in production, and anything watching it (Sentry, a post-deploy smoke, a failed-tick alert).
- A development database separate from production.
- A money-denominated bound on AI and provider spend.
- Score and priority ageing.
- The per-company contact cap.
- HubSpot read-back of deal stages.
- Billing.
- Web reading beyond Claude's own web fetch (planned; [08_WEB_READING.md](08_WEB_READING.md)).

## I. Broken connections

Where the chain breaks, in loop order:

1. **GitHub schedule → `/api/jobs/tick`:** no `CRON_SECRET`, and `HUNTLOOP_URL` is `www`, which answers 308; the workflow requires 200. Nothing downstream runs (JOBS-001, JOBS-002).
2. **Handler → Claude:** output schemas with unsupported keywords, likely 400 (AI-101).
3. **Research → qualification → stored fact:** fetched text is discarded, so quotes are not checked against what was read (AI-104).
4. **Trigger → recommendation:** the age of the trigger never reaches `nextAction` (FLOW-001).
5. **Discovery paths other than Apollo search → `resolve_entity`:** never enqueued (FLOW-003).
6. **HubSpot → Huntloop:** nothing schedules a read-back (CRM-104).
7. **Settings → Projects → `projects` table:** the insert's own read policy refuses it (DB-001).
8. **CI → production:** not connected; production does not wait for CI (PROD-001).

## J. Data-flow map

[01_SYSTEM_MAP.md § Data flow](01_SYSTEM_MAP.md#data-flow-the-core-loop)

## K. Integration map

[01_SYSTEM_MAP.md § Integration map](01_SYSTEM_MAP.md#integration-map) and [05_ENV.md](05_ENV.md)

## L. Security

No cross-tenant path, no leaked secret (history scanned for common token shapes), and the pass-23 P1s are fixed. The new problems are inside a workspace (SEC-001's members-only leak, SEC-003's export role, SEC-006's Exchange switch) and around the edges: local development holding production keys (PROD-010), production changes that skip CI (PROD-001), a login-CSRF that will appear when the cross-device templates go on (SEC-004), and test harnesses that cannot see permission bugs (DB-002).

## M. Performance

Every app page pays 0.25–0.6 s for a sidebar badge (PERF-101). The opportunity page and list are the slowest routes at an estimated 0.6–1.5 s (PERF-102, PERF-103). The inbox ships every message body (PERF-105). Hot-path indexes exist; the bundle holds at 228.6 of 275 kB. Estimates, not measurements: production has no data to measure.

## N. UX

The demo reads as a careful product: inferences are labelled, unknowns are stated, facts cite sources, nothing sends without approval. The trust story breaks in a few visible places: the "fresh" recommendation beside a "Stale" chip, a demo that disagrees with itself across two clocks, and an unlabelled model score. There is no person page (UX-102), full-name search fails (UX-103), and app screens still draw divider lines against the owner's rule (UX-101).

## O. Product integrity

The product's promise is "every claim has a source". It mostly keeps it. The exceptions are on decision surfaces: the recommendation (FLOW-001), the score pill (TRUST-001), "What they do" (TRUST-002, AI-109), the trigger chip (TRUST-003), and facts whose quotes are never checked against the page (AI-104). One advertised control does not exist (OUT-001).

## P. Implementation order

P0: separate development database (PROD-010) → members-only privacy (SEC-001) → project creation (DB-001) → CI gates production (PROD-001). P1, before the first live run: AI schemas (AI-101) and one real run → deadlines and effort (AI-102) → reply scope (AI-103) → fact checks against read text (AI-104) → one trigger age rule (FLOW-001) → contact cap (OUT-001) → switch the engine on (JOBS-001/002) → spend in money (AI-105) → no Opus on rule changes (AI-106). Details, P2, P3 and dependencies in [06_PLAN.md](06_PLAN.md).

## Q. Do not change

The queue claim and fair lanes, the send path's order and its compare-and-swap, the warm-up ramp, unsubscribe, rule-first opt-out handling, encrypted tokens, `callProvider`'s order and the credit reservation, `wrapUntrusted`, `ai_runs` written before the call, `assertValidClaim`, `nextAction` as a pure function that shows its inputs, append-only scores, `Freshness` and `isStale`, the live/demo split that never falls back on error, `mutate()` role tiers, the service-role allow-list, `safeNextPath`, POST-only sign-out, and the 0077/0088 two-step gates. Full list in [06_PLAN.md](06_PLAN.md#do-not-change).

## R. Target architecture, from the codebase as it is

No rewrite is warranted. The shape is right: one app, a database queue, pure decision functions that show their working, a provenance model in the schema. The target is the same system with five seams closed:

1. **Environments:** production, a development database, and a seeded staging project for the live suite; production reachable only through CI.
2. **One engine driver** (Inngest or a paid cron) aimed at the apex, with Sentry watching it and a smoke after each deploy.
3. **A model boundary** that sanitises schemas, bounds every call by a deadline and by money, and keeps the text it read so every fact can be checked against it.
4. **Time as an input:** trigger age in every recommendation and score, with a scheduled rescore when it crosses the window.
5. **Projects scoped by inheritance:** child tables follow their parent's project through RLS, tested per migration.

## System health

- **Architecture:** sound and consistent. Pure decision functions, a database queue with fair claiming, and a provenance model carried in the schema. The weak seams are between environments and at the model boundary, not inside the design.
- **Product functionality:** the loop is complete in code and green in tests, but it has never run against a real model, vendor, mailbox or CRM. Two shipped features (project creation, members-only access) are broken in production.
- **Data integrity:** strong inside the loop (append-only scores, idempotent enqueue, at-most-once sends). At risk from outside it: local development can write production, and migrations reach production without CI.
- **Security:** no cross-tenant path and no leaked secret. One intra-tenant leak (SEC-001). Test harnesses that cannot see permission regressions (DB-002) are the main reason it shipped.
- **Performance:** acceptable at demo scale. A fixed per-page cost from the sidebar badge and two heavy list loaders will show first as data grows.
- **UX:** careful and honest by default, with labelled inference and an approval gate. A handful of visible contradictions undercut the trust story on the main decision surface.
- **Integrations:** built with care (budgets, caches, breakers, encrypted tokens) and none proven against the real service. AI-101 suggests the first real call will surface problems the stand-ins cannot.
- **Production readiness:** not ready to switch on. The owner's switches are known and small, but the P0 and P1 items should land first, so the first live run does not write to the wrong database, fail on every AI call or say "fresh" about last year's news.
- **Maintainability:** high. 643 web tests, 932 migration checks, a mechanised site audit, no TODOs, no debug code, clear modules. The gaps are tests for the newest migrations and an every-route gate that stopped growing.

## Top 10 to fix first

| # | Problem | Evidence | Impact | Depends on | Recommended action |
|---|---|---|---|---|---|
| 1 | Local development uses the production database (PROD-010) | local and production `/api/health` both report host `hnoycsbdddpmsivtmrws`, service key present; local has the cron secret | any local seed, test or tick writes real data | owner | separate dev project; guard seeds and ticks |
| 2 | Members-only projects leak (SEC-001) | PGlite probe: an outsider reads the hidden project's messages, activities and memory | one client's mail visible to colleagues off the project | DB-003 tests | parent-join restrictive policies on child tables, or remove the option |
| 3 | Project creation fails (DB-001) | probe: owner `insert … returning` → RLS violation; `actions.ts:80-90` uses `.select()` | the projects layer is unreachable in production | DB-003 | add a `created_by` arm to `projects_read` |
| 4 | Production does not wait for CI (PROD-001) | 0093 applied 19:22Z, CI done 19:30Z; cancelled-CI commit deployed | untested schema and code reach users | owner settings | `needs:` CI in `migrate.yml`; required check on `main` |
| 5 | AI schemas likely rejected (AI-101) | `client.ts:139-142` raw schema; SDK strips only in helpers; `minimum`/`maxItems` in task schemas | qualify, draft, classify fail on every call | API key | sanitize schemas in `client.ts`; run AI-01 once |
| 6 | Facts not checked against what was read (AI-104) | domain-only cite check; fetched pages discarded | invented quotes stored as fact and emailed | — | keep fetched text; excerpt check like `extract_signals` |
| 7 | "Trigger is fresh" with no age check (FLOW-001) | demo: "Reach out now, while the trigger is fresh" beside "Trigger 4 months ago · Stale"; `opportunity-map.ts:769` | the main recommendation contradicts its own evidence | — | pass the trigger date; one 90-day rule; one demo clock |
| 8 | Reply classification reads the whole inbox (AI-103) | `sync-mailbox.ts:80-125` | privacy, quota exhaustion, wrong suppressions | — | classify only replies on Huntloop/HubSpot threads |
| 9 | The engine has never run (JOBS-001, JOBS-002) | heartbeat "never"; 15 failed tick runs; `HUNTLOOP_URL` is `www` | the product does nothing in production | 1, 4, 5 | owner sets the secrets, apex URL and keys; then the first live run |
| 10 | Per-company cap advertised, not enforced (OUT-001) | `max_contacts_per_company` read nowhere (0017) | over-contacting a company against the product's own promise | migration | enforce in `can_contact`, or withdraw the claim |
