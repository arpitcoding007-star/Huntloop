# Pass 24 · Diff against earlier passes

> Baseline: passes 20, 21, 22 and 23, `audit/BACKLOG.md`, and the 102 commits since pass 23 (3 Dec 2026, ML-41 to ML-63, migrations 0088–0093). Statuses: **Fixed** · **Still open** · **Regressed** · **Obsolete**.

## Summary

- **Fixed since the last passes:** all five pass-23 P1s (in code; A1 and A2 wait on an owner template change), 19 pass-20 panel findings, the pass-21 HubSpot duplicates (in part), the 429 retry, the select-column checker, and the ML-41 to ML-63 series.
- **Still open:** the production engine (OPS-04, now JOBS-001), the tick host (JOBS-002), the stray Vercel project (OPS-03), the CSP and restore rehearsal (OPS-01, OPS-02), the real-API run of the AI tasks (AI-01, now urgent because of AI-101), the shell's Needs-you cost (PANEL-117, heavier), duplicate detection after discovery only (PANEL-206), three provider and AI cost details.
- **Regressed:** one. TEST-04's every-route smoke was not extended to the 14 routes added since (TEST-102). Nothing in the product regressed.
- **New and most serious:** project creation fails for everyone (DB-001) and members-only projects leak their mail and notes (SEC-001), both from the 0090 projects layer, which shipped without database tests (DB-003). The "trigger is fresh" recommendation never checks age (FLOW-001). AI schemas likely fail on the first real call (AI-101). Local development points at the production database (PROD-010).

## Earlier findings

| ID (pass) | Status | Evidence / now |
|---|---|---|
| A1, A2 magic links on another device or behind scanners (23, P1) | Fixed in code, inactive | Takes effect when the owner changes 3 Supabase email templates; introduces SEC-004 |
| A3 first-step session can delete the account (23, P1) | Fixed, live | 0088; remainder is SEC-007 |
| A4, A5 sign-out ends every device, fails silently (23, P1) | Fixed | `signOut({scope:"local"})` |
| A6 raw provider messages (23) | Fixed except two profile messages | SEC-009 |
| A7, A8, A9, A15, A16, A18, A19 (23) | Fixed | code read |
| A10, A14, A17 (23) | Documented; config unverified | Supabase dashboard |
| A11 bot check (23) | Code done, off (Turnstile key unset) | — |
| A12 cookies (23) | HttpOnly fixed; `Secure` missing | SEC-008 |
| A13, A20 (23) | Partial | — |
| PANEL-101, 102, 103, 106, 108, 112, 113, 201, 202, 205, 207, 210, 212 (20) | Fixed | map/flow/trust area |
| PANEL-110, 111, 203, 204, 217 (20) | Fixed (by reference in code) | — |
| PANEL-206 `resolve_entity` only after discovery (20) | **Still open** | FLOW-003 |
| PANEL-117 shell runs the Needs-you gather (20) | **Still open, heavier** | PERF-101 |
| PANEL-311, 208 unbounded inbox and companies (20) | Rows bounded; inbox message bodies still unbounded | PERF-105 |
| Pass-20 RC-3 "provenance travels" | Partly holds | prose and evidence labelled; score pill, "What they do" and triggers not (TRUST-001/002/003, AI-109) |
| Pass-20 #10 select-string checker | Fixed | `scripts/audit.mjs:1245-1420` |
| TRUST-004 unverified email hidden (21/22) | Fixed | `opportunity-map.ts:715-718` |
| TRUST-005 "fresh" with no trigger (21) | Fixed for no trigger; the old-trigger case is new | FLOW-001 |
| TRUST-301 why-now without date | Fixed | `page.tsx:295` |
| V-04, V-06 (22) | Fixed | `score-opportunity.ts` |
| V-05 (22) | Fixed (by reference) | — |
| V-14, V-15 monitoring and stopped-engine alert (22) | Built, inert | PROD-002 |
| CRM-001 association, duplicate deal (21) | Fixed in part | CRM-101 |
| CRM-002 re-created contacts (21) | Fixed | `hubspot.ts:207-246` |
| CRM-003 portal switch (21) and ML-60 | Fixed when hub ids are known | CRM-105 |
| PRV-001 shape guards (21) | Partial | PROV-101 |
| PRV-002 429 retried in-call (21) | Fixed | `call.ts:277-283` |
| PRV-003 quota on cache hit (21) | **Still open** | PROV-104 |
| AI-001 Sonnet cache price, served model (21) | **Still open** | AI-112 |
| AI-002 quota check-then-act (21) | **Still open** | AI-105 |
| AI-01 run the tasks against the real API (backlog) | **Still open, now urgent** | AI-101, AI-102 |
| PROV-015 atomic reservation (0052) | Holds | `budget.ts:85-138` |
| JOB-202 AI deadline | Holds for jobs only | AI-102 for request paths |
| OPS-04 / pass-21 PROD-001 nothing drives the tick | **Still open** | JOBS-001; 15 failed tick runs 29 Nov–6 Dec |
| Pass-21 tick canonical host | **Still open** | JOBS-002 (`HUNTLOOP_URL` is `www`) |
| OPS-03 second Vercel project | **Still open** | PROD-003 |
| OPS-01 enforce the CSP | **Still open** (blocked on a Sentry DSN) | health `sentry:false` |
| OPS-02 rehearse a restore | **Still open** | no record found |
| DB-05b `0006` pg_cron scheduled | Unverified | `select * from cron.job` |
| ML-53, ML-61 (0093), ML-63 | Fixed | 0093 applied in production |
| ML-54 | Not re-traced | commit `becf899` present |
| PERF-06 bundle budget | Holds | 228.6 of 275 kB |
| PERF-04 `EXPLAIN ANALYZE` the list queries | **Still open** | backlog |
| PERF-001 parallel shell loads (21) | Partly fixed | `countOpportunities` still serial (`chrome.ts:89`) |
| TEST-02c specs needing a real session | Partly closed | live suite runs in CI with a cross-tenant 404; sign-in callback and RateLimited not covered |
| TEST-04 every route has a smoke test | **Regressed** | TEST-102 |
| Dev-only bypasses | Hold | `/dev/onboarded` and the kitchen sink 404 in production |
| Pass-21 "do not change" items | Intact | claim (0056), send claim, `can_contact` fail-closed, HANDLERS map |

## New in pass 24

86 findings, listed in full in [03_FINDINGS.md](03_FINDINGS.md). All are new except the ones mapped above (FLOW-003, PERF-101, PERF-105, PROV-101, PROV-104, AI-105, AI-112, JOBS-001, JOBS-002, PROD-003, TEST-102).

**Two findings describe one root cause and should be fixed together:** TRUST-002 and AI-109 (the model's description shown as plain "What they do"); FLOW-001 and MAP-002 (two clocks and no age rule behind "fresh").
