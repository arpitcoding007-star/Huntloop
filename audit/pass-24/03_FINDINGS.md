# Pass 24 · Findings

> Commit `bba9b73`, 7 Dec 2026. Every finding uses the program's schema (confidence, where, evidence, repro, impact, root cause, fix, effort, status vs the last pass). Every Critical and High was re-opened and checked for a guard in a caller, RLS, `proxy.ts`, a later migration or a flag. The ones listed are the ones that held.
>
> IDs: MAP/FLOW/TRUST, DB/SEC, AI/PROV/CRM, JOBS/OUT/PROD, PERF/UX/TEST/DEBT. AI, PERF and TEST start at 101 so they do not collide with older backlog IDs.

## Counts

| Severity | Count |
|---|---|
| Critical | 2 |
| High | 9 |
| Medium | 41 |
| Low | 34 |
| **Total** | **86** |

## Index, most severe first

| Severity | ID | Finding |
|---|---|---|
| Critical | AI-101 | Output schemas are sent raw with keywords structured outputs does not support; most tasks, including qualification, likely 400 on the first real call |
| Critical | JOBS-001 | The engine has never run in production, so the core loop does not run there |
| High | PROD-010 | The local dev environment runs against the production database with the service key |
| High | FLOW-001 | The recommended action says "Reach out now, while the trigger is fresh" with no age check, and "Decision maker identified" when anyone at all is on file |
| High | DB-001 | Creating a project fails for everyone, owners included |
| High | SEC-001 | A members-only project's messages, activities and memories are readable by the whole workspace |
| High | AI-102 | Opus at `high` effort with up to 5 web fetches must finish inside a 55 s request on a 60 s function; research and qualify may routinely time out (request path has no deadline) |
| High | AI-103 | `classify_reply` runs on every inbox message, not just replies to HubSpot or Huntloop threads, so it drains the monthly model quota and sends unrelated mail to Anthropic |
| High | AI-104 | A "fact" from research or qualification is checked only by its URL's domain. The fetched pages are thrown away, so a fabricated quote on the company's own domain is stored as FACT and reused in emails |
| High | OUT-001 | The per-company contact cap is documented and advertised but enforced nowhere |
| High | PROD-001 | CI gates neither production deploys nor production migrations |
| Medium | FLOW-002 | Priority and score never age. "Hot: strong recent trigger" persists indefinitely with no time-based re-evaluation |
| Medium | FLOW-003 | Duplicate detection (`resolve_entity`) still runs only after `discover_companies` |
| Medium | TRUST-001 | The score pill presents a model-produced number with no model label and no scored-at date |
| Medium | TRUST-002 | "What they do" can be model-written but is rendered with no inference badge and no source |
| Medium | TRUST-003 | Triggers surface as a bare age chip, with no type, source or claim kind, and inference-kind signals become triggers |
| Medium | MAP-001 | Doc claims about the engine disagree with the code |
| Medium | SEC-002 | A member who makes their own project members-only locks themselves out, and the creator keeps manage rights after demotion |
| Medium | SEC-003 | Any member, viewers included, can export a whole project, but workspace export is admin-only |
| Medium | SEC-004 | The token-hash confirm page allows login CSRF (signing a victim into the attacker's account) |
| Medium | SEC-005 | The AI memory limit fails open. When the policy can't be read, every feature gets full workspace memory |
| Medium | SEC-006 | The Exchange "off" switch is UI-only. Its tables and RPCs are live for every member through PostgREST |
| Medium | DB-002 | The PGlite harnesses create roles after the migrations, so every REVOKE/GRANT block is a no-op under test |
| Medium | DB-003 | Migrations 0089, 0090 and 0091 have no database tests |
| Medium | DB-004 | The migration ledger has no checksum, so an edited, already-applied migration is silently skipped |
| Medium | AI-105 | The AI ceiling counts runs, not money. Failed billed runs don't count, and the check is not atomic |
| Medium | AI-106 | Each new piece of evidence and each rule change re-runs the full Opus-high qualification with web fetch |
| Medium | AI-107 | `explain_performance` and `summarize_competitor` give Sonnet 5.5 `max_tokens: 900` with thinking that cannot be turned off |
| Medium | AI-108 | Qualification throws away a whole paid run when a fact cites a subdomain the fetch tool could read |
| Medium | AI-109 | The model's reading of the website becomes `companies.description` and is shown as plain "What they do" with no kind or source |
| Medium | PROV-101 | The shape guard (PRV-001) covers company search only. People search, company enrich and job postings still cache an unrecognised 200 as an empty answer |
| Medium | PROV-102 | The provider credit ceiling is the plan's "enrich" number, applied per provider to every capability. Free can't finish one loop, and no provider spend is shown in money |
| Medium | PROV-103 | Apollo `/mixed_people/search` with an API key is unverified; contact discovery may be on a deprecated or restricted endpoint |
| Medium | CRM-101 | Deal creation is still not idempotent across a timeout or a failed mapping write |
| Medium | CRM-102 | HubSpot has never been run against a real portal, and deals are created with no `pipeline`/`dealstage` |
| Medium | CRM-103 | Connect checks only "read one company", so a token without write or schema scopes shows as connected, and later fails as "rejected the token" |
| Medium | CRM-104 | HubSpot stage changes are noticed only when someone re-pushes. Nothing schedules a read-back |
| Medium | JOBS-002 | `HUNTLOOP_URL` points at `www`, which redirects, so the tick fails even once the secret is set |
| Medium | PROD-002 | Production has no error monitoring, and the engine-stopped alert cannot fire for an engine that never started |
| Medium | PROD-003 | The second Vercel project `huntloop` still fails on every commit |
| Medium | PROD-004 | Preview environment config looks wrong (site URL on another domain, no database) |
| Medium | PERF-101 | Every signed-in navigation runs the full Needs-you gather with context, plus three uncached onboarding reads (PANEL-117, now heavier) |
| Medium | PERF-102 | The opportunity detail page has a three-wave waterfall, with `getNudge` serialized for no reason |
| Medium | PERF-103 | The opportunity list pulls every score revision and every trigger for 500 rows, then evidence in up to 4 sequential batches |
| Medium | PERF-104 | Evidence kinds per opportunity can be silently truncated at PostgREST's row cap |
| Medium | PERF-105 | The inbox list loads full bodies of every message in 200 threads |
| Medium | UX-101 | App screens still use divider lines between list rows, against the owner's "no divider lines" rule, and the design-system doc still prescribes them |
| Medium | UX-102 | No person page. A contact row leads only to its company |
| Medium | TEST-101 | Dark theme contrast is checked on 2 pages only; the 34-route axe sweep runs in light only |
| Medium | TEST-102 | Routes added since TEST-04 have no demo-mode smoke or axe coverage |
| Medium | TEST-103 | Nothing checks production after a deploy, and the production Engine tick is failing |
| Medium | TEST-104 | The multi-tick engine loop is not exercised in CI |
| Low | PROD-011 | The Open Graph image uses the deprecated Edge runtime |
| Low | TEST-106 | The browser suite silently reuses whatever server is on port 3102 |
| Low | UX-105 | Needs you lower-cases the trigger label mid-sentence |
| Low | MAP-002 | The demo mixes two clocks, so the demo contradicts itself |
| Low | MAP-003 | Unwired project helpers |
| Low | FLOW-004 | Tests pin the misleading recommendation copy |
| Low | SEC-007 | The 0088 sweep is incomplete. A first-step (aal1) session can still read co-workers' profiles, quotas and seats, and burn rate limits |
| Low | SEC-008 | Session cookies have no `Secure` flag, and the unused browser client still ships in the package |
| Low | SEC-009 | Profile and picture saves still return raw database messages |
| Low | DB-005 | Migration and docs claims disagree with the code and with production |
| Low | DB-006 | Any member can write audit-log entries with any action name and metadata |
| Low | AI-110 | The `input_hash` dedupe described in `prompt.ts` is never read |
| Low | AI-111 | Anonymous public research (Opus with web fetch) is run with `nullRecorder` under the sentinel org "public", so its cost is absent from `ai_runs` and every spend screen |
| Low | AI-112 | Cost and provenance details (AI-001) are still wrong |
| Low | PROV-104 | The enrich quota is charged on a cache hit, and the company-enrich cache key includes `providerId` |
| Low | PROV-105 | `verifyCredentials` is never called by the product, so the "known-bad key" refusal is effectively dead code |
| Low | PROV-106 | Provider-hygiene details |
| Low | CRM-105 | The portal-change cleanup (ML-60) is skipped when either hub id is null, and `external_ids` uniqueness ignores the object type |
| Low | CRM-106 | Erasure and suppression don't reach HubSpot, and suppressed contacts are still pushed |
| Low | JOBS-003 | A failed hourly or daily sweeper uses up its period |
| Low | PROD-005 | `/api/health` counts a deployment driven only by Inngest as unhealthy |
| Low | PROD-006 | Ops and status docs disagree with the code and production |
| Low | OUT-002 | The outreach compliance doc overstates where the controls live |
| Low | OUT-003 | Credential encryption has one key and no way to rotate it |
| Low | PROD-007 | `/api/health` publicly lists which integrations and secrets are missing |
| Low | PROD-008 | Env vars read in code are missing from `.env.example` |
| Low | PROD-009 | A short-lived Vercel token sits in a local, gitignored file |
| Low | PERF-106 | Every marketing page is `force-dynamic`, so the home page cannot be served from the CDN |
| Low | UX-103 | Contacts search cannot find a full name |
| Low | UX-104 | Dialog close and top-bar icon buttons are below touch-target size |
| Low | TEST-105 | The server-action guard check is file-level, not per export |
| Low | DEBT-101 | `scripts/check-queries.mjs` holds hand-copied selects that have drifted from the loaders |
| Low | DEBT-102 | `IconButton` is exported but unused, while the app hand-rolls three icon-button styles |
| Low | DEBT-103 | `robots.ts` says `/kitchen-sink` is "public on purpose", but the proxy 404s it in production |

---

## Findings from the coordinator (demo walkthrough, mechanical checks, production probe)

FLOW-001 (map/flow/trust area, below) was reproduced independently in the running demo: `/demo/opportunities/alphio-ai` shows "Hot: strong fit, strong pain, strong recent trigger" · "Trigger 4 months ago · Stale" · RECOMMENDED "Reach out now, while the trigger is fresh." · "Based on: … Dated trigger on file" in one header, with all three triggers below marked Stale. The demo's second clock (MAP-002) also makes **Needs you** say "trigger 3 days ago" about the same trigger the opportunity page calls 4 months old.

### [High] PROD-010: The local dev environment runs against the production database with the service key
- Confidence: CONFIRMED
- Where: `apps/web/.env.local` (names: `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `DATABASE_URL`, `CRON_SECRET`); `http://localhost:3100/api/health` vs `https://huntloop.pro/api/health`
- Evidence: both health answers report `database.host: "hnoycsbdddpmsivtmrws.supabase.co"` and `serviceKey: true`. Production reports `production: true, commit bba9b73`; local reports `environment: "local"` and, unlike production, `cronSecret: true`. `npm run db:doctor` and `scripts/check-queries.mjs` from this checkout both reached that project (read-only; 19 queries returned rows).
- Repro / trace: `curl -s http://localhost:3100/api/health` and `curl -s https://huntloop.pro/api/health`; compare `database.host`.
- Impact: any local experiment (a seed, a migration test, a tick with the local cron secret, a script that writes) lands in the one real database. Local is the only place with a cron secret, so the first engine run against production data could come from a laptop. A data-integrity and privacy exposure, not yet a realised incident.
- Root cause: there is no separate development Supabase project; `.env.local` holds production values.
- Fix: a dev Supabase project (or `supabase start`) for `.env.local`; production keys only in Vercel. Then a guard: `db:seed` and the tick route refuse to run when `environment` is local and the host equals the production host.
- Effort: S (owner) + S (guard) · Depends on: owner · Mechanizable: yes (health and `db:doctor` warn when environment is local and the host is the production host)
- Status vs last pass: New

### [Low] PROD-011: The Open Graph image uses the deprecated Edge runtime
- Confidence: CONFIRMED
- Where: `apps/web/app/opengraph-image.tsx:29` (`export const runtime = "edge";`)
- Evidence: `next build` prints "The Edge Runtime is deprecated. You can use the "nodejs" runtime instead."
- Repro / trace: `npm run build --workspace @huntloop/web`
- Impact: none today; a later Next major can drop it and break the share image.
- Root cause: a leftover runtime pin.
- Fix: delete the line (Node is the default) and check the image still renders.
- Effort: S · Depends on: none · Mechanizable: yes (`audit.mjs`: no `runtime = "edge"` under `apps/web/app`)
- Status vs last pass: New

### [Low] TEST-106: The browser suite silently reuses whatever server is on port 3102
- Confidence: CONFIRMED
- Where: `playwright.config.ts:87` (`reuseExistingServer: !process.env.CI`)
- Evidence: the first local run reported 363 passed, **122 failed**. A `next start` left on 3102 by an earlier session (started 00:43) served pages pointing at chunks a 01:19 rebuild had deleted ("Refused to execute script … MIME type ('text/plain')"). The same suite against a fresh build on another port: **484 passed, 12 skipped, 0 failed**.
- Repro / trace: start `next start apps/web -p 3102`, rebuild, run `npx playwright test`.
- Impact: locally, a stale server turns the suite red for no product reason, or green against old code. CI is unaffected (`CI` set).
- Root cause: reuse is unconditional outside CI.
- Fix: reuse only when an env var asks for it, or have `globalSetup` compare `/api/health`'s version with the working tree and refuse a mismatch.
- Effort: S · Depends on: none · Mechanizable: no (it is the harness)
- Status vs last pass: New

### [Low] UX-105: Needs you lower-cases the trigger label mid-sentence
- Confidence: CONFIRMED (demo)
- Where: `/demo/needs-you`, the new-opportunity reason line
- Evidence: "Hot, with a raised $12m series a trigger 3 days ago, and nobody has reached out yet."
- Impact: "$12m series a" reads as a typo on the screen that ranks the day's work.
- Root cause: the trigger label is lower-cased wholesale to fit the sentence.
- Fix: lower-case only the first word, and only when it is not an acronym or proper noun, or quote the label as written.
- Effort: S · Depends on: none · Mechanizable: yes (unit test on the reason builder with "Series A" and "$12M")
- Status vs last pass: New

### [High] FLOW-001: The recommended action says "Reach out now, while the trigger is fresh" with no age check, and "Decision maker identified" when anyone at all is on file
- Confidence: CONFIRMED (live path by code trace. Demo path reproduced with the probe.)
- Where: `apps/web/lib/needs-you/next-action.ts:70-78,165-171`; `apps/web/lib/data/opportunity-map.ts:698-700,765-769`; `apps/web/lib/data/opportunities.ts:251-261`; `apps/web/app/(app)/[org]/opportunities/[id]/page.tsx:104,162,206-212`
- Evidence:
  - `next-action.ts:75-76`: `return hasTrigger ? "Reach out now, while the trigger is fresh." : ...`
  - `opportunity-map.ts:767-768`: `hasBuyer: buyers.length > 0, hasTrigger: triggers.length > 0,`. Here `triggers = liveTriggers(...)`, which is only `deleted_at === null` plus a sort (`:500-504`). `buyers` is every non-deleted person (`:700-701`), with no `is_decision_maker` or fit filter.
  - `next-action.ts:165-166`: inputs shown to the user: `"Decision maker identified"` / `"Dated trigger on file"`.
  - `opportunities.ts:255,260` (fixture path): `hasTrigger: fixture.triggerDate !== null, ... now: FIXTURE_NOW`. Meanwhile `page.tsx:104`: `const now = new Date();` feeds the header `<Freshness date={o.triggerDate} now={now} label="Trigger" />`.
  - Probe output (real clock 2026-12-07, `FIXTURE_NOW` 2026-08-11): `{"id":"alphio-ai","prio":"hot","trig":"2026-08-08","action":"Reach out now, while the trigger is fresh.","inputs":["Priority: Hot","Decision maker identified","Dated trigger on file"],"headerLabel":"Trigger 4 months ago (stale)","staleInList":true,"ageAtFixtureNow":3}`. Live-shape call with a hot opportunity, a buyer and any trigger, at today's date, returns `"Reach out now, while the trigger is fresh."`.
- Repro / trace:
  - Live: open `/[org]/opportunities/[id]`. `getOpportunity` runs `mapDetail`, then `nextAction`. When there is no next step, no touch and no active sequence, the fallback is `legacyRecommendation(priority, hasBuyer, hasTrigger)`, rendered by `NextStepBar` directly under the header.
  - A hot opportunity whose newest trigger is 2 years old still gets "fresh". A company whose only person is an unranked or vetoed contact, for example a CSV import or an intern, gets "Decision maker identified", so the sentence is "Reach out now" rather than "Identify a decision maker".
  - Demo: `/demo/opportunities/alphio-ai`. Header chip "Trigger 4 months ago" (stale band, hollow ring). Action: "Reach out now, while the trigger is fresh." The same opportunity also appears in the list's **Stale** view (`isStale` → true with the real clock, since fixture `firstSeenAt = triggerDate + 1 day`, `opportunities.ts:488`).
  - Fixture trigger ages relative to `FIXTURE_NOW`: Alphio 3 days, Northwind 10 days, Cormorant 119 days. Relative to today they are 121, 128 and 237 days, all in the "stale" band.
  - Nothing anywhere age-checks "fresh". There are four other freshness rules, none of them applied here:
    - `Freshness` bands: fresh ≤7 / recent ≤30 / aging ≤90 / stale (`packages/ui/src/components/Freshness.tsx:31-36`).
    - Needs-you "hot-untouched" requires a trigger <30 days old or a first sighting <14 days old (`packages/db/src/needs-you.ts:702-704`).
    - The Stale view uses `STALE_TRIGGER_DAYS = 90` (`apps/web/lib/opportunities/stale.ts:9`).
    - The score's `trigger_freshness` dimension is the model's opinion at scoring time (`packages/jobs/src/handlers/score-opportunity.ts:358`).
  - How triggers are labelled on the detail page: one header chip, `Trigger <N days|months> ago`, coloured by band. It has no trigger type, source or claim kind (see TRUST-003).
- Impact: The main decision surface, "what should I do next", makes a time-sensitive factual claim that can be false. It contradicts the trigger chip a few centimetres above it and the Stale view of the same list. On the wrong input, a seller is told to contact now, citing urgency that ran out months ago, or is told a decision maker exists when none has been identified.
- Root cause: The legacy four-case rule takes presence booleans (`triggers.length > 0`, `buyers.length > 0`), and its copy and its "inputs" name qualities: *fresh*, *decision maker*. The earlier TRUST-005 fix (`opportunity-map.test.ts:784-788`) covered only "no trigger at all". The tests pin the current wording: `next-action.test.ts:22` and `opportunity-map.test.ts:787` expect "fresh" whenever `hasTrigger` is true. There is no single shared trigger-freshness rule. The fixture path computes the action at `FIXTURE_NOW` while the page renders ages at the real clock.
- Fix:
  - Pass `triggerDate` (the newest live trigger) into `NextActionInput` instead of a boolean. Use one exported constant, for example `TRIGGER_CURRENT_DAYS = 30` to match Needs-you, from a shared module that `stale.ts` and `needs-you.ts` also import.
  - Copy: within the window, "Reach out now. The <type> trigger is N days old". Outside it, "Reach out: strong fit, but the last trigger is N months old. Look for a current reason first".
  - Set `hasBuyer` from `p.is_decision_maker || fitScore >= 70`, not from any person. Otherwise say "Contact on file, decision maker not confirmed".
  - Demo: render the detail page's `now` as `FIXTURE_NOW` when `source === "demo"` (or shift fixture dates to be relative to `Date.now()`) so one clock governs the page.
- Effort: S · Depends on: none · Mechanizable: yes. Add a unit test: `nextAction({... hasTrigger/triggerDate = now-120d})` must not match `/fresh/`. Add an audit check that greps for a literal "fresh" in recommendation copy that isn't guarded by an age comparison.
- Status vs last pass: New. It extends TRUST-005, which only covered the no-trigger case. It also shares the RC-3 pattern from pass 20: a label derived from "has X" rather than from X's attributes.

### [Medium] FLOW-002: Priority and score never age. "Hot: strong recent trigger" persists indefinitely with no time-based re-evaluation
- Confidence: CONFIRMED (code)
- Where: `packages/jobs/src/handlers/schedule-recomputes.ts:1-60`; `packages/jobs/src/handlers/score-opportunity.ts:72-80,279-300`; `packages/ui/src/components/PriorityBadge.tsx:49-50`; `docs/product/vision-and-principles.md:57-60`; `docs/architecture/data-model.md:65`
- Evidence:
  - `PriorityBadge.tsx:50`: `hot: "Hot: strong fit, strong pain, strong recent trigger"`
  - `score_opportunity` is enqueued only by `scan_source`, `research_company`, `recompute_scores` (driven by a rule, ICP or manual request through `score_recompute_requests`), `resolve_competitor_mentions`, `page-change` and `first-run`. `computed_reason 'scheduled'` is allowed by 0016 but nothing produces it.
  - The vision doc says `company_triggers` "carries the timestamp that makes old evidence stop counting as current". The data-model doc says triggers have "freshness decays".
- Repro / trace: A company scored hot on a 3-day-old trigger keeps `priority='hot'`, its score and its `trigger_freshness` value, for example 96, until something new about it arrives. Nothing re-ranks it as the trigger ages. The only mitigation is the Needs-you item "N opportunities were last scored over 90 days ago" (`packages/db/src/needs-you.ts:326,482,560`). It is a count, not a correction, and the opportunity list and detail page still sort and badge by the stale verdict.
- Impact: Priority ordering, the "Hot" badge and the score's trigger-freshness dimension drift from reality as time passes. The docs claim decay that the code does not do.
- Root cause: Scoring is event-driven only. There is no decay step and no scheduled rescore.
- Fix: Do one of the following. (a) A daily deterministic sweep that demotes hot to warm when the newest trigger is past the shared window (recording `priority_reason`). (b) Enqueue `score_opportunity` with `reason:'scheduled'` when a hot opportunity's newest trigger crosses the window, bounded per org per day. Either way, correct the two docs or the code so they agree.
- Effort: M · Depends on: FLOW-001 shared window constant · Mechanizable: yes. A simulation test: a hot opportunity with only a 120-day-old trigger should not remain hot after a sweep.
- Status vs last pass: New

### [Medium] FLOW-003: Duplicate detection (`resolve_entity`) still runs only after `discover_companies`
- Confidence: CONFIRMED (grep)
- Where: `packages/jobs/src/handlers/discover-companies.ts:296-303` (sole producer); there is no sweeper
- Evidence: Searching for `"resolve_entity"` outside `queue.ts`/`registry.ts`/tests turns up only `discover-companies.ts` and a lane mention in `0050_atomic_spend_and_send_lanes.sql`.
- Repro / trace: Companies created by `scan_source` (`scan-source.ts:335`), CSV import, Analyze save, competitor-customer prospecting or Exchange intros never get the fuzzy second pass. Merge review never sees those duplicates.
- Impact: Duplicate companies and opportunities from non-discovery entry points get scored, ranked and contacted twice.
- Root cause: The single producer was never generalised.
- Fix: Enqueue `resolve_entity` from every company-creating path (or `company-resolve.ts`), or add a sweeper for companies with no resolve run.
- Effort: M · Depends on: – · Mechanizable: yes (an audit check: every `insert("companies"` site is followed by a `resolve_entity` enqueue, or a sweeper exists)
- Status vs last pass: Still open (PANEL-206)

### [Medium] TRUST-001: The score pill presents a model-produced number with no model label and no scored-at date
- Confidence: CONFIRMED (code)
- Where: `packages/ui/src/components/ScorePill.tsx:136-215` (props: score, explanation, dimensions, factors, confidence, with no date or origin); `apps/web/app/(app)/[org]/opportunities/[id]/page.tsx:168-173,478`; `app/(app)/[org]/dashboard/page.tsx:274-279`; `OpportunityTable.tsx`
- Evidence:
  - `score-opportunity.ts:146-160`: the score, the dimensions and the explanation come from `runForOrg(..., qualifyOpportunity, ...)`, which is the model. Customer rules are then applied (`applyRules`).
  - `page.tsx:478`: score history (with "Scored N days ago") renders only `{o.scoreHistory.length > 1 && (`.
- Repro / trace: For an opportunity scored once, nowhere on the detail page, list or dashboard is it said that the number is a model's judgement or when it was computed. Compare the brief prose, which carries `ClaimBadge kind="inference"` (`page.tsx:572`).
- Impact: The most-used ranking signal reads as a measured fact, and a months-old score looks current (compounds FLOW-002).
- Root cause: The ClaimBadge/Freshness convention was applied to prose and evidence but not to the score component.
- Fix: Add `computedAt` and `origin` ("model" or "model + your rules") to `ScorePill`. Render "Scored by Huntloop's model · 12 Aug" in the panel and an inference marker on the pill.
- Effort: S · Depends on: – · Mechanizable: yes (a UI test: the ScorePill panel contains a date)
- Status vs last pass: New

### [Medium] TRUST-002: "What they do" can be model-written but is rendered with no inference badge and no source
- Confidence: CONFIRMED (code)
- Where: `packages/jobs/src/handlers/research-company.ts:104-118` (fills `companies.description` from the model's `sells` finding when empty); `apps/web/app/(app)/[org]/opportunities/[id]/page.tsx:217` (`<Prose title="What they do" body={o.whatTheyDo} />`, not `inferred`); `opportunity-map.ts` (`whatTheyDo: r.companies.description`)
- Evidence: `research-company.ts:105-108` admits it: "the page renders that column as 'What they do' with no source, so a model's reading silently replaced a sourced one." The AI-002 fix limited writes to an empty column but did not label the result. `companies` has no column recording whether `description` came from the provider, a person or the model.
- Repro / trace: A company discovered without a provider description, for example from `scan_source` or a CSV import, is researched. `description` is then the model's reading, and it shows in the brief beside prose sections that are explicitly badged as inference.
- Impact: AI inference is shown as fact on the decision page. Mitigation: the same finding is in the Evidence list with its kind, which is why this is Medium rather than High.
- Root cause: Column-level provenance is missing for `companies.description` and `business_model`.
- Fix: Add a `description_source` column (`provider|user|model|site`) written by each writer, and render `ClaimBadge` accordingly. Or render "What they do" from the `sells` evidence row with its kind.
- Effort: M (migration plus three writers) · Depends on: – · Mechanizable: yes (a check that every Prose on the page that reads a model-writable column passes `inferred` or a source)
- Status vs last pass: New

### [Medium] TRUST-003: Triggers surface as a bare age chip, with no type, source or claim kind, and inference-kind signals become triggers
- Confidence: CONFIRMED for the display. LIKELY that inference-kind triggers are written; this would be settled by a `select kind from evidence e join company_triggers t on t.evidence_id=e.id` on a seeded DB.
- Where: `apps/web/app/(app)/[org]/opportunities/[id]/page.tsx:162`; `packages/jobs/src/handlers/scan-source.ts:394-405`; `opportunity-map.ts:798` (`triggerDate: triggers[0]?.event_date`)
- Evidence: `scan-source.ts:398`: `if (signal.eventDate && TRIGGER_TYPES.has(signal.eventType)) { await scope.insert("company_triggers", {...strength: STRENGTH[signal.confidence], evidence_id: ...})`. There is no `signal.kind === 'fact'` gate, while the evidence row written just above carries `kind: signal.kind`.
- Repro / trace: The header shows "Trigger 3 days ago". It doesn't say what happened, who said so, or whether it was observed or inferred. The `evidence_id` link exists but isn't used for display.
- Impact: A dated "why now" claim is asserted without its basis on the decision page, and feeds FLOW-001's "fresh" sentence.
- Root cause: The detail loader selects `company_triggers(trigger_type, event_date, strength, deleted_at)` only and drops the evidence link.
- Fix: Select `trigger_type` and `evidence_id` → `evidence(kind, source_url)`. Render "Series A · 3 days ago · techcrunch.com" with `ClaimBadge`. Only make a trigger from `kind='fact'` signals, or mark inference triggers as such.
- Effort: S · Depends on: – · Mechanizable: yes
- Status vs last pass: New

### [Medium] MAP-001: Doc claims about the engine disagree with the code
- Confidence: CONFIRMED
- Where: `docs/architecture/data-model.md:61,65`; `docs/product/vision-and-principles.md:57-60`
- Evidence:
  - data-model.md: Person writer is "`enrich_person` (unreachable)", but `rank-contacts.ts:211-223` enqueues `enrich_person`.
  - Trigger writers are listed as "`extract_signals`, `fetch_company_signals`", but `company_triggers` is inserted by `scan-source.ts:399` and `research-company.ts`, and not by `fetch-company-signals.ts`, which writes `evidence` only (`:144,:247`).
  - "freshness decays": nothing decays (FLOW-002).
- Impact: A new engineer or auditor is misled about which job produces triggers and whether time affects ranking.
- Fix: Correct both docs. Add an audit check that each writer named in the data-model table contains an insert or upsert on that table.
- Effort: S · Depends on: – · Mechanizable: yes
- Status vs last pass: New

### [Low] MAP-002: The demo mixes two clocks, so the demo contradicts itself
- Confidence: CONFIRMED (probe)
- Where:
  - `FIXTURE_NOW` = `2026-08-11` (`lib/fixtures/opportunities.ts:22`), used by `opportunities.ts:260`, `needs-you.ts:293`, `performance.ts:300`, `activity.ts:228`.
  - Real `new Date()` is used by `opportunities/[id]/page.tsx:104`, `opportunities/page.tsx:99` (Stale view) and `dashboard/page.tsx:135`.
- Evidence: Static fixture prose says "a funding trigger three days old" (`fixtures/opportunities.ts:78`) and "Series A closed this week". The chips beside it say "Trigger 4 months ago". All three fixtures are in the list's Stale view.
- Impact: Demo-only, so it is not functionality (rule 7). It is still what previews and local reviewers see, and it is how this finding was noticed.
- Fix: Pass one clock through the `load()` result (`source === "demo" ? FIXTURE_NOW : new Date()`), or make fixture dates relative to the current date.
- Effort: S · Depends on: – · Mechanizable: yes (an e2e demo test asserting no "stale" band beside "fresh" copy)
- Status vs last pass: New

### [Low] MAP-003: Unwired project helpers
- Confidence: CONFIRMED (grep)
- Where: `apps/web/lib/data/projects.ts:123 projectFilter`, `:139 projectForWrite`, `:147 projectIdForAi`. These are referenced nowhere, not even in their own file or tests. Callers use the `…For(db, orgId)` variants (`projectMatchFor`, `projectForWriteFor`).
- Impact: Dead API surface invites a second, divergent path for project scoping.
- Fix: Delete them, or make the slug variants thin wrappers that are actually used.
- Effort: S · Mechanizable: yes (unused-export lint, e.g. knip/ts-prune, in `audit.mjs`)
- Status vs last pass: New

### [Low] FLOW-004: Tests pin the misleading recommendation copy
- Confidence: CONFIRMED
- Where: `apps/web/lib/needs-you/next-action.test.ts:22`; `apps/web/lib/data/opportunity-map.test.ts:786-787`
- Evidence: `expect(recommendedAction("hot", true, true)).toMatch(/fresh/i);`
- Impact: A correct fix for FLOW-001 will fail these tests, and they encode the defect as intended behaviour.
- Fix: Rewrite the tests around trigger age when fixing FLOW-001.
- Effort: S · Depends on: FLOW-001 · Mechanizable: n/a
- Status vs last pass: New

### Disproof attempts (High and Critical)
FLOW-001 was checked for guards that would stop the claim from showing:
- (1) `nextAction` returns earlier for won, lost or archived opportunities, a next step, an inbound or outbound touch, or an active sequence. The legacy fallback applies only to untouched opportunities, which is the case where a stale trigger matters most.
- (2) Hot priority does not imply a recent trigger, because there is no decay or scheduled rescore (FLOW-002) and a person can set the priority (`priority_set_by='user'`, preserved at `score-opportunity.ts:283`).
- (3) No caller filters `triggers` by age before `nextAction`, and `liveTriggers` only drops deleted rows.
- (4) There are no flags or RLS involved.
- (5) The truth is visible nearby (the age chip, the contact list), which tempers it. But the false statement is the headline recommendation and drives the chosen sentence. Kept at High.

---


### [High] DB-001: Creating a project fails for everyone, owners included
- Confidence: CONFIRMED (PGlite probe running the same SQL PostgREST generates)
- Where: `packages/db/migrations/0090_projects.sql` (policy `projects_read` and function `accessible_project_ids()`). `apps/web/app/(app)/[org]/settings/projects/actions.ts:80-90` (`createProjectAction`: `.insert({...}).select("id").single()`)
- Evidence:
  ```
  create policy projects_read on public.projects
    for select using (id in (select public.accessible_project_ids()));
  -- probe p4, as OWNER at aal2-equivalent:
  ERR  OWNER insert returning  new row violates row-level security policy for table "projects"
  OK   OWNER insert no returning []
  ```
- Repro / trace: UI "New project" → `createProjectAction` → supabase-js insert with `Prefer: return=representation` → PostgREST runs `INSERT … RETURNING`. Postgres checks the SELECT policy against the returned row. `accessible_project_ids()` is a STABLE function that reads `projects` under the statement's snapshot, and that snapshot does not contain the row being inserted. The check fails with 42501. `friendly()` maps that to "You don't have permission to change this project."
- Impact: Since 0090 went live, nobody in production can create a second project. The whole projects layer (switcher, members-only access, per-project memory) is unreachable, and the error message wrongly blames permissions. This is not a core-loop stage. It is rated High because a shipped feature fails 100% of the time with a misleading error and nothing tests it.
- Root cause: The table's own SELECT policy is defined through a function that reads the same table. Postgres semantics make that incompatible with `RETURNING`. There are no DB or app tests for 0090 (see DB-003).
- Fix: In `projects_read` (and the same in `projects_manage`), add `or (created_by = auth.uid() and org_id in (select public.user_org_ids()))`. Alternatively, inline the visibility test on the row's own columns: `org_id in (select user_org_ids()) and (visibility='workspace' or has_org_role(org_id,'admin') or exists(select 1 from project_members …))`. A workaround is for the action to insert without `.select()` and then read the row back, but fixing the policy is better. Needs a migration (owner).
- Effort: S · Depends on: owner approval of a migration · Mechanizable: yes (a verify-migrations block that does `insert … returning` as a plain member and as an owner on every table whose SELECT policy calls a function reading that same table)
- Status vs last pass: New

### [High] SEC-001: A members-only project's messages, activities and memories are readable by the whole workspace
- Confidence: CONFIRMED (PGlite probe p3)
- Where: `0090_projects.sql`. The restrictive `<t>_project_access` policies cover only 11 tables (`products, icps, opportunities, sources, discovery_queries, campaigns, sequences, conversations, competitors, lists, saved_views`) plus project-scoped `memories`. Child tables keep org-only read policies, for example `0037_daily_loop.sql:174` `activities_read … using (org_id in (select public.user_org_ids()))`.
- Evidence (probe p3; OUT is a plain member who is not in project "Secret"):
  ```
  OK   OUT sees opp? []
  OK   OUT sees messages of hidden opp? [{"subject":"Secret subject","body_text":"Secret body"}]
  OK   OUT sees activities of hidden opp? [{"summary":"Opportunity found"}]
  OK   OUT sees memory of hidden opp? [{"content":"Secret memory"}]
  ```
- Repro / trace: Settings → Projects → set access to "Members only" (`ProjectsManager.tsx:194-195`). The opportunity row is hidden. But every table hanging off it has no `project_id` and no restrictive policy. The probe's catalogue query found `messages, activities, enrollments, threads, demand_signals, experiment_exposures, list_members, icp_versions, contact_fit_scores, assistant_runs, conversation_messages`, plus `memories` scoped `opportunity` or `product`. `ai_runs` has a `project_id` column but no restrictive policy. The app's loaders don't filter these by project either: only `hunt-source`, `product`, `assistant`, `discovery-preview` and `sources` call `inProject`. So Inbox, Activity and Analytics also show the hidden project's mail and notes.
- Impact: The UI promises "Members only", and the 0090 header says a members-only project's rows are "invisible, and unwritable, to anyone else". Within a workspace that is false for email bodies, thread subjects, notes, AI memories and AI run logs. Agencies using projects per client would expose one client's correspondence to colleagues who aren't on it. This is intra-tenant only.
- Root cause: Project scoping was added to parent tables only. Child tables inherit nothing. Not tested.
- Fix: Pick one, and say which in the UI. (1) Add a restrictive policy on each child table that joins to its parent's project, e.g. `opportunity_id is null or opportunity_id in (select id from opportunities)`, which lets the parent's RLS do the work. Do the same for scope-based memories (`scope='opportunity'` → opportunity visible, `scope='product'` → product visible). Add a restrictive policy on `ai_runs.project_id`. Or (2) until then, remove the "Members only" option and the claim.
- Effort: M · Depends on: migration (owner); DB-003 tests · Mechanizable: yes (a catalogue check: every table with an FK to a project-scoped table must have a `project_id` restrictive policy or a parent-join restrictive policy)
- Status vs last pass: New

### [Medium] SEC-002: A member who makes their own project members-only locks themselves out, and the creator keeps manage rights after demotion
- Confidence: CONFIRMED (probe p4)
- Where: `0090_projects.sql`: `projects_manage` and `project_members_manage` (the creator check is `exists (select 1 from public.projects p where … p.created_by = auth.uid())`, which is itself subject to `projects` RLS). `accessible_project_ids()` does not include `created_by`.
- Evidence:
  ```
  OK   OUT -> members-only (returning) [{"id":"fec9…"}]
  OK   OUT still sees Mine? []
  state of Mine: [{"visibility":"members"}]
  ```
- Repro / trace: A member creator runs `updateProjectAction(visibility:"members")`, then `setProjectMembersAction`. The project is now invisible to its creator, so the creator branch of `project_members_manage` can never be true and the creator cannot add themselves back. Separately, `projects_manage` does not require the `member` role, so a creator later demoted to viewer can still update the project through PostgREST.
- Impact: Projects get orphaned (only admins can recover them), and the stated rule "its creator … changes its access" is inconsistent.
- Root cause: Visibility doesn't count the creator, and the policy's subquery is subject to the same RLS it relies on.
- Fix: Add `or p.created_by = auth.uid()` to `accessible_project_ids()`, or auto-insert the creator into `project_members` when visibility becomes `members`. Add `has_org_role(org_id,'member')` to `projects_manage`.
- Effort: S · Depends on: DB-001 migration · Mechanizable: yes (RLS test)
- Status vs last pass: New

### [Medium] SEC-003: Any member, viewers included, can export a whole project, but workspace export is admin-only
- Confidence: CONFIRMED (code)
- Where: `apps/web/app/(app)/[org]/settings/projects/[id]/export/route.ts:22-27`. Its only check is `currentViewer` and `kind === "member"`, with no role check. Compare `export_organization` (`has_org_role(p_org,'admin')`).
- Evidence: `if (viewer.kind !== "member") return … 409` is the only gate before up to 5,000 rows each of 11 tables plus project memory.
- Repro / trace: As a viewer, GET `/{org}/settings/projects/{id}/export` returns a JSON file with opportunities, products, AI notes and memories.
- Impact: Bulk exfiltration through a path that, for the whole workspace, deliberately requires admin. Mitigation: the data is already readable row by row.
- Root cause: The new route didn't adopt the existing export role rule.
- Fix: Require `canAdmin(viewer)` (or at least `member`) to match `export_organization`, or record the decision that project export is open to everyone.
- Effort: S · Depends on: — · Mechanizable: yes (route-level role matrix test)
- Status vs last pass: New

### [Medium] SEC-004: The token-hash confirm page allows login CSRF (signing a victim into the attacker's account)
- Confidence: LIKELY. It becomes exploitable once the owner switches the email templates (SETUP.md Step 5). To settle it: switch templates on staging, request a link for account X, open `/login/confirm?token_hash=…&type=magiclink` in a browser signed in as Y, and click.
- Where: `apps/web/app/(auth)/login/confirm/page.tsx`, `apps/web/app/(auth)/actions.ts:196-209` (`confirmEmailLink`), `apps/web/app/auth/callback/route.ts` (forwards any `token_hash`).
- Evidence: The page renders a one-button form for any well-formed `token_hash` and doesn't say which account it belongs to. `verifyOtp` replaces whatever session the browser had. There is no `SignedInNotice` here, unlike `/login`.
- Repro / trace: The attacker requests a magic link for their own address and sends the victim `https://huntloop.pro/login/confirm?token_hash=<attacker's>&type=magiclink&next=/<attacker-org>/settings/integrations`. The victim sees "Sign in to Huntloop" on the real domain and clicks. They are now in the attacker's workspace and may connect their mailbox there or paste prospect data.
- Impact: Session confusion that can lead to the victim's data or mailbox OAuth tokens ending up in the attacker's workspace. Same-site and the server-action origin check don't help, because the click happens on the real site.
- Root cause: A cross-device design (pass 23 A1/A2) with no confirmation of the identity being signed into.
- Fix: After `verifyOtp`, if a different user was signed in before, or always for magic links, land on an interstitial that says "You are now signed in as a…@x.com". Alternatively, verify on a page that already shows the address (Supabase `type=email` links can include the email in the template as a `&email=` hint for display only). Also show `SignedInNotice` on `/login/confirm` when a session exists.
- Effort: S · Depends on: owner switching templates · Mechanizable: no
- Status vs last pass: New (introduced by the A1/A2 fix)

### [Medium] SEC-005: The AI memory limit fails open. When the policy can't be read, every feature gets full workspace memory
- Confidence: CONFIRMED (code)
- Where: `packages/db/src/ai-context.ts:182-202` (`readMemoryPolicies`), and `resolveAiContext` calling it.
- Evidence:
  ```
  if (error || !Array.isArray(data)) return empty;
  …
  } catch { return empty; }
  ```
  An empty policy means mode `workspace`, the most permissive.
- Repro / trace: An admin sets the workspace limit to `off` or `conversation`. Any read error (network blip, PostgREST timeout, a schema-cache miss) makes the next AI call read all memories, and nothing records that the limit was skipped.
- Impact: A privacy control the admin set is silently bypassed exactly when the system is degraded. That matters most for personal or `product` memories that admins chose to keep out.
- Root cause: "Never throws" was chosen over failing closed. Only the missing-table case (before 0089) needs the permissive default.
- Fix: Treat a missing table (`isMissingTable`) as no policy. Treat any other error as `off`, or refuse the AI call. Log `limitedBy: "unreadable"`.
- Effort: S · Depends on: — · Mechanizable: yes (unit test: an erroring client gives mode `off`)
- Status vs last pass: New

### [Medium] SEC-006: The Exchange "off" switch is UI-only. Its tables and RPCs are live for every member through PostgREST
- Confidence: LIKELY. To settle it: as a plain member token, `insert into exchange_offerings` and `rpc('exchange_matched_cards')` on PGlite with roles, or on staging.
- Where: `apps/web/lib/buyer-host.ts:10` (the env check only gates the app). `0060_exchange_core.sql:131,287` (member insert policies on `exchange_needs` and `exchange_offerings`). Probe p2 shows `exchange_request_intro`, `exchange_send_message` and others executable by `authenticated`.
- Evidence: `owner-actions.md` says "Keep `HUNTLOOP_EXCHANGE` off". No DB-level kill switch was found (`exchange_policy` holds regulated-category switches only).
- Repro / trace: A member calls PostgREST with the publishable key and their own session token, posts a need or offering, and requests intros to other workspaces. Cross-tenant contact is the Exchange's purpose, so this isn't a tenancy bug. But it runs a feature that is officially off and still waiting on legal decisions (EX-1…EX-10).
- Impact: The cross-tenant marketplace can be operated while the owner believes it is disabled and before its legal basis is decided.
- Root cause: Feature flag enforced in the app tier only.
- Fix: Add `exchange_policy.enabled boolean default false` and check it at the top of every `exchange_*` definer function and in the insert policies. The app flag stays as UI.
- Effort: S · Depends on: migration · Mechanizable: yes (test that every `exchange_*` RPC refuses while disabled)
- Status vs last pass: New (not in pass 21–23 findings)

### [Medium] DB-002: The PGlite harnesses create roles after the migrations, so every REVOKE/GRANT block is a no-op under test
- Confidence: CONFIRMED
- Where: `packages/db/scripts/verify-migrations/harness.ts` (no roles before migrations). `verify-migrations/tenancy.ts:44` and `verify-security-leads.ts:64` create `authenticated` and `anon` after them. Migrations wrap grants in `exception when undefined_object … then null`, e.g. `0090_projects.sql` and `0017_outreach_safety.sql:505-523`.
- Evidence: In p1 (harness), `has_function_privilege('anon', …)` gives `role "anon" does not exist`. In p2 (roles and Supabase default privileges created **before** the migrations), the function-privilege catalogue is materially different, with 41 anon-executable definer functions. The suite's comment "Functions keep their default PUBLIC EXECUTE, as on Supabase, so a migration's REVOKE is what decides" assumes the REVOKE ran, but it didn't.
- Repro / trace: Run probe p2 against the harness output.
- Impact: No test can catch a missing or wrong `revoke … from anon/authenticated` on a new SECURITY DEFINER function, which is the main class of PostgREST bypass. Production happens to be right today: p2 shows all 41 anon-executable definer functions check `auth.uid()` or are meant for anon, like `record_unsubscribe`. Nothing proves that stays true.
- Root cause: The harness doesn't reproduce Supabase's role bootstrap order or its `alter default privileges`.
- Fix: In the stubs, create `anon`, `authenticated` and `service_role` and run Supabase's `alter default privileges … grant all on functions to anon, authenticated, service_role` **before** the migrations. Then add an allow-list assertion: the set of definer functions executable by anon must equal a checked-in list.
- Effort: S · Depends on: — · Mechanizable: yes (that is the fix)
- Status vs last pass: New

### [Medium] DB-003: Migrations 0089, 0090 and 0091 have no database tests
- Confidence: CONFIRMED
- Where: `packages/db/scripts/verify-migrations/` has `mfa-0088.ts` and `erasure-0093.ts` but nothing for 0089–0091. The 932-check output has no line mentioning projects, memory settings or product profiles. 0092 is covered only as a catalogue lead in `verify-security-leads.ts`.
- Evidence: `grep -i "project|0089|0090|0091" <suite output>` gives no matches.
- Repro / trace: —
- Impact: DB-001, SEC-001 and SEC-002 shipped to production unnoticed. `delete_project`, the `fill_project_id` inference and the `ai_memory_settings` policies (admin-only workspace row, own-row only) are unverified. Probe p1 did confirm that org hard-delete and `purge_deleted_organizations` still work with `ON DELETE RESTRICT` project FKs.
- Root cause: A feature migration was merged without a matching verify block (the convention elsewhere is one per migration).
- Fix: Add `projects-0090.ts` (create with RETURNING, visibility, child-table isolation, delete/move, cross-org project_id) and `memory-0089.ts`. Add a CI check that each migration number ≥ 0088 is named in some verify file.
- Effort: M · Depends on: — · Mechanizable: yes
- Status vs last pass: New

### [Medium] DB-004: The migration ledger has no checksum, so an edited, already-applied migration is silently skipped
- Confidence: CONFIRMED (code)
- Where: `packages/db/scripts/migrate.ts`. The `schema_migrations(filename, applied_at)` table has no content hash, and `plan()` filters on filename only.
- Evidence: `return files.filter((f) => !applied.has(f));`
- Repro / trace: Edit `0090_projects.sql` after it was applied (as a DB-001 fix might tempting do in place) and push. `migrate.yml` reports "up to date", and production diverges from the repository and from what the harness tests.
- Impact: Schema drift that no tool reports. The harness always builds from the edited files.
- Root cause: The ledger was designed for a manual-apply era.
- Fix: Store a `sha256` per file and fail `migrate.ts` and `db:doctor` when an applied file's hash changes. Add a CI rule that applied migrations are immutable (diff against `main` for numbers ≤ the production `requiredMigration`).
- Effort: S · Depends on: — · Mechanizable: yes
- Status vs last pass: New

### [Low] SEC-007: The 0088 sweep is incomplete. A first-step (aal1) session can still read co-workers' profiles, quotas and seats, and burn rate limits
- Confidence: CONFIRMED (catalogue probe p2, plus source)
- Where: `co_member_ids()` (`0007:50-64`, a direct `memberships` read used by the `profiles` read policy at `0007:114`), `check_quota`, `backlog_state_for_org`, `consume_rate_limit` (`0005`), `org_seats` (`0067:8-25`). None of them calls `mfa_satisfied()` or the gated helpers.
- Evidence (p2): `auth-exec definer fns not using mfa-gated helpers: accept_invitation, backlog_state_for_org, check_quota, claim_research, co_member_ids, consume_rate_limit, create_organization, discoverable_workspaces, …, org_seats, request_to_join`. 0077's header says profiles stay open only as "a person's own row", but the policy also admits co-members.
- Impact: Someone with the inbox but not the authenticator can list colleagues' names and emails across all workspaces, which is useful for phishing, and can exhaust org-wide rate-limit buckets.
- Fix: Add `and public.mfa_satisfied()` to `co_member_ids`, `check_quota`, `backlog_state_for_org`, `org_seats` and `consume_rate_limit`. Extend `mfa-0088.ts`.
- Effort: S · Depends on: migration · Mechanizable: yes (catalogue test as in p2 with an allow-list)
- Status vs last pass: Still open, the remainder of pass-23 A3's sweep

### [Low] SEC-008: Session cookies have no `Secure` flag, and the unused browser client still ships in the package
- Confidence: CONFIRMED (code)
- Where: `packages/db/src/server.ts` `SESSION_COOKIE_OPTIONS = { httpOnly: true, sameSite: "lax", path: "/" }`. `apps/web/proxy.ts` `cookieOptions` is the same. `packages/db/src/browser.ts` still exists and nothing imports it.
- Impact: HSTS (`next.config.ts:41`) mitigates this on browsers that have seen the header. A first `http://` request from a fresh browser would carry the token. Low.
- Fix: `secure: process.env.NODE_ENV === "production"`. Delete `browser.ts`, or add it to the admin-import style check.
- Effort: S · Mechanizable: yes
- Status vs last pass: Still open (A12 partly; pass 23 proposed `secure`)

### [Low] SEC-009: Profile and picture saves still return raw database messages
- Confidence: CONFIRMED (code)
- Where: `apps/web/app/(app)/[org]/settings/you/profile-actions.ts:34,68`. Also `mutate()` at `lib/data/org.ts:128` by design.
- Impact: Leaks constraint and column names. No enumeration vector here (the email change itself was fixed).
- Fix: Map to fixed sentences and log the code.
- Effort: S · Mechanizable: yes (lint for `error.message` in returned `fail()` strings)
- Status vs last pass: Still open (the remainder of A6)

### [Low] DB-005: Migration and docs claims disagree with the code and with production
- Confidence: CONFIRMED
- Where:
  - The headers of 0089, 0090 and 0091 say "NOT APPLIED", but production `/api/health` says complete through 0093.
  - `docs/spec/02-technical-requirements.md:118` says "No automated migration runner in CI/CD", but `.github/workflows/migrate.yml` applies migrations on every push to `main`.
  - `.claude/commands/audit*.md` refer to `pending-migrations.sql`, which is absent and gitignored.
  - `docs/security/tenancy-and-permissions.md` and `model.md` never mention projects or members-only access.
- Impact: Readers are misled about what is live and how migrations reach production. The project access model has no documented guarantee to test against.
- Fix: Drop the "NOT APPLIED" lines once a migration ships. Update the spec. Add a "Projects" section to the tenancy doc stating the actual guarantee (see SEC-001).
- Effort: S · Mechanizable: yes (CI check: no "NOT APPLIED" in migrations ≤ the health-reported version)
- Status vs last pass: New

### [Low] DB-006: Any member can write audit-log entries with any action name and metadata
- Confidence: CONFIRMED (code)
- Where: `0088_mfa_remaining_gates.sql` `write_audit_log(p_org, p_action text, …, p_meta jsonb)`. Its only checks are membership and aal2. A viewer passes.
- Evidence: `insert into public.audit_logs (org_id, actor_id, action, …) values (p_org, v_user, p_action, …)`
- Impact: The actor is truthful, but a member can plant misleading entries such as `member.removed`, `data.exported` or `security.signed_out_elsewhere`, which weakens the trail as evidence.
- Fix: Restrict `p_action` to a client-writable allow-list (or prefix them `client.`). Write server-owned actions from definer functions only.
- Effort: S · Mechanizable: yes
- Status vs last pass: New (pre-existing since 0007, not previously recorded)

---


### [Critical] AI-101: Output schemas are sent raw with keywords structured outputs does not support; most tasks, including qualification, likely 400 on the first real call
- Confidence: LIKELY. The code path and schema content are CONFIRMED. That the API rejects rather than ignores the keywords is inferred from the vendor's documented limits and from the SDK's own stripping helper. Never exercised (AI-01). Settle with one real request, or a `count_tokens` call carrying `output_config.format`, for `qualify_opportunity`.
- Where: `packages/ai/src/client.ts:139-142` (raw `output_config.format: { type: "json_schema", schema: request.schema }` on `anthropic.beta.messages.stream`); `tasks/qualify-opportunity.ts:318,333`; `tasks/extract-signals.ts:170`; `tasks/classify-reply.ts:174`; `tasks/personalize-message.ts:327,329`; `tasks/draft-icp.ts:273-329`; `tasks/cluster-demand.ts:101`; `tasks/infer-preferences.ts:113`; `tasks/sales-agent.ts:269-271`; `tasks/workspace-assistant.ts:178-182`; `rule-schema.ts:32,38` (minItems 1 is fine).
- Evidence:
  - Schema walk output: `qualify_opportunity: $.properties.score.minimum=0; $.properties.score.maximum=100; …dimensions…value.anyOf[0].minimum=0; …maximum=100`, `extract_signals: $.properties.events.maxItems=8`, `classify_reply: $.properties.demand.maxItems=3`.
  - The vendor's structured-outputs limits say these are not supported: numerical constraints, and complex array constraints (the SDK keeps only `minItems` 0 or 1).
  - SDK 1.14.0 `lib/transform-json-schema.js:104-112` keeps `minItems` only when it is 0 or 1 and moves everything else into `description`. That transform is used only by `helpers/*` (grep: no reference from `resources/beta/messages`), so `client.ts` bypasses it.
- Repro / trace: job `score_opportunity` → `runForOrg` → `runTask` → `client.run` → stream with the qualify schema → (expected) 400 → `ai_runs.status=failed` → job retried ×3 → opportunity never scored. The same applies to `extract_signals` (scans), `classify_reply` (parks every sequence that gets a reply, sync-mailbox.ts:129-142) and `personalize_message` (drafts fall back to templates only on `AiUnavailable`, so a 400 throws: advance-enrollments.ts:612).
- Impact: If the API rejects these schemas, Qualify, signal extraction, reply classification and drafting all fail on 100% of calls. The core loop is unusable as soon as `ANTHROPIC_API_KEY` is set. `research_company` and `research_competitor` are clean.
- Root cause: Schemas are hand-written JSON Schema sent through the raw API field. The tests use a scripted client that never validates schemas against the real API surface.
- Fix: In `client.ts`, pass every schema through the SDK's `transformJSONSchema` (or a local strip of `minimum/maximum/multipleOf/minLength/maxLength/maxItems`, `minItems>1`) before sending. The constraints are already re-checked in each task's `parse` (qualify range check at qualify-opportunity.ts:489-493, per-dimension at 535-545), so nothing is lost.
- Effort: S · Depends on: none (AI-01 to confirm) · Mechanizable: yes. Add a verify-tasks check that walks every task schema, static and derived with fixture input, and fails on unsupported keywords (the scratchpad walker is ~20 lines).
- Status vs last pass: New. Pass 21 raw-C marked "Schema-constrained output … current" as verified OK, but only against the scripted client.

### [High] AI-102: Opus at `high` effort with up to 5 web fetches must finish inside a 55 s request on a 60 s function; research and qualify may routinely time out (request path has no deadline)
- Confidence: UNVERIFIED. The structure is CONFIRMED; real latency is unknown because no real call has been made. Settle by timing 10 real `research_company` / `qualify_opportunity` runs (AI-01) and reading `ai_runs.latency_ms` and the failure rate.
- Where: `packages/ai/src/models.ts` ROUTES (`research_company`/`qualify_opportunity`: opus, effort `high`); `tasks/research-company.ts:164` and `qualify-opportunity.ts` (`maxTokens: 32_000`); `client.ts:96-104` (`max_uses: 5`, `max_content_tokens: 20_000`), `client.ts:118-176` (up to 6 streamed requests via `pause_turn`); `env.ts:51-54` (55 s), `env.ts:69-78` (deadline only when a job runner sets one); `apps/web/app/api/jobs/tick/route.ts:46` (`maxDuration = 60`); `packages/jobs/src/runner.ts:190` (only jobs get `withAiDeadline`).
- Evidence: A high-effort Opus turn that reads 3–5 pages and writes thinking plus an 8-dimension JSON verdict has to fit in at most 55 s, less whatever the tick already used (`requestTimeoutMs` refuses to start below 10 s). Server Actions (`apps/web/lib/ai/qualify.ts`, `research.ts`, `why-now.ts`, `agent.ts`) never set a deadline, so each `pause_turn` continuation gets a fresh 55 s (up to ~330 s).
- Repro / trace: tick → lane runs `research_company` at t=20 s → 37 s budget → SDK timeout → `failed` run (tokens so far billed, AI-010) → retried twice → the job fails permanently. A killed request-path function leaves `ai_runs.status='started'` with no cost recorded.
- Impact: The discovery-to-qualify chain may never complete for many companies. Spend happens with nothing produced, and killed runs are invisible to cost screens.
- Root cause: The model/effort choice and the serverless function budget were never reconciled against measured latency.
- Fix: Measure first. Then either run these two tasks at `medium` effort, or move them to a longer-lived worker (Inngest steps with longer `maxDuration`, or the Batches API for the background path at 50% cost). Also apply `withAiDeadline` in Server Actions.
- Effort: M · Depends on: AI-01 (API key) · Mechanizable: partly (lint that every `runTask` call site sits under `withAiDeadline`).
- Status vs last pass: New (JOB-202 fixed the job path only).

### [High] AI-103: `classify_reply` runs on every inbox message, not just replies to HubSpot or Huntloop threads, so it drains the monthly model quota and sends unrelated mail to Anthropic
- Confidence: CONFIRMED (code). The volume figures are assumptions.
- Where: `packages/jobs/src/handlers/sync-mailbox.ts:80-125` (insert and classify run whether or not `threadId` is null); `packages/jobs/src/mailbox/gmail.ts:202,267` (`labelId=INBOX`, `q=in:inbox newer_than:7d`); `mailbox/outlook.ts:125` (whole inbox delta); `packages/jobs/src/ai.ts:194-198` (each success increments `ai_runs`); plan quotas `packages/db/migrations/0007_profiles_invites_accounting.sql:368-370` (Free 100, Growth 3000).
- Evidence: `if (!classification && !skippedClassification) { … runForOrg(scope, classifyReply, …) }` has no `threadId` condition. `applyClassification` then suppresses `input.from` on an `unsubscribe` label (sync-mailbox.ts:309-319), also for messages unrelated to outreach.
- Repro / trace: Connect a sales rep's Gmail that receives ~100 mails a day. Each one becomes a Haiku `classify_reply` run, which is ~3,000 runs a month, the whole Growth quota. After that `withinBudget` refuses, and `research_company` / `score_opportunity` return `skipped` (`AiUnavailable`).
- Impact: The core loop stops for the rest of the month. Unrelated third-party email bodies go to Anthropic. An unrelated sender who writes a short "unsubscribe" or "stop" (preclassify) or is labelled `unsubscribe` lands on the do-not-contact list.
- Root cause: Mailbox sync was built for reply detection but ingests and classifies the full inbox.
- Fix: Classify (and ideally store) only messages that match a Huntloop thread or come from a known contact address. Count `classify_reply` under its own metric, or exclude it from the `ai_runs` plan quota.
- Effort: S · Depends on: none · Mechanizable: yes (a test that an unmatched inbound message causes no model call).
- Status vs last pass: New.

### [High] AI-104: A "fact" from research or qualification is checked only by its URL's domain. The fetched pages are thrown away, so a fabricated quote on the company's own domain is stored as FACT and reused in emails
- Confidence: LIKELY. The code is CONFIRMED; how often the model does this is unmeasured.
- Where: `packages/ai/src/client.ts:178` (`parseStructuredOutput` keeps only text blocks; `web_fetch_tool_result` content and URLs are discarded); `tasks/research-company.ts:234-239` (domain test only); `tasks/qualify-opportunity.ts:640-663` (domain or exact supplied URL only, excerpt never compared); `packages/jobs/src/handlers/score-opportunity.ts:373-383` (evidence stored with `kind`, `source_url`, `excerpt`); `advance-enrollments.ts:571-604` (that evidence is cited in drafts).
- Evidence: `extract_signals` does verify that excerpts appear in the source (`extract-signals.ts:269-286`), which shows the pattern is known. The two web-reading tasks have no equivalent because the client never returns what was fetched.
- Repro / trace: The model cites `https://acme.co/customers` with a plausible excerpt, without fetching it → `fact` passes `assertValidClaim` and the domain check → stored → rendered with a source link → fed back as `observed` into the next qualify (`loadObservations`, score-opportunity.ts:499-513) → cited in an outbound email.
- Impact: An inference is presented as observed fact on the decision surface and in prospect-facing copy. This undermines the north star's "what evidence supports that".
- Root cause: The client API returns only parsed JSON, so tasks cannot see the fetch trail.
- Fix: Return the fetched URLs and contents from `client.run` (`web_fetch_tool_result` blocks). In `parse`, require a `fact`'s `sourceUrl` to be a fetched URL and its excerpt (≥24 chars) to appear in that page, as `extract_signals` does. Otherwise downgrade it to `inference`/low.
- Effort: M · Depends on: none · Mechanizable: yes (scripted-client test with an unfetched URL must yield `inference`).
- Status vs last pass: New (AI-002b in research only checked the domain).

### [Medium] AI-105: The AI ceiling counts runs, not money. Failed billed runs don't count, and the check is not atomic
- Confidence: CONFIRMED (code). The dollar figures are estimates (see COST).
- Where: `packages/jobs/src/ai.ts:136-198` (`withinBudget` read, then run, then increment on success only); `apps/web/lib/ai/budget.ts:47-112`; plans in `0007_…sql:368-370`.
- Evidence: Growth costs $99/month and allows 3,000 `ai_runs`. A qualify or research run at Opus high with fetch is estimated at $0.26–0.38 typical and up to ~$1.5 (COST). There is no cents-based ceiling anywhere, and `cost_cents` is only reported.
- Repro / trace: 3,000 qualify runs ≈ $1,100 of model cost on a $99 plan. Failed runs (AI-101/102) are billed and retried ×3 without consuming quota.
- Impact: Spend is bounded, but not by money. The margin is negative at the quota ceiling. Parallel lanes can overshoot.
- Root cause: Quota measures "work delivered", and money has no limit (a deliberate split per ai.ts:149-153 that never added a money cap).
- Fix: Add a monthly `cost_cents` ceiling per org, checked atomically, as `reserve_provider_credit` does. Count billed failures.
- Effort: M · Depends on: owner pricing decision · Mechanizable: yes.
- Status vs last pass: Still open (AI-002, pass 21), widened.

### [Medium] AI-106: Each new piece of evidence and each rule change re-runs the full Opus-high qualification with web fetch
- Confidence: CONFIRMED.
- Where: enqueue sites `scan-source.ts:411-416`, `resolve-competitor-mentions.ts:294-299`, `research-company.ts:212-217`, `recompute-scores.ts:122-138` (≤200 per batch, self-re-enqueuing); `score-opportunity.ts:151-157` has no freshness gate; `applyRules` is pure (score-opportunity.ts:176-191).
- Evidence: A rule change only needs `applyRules` over the stored model verdict. Instead every company is re-qualified, which means re-reading its site with Opus.
- Impact: A rule edit on an org with 1,000 opportunities is about $380 of model spend (COST estimate). Each scan hit costs about $0.38 more per company.
- Root cause: Scoring is one job, with no split between the model verdict and the rule overlay.
- Fix: For `rule_change`, re-apply rules to the latest stored verdict with no model call. For `new_evidence`, debounce (for example once per company per 24 h) and skip `web_fetch` when the site was read recently.
- Effort: M · Mechanizable: yes (assert `recompute_scores(reason=rule_change)` makes 0 model calls).
- Status vs last pass: New.

### [Medium] AI-107: `explain_performance` and `summarize_competitor` give Sonnet 5.5 `max_tokens: 900` with thinking that cannot be turned off
- Confidence: LIKELY.
- Where: `tasks/explain-performance.ts:92`, `tasks/summarize-competitor.ts:69`; `models.ts` (sonnet, effort medium; `adaptiveThinking: true`); `client.ts:156-161` (throws on `max_tokens`).
- Evidence: On Sonnet 5.5 thinking cannot be disabled except via `between_tools`, and `max_tokens` caps thinking and output together (the client's own error text says so).
- Impact: The performance narrative and the competitor battlecard fail intermittently, each failure is billed, and the screen gets no text.
- Fix: Raise to about 4,000, use effort `low`, or send `thinking: {type:"between_tools"}` for these two Sonnet routes.
- Effort: S · Mechanizable: yes (an assert that every route's maxTokens ≥ a floor for thinking-on models).
- Status vs last pass: New.

### [Medium] AI-108: Qualification throws away a whole paid run when a fact cites a subdomain the fetch tool could read
- Confidence: LIKELY (whether `allowed_domains` covers subdomains comes from vendor docs).
- Where: `tasks/qualify-opportunity.ts:640-663` (`citedDomain !== canonicalDomain` throws); compare `research-company.ts:234-239,280-289`, which accepts subdomains and downgrades instead.
- Impact: A fact cited to `blog.acme.co` or `docs.acme.co` fails the whole Opus-high run, it is billed and retried. The same evidence is accepted in research.
- Fix: Use `citesAllowedDomain` semantics, and downgrade rather than throw (combine with AI-104).
- Effort: S · Mechanizable: yes.
- Status vs last pass: New.

### [Medium] AI-109: The model's reading of the website becomes `companies.description` and is shown as plain "What they do" with no kind or source
- Confidence: CONFIRMED.
- Where: `packages/jobs/src/handlers/research-company.ts:101-118` (`set("description","sells")` accepts `inference`); `apps/web/lib/data/opportunity-map.ts:811` → `opportunities/[id]/page.tsx:226` `<Prose title="What they do">`.
- Impact: An inference is rendered as fact on the opportunity page (AI-002's fix limited it to empty columns, but did not label it).
- Fix: Write it only when `kind === "fact"`, or render it with its evidence kind and source.
- Effort: S · Mechanizable: yes.
- Status vs last pass: Still open in part (AI-002, pass 20/21).

### [Medium] PROV-101: The shape guard (PRV-001) covers company search only. People search, company enrich and job postings still cache an unrecognised 200 as an empty answer
- Confidence: CONFIRMED (code). The vendor's error-in-200 behaviour is UNVERIFIED.
- Where: `packages/providers/src/adapters/apollo.ts:510-540` (people search: no guard), `488-507` (enrich: `{}` → null, cached 30 d per `index.ts:167-196`), `577-610` (job postings: no guard, 48 h).
- Impact: An Apollo shape change or an error body makes a company look like it has no contacts for 7 days, unenrichable for 30 days, or not hiring for 48 h, while the ledger records it as `empty`/billed.
- Fix: Require `people|contacts|pagination`, the `organization` key, and `job_postings|pagination` respectively; otherwise throw a non-retryable `ProviderError`.
- Effort: S · Mechanizable: yes (verify-providers: 200 `{}` per capability → `failed`, no cache row).
- Status vs last pass: Still open (PRV-001, partly fixed).

### [Medium] PROV-102: The provider credit ceiling is the plan's "enrich" number, applied per provider to every capability. Free can't finish one loop, and no provider spend is shown in money
- Confidence: CONFIRMED.
- Where: `packages/db/migrations/0047_security_leads.sql:400-430` (`provider_budget_state`: `least(account cap, usage_limit(p_org,'enrich'))`, default 25); usage label `apps/web/lib/data/usage.ts:127` ("Contact enrichments"); spend screen `apps/web/lib/data/spend.ts:53-119` (AI cents only; `provider_calls` has credits, no cents).
- Evidence: One 25-company run uses about 76–80 Apollo credits (COST), more than Free's 25 per provider. Each vendor gets its own 25/1,000/10,000, so the effective ceiling is 3× the label.
- Impact: Free orgs stall partway through the loop with a "budget_exhausted" refusal on company search or contacts. Growth or Scale orgs see a label that understates what is being spent. Nobody sees provider spend in dollars.
- Fix: Add separate plan metrics per capability group (or a credit pool) with a price per credit per vendor, and show provider $ beside AI $.
- Effort: M · Depends on: owner pricing · Mechanizable: no.
- Status vs last pass: New.

### [Medium] PROV-103: Apollo `/mixed_people/search` with an API key is unverified; contact discovery may be on a deprecated or restricted endpoint
- Confidence: UNVERIFIED. Settle with Apollo's current API reference and one live-check call.
- Where: `apollo.ts:525`; pass 21 raw-C integration inventory already flagged "deprecation not checked".
- Impact: If restricted, `rank_contacts` finds no one, and Enrich and Reach out are starved.
- Fix: Confirm the endpoint and switch if needed (Apollo documents an API-search variant that returns no emails, with emails revealed via `/people/match`).
- Effort: S · Mechanizable: no.
- Status vs last pass: Still open (inventory note, pass 21).

### [Medium] CRM-101: Deal creation is still not idempotent across a timeout or a failed mapping write
- Confidence: CONFIRMED (code path).
- Where: `packages/jobs/src/handlers/sync-hubspot.ts:178-185` (`createDeal` then `linkExternal`); `packages/crm/src/hubspot.ts:258-267`; 15 s `AbortSignal.timeout` (hubspot.ts:73).
- Evidence: If HubSpot creates the deal but the response times out, or `linkExternal` throws (it is retryable), the retry finds no mapping and POSTs again. The queue idempotency key (`crm:${id}`, schedule-followups.ts:58) only prevents concurrent runs.
- Impact: Duplicate deals in the customer's CRM, in a narrow window. Rated Medium rather than High because the common duplication paths (CRM-001/002) are fixed.
- Fix: Before `createDeal`, search deals by `huntloop_evidence_url` (a unique per-opportunity property already written), and adopt the result if found.
- Effort: S · Mechanizable: yes (mock: first POST /deals times out after creating; second sync must not POST).
- Status vs last pass: Still open (CRM-001 residual).

### [Medium] CRM-102: HubSpot has never been run against a real portal, and deals are created with no `pipeline`/`dealstage`
- Confidence: UNVERIFIED. The file header says so. Settle with one push to a free sandbox portal.
- Where: `packages/crm/src/hubspot.ts:1-12` ("It has never been run against a live HubSpot portal"), `258-267` (properties: dealname and the huntloop_* fields only).
- Impact: If the portal requires a stage, every push fails `failed`/400 and permanent. The UI still says "Connected" and "Queued for HubSpot".
- Fix: Read the default pipeline's first stage (already fetched in `getStageLabels`) and send `pipeline` and `dealstage`.
- Effort: S · Mechanizable: no (needs a live sandbox).
- Status vs last pass: New.

### [Medium] CRM-103: Connect checks only "read one company", so a token without write or schema scopes shows as connected, and later fails as "rejected the token"
- Confidence: CONFIRMED.
- Where: `hubspot.ts:111-119` (`verifyHubspotToken`: GET companies?limit=1); `ensureDealProperties` (`hubspot.ts:146-170`) needs property-schema write; a 403 maps to `unauthorized`, which is permanent (`hubspot.ts:78-84`; sync-hubspot.ts:232-237).
- Impact: The integrations screen shows Connected for a token that can never push. The error text points to the token rather than to the missing scope.
- Fix: At connect time, probe the scopes the sync needs (deal property read, contacts/deals write), or read token scopes, and name the missing scope.
- Effort: S · Mechanizable: yes (mock 403 on POST /properties → connect refused).
- Status vs last pass: New.

### [Medium] CRM-104: HubSpot stage changes are noticed only when someone re-pushes. Nothing schedules a read-back
- Confidence: CONFIRMED.
- Where: `packages/crm/src/contract.ts:18-21` ("notice when a rep moved it in HubSpot's own pipeline"); `sync-hubspot.ts:6-12` ("`schedule_syncs` … can fan this out"); `packages/jobs/src/handlers/schedule-syncs.ts:47-79` schedules mailboxes only. The only trigger is `crm_sync_requested_at` (opportunities/[id]/actions.ts:457-480).
- Impact: Won and lost outcomes in HubSpot never reach Huntloop's learning loop unless someone presses push again. Docs and code disagree.
- Fix: A daily sweep that reads stage for mapped deals (GET only), or a HubSpot webhook with signature verification.
- Effort: M · Mechanizable: no.
- Status vs last pass: New.

### [Low] AI-110: The `input_hash` dedupe described in `prompt.ts` is never read
- Confidence: CONFIRMED. `prompt.ts:39-43` ("the same company researched for two different opportunities should be one call") versus no reader of `ai_runs.input_hash` (grep: only the inserts at `jobs/src/ai.ts:70` and `apps/web/lib/ai/recorder.ts:118`; index `0004…sql:272`). Research has a 30-day company gate (research-company.ts:43,65-75), but qualify, why-now and personalize do not.
- Fix: Use it for short-window dedupe, or delete the claim. Effort S. Mechanizable: yes. Status: New.

### [Low] AI-111: Anonymous public research (Opus with web fetch) is run with `nullRecorder` under the sentinel org "public", so its cost is absent from `ai_runs` and every spend screen
- Confidence: CONFIRMED. `apps/web/app/(marketing)/discover/actions.ts:158-162`. Bounded by `PUBLIC_RESEARCH_DAILY_LIMIT` (`packages/jobs/src/public-research.ts:73`) and off by default (`:79`).
- Fix: Record to an ops-owned row or a `public_research.cost_cents` column. Effort S. Status: New.

### [Low] AI-112: Cost and provenance details (AI-001) are still wrong
- Confidence: CONFIRMED.
  - `models.ts` PRICES: Sonnet 5.5 `cacheRead: 0.2`; the list price is $0.10.
  - The served model is not persisted: `ai_runs.model` is the routed model (jobs/src/ai.ts:68), and `opportunity_scores.model_version` = `qualify_opportunity@<date>` (score-opportunity.ts:340).
  - `cache_write_tokens` is not stored (jobs/src/ai.ts:102-110).
- Fix: As in pass 21. Effort S. Status: Still open (AI-001).

### [Low] PROV-104: The enrich quota is charged on a cache hit, and the company-enrich cache key includes `providerId`
- Confidence: CONFIRMED. `enrich-person.ts:124-128,204-208` increment regardless of `match.meta.outcome`; `providers/src/index.ts:184` hashes `{domain,name,providerId}`. Impact is small: discovered companies already carry the Apollo id.
- Status: Still open (PRV-003, first half).

### [Low] PROV-105: `verifyCredentials` is never called by the product, so the "known-bad key" refusal is effectively dead code
- Confidence: CONFIRMED. The only caller is `scripts/live-check.ts`, yet `registry.ts:130-131` says "Called from the settings screen". `credentialsKnownBad` (registry.ts:218-241) reads a status nothing writes. A bad key still surfaces as `failed` calls and the breaker opens, so this is a doc/code gap rather than silent emptiness.
- Fix: Call it from the integrations or health screen, or correct the comment. Status: New.

### [Low] PROV-106: Provider-hygiene details
- Confidence: CONFIRMED unless marked.
  - Hunter and ZeroBounce keys travel in the URL query (`hunter.ts:40`, `zerobounce.ts:34`). Hunter also accepts a header; that is UNVERIFIED for ZeroBounce.
  - An Apollo LinkedIn URL is stored as `verified: true`, `confidence: "high"` (`apollo.ts:319-326`). That is a provider assertion, not a verification.
  - A Hunter 404 ("no result") is ledgered as 1 credit (`hunter.ts:129`). Whether Hunter bills misses is UNVERIFIED.
  - Apollo credit weights are unreconciled estimates (`apollo.ts:70-84`).
- Status: New (the query-string key was noted as hygiene in pass 21).

### [Low] CRM-105: The portal-change cleanup (ML-60) is skipped when either hub id is null, and `external_ids` uniqueness ignores the object type
- Confidence: CONFIRMED (code). Collisions are unlikely.
- Where:
  - `settings/integrations/actions.ts:63-86`: no cleanup when `getHubId` returns null (it swallows errors, `hubspot.ts:129-140`), or when an older row has no `hub_id`.
  - `sync-hubspot.ts:298-310`: `onConflict: "org_id,provider,provider_id"` (company id 123 and contact id 123 overwrite each other).
- Fix: Refuse to connect without a hub id, and add `entity_type` to the conflict key. Status: New (what ML-60 left open).

### [Low] CRM-106: Erasure and suppression don't reach HubSpot, and suppressed contacts are still pushed
- Confidence: CONFIRMED. `loadEmail` (sync-hubspot.ts:268-280) filters only placeholder, undeliverable and risky addresses, not `suppressions`/`can_contact`. The erasure path has no HubSpot reference (grep of `purge-contact-data.ts` and migration 0093: none). HubSpot is the customer's own CRM, so this is a disclosure and DPA wording question rather than a leak.
- Fix: Skip suppressed contacts, and document in the DPA/ROPA that erasure does not propagate to a connected CRM. Status: New.

---


### [Critical] JOBS-001: The engine has never run in production, so the core loop does not run there
- Confidence: CONFIRMED
- Where: production `huntloop-web`; `.github/workflows/tick.yml:56-58`; `apps/web/app/api/jobs/tick/route.ts:50-60`; `apps/web/app/api/inngest/route.ts:76`
- Evidence: `GET https://huntloop.pro/api/health` → `"jobs":{"queue":"ok","heartbeat":"never","cronSecret":false,"inngest":false}`, `"ok":false`. `gh run list --workflow tick.yml`: the last 15 scheduled runs (29 Nov to 6 Dec) all `failure`. Log of run 47674985868: `CRON_SECRET: ` (empty) → "CRON_SECRET (secret) or HUNTLOOP_URL (variable) is not set". `gh secret list` shows only `DATABASE_URL`.
- Repro / trace: scheduler → tick.yml exits 1 before curl → `/api/jobs/tick` never called (it would answer 503 anyway: no `CRON_SECRET` on Vercel). `/api/inngest` answers 404 (no `INNGEST_*`). So `sweep()` never enqueues, `job_executions` has no `org_id IS NULL` row ever (`lastSweepSeconds` → "never").
- Impact: nothing scans, discovers again, enriches, syncs mail, advances a sequence, sends approved mail, enforces retention or learns in production. On top of that, `anthropic`, `apollo`, `enrichment`, `gmail`, `outlook`, `email` and `credentialEncryption` are all false, so even inline stages that need AI or providers refuse. Production works only as a shell that renders screens.
- Root cause: owner-only configuration never done: `CRON_SECRET` on Vercel and GitHub, or `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY`, plus `MAILBOX_ENCRYPTION_KEY` and the provider keys. The code is ready.
- Fix: set `CRON_SECRET` on Vercel Production and as a GitHub secret, and fix `HUNTLOOP_URL` (JOBS-002). Better: Inngest (heartbeat.md "Switching to Inngest"), then `ENGINE_DRIVER=inngest`. Then `npm run live-check`.
- Effort: S · Depends on: owner (Vercel + GitHub settings) · Mechanizable: yes (scheduled check that `/api/health` `jobs.heartbeat` is a number < 900)
- Status vs last pass: Still open (OPS-04; pass-21 PROD-001; pass-22 V-15)

### [High] OUT-001: The per-company contact cap is documented and advertised but enforced nowhere
- Confidence: CONFIRMED (disprove pass done: searched all `.ts/.tsx/.sql` for `max_contacts_per_company`, `per_company`, `saturat`, and every enrollment insert path and trigger)
- Where: `packages/db/migrations/0017_outreach_safety.sql:92-93` (column only); `docs/security/outreach-compliance.md:37,56`; `apps/web/app/(marketing)/_home/help-items.ts:64`; `apps/web/app/(app)/[org]/opportunities/actions.ts:~128-205` (enroll action)
- Evidence: `max_contacts_per_company` appears only as a column definition in 0017. `can_contact` (0017) returns only `invalid_address`, `suppressed`, `unknown_org`, `too_soon`, `frequency_cap`, `org_daily_cap`, `ok`; there is no "company saturated" branch. The enroll action checks duplicates and the Exchange firewall only. The only triggers on `enrollments` are `enrollments_firewall` (0059/0066).
- Repro / trace: select 9 opportunities at one company → Enroll → 9 active enrollments → `advance_enrollments` drafts 9 → `send_message` → `can_contact` passes each (different addresses) → 9 people at one company emailed.
- Impact: a deliverability and compliance control that the internal doc's diagram shows as a refusal, and that the public help copy promises ("a cap per contact and per company"), does not exist. Customers can burn a domain the way the doc says this column prevents.
- Root cause: 0017 added the policy column; no function, trigger or action ever read it. The doc was written from the design, not the code.
- Fix: add a `company_saturated` branch to `can_contact` (count active enrollments or messages in 30 days for the recipient's company in that org), or refuse at enroll time with a trigger. Add a PGlite test. Until then, correct the doc and the help copy.
- Effort: M · Depends on: a migration (owner applies) · Mechanizable: yes (test: every `organizations` policy column in 0017 is referenced by `can_contact` or an action; doc-to-code check for reasons in the mermaid diagram)
- Status vs last pass: New

### [High] PROD-001: CI gates neither production deploys nor production migrations
- Confidence: CONFIRMED
- Where: `.github/workflows/migrate.yml:16-19` (`on: push` to main with migration paths, no `needs`, no `workflow_run`); branch protection on `main`; Vercel Git integration
- Evidence: `gh api …/branches/main/protection` → `required_status_checks: none`, `required_pull_request_reviews: none`. Commit `1af40bf` (ML-61, migration 0093): Migrate run 47690969375 finished 19:22:02Z; CI run 47690969412 finished 19:30:28Z. So 0093 hit the production database about 8 minutes before CI verified it. Commit `797a371`: CI `cancelled`, yet deployment "Production – huntloop-web 797a371" was created 19:38:58Z. `bba9b73` went to production at 19:43:27Z; its CI finished about 19:48Z.
- Repro / trace: push to main → Vercel builds and promotes to Production on its own build; migrate.yml applies SQL to the prod DB in parallel; CI runs afterwards (and is cancelled by the next push, `cancel-in-progress: true`).
- Impact: a migration that fails the PGlite/RLS suite (tenant isolation, erasure, send safety) is applied to production before anyone learns it failed. Migrations are forward-only, so this is a data-loss and cross-tenant exposure path, not just a red build. Work goes directly to main (owner memory: no PRs), so nothing else catches it.
- Root cause: migrate and deploy were wired as independent push triggers; CI was never made a prerequisite.
- Fix: make migrate.yml `workflow_run: workflows: [CI], types: [completed]` with `conclusion == 'success'` (as release.yml already does), or a `needs:` job in ci.yml. In Vercel, turn on "wait for checks" / Deployment Checks so promotion waits for `verify` and `End-to-end`. Optionally require those checks on `main`.
- Effort: S · Depends on: owner for the Vercel setting; the workflow change is code · Mechanizable: yes (lint the workflow: migrate must depend on CI)
- Status vs last pass: New

### [Medium] JOBS-002: `HUNTLOOP_URL` points at `www`, which redirects, so the tick fails even once the secret is set
- Confidence: CONFIRMED (redirect), LIKELY (tick path behaves the same; only `/api/health` was probed)
- Where: GitHub variable `HUNTLOOP_URL`; `.github/workflows/tick.yml:60-66`
- Evidence: run log shows `HUNTLOOP_URL: https://www.huntloop.pro`. `curl https://www.huntloop.pro/api/health` → `308` to `https://huntloop.pro/api/health`. tick.yml curls without `-L` and requires `200`. With `-L`, curl would drop `Authorization` on a cross-host redirect anyway.
- Repro / trace: set `CRON_SECRET` only → curl gets 308 → `[ "$status" = "200" ] || exit 1` → still red, nothing runs.
- Impact: the owner's documented first fix (set the secret) would not start the engine.
- Root cause: the variable was set to the non-canonical host. `docs/status/README.md:44` already lists it as an owner action.
- Fix: set `HUNTLOOP_URL=https://huntloop.pro`. In tick.yml, print "HUNTLOOP_URL redirects to <Location>; set it to the canonical origin" when the status is 3xx.
- Effort: S · Depends on: owner · Mechanizable: yes (workflow step: `curl -sI $HUNTLOOP_URL/api/health` must not be 3xx)
- Status vs last pass: Still open (pass-21 blocker 3; status README owner table)

### [Medium] PROD-002: Production has no error monitoring, and the engine-stopped alert cannot fire for an engine that never started
- Confidence: CONFIRMED (config), LIKELY (Sentry semantics)
- Where: `apps/web/lib/engine-monitor.ts:52-54`; `sentry.server.config.ts`, `sentry.edge.config.ts`, `instrumentation-client.ts`; `/api/health` `integrations.sentry:false`
- Evidence: `monitorEngineTick` returns `run()` untouched when `SENTRY_DSN` is unset. Health reports `sentry:false`, `posthog:false`. The `engine-tick` monitor is created by `Sentry.withMonitor`'s upsert on the first check-in, and a check-in happens only inside an authenticated tick.
- Repro / trace: no DSN → no events. With a DSN but no driver → no check-in → no monitor exists → no "missed" alert. The only alert today is GitHub's failure email on tick.yml. It has fired 15 times and nobody acted.
- Impact: production exceptions, failing jobs and a stopped engine are invisible. CSP enforcement (OPS-01) is blocked on the same DSN.
- Root cause: DSN not configured (owner). The design relies on a monitor that self-registers.
- Fix: set `SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN`. Create the `engine-tick` monitor ahead of time in Sentry (or once from a script) so a never-started engine alerts. Point an external uptime check at `/api/health` (it already returns 503 when not ok).
- Effort: S · Depends on: owner (Sentry account) · Mechanizable: yes (live-check asserts health `integrations.sentry`)
- Status vs last pass: Still open (pass-22 V-14, V-15; OPS-01 blocked on it); the "never started → never alerts" gap is New

### [Medium] PROD-003: The second Vercel project `huntloop` still fails on every commit
- Confidence: CONFIRMED
- Where: Vercel project `huntloop` (root directory unset); GitHub commit statuses
- Evidence: `gh api …/commits/bba9b73/statuses` → `Vercel – huntloop failure 2026-12-06T19:40:50Z`; `Vercel – huntloop-web success`. Deployments list "Production – huntloop" entries for 797a371 and bba9b73.
- Repro / trace: every push → two Vercel builds → one red status on every commit.
- Impact: a permanent red check hides real failures, and a stray project may hold its own domains and env vars.
- Root cause: the project's Root Directory is the repo root (no `next` dependency there).
- Fix: in Vercel, check its domains and env, then delete it or set Root Directory to `apps/web`.
- Effort: S · Depends on: owner (Vercel dashboard) · Mechanizable: no
- Status vs last pass: Still open (OPS-03; DN-04)

### [Medium] PROD-004: Preview environment config looks wrong (site URL on another domain, no database)
- Confidence: UNVERIFIED
- Where: `apps/web/.vercel/.env.preview.local` (gitignored, pulled 18 Sep 2026)
- Evidence: the names present are only `NEXT_PUBLIC_SITE_URL`, Turbo/NX and Vercel system vars. There is no `NEXT_PUBLIC_SUPABASE_*`, `SUPABASE_SECRET_KEY` or `CRON_SECRET`. `NEXT_PUBLIC_SITE_URL` is set to a domain that is not huntloop.pro.
- Repro / trace: a preview build reads that `NEXT_PUBLIC_SITE_URL`, so OAuth return links, unsubscribe URLs (`send-message.ts:1051-1055`), email links and Inngest registration URLs would point at another site.
- Impact: previews run in demo mode, and any absolute link built there leaves the product's domain. This is low risk while previews have no DB, but a trap the day they get one.
- Root cause: a stale or mis-set Preview variable.
- Fix: in Vercel → huntloop-web → Settings → Environment Variables → Preview, check `NEXT_PUBLIC_SITE_URL`. Settle it by re-running `vercel env pull --environment=preview` (names only).
- Effort: S · Depends on: owner · Mechanizable: no
- Status vs last pass: New

### [Low] JOBS-003: A failed hourly or daily sweeper uses up its period
- Confidence: CONFIRMED (code)
- Where: `packages/jobs/src/runner.ts:383-393`
- Evidence: periodic sweepers are enqueued with `maxAttempts: 1`, and the B-09 check skips the period if a row with that key exists "in any status", including `failed`.
- Repro / trace: `enforce_retention` throws once (a DB blip) → status `failed` → no retry until the next UTC day. `prune_job_executions`, the Exchange prune and expiry, and `purge_deleted_organizations` are skipped with it.
- Impact: up to a day's delay on retention, purge and score-drift work. The comment argues a missed day costs nothing, which holds for retention but not for Exchange expiry deadlines.
- Root cause: the dedupe treats "ran" and "ran successfully" as the same thing.
- Fix: exclude `status = 'failed'` from the B-09 existence check, or give periodic sweepers 2 attempts.
- Effort: S · Depends on: none · Mechanizable: yes (unit test: a failed hourly row does not block re-enqueue)
- Status vs last pass: New

### [Low] PROD-005: `/api/health` counts a deployment driven only by Inngest as unhealthy
- Confidence: CONFIRMED (code)
- Where: `apps/web/app/api/health/route.ts:103-106`
- Evidence: `ok` requires `report.jobs.cronSecret` with no `|| inngest` alternative. heartbeat.md step 4 says that after the Inngest switch, health "no longer reports the queue as stalled", but `ok` stays false without `CRON_SECRET`.
- Impact: the recommended setup (Inngest) shows a permanent 503 unless an unused secret is also set, which trains people to ignore the health check.
- Fix: `(report.jobs.cronSecret || report.jobs.inngest)`.
- Effort: S · Depends on: none · Mechanizable: yes (unit test)
- Status vs last pass: New

### [Low] PROD-006: Ops and status docs disagree with the code and production
- Confidence: CONFIRMED
- Where: `docs/status/README.md:27` (says 0.5.0, `a0f7d65`, migration 0092; production is 0.7.9, `bba9b73`, 0093); `apps/web/app/api/jobs/tick/route.ts:8` ("Vercel Cron calls this… see vercel.json", but vercel.json has no `crons`); `docs/operations/heartbeat.md:47` ("run up to 5 due jobs"; `TICK_DEFAULTS` is 12 × up to 5 batches); `apps/web/app/api/inngest/route.ts:56` ("Vercel Cron remains the default")
- Impact: operators read the wrong driver and the wrong capacity.
- Fix: update the text. Better: generate the Production row from `/api/health` in `live-check`.
- Effort: S · Mechanizable: yes (an audit:site check comparing the status page version with package.json)
- Status vs last pass: New

### [Low] OUT-002: The outreach compliance doc overstates where the controls live
- Confidence: CONFIRMED
- Where: `docs/security/outreach-compliance.md:12-16`, the "Gaps" table
- Evidence: "Every control here is enforced at the database, not in the sending handler." In fact `can_contact`, the postal-address and unsubscribe-URL waits, the bounce pause and the autonomy holds are called from `send_message` (`send-message.ts:139-270, 441-468`). No DB constraint stops an outbound `sent_at` written by a path that skipped them. The doc also calls CAN-SPAM content "a policy matter", yet the code enforces the postal address (`send-message.ts:247-270`), and it names "three ways a message gets sent", while there is only one (`schedule_sends` → `send_message`; inbox approval sets `scheduled_at`).
- Impact: reviewers trust a guarantee that is handler-level. It is safe today because there is a single send path.
- Fix: reword to "one send path, `send_message`, which calls `can_contact`", and list the handler-level checks.
- Effort: S · Mechanizable: no
- Status vs last pass: New

### [Low] OUT-003: Credential encryption has one key and no way to rotate it
- Confidence: CONFIRMED (code)
- Where: `packages/db/src/crypto.ts:48,80-121`
- Evidence: format `v1.<iv>.<tag>.<ct>` and AES-256-GCM, with one key read from `MAILBOX_ENCRYPTION_KEY`. There is no key id and no previous-key fallback.
- Impact: changing the key makes every stored mailbox and HubSpot token unreadable, so all mailboxes have to reconnect. A leaked key cannot be rotated gracefully.
- Fix: a key id in the prefix plus `MAILBOX_ENCRYPTION_KEY_PREVIOUS` for decrypt-only, re-encrypting on refresh.
- Effort: M · Mechanizable: yes (unit test for decrypt with the previous key)
- Status vs last pass: New

### [Low] PROD-007: `/api/health` publicly lists which integrations and secrets are missing
- Confidence: CONFIRMED
- Where: `apps/web/app/api/health/route.ts` (the report object)
- Evidence: unauthenticated GET returns booleans for `cronSecret`, `credentialEncryption`, each provider key, and the Supabase project host.
- Impact: low, because no values are exposed, but it tells an attacker that the tick and the encryption are off.
- Fix: return `{ok, version, commit}` publicly and the detail only with `Authorization: Bearer $CRON_SECRET`.
- Effort: S · Mechanizable: yes
- Status vs last pass: New

### [Low] PROD-008: Env vars read in code are missing from `.env.example`
- Confidence: CONFIRMED
- Where: see section (c)
- Evidence: legacy aliases `SUPABASE_SERVICE_ROLE_KEY` (health route, `seal.ts`, `doctor.ts`, `seed.ts`) and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (`packages/db/src/env.ts`, `lib/schema.ts`, `lib/data/source.ts`) are read but undocumented. `VERCEL_PROJECT_PRODUCTION_URL` (`lib/site-url.ts`) is a silent fallback for `NEXT_PUBLIC_SITE_URL`. The GitHub-side `HUNTLOOP_URL`, `ENGINE_DRIVER` and `MIGRATIONS_BASELINE` (workflow vars) are not in any single inventory. Nothing is listed in `.env.example` that code does not read.
- Fix: a "Legacy aliases" and "GitHub repository settings" block in `.env.example` or docs/developer/environment-variables.md.
- Effort: S · Mechanizable: yes (script diffing `process.env.X` against `.env.example`, as done here)
- Status vs last pass: New

### [Low] PROD-009: A short-lived Vercel token sits in a local, gitignored file
- Confidence: CONFIRMED
- Where: `apps/web/.vercel/.env.preview.local` (`VERCEL_OIDC_TOKEN` is SET; the file is ignored by `apps/web/.gitignore:1`, never committed)
- Impact: negligible. OIDC tokens expire in hours, and this one was pulled 18 Sep. It is noted only because it is a credential on disk.
- Fix: delete the pulled file when not needed.
- Effort: S · Mechanizable: no
- Status vs last pass: New

---


### [Medium] PERF-101: Every signed-in navigation runs the full Needs-you gather with context, plus three uncached onboarding reads (PANEL-117, now heavier)
- Confidence: CONFIRMED (call graph). LIKELY for latency: no live timing. A request counter on the pass-22 stack would settle it.
- Where: `apps/web/app/(app)/[org]/layout.tsx:64-68`; `apps/web/lib/data/chrome.ts:64-90`; `apps/web/lib/data/needs-you.ts:68-72,99,120,150-160`; `apps/web/lib/data/onboarding.ts:167,182-216,255-262`; `packages/db/src/needs-you.ts:486-577`
- Evidence:
  - `layout.tsx:64` runs `Promise.all([getOnboardingState(org), getShellChrome(org), getProjectState(org)])`.
  - `chrome.ts:71` calls `getDefaultNeedsYou(orgSlug).then((r) => r.data.items.length)`. It needs only the count, but it uses the context-loading variant. `countDefaultNeedsYou` (`needs-you.ts:82`, `{ context: false }`) exists and goes unused here.
  - `onboarding.ts:167` declares `export async function getOnboardingState`, which is **not** wrapped in React `cache`. It is called by the layout, again inside `getDefaultNeedsYou` (`needs-you.ts:69`), and again by dashboard, needs-you and performance pages.
  - Each `getOnboardingState` makes 2 `auth.getUser()` calls (`:188`, `personalState :261`) and 7 PostgREST reads. `withContext` reads up to 150 opportunities, each with **every person at the company** (`needs-you.ts:155`).
  - `countOpportunities` runs after the `Promise.all`, not inside it (`chrome.ts:89`).
- Repro / trace: any `/[org]/*` route → layout → shell chrome → needs-you gather (about 11 queries, `packages/db/src/needs-you.ts:486-577`) + snoozes + context, plus 2× onboarding state. That is about 6 `auth.getUser` HTTP calls and about 35 PostgREST requests before page content. The critical path has about 6 sequential waves: viewer → onboarding/getUser → profile → requireOrgId/getUser → gather → snoozes → context → countOpportunities.
- Impact: estimated +250–600 ms server time on every app page at 40–80 ms per round trip to Supabase. Cost grows with company headcount (the context embed) and with queue size. Database load on every navigation.
- Root cause: the shell badge reuses the page-grade loader. Per-request memoisation was applied to `getDefaultNeedsYou` and `currentViewer` but not to `getOnboardingState` or `getUser`.
- Fix: in `chrome.ts`, use `countDefaultNeedsYou` (or a `count_needs_you` RPC). Wrap `getOnboardingState` in `cache()`. Add a request-cached `currentUserId` and use it in `personalState`, `loadSession`, `getNeedsYou` and `getNudge`. Move `countOpportunities` into the `Promise.all`.
- Effort: S · Depends on: none · Mechanizable: yes. Add a `door({op:"count"})` request counter to the live harness and assert at most N PostgREST/auth requests per shell navigation.
- Status vs last pass: Still open (PANEL-117), and heavier: context reads were added after pass 20.

### [Medium] PERF-102: The opportunity detail page has a three-wave waterfall, with `getNudge` serialized for no reason
- Confidence: CONFIRMED
- Where: `apps/web/app/(app)/[org]/opportunities/[id]/page.tsx:68-112`; `apps/web/lib/data/nudges.ts:73-95`
- Evidence: `:69` `await Promise.all([getOpportunity, …])` (getOpportunity is itself two waves, `opportunities.ts:198,231`) → `:100` `const nudge = await getNudge(org)` (getUser plus 4 queries, independent of the opportunity) → `:109` `await Promise.all([getTimeline(org, o.id), getCompanyIntel(...)])`.
- Repro / trace: open `/[org]/opportunities/:id`. After the layout (PERF-101) there are 5 sequential DB waves.
- Impact: this is the core "why this account" page, and probably the slowest app route. Estimated 600–1200 ms server time in total.
- Root cause: the nudge was added later and appended as its own `await`.
- Fix: move `getNudge` into the first `Promise.all`. `getTimeline` and `getCompanyIntel` can start from the URL `id` and a company-id lookup in parallel.
- Effort: S · Depends on: none · Mechanizable: no
- Status vs last pass: New

### [Medium] PERF-103: The opportunity list pulls every score revision and every trigger for 500 rows, then evidence in up to 4 sequential batches
- Confidence: CONFIRMED (query shape). LIKELY (cost).
- Where: `apps/web/lib/data/opportunities.ts:107-135,151-172`
- Evidence: the select embeds `opportunity_scores(score, explanation, …)` and `companies!inner(… company_triggers(...))` with no nested limit (`:109-117`). `latestScore()` keeps one row. Score history is retained per rescoring (ML-35). Evidence is fetched with `for (let i = 0; … i += EVIDENCE_BATCH) { await db.from("evidence")… }` (`:160-170`), sequentially, 150 ids per batch.
- Repro / trace: `/[org]/opportunities` with 500 opportunities, each rescored n times, returns 500×n explanation strings plus all triggers, then 4 serial evidence requests.
- Impact: payload and latency grow with every rescoring. List TTFB is estimated at 0.5–1.5 s on a mature workspace.
- Root cause: "latest row" is resolved in JS instead of SQL. Batches are awaited in a loop.
- Fix: `opportunity_scores(...)` with `.order("computed_at",{referencedTable:"opportunity_scores",ascending:false}).limit(1,{referencedTable:"opportunity_scores"})`, or a `latest_score` view. Same for triggers. Run evidence batches with `Promise.all`, or use a `group by subject_id, kind` count RPC.
- Effort: S · Depends on: none · Mechanizable: yes (an audit.mjs rule: a nested embed of a history table needs `referencedTable` limit)
- Status vs last pass: New

### [Medium] PERF-104: Evidence kinds per opportunity can be silently truncated at PostgREST's row cap
- Confidence: LIKELY. Settled by reading the project's `max_rows` (default 1000 on hosted Supabase) and the 95th-percentile evidence rows per opportunity.
- Where: `apps/web/lib/data/opportunities.ts:98,160-168`; writer `packages/jobs/src/handlers/score-opportunity.ts:373-397`
- Evidence: 150 opportunity ids per request, with no `.limit()` and no paging. Each scoring inserts one row per qualification claim, including unknowns. At more than 6.7 live claims per opportunity, the batch exceeds 1000 rows, and the overflow is dropped without an error.
- Repro / trace: a workspace with 150+ scored opportunities averaging 8 claims each. The opportunity list shows fewer fact/inference/unknown marks for some rows.
- Impact: the decision surface understates evidence for some accounts. Counts disagree with the detail page. This is a quiet trust leak of the RC-4 kind ("counts computed from capped lists").
- Root cause: a row fetch used as an aggregate.
- Fix: aggregate in SQL (an RPC returning `subject_id, kind, count`), or page with `.range()` until short.
- Effort: S · Depends on: PERF-103 · Mechanizable: yes. A unit test with a fake client that caps at 1000 rows should show the list still reports the true counts.
- Status vs last pass: New

### [Medium] PERF-105: The inbox list loads full bodies of every message in 200 threads
- Confidence: CONFIRMED (shape). LIKELY (size).
- Where: `apps/web/lib/data/inbox.ts:95-111`
- Evidence: `messages(id, direction, subject, body_text, … enrollments(… campaigns(…), opportunities(…)), message_events(kind, occurred_at))` under `.limit(MAX_THREADS)` with `MAX_THREADS = 200` (`:88`). There is no per-thread message limit, and every message carries its events.
- Repro / trace: `/[org]/inbox` with 200 threads of about 6 messages at about 2 KB each is roughly 2.4 MB of JSON, serialized again into the RSC payload for `InboxView` (842-line client component).
- Impact: slow inbox, a large client payload and phone memory pressure. It worsens with reply volume.
- Root cause: list and reading pane share one loader.
- Fix: the list selects the last message's snippet (a `threads.last_snippet` column or a view). The reading pane fetches one thread's messages on open.
- Effort: M · Depends on: none · Mechanizable: no
- Status vs last pass: Still open in part (PANEL-311 bounded threads, not messages)

### [Low] PERF-106: Every marketing page is `force-dynamic`, so the home page cannot be served from the CDN
- Confidence: CONFIRMED
- Where: `apps/web/app/(marketing)/page.tsx:15,32`; `compare/[approach]/page.tsx:194`; `discover/page.tsx:241`; `find/page.tsx:82`; `for/[useCase]/page.tsx`
- Evidence: `export const dynamic = "force-dynamic"` to swap one button label ("Open workspace") via `resolveVisitorDestination()`.
- Impact: each anonymous visit is a function invocation (cold start plus a schema probe) instead of an edge-cached page. TTFB on the most-visited URL.
- Root cause: per-visitor CTA text is decided on the server.
- Fix: render static and swap the CTA client-side from a non-HttpOnly "has session" hint cookie, or use PPR with a dynamic hole for the nav.
- Effort: S · Depends on: none · Mechanizable: no
- Status vs last pass: New

### [Medium] UX-101: App screens still use divider lines between list rows, against the owner's "no divider lines" rule, and the design-system doc still prescribes them
- Confidence: CONFIRMED
- Where: 27 `divide-y` uses in 24 files under `apps/web/app/(app)`, for example `dashboard/ChangesCard.tsx:59`, `contacts/page.tsx:99`, `settings/activity/page.tsx:70`, `settings/mailboxes/page.tsx:85`, `companies/MergeReview.tsx:60`. `packages/ui/src/components/DataTable.tsx:161,236,287` (`border-b border-line-subtle` per row). `docs/architecture/design-system.md:238` ("use a `Note`, a divider or a `Well`").
- Evidence: `grep -rnE "divide-y" "apps/web/app/(app)" | wc -l` → 27. The owner rule dated 6 Dec reads "No divider lines between list rows or panes … separate with spacing, a tone change or a raised card". It has been applied to home only (`a0b1bb1`, `0caffef`).
- Impact: the product's most-seen surfaces (tables, lists) contradict the stated visual direction. Every new screen copies the DataTable pattern.
- Root cause: the rule lives in memory and in commit messages, not in `design-system.md` or the `DS-*` audit checks.
- Fix: write the rule into design-system.md. Give `DataTable` and `ListRow` a spaced or toned row variant. Add a `DS-09` audit check banning `divide-y` and per-row `border-b` outside allow-listed table headers.
- Effort: M · Depends on: owner sign-off on the table treatment · Mechanizable: yes (DS-09 grep in `scripts/audit.mjs`)
- Status vs last pass: New

### [Medium] UX-102: No person page. A contact row leads only to its company
- Confidence: CONFIRMED
- Where: `apps/web/app/(app)/[org]/contacts/page.tsx:110`; route list (no `contacts/[id]`)
- Evidence: the only link in a contact row is `href={`/${org}/companies/${p.companyId}`}`. Of 60 `page.tsx` under `[org]`, none is a person detail page.
- Impact: "who should I pursue … and what evidence supports that" is answered per company, not per buyer. A person's activity, verification state, suppression and history have no home outside the opportunity panel.
- Root cause: the person was modelled as an attribute of the company or opportunity.
- Fix: add a minimal `contacts/[id]` with contact points, verification, suppression, timeline and opportunities, reusing the existing loaders.
- Effort: M · Depends on: none · Mechanizable: no
- Status vs last pass: New

### [Low] UX-103: Contacts search cannot find a full name
- Confidence: CONFIRMED
- Where: `apps/web/lib/data/people.ts:47-48`
- Evidence: `query.or(\`first_name.ilike.%${q}%,last_name.ilike.%${q}%,title.ilike.%${q}%\`)`. "Jane Smith" matches no single column.
- Impact: the most natural query returns an empty state that reads as "no such person".
- Fix: split on whitespace and require every token to match some field, or search a generated `full_name` column.
- Effort: S · Mechanizable: yes (a unit test)
- Status vs last pass: New

### [Low] UX-104: Dialog close and top-bar icon buttons are below touch-target size
- Confidence: CONFIRMED
- Where: `packages/ui/src/components/Modal.tsx:191` (`size-7 pointer-coarse:size-8`, 28/32 px); `apps/web/app/(app)/[org]/BarMenus.tsx:31-32` (`STRIP_BUTTON` with the same sizes)
- Impact: 32 px on touch is under the 44 px guideline (WCAG 2.5.5 AAA; 2.5.8 AA needs 24 px, so this is not an AA fail).
- Fix: `pointer-coarse:size-11` or an expanded hit area via `::before`.
- Effort: S · Mechanizable: yes (a Playwright mobile check of button bounding boxes)
- Status vs last pass: New

### [Medium] TEST-101: Dark theme contrast is checked on 2 pages only; the 34-route axe sweep runs in light only
- Confidence: CONFIRMED
- Where: `e2e/a11y.spec.ts:7-13` (ORG_ROUTES), `:201-217` (THEMED = `/demo/opportunities`, `/`)
- Evidence: the main sweep sets no `data-theme`. The root layout leaves it `undefined` for "system" (`apps/web/app/layout.tsx:186,199`), so Chromium renders light. Both themes are scanned only for the 2 THEMED pages.
- Impact: a dark-only token regression on any other screen ships unseen. The neutral-grey dark rework of 6 Dec touched every surface token.
- Fix: run the ORG_ROUTES loop for both themes (contrast rule only, to keep it fast).
- Effort: S · Mechanizable: yes
- Status vs last pass: New

### [Medium] TEST-102: Routes added since TEST-04 have no demo-mode smoke or axe coverage
- Confidence: CONFIRMED
- Where: `e2e/smoke.spec.ts:20-70`, `e2e/a11y.spec.ts:7-13`
- Evidence: neither list contains `contacts`, `contacts/lists`, `settings/mailboxes`, `settings/sending`, `settings/usage`, `settings/projects`, `settings/overview`, `assistant/context|knowledge|preferences|settings`, `memory/settings`, `whats-new` or `updates`. `grep` of `e2e/*.ts` finds only `learn/experiments` (`modules.spec.ts:163`). The live crawl (`e2e-live/live.spec.ts:56-82`) reaches linked pages for errors but does not run axe.
- Impact: about 14 of 60 app routes have no accessibility check and no demo `pageerror` check.
- Fix: derive the route list from the filesystem (`find app/(app)/[org] -name page.tsx`) and fail on a route missing from both lists.
- Effort: S · Mechanizable: yes (an audit.mjs check comparing page files against the spec route lists)
- Status vs last pass: Regressed (TEST-04 covered every route when written)

### [Medium] TEST-103: Nothing checks production after a deploy, and the production Engine tick is failing
- Confidence: CONFIRMED (workflows). The tick failure cause is outside this area.
- Where: `.github/workflows/` (ci, migrate, release, tick); `gh run list`
- Evidence: there is no workflow that GETs `/api/health` or a public page after a deploy. `gh run list` shows `"conclusion":"failure" … "name":"Engine tick"` (schedule, 2026-12-06T16:45Z). Release runs succeed regardless.
- Impact: production can be down or stalled (the tick) while every CI badge is green. The release pipeline cuts versions with no evidence they run.
- Fix: a post-deploy job, or a step in `tick.yml`, that asserts `/api/health` returns 200 with expected fields and that `/` and `/login` return 200, and fails loudly. Alert on consecutive tick failures.
- Effort: S · Depends on: production secrets (owner) · Mechanizable: yes
- Status vs last pass: Still open (pass 21 PROD-001 / blockers 1–2)

### [Medium] TEST-104: The multi-tick engine loop is not exercised in CI
- Confidence: CONFIRMED
- Where: `audit/pass-22/harness/{a..g}.mjs`, `stack.sh`; `.github/workflows/ci.yml` (no reference to the harness)
- Evidence: discover → score → enrich → draft → approve → send through `/api/jobs/tick` is proven only by the pass-22 harness, run by hand. CI runs per-handler `verify-jobs.ts`, a simulation, and the e2e-live UI specs, which seed rows with SQL (`live.spec.ts:44-45`) and do not drive the tick.
- Impact: RC-1-class regressions (a wait state written as terminal) reappear between audits. Pass 20 found that class twice.
- Fix: promote one harness journey (`c.mjs` outreach) into `e2e-live` against the same PGlite stack and the simulated vendors.
- Effort: M · Mechanizable: yes
- Status vs last pass: Still open (pass 20 "tests don't exercise … multi-tick outreach flow")

### [Low] TEST-105: The server-action guard check is file-level, not per export
- Confidence: CONFIRMED (the check). Not a defect found: the flagged exports delegate to guarded helpers.
- Where: `scripts/audit.mjs:770-783`
- Evidence: SEC-VAL passes when the *file* contains `parseInput(`/`parseForm(`/`safeParse(`. A scan of 199 exported actions in 49 files (`scratchpad/scan-actions.mjs`) found 26 exports with no direct `mutate(`/`currentViewer(` call. Spot checks: `approveFindingAction` uses `mutate<Applied>(`, `approveJoinAction` delegates to `approveJoinRequest`, and onboarding and auth actions are intentionally pre-membership. No unguarded tenant action was confirmed.
- Impact: a new export added to an existing action file can skip both validation and membership without failing CI.
- Fix: a per-export check. Each exported function must reach `mutate`, `currentViewer` or an allow-listed helper, or carry an `// public-action:` annotation.
- Effort: S · Mechanizable: yes
- Status vs last pass: New

### [Low] DEBT-101: `scripts/check-queries.mjs` holds hand-copied selects that have drifted from the loaders
- Confidence: CONFIRMED
- Where: `scripts/check-queries.mjs:73-125` vs `apps/web/lib/data/inbox.ts:97-103`
- Evidence: the copied `inbox.listThreads` select lacks `assignee_id`, `opportunities(companies(name))`, `not_before`, `wait_reason`, `error`, `edited_at`, `enrollment_id` and the `enrollments(...)` embed. The script reports "ok" for a query the app no longer runs.
- Impact: false assurance. The static C1 checker in `audit.mjs:1245+` covers columns but not embeds or joins.
- Fix: delete the script, or have it import the select constants from the loaders (export them).
- Effort: S · Mechanizable: yes
- Status vs last pass: New

### [Low] DEBT-102: `IconButton` is exported but unused, while the app hand-rolls three icon-button styles
- Confidence: CONFIRMED
- Where: `packages/ui/src/index.ts:10`; `packages/ui/src/components/IconButton.tsx`; `apps/web/app/(app)/[org]/NotificationBell.tsx:116`; `BarMenus.tsx:31`; `Modal.tsx:191`
- Evidence: `grep -rln IconButton apps packages` matches only the component and the index.
- Impact: three sizes and radii for the same control (`rounded-md` size-8, `rounded-tile` size-7, `rounded-sm` size-7). Inconsistent focus and hover, and the source of UX-104.
- Fix: adopt `IconButton` in the shell bar and Modal, or delete it.
- Effort: S · Mechanizable: yes (an unused-export check)
- Status vs last pass: New

### [Low] DEBT-103: `robots.ts` says `/kitchen-sink` is "public on purpose", but the proxy 404s it in production
- Confidence: CONFIRMED
- Where: `apps/web/app/robots.ts:15-17` vs `apps/web/proxy.ts:164,298-300`
- Impact: doc/code disagreement. Harmless, because both are restrictive in production.
- Fix: reword the comment.
- Effort: S · Mechanizable: no
- Status vs last pass: New

---
