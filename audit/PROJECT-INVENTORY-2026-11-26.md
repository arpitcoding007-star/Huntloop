# Huntloop: project inventory and cleanup audit

**Date:** 26 November 2026 · **Audited:** `52c281a` (same file tree as `origin/main` `bf78eb9`) · **Audited before any change. Waves 1 and 2 were then applied on `chore/cleanup-waves-1-2`.**

> The repository is public. Do not commit this file until R-1 is decided.

## 1. Verdict

The **code is clean and should stay**. Every app and package source file is reachable, duplication is 0.1%, there are no TODO/FIXME markers, and no feature is an abandoned experiment. The clutter is in **documents and assets**: 220 tracked Markdown files with 64,668 lines, several of which claim to be the source of truth while describing an older system.

The larger risks are operational, not clutter:

| # | Problem | Evidence |
|---|---|---|
| R-1 | The GitHub repository is **public**. It holds security findings, open defects, competitor studies and the production database project reference | `gh repo view`: `PUBLIC` |
| R-2 | **Production runs no engine.** No scheduler secret and no AI, data, mailbox, email or monitoring keys | `/api/health`: `cronSecret:false`, every integration `false` |
| R-3 | The engine tick has failed on **100 of the last 100** runs, and will **still fail after the secret is set**. `HUNTLOOP_URL` is `https://www.huntloop.pro`, which answers 308; the workflow's curl does not follow redirects and accepts only 200 | `gh variable list`; `curl -I`; `tick.yml` |
| R-4 | `main` has no branch protection | GitHub API: 404 "Branch not protected" |

### Removals were tested, not assumed

I removed Waves 1 and 2 of section 10 (except the items marked "not trialled") in a separate clone: 83 files, 23,163 lines.

| Check | Result after removal |
|---|---|
| Typecheck, lint | Pass |
| `npm test` | Pass: web 427, database 769 + 59 + 150 + 20 + 9, jobs 644, simulation 46, providers 109, UI 45, AI and CRM |
| `audit:site` | 60 checks, 0 failing |
| Build, bundle budget | Pass, 206 of 275 kB |
| Playwright, desktop and mobile | 435 passed, 5 skipped |

Not run after removal: `test:e2e:live`, and anything against live vendors or a hosted database. An orphaned helper in `validation.ts` failed lint on the first attempt. It is listed in 4.1.

## 2. How to read the decisions

**Keep** · **Improve** (fix in place) · **Consolidate** (merge into one) · **Archive** (move out of the main tree, recoverable) · **Delete** · **Decide** (your call)

"Works" means proven by the suites rerun today. Vendor-backed features are proven against simulated vendors only; none has run live in production.

## 3. Product features

77 page and route files, 40 registered jobs, 20 AI task files, 98 tables, 71 migrations.

| Area | What exists | Status | Decision and reason |
|---|---|---|---|
| Marketing site | Home (rebuilt 25 Nov), discover, find, compare, use cases | Live | **Keep** |
| Legal pages | Privacy, terms, acceptable use | Drafts, hidden by design | **Improve.** Seven facts only you can supply (`LEGAL-01`) |
| Sign-in, invites, workspaces | Magic link, Google (hidden by flag), onboarding | Works | **Keep** |
| Hunt | Opportunities, companies, analyze, imports | Works; needs AI and data keys | **Keep** |
| Engage | Needs you, outreach, outreach log, inbox, pipeline | Works; needs mailbox keys | **Keep** |
| Learn | Performance, Ask Huntloop, Intelligence, What we've learned, Memory, Prospect demand | Works; needs AI key | **Keep.** Six entries compete for attention, so review navigation once there is usage data. They are separate features, so do not merge them now |
| AI spend (`/analytics`) | Cost per model call | Works | **Keep.** Not a duplicate of Performance: cost against outcome |
| Company | Product, ICP, sources, competitors, scoring | Works | **Keep** |
| Team and settings | Members, assignments, activity, privacy, integrations | Works | **Keep** |
| Exchange | 10 pages, 12 migrations (0059–0070), matching, introductions | Built, off (`HUNTLOOP_EXCHANGE`) | **Keep, Decide.** Largest dormant system. Removing it means destructive migrations, and it has its own security tests. Set a date to launch or archive it |
| Operations (`/ops`), kill switch | Queue health, pauses | Works | **Keep** |
| Billing | Plans and quotas only | Not built | **Decide.** See 5.2 |
| Design gallery, `/dev/onboarded` | Developer pages | Works; blocked in production | **Keep.** Two independent locks |

