# Pass 24: full system audit, plus web reading and competitors

**Date:** 2026-12-07 · **Commit:** `bba9b73` (main; the only untracked path was this folder) · **Version:** 0.7.9 · **Scope:** every area (map, db, flow, providers, crm, ai, jobs, outreach, security, prod, perf, ux, trust, tests, debt), plus two research pieces: reading the web (Firecrawl and its alternatives) and the competitive landscape.

Production runs this same commit (`/api/health` reports `bba9b73`, schema complete through 0093).

| File | What it holds |
|---|---|
| [00_SUMMARY.md](00_SUMMARY.md) | Sections A–R, system health, the top 10 to fix first |
| [01_SYSTEM_MAP.md](01_SYSTEM_MAP.md) | Architecture, core-loop data flow and integration map |
| [02_FEATURES.md](02_FEATURES.md) | Feature inventory with a status for each capability |
| [03_FINDINGS.md](03_FINDINGS.md) | Every finding, by severity, with evidence |
| [04_DIFF.md](04_DIFF.md) | Against passes 20–23 and the backlog |
| [05_ENV.md](05_ENV.md) | Environment-variable inventory (names only) and production probe |
| [06_PLAN.md](06_PLAN.md) | P0–P3 order, checks to move into `scripts/audit.mjs`, do-not-change list |
| [07_COSTS.md](07_COSTS.md) | Provider and AI cost of one core-loop run |
| [08_WEB_READING.md](08_WEB_READING.md) | Firecrawl in full, the alternatives, and corrections to `docs/decisions/web-reading.md` |
| [09_COMPETITORS.md](09_COMPETITORS.md) | Competitors in December 2026: prices, positioning, complaints |

## Method

1. **Baseline:** passes 20–23, `audit/BACKLOG.md`, `docs/status/README.md`, and 102 commits since pass 23 (ML-41 to ML-63, migrations 0088–0093).
2. **Mechanical checks** (all read-only): typecheck, lint, `npm test`, `audit:site`, `audit:bundle`, `npm audit --omit=dev`, `db:doctor`, `scripts/check-queries.mjs`, and the Playwright suite against a demo build.
3. **Static sweep:** five parallel read-only reviews (map+flow+trust, db+security, providers+crm+ai, jobs+outreach+prod, perf+ux+tests+debt), each returning findings in the program's schema.
4. **Runtime:** the demo build (`huntloop-demo-prod`, no Supabase, no AI key) walked through Discover → opportunity → Needs you, all 24 demo routes fetched and timed, plus a read-only GET of production `/api/health` and `gh run list`.
5. **Disprove pass:** every Critical and High was re-opened and checked for a guard in a caller, RLS, `proxy.ts`, a later migration or a flag.

The pass started in an earlier session that saved only the two research files (08, 09) before stopping. Everything else was redone from scratch in this session against the same commit.

## What was not verified

| Item | Why | What would settle it |
|---|---|---|
| Any behaviour against a real provider, model, mailbox or HubSpot portal | No keys in production or locally (health shows every integration `false`) | Add the keys, then `npm run live-check` and `docs/operations/first-live-run.md` |
| `0006` pg_cron prune schedule | Not visible through PostgREST | `select * from cron.job` in the Supabase SQL editor |
| Vercel env per environment, project wiring, domains | Needs the Vercel dashboard | Vercel → `huntloop-web` → Settings → Environment Variables and Domains |
| Supabase Auth settings (link expiry, redirect allow-list, rate limits) | Needs the Supabase dashboard | Supabase → Authentication → URL configuration and Rate limits |
| Signed-in flows in the browser | The demo has no auth; production was not signed into, by rule | A seeded staging project and the `test:e2e:live` suite |

**Note on the database probes.** `db:doctor` and `check-queries.mjs` ran against the project named in `apps/web/.env.local`. That turned out to be the production project (finding PROD-T03 in 03_FINDINGS). Both scripts only read: the doctor reads the PostgREST schema listing and one permissions report, and the query checker runs SELECTs.