### Integrations

| Integration | Status | Decision |
|---|---|---|
| Supabase | Live, schema complete at 0071 | **Keep** |
| Claude, Apollo, Hunter, ZeroBounce | Built, no key in production | **Keep.** Run `npm run live-check` when keys exist |
| Gmail, Outlook, HubSpot, Resend | Built, not configured | **Keep** |
| Sentry, PostHog | Built, not configured | **Keep.** Configure Sentry before the first user |
| Inngest | Built, not configured | **Keep.** The best replacement for the GitHub tick |
| Stripe | Variable names only, no code | **Delete the variables** (5.2) |

### Jobs and AI tasks

All 40 registered handlers are reachable except `purge_contact_data`. **Keep it:** erasure runs through Settings, the job is a tested fallback, and a test names it as the one exception. AI task modules all resolve as used in the dependency graph.

## 4. Code

### 4.1 Delete: exported and used by nothing

| File | Symbols |
|---|---|
| `apps/web/lib/data/engine.ts` | `latestRecompute`, `recentJobs`, and their types |
| `apps/web/lib/data/usage.ts` | `allQuotas` (for a billing screen that does not exist) |
| `apps/web/lib/data/onboarding-schema.ts` | `resetOnboardingSchemaProbe` |
| `apps/web/lib/onboarding/steps.ts` | `isOnboardingStep`, `isFirstJob` |
| `apps/web/lib/validation.ts` | `qualityRatingSchema`, `describeCompanySchema`, then the orphaned `answer` |
| `packages/ai/src/claims.ts` | `assertValidClaims` (keep `assertValidClaim`) |
| `packages/db/src/org-profile.ts`, `rules.ts` | `EMPTY_ORG_PROFILE`, `RULE_EFFECTS` |
| `packages/providers/src/*` | `describeBudget`, `invalidate`, `isCapability`, `usageThisMonth`, `ProviderUsage` |

Remove the matching lines from each package's `index.ts`. Not trialled: `TTL` in `providers/src/cache.ts` also has no readers.

`ActionRail` is unused too, but pass 15 (DEBT-001) accepted it as a kept design component. **Decide**; held back from Wave 2.

### 4.2 Consolidate or decide: used only by tests

| Symbol | Finding | Decision |
|---|---|---|
| `requirementFit` (`ai/tasks/explain-match.ts`) | The tested copy is unused; `jobs/src/exchange-match.ts:221` repeats the formula inline | **Consolidate.** Call the tested function from production |
| `validateRule` (`db/src/rules.ts`) | Its full rule check is never called by the app | **Decide.** Confirm the save path enforces the same limits, then wire it in or delete it |
| `isEmpty`, exported as `isIcpEmpty` | Described as "the guard in front of every model call", but nothing calls it. First run has its own empty check | **Decide.** Check the other entry points, then wire in or delete |
| `finalize` (`ai/src/intake.ts`) | Open Exchange answers "recorded as unknown, never guessed"; no production caller | **Decide** before launching Exchange |
| `icpSchema` (`web/lib/validation.ts`) | Superseded; only its own test uses it | **Delete** with its test |

Do not delete `callProvider`, `credentialsKnownBad`, `setAdminClientForTests`, `setBoardFetcherForTests` or `resetRegistryForTests`. My script flagged them, but they are used in production or are test seams.

### 4.3 Refactor

| Item | Reason | Priority |
|---|---|---|
| Raw NUL bytes in `ai/src/prompt.ts:40`, `providers/src/cache.ts:105`, `web/lib/safe-next.test.ts` | Git and grep treat these files as binary, so diffs and searches skip them. Write `\0` instead; hashes do not change | Medium |
| Duplicate 48 lines: `discover/actions.ts:222` and `lib/ai/research.ts:124` | Two paths for the same research can drift | Medium |
| Duplicate 23 lines: the two notification unsubscribe routes | Compliance code should have one implementation | Medium |
| Duplicate AI parsing (41 and 22 lines) in two task pairs | Shared helper | Low |
| `verify-migrations.ts` (6,158 lines), `verify-jobs.ts` (5,412) | Hard to navigate; split by subject, keep every check | Low |
| About 100 over-exported symbols and 79 types | Used inside their own file; harmless | Low |
| Unused classes `hl-hero`, `hl-prose`, and about 24 spacing, type and size tokens | No reader found. Some may be a deliberate public scale | Low, decide |

## 5. Dependencies and configuration

### 5.1 Dependencies

Vulnerabilities: 7 moderate, all `minimatch` under `typescript-eslint` (development only). 0 high or critical.

| Item | Decision |
|---|---|
| `@huntloop/db` in `packages/crm` | **Delete.** No import; trialled |
| `@supabase/ssr` in `apps/web`; `@supabase/supabase-js` in `packages/jobs` and root scripts; Playwright in root, e2e and brochure | **Improve.** Used but undeclared; works only through hoisting. Declare them where used |
| `@axe-core/playwright` in `apps/web` | **Keep.** Used by `e2e/a11y.spec.ts`; move with the Playwright declarations |
| `typescript-eslint` | **Improve.** Update past 8.72.2 to clear the advisory |
| `@supabase/ssr` 0.5 (latest 0.12) | **Improve.** It handles sessions; upgrade in its own pull request with `test:e2e:live` |
| `@anthropic-ai/sdk` 0.116 (latest 1.14), `pglite` 0.2 (0.6), `lucide-react` 0.469 (1.80) | **Improve**, one at a time. Do the SDK before the first live AI call |
| TypeScript 7, ESLint 10 | Wait |
| Everything else | **Keep** |

### 5.2 Configuration

| Item | Decision and reason |
|---|---|
| `STRIPE_*`, `NEXT_PUBLIC_STRIPE_*` in `.env.example` | **Delete.** Read by no code; they imply billing exists |
| README stack row "Billing: Stripe" and "Inngest / Trigger.dev" | **Delete or correct.** Stripe is not built and the queue is Postgres |
| `HUNTLOOP_URL` variable | **Improve.** Set to `https://huntloop.pro` (R-3) |
| `.github/workflows/tick.yml` | **Improve, then archive** once Inngest or Vercel Cron drives the engine |
| `ci.yml`, `migrate.yml` | **Keep.** Both pass |
| README heartbeat section | **Improve.** It says `vercel.json` schedules the tick every minute; the file has no `crons` |
| `.gitignore` | **Consolidate.** `.vercel` is listed twice |
| `apps/web/.env.local` (local) | **Improve.** Contains pasted duplicate variable names without values |
| Both audit commands | **Keep.** Overlap is small: one general, one systems-only. Remove the `audit/full-system` baseline from `audit.md` when it is archived |

## 6. Database

| Item | Status | Decision |
|---|---|---|
| Migrations 0001–0071 | Applied in production | **Keep all.** Never edit or delete an applied migration |
| `migration_00NN_applied()` functions | Look unused | **Keep.** `db:doctor` and `/api/health` probe them |
| `COMBINED-0024-0027.sql` (919 lines) | Superseded by `migrate.ts` | **Delete**, with its test block in `verify-migrations.ts`, the `doctor.ts` entry and three doc mentions. Not trialled |
| `company_gaps` | No writer and no screen; only merge and foreign-key code touch it | **Decide.** Empty by design today. Drop by new migration, updating `merge_companies` |
| Views `angle_performance`, `discovery_performance`, `persona_performance`, `pipeline_throughput`, `spend_by_period` | No app reader; replaced by `lib/performance/compute.ts` | **Decide, low.** Drop by new migration. `persona_performance` is also a `db:doctor` probe |
| `provider_budget_for_org()` | No caller; its comment names a cost screen that does not use it | **Delete** by new migration |
| `subscriptions` | Unused until billing | **Keep** if billing is planned |
| `contact_frequency`, `contact_send_lanes`, `platform_pauses`, `exchange_policy`, `exchange_reports`, `exchange_suspensions`, `public_research_attempts` | Look unused in TypeScript | **Keep.** Safety rules read them inside SQL |

Database drops were not trialled. They save almost nothing, so do them last and back up first.

## 7. Documentation

| Document | Problem | Decision |
|---|---|---|
| `README.md` | Governing link is broken (name uses a long dash, file uses a hyphen; same in two plans); says "four AI tasks" and "ten screens"; heartbeat wrong | **Improve**, first |
| `SETUP.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `NOTICE` | Current enough | **Keep.** `CHANGELOG` has a large Unreleased section: 80 commits since `v0.1.0`. Tag a release |
| `COMMAND.md` | Cited by about 30 source files; header dates from October | **Improve.** Keep the sections, refresh the header |
| `HUNTLOOP_MASTER_SYSTEM_GUIDE.md` | Best overview; 56 of 71 migrations | **Improve** |
| `Master Product, Technical & Engineering Context` | Declared governing intent | **Keep**, fix links |
| `IMPLEMENTATION_PLAN.md` | Plan from August; cited by README | **Archive** once README stops citing it |
| `Project_Creation.md` | **Correction:** README ranks it as the authoritative execution spec | **Decide**; held back from Wave 1 |
| `New_Aud.md`, `checklist.md`, `explee.md` | Pasted chat prompts | **Delete** (README, `SETUP` and one audit page link to some of these; fix in the same commit) |
| `Migrate.md` | 6,932 lines on replacing a system that no longer exists here | **Delete** |
| `DELIVERY_PLAN.md` | Superseded plan | **Delete** |
| `AUDIT.md`, `PROJECT_AUDIT.md` | September and October snapshots, superseded | **Archive**; README still presents one as current |
| Three `HUNTLOOP_ENGINE_*` files and the PDF | October explainers, superseded by the master guide | **Archive** or delete (2.1 MB PDF) |
| `docs/architecture`, `developer`, `operations`, `security`, `decisions`, `reference` | Useful | **Keep.** 10 broken links to two pages that do not exist (`meta-documentation-conventions.md`, `reference/source-documents.md`); seven pages missing from `SUMMARY.md` |
| `docs/spec/generated/schema-reference.md` | Generated and checked by CI | **Keep. Do not delete** |
| `docs/spec` 01–07 | Dated 8 October, schema 0045 | **Improve or archive**; mark as historical now |
| `docs/status` (6 files) | Conflicting snapshots, some marked superseded; second changelog | **Consolidate** into one status page. Root `CHANGELOG.md` replaces `changelog.md` |
| `docs/domain-migration-huntloop-pro.md` | Cutover done: the apex answers 200 over TLS and `www` redirects | **Archive** |
| `docs/product/discovery-network-*` (3), `personalization-plan.md` | Plans, mostly built | **Archive**; keep `marketplace-spec.md` and the demand test |
| `docs/competitive/harvey` | Competitor study in a public repository | **Move** to private storage |

### Audit history (`audit/`, 1.9 MB)

| Item | Decision |
|---|---|
| `README`, `BACKLOG`, `FINDINGS`, `ROADMAP` | **Keep.** Code comments cite finding IDs |
| `pass-20`, `pass-21`, `pass-22` | **Keep.** Current evidence |
| `pass-22/harness`, `report.mjs` | **Keep.** Reads as unused, but `brochure/shots.mjs` and pass 22 depend on it |
| `pass-14` to `pass-17`, `PASS-12/13`, `PLAN-11/12`, `VERIFICATION`, `UX-REVIEW`, `AGENT-REACH` | **Archive.** Superseded but a decision record |
| `full-system` (30 files, September) | **Archive**; six documentation references to update |
| `pass-16/_raw` (about 515 kB) | **Delete.** Raw reviewer output; the conclusions are in pass 16 |

Pass 22 finding V-03 (apex TLS failure) is now closed: today's check succeeded. Update it.

## 8. Assets and local files

| Item | Tracked | Decision |
|---|---|---|
| `HuntLoop_SVGs/` (2.1 MB) | Yes | **Delete.** `NOTICE` calls them retired with unrecorded ownership; remove that entry |
| `design/` Meridian files and `HANDOFF.md` | Yes | **Delete.** Built, then superseded. Two comments in `tokens.css` and two docs name them |
| `design/homepage-proposal/` (72 MB) | No | **Archive outside the repository.** The home page shipped from it. Do not commit: it is larger than the whole Git history (19 MB packed) |
| `Huntloop_Product_Overview.pdf` | No | **Delete.** First version, replaced by Light and Dark |
| Light and Dark PDFs (4.7 MB) | Yes | **Improve.** Reproducible with `brochure/build.mjs`; attach to releases instead |
| `brochure/render.mjs`, `inventory.md` | Yes | **Delete.** Its own README says they belong to the first version |
| `brochure/` remaining | Yes | **Keep** |
| `brochure/pages*`, `overview-*.html`, unneeded shots | No | **Delete** (ignored, regenerated) |
| `apps/web/.next` (3.0 GB) | No | **Delete.** Rebuilt automatically; stop dev servers first |
| `.brand-tmp` (empty), `test-results` | No | **Delete** |
| `scripts/` (9 files) | Yes | **Keep.** Check `dev-session.mjs` and `query.mjs` users understand they use the secret key |

## 9. Git

- **Branches:** every remote feature branch is merged; 26 pull requests merged, none open. Delete them (about 23 remote, 25 local) and turn on "delete branch on merge". Keep `main`.
- Compare the few local branches with no remote before deletion, though all are contained in `origin/main`.
- Local `main` is 18 commits behind: update it.
- No stashes, no extra worktrees. No real `.env` file was ever committed, and a pattern search of the current tree found no live secret.
- Deleting a file does not remove it from public history. R-1 is solved by making the repository private, not by deleting documents.

## 10. Recommended order

| Wave | Do | Risk |
|---|---|---|
| **0. Owner actions** | Decide public or private; protect `main`; set `HUNTLOOP_URL` to the apex; set `CRON_SECRET` on Vercel and GitHub; configure Sentry. **Before going private, move the tick to Inngest or Vercel Cron:** a five-minute schedule can use about 8,600 billed minutes a month on a private repository, more than typical free allowances | None to code |
| **1. Documents and assets** | Sections 7 and 8 deletions, with README, SETUP, NOTICE and link fixes in the same commit | Very low, trialled. Tag `pre-cleanup` first |
| **2. Dead code** | 4.1 and the CRM dependency; Stripe variables (not trialled) | Low, trialled |
| **3. Refactors** | NUL bytes, duplicates, `requirementFit`, the four wiring decisions, undeclared dependencies | Low to medium |
| **4. Documentation** | One status page, refreshed README, master guide and COMMAND header; archive folder | None |
| **5. Upgrades** | Supabase SSR, Anthropic SDK, others separately | Medium |
| **6. Database** | `COMBINED` file, then optional drops in a new migration | Medium; back up, test on staging |

Where this file says **Archive**, the simplest route is the `pre-cleanup` tag followed by deletion. Use a separate private repository only if you want to browse the files.

**Expected effect:** about 23,000 fewer tracked lines from Waves 1 and 2, several hundred kilobytes of stale guidance gone, about 3.1 GB freed locally, and one answer to "what is current".

## 11. Do not change

Row-level security and migrations; the service-role import check; the fact, inference and unknown separation; send safety (claims, suppression, kill switch); the Postgres queue and fair claiming; provider budgets and ledger; `scripts/audit.mjs`; the PGlite test suites; demo mode, which the browser suite depends on.

## 12. Limits

- Not inspected: signed-in production, Vercel and Supabase dashboards, production row counts, DNS beyond HTTP probes, full Git history for secrets.
- Documents were classified by header, date, references and targeted reading, not read line by line.
- "Unused" comes from a module graph (knip), a symbol search with comments removed, and manual checks. Dynamic use from outside the repository cannot be excluded.
- Some older documents hold reasoning not repeated elsewhere, hence Archive rather than Delete.
