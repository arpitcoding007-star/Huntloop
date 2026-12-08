# Huntloop: Master Project Report

> **What this is.** A single, self-contained description of Huntloop as it really is on 7 December 2026: what it is for, what is built, what actually runs in production, how every part connects, every route and what each click does, what is broken, what is planned, and what the founder still has to decide. It is written so that a reader with no prior knowledge of Huntloop (a person, or another AI such as ChatGPT) can understand, rebuild and improve the product from this document alone.
>
> It also fulfils the longer brief "Huntloop: complete project intelligence, current state and future roadmap audit". That brief named the file `HUNTLOOP_MASTER_PROJECT_INTELLIGENCE.md`; this is the same document under the name in the main request.
>
> **No code, data or configuration was changed to produce it.**

---

## Update · 8 December 2026

> This section was added on 8 December 2026. Where it and the sections below disagree on a figure, a status or the production state, this section is the current one; the rest of the report describes 7 December.

### What is true on 8 December 2026

Checked against the code on `main` and against `https://huntloop.pro/api/health` on 8 December 2026.

| Item | Value |
|---|---|
| Production | Release **0.14.0**, database complete through migration **0105** (all 105 migrations applied by the Migrate database workflow) |
| Production health | `ok:false`: no engine clock (`CRON_SECRET`), no AI, data, mailbox or email keys, credential encryption off. Nothing that depends on an outside service has run there |
| Size | 1,628 tracked files, 540 commits, 105 migrations, about 130 tables, 21 AI tasks, 47 job handlers |
| Tests (8 Dec) | Database 1,163 + pure 207, jobs 898 + 97, providers 169, web 739, live end-to-end 39; typecheck, lint and the site audit clean apart from the pending legal facts |

### What shipped from 3 to 8 December 2026 (releases 0.8 to 0.14)

Full detail is in [CHANGELOG.md](CHANGELOG.md) and at `/changelog`.

- **Data consent and contribution (0105, release 0.14.0).** Settings → *Your data & visibility*: fifteen separate permissions (eight about a person, seven about a company), each with an audience and fields, an append-only history and a download of your data. Addresses are classified (work, business, personal, company; phones likewise) and confirmed by sign-in or an emailed code; personal ones are never shared. Withdrawal takes effect at once because every read checks the live permission. Design and status: [docs/data-intelligence](docs/data-intelligence/HUNTLOOP_DATA_INTELLIGENCE_MASTER_PLAN.md).
- **Reveal work email.** The workspace's records, then a member who chose to share a confirmed address, then (queued) the company's own site, a licensed provider and verification. Each address shows its source. Provider data stays in the workspace that paid; every provider licence is marked unreviewed.
- **Find professionals** (Contacts), a **"Who can find you"** card on the second onboarding screen, a note on the import screen that imports stay private, **replies confirm an address**, and a **weekly re-read** of a company's own site when the company asks for it.
- **The Knowledge Network (0101–0104).** A shared, locked-down record of public company facts read only from a company's own site, with change detection; a company can remove itself at `/remove` with a DNS or file proof (release 0.13.0). Off in production until `HUNTLOOP_KN_INGEST=on`.
- **Contacts.** A page for each person; hand-picked saved lists of people (0.13.0); contacts search finds full names.
- **Professional profile (0102).** Any job title; department and seniority read from it; drafts take the sender's seniority into account.
- **AI.** Standing instructions for the assistant (0087); several tasks no longer call a model; cheaper routes and the Batch API path (off until switched on); a monthly AI spend ceiling in money (0098); spend shown per feature; page reading eligible for zero data retention.
- **Web reading.** Firecrawl for pages built in the browser (0097), one Exa plain-language search per discovery run, careers pages as sources, research reading the site first. Each needs its key and cap.
- **Engine and integrity.** Every company gets the duplicate check (0099); hot opportunities cool off when their trigger ages; a reply from anyone at a company stops every sequence into it; unreviewed drafts with banned phrases or over 250 words are held; HubSpot read-back of won and lost deals.
- **Look.** Dark smoked-glass dock, rail and header in both themes; a new button system; one set of corner radii; one thin edge per card; no divider lines in lists.
- **Quality.** Every workspace screen smoke- and accessibility-tested in both themes; every exported server action must reach a membership check; production checked after every deploy and hourly.

### Still waiting on the owner

The engine clock and keys; the fifteen legal facts and counsel review; each provider's contract (recorded in `packages/providers/src/licence.ts`); F-5 and `HUNTLOOP_REVEAL_PUBLIC_SITE`; a text-message provider for phone confirmation; legal review of the permission wording; `organizations.is_discoverable` defaulting to true; and whether the repository stays public. The full list is [docs/status/owner-actions.md](docs/status/owner-actions.md).

---

## 0. Audit metadata, method and confidence

| Item | Value |
|---|---|
| Audit date | 7 December 2026 |
| Repository | `W:\work-backup\Huntloop` (GitHub, **public**), branch `main` |
| Local HEAD | Was `7718073` (Firecrawl `web.render`, migration 0097) when the audit started. By the time it finished, a concurrent session had added `a65eae9` (careers-page source suggestions; research can read the site first, behind a flag), `02ea8c8` (test fix) and `51f3ac5` (`web.search` capability with an **Exa** adapter: one plain-language search per new discovery run, a plan `search` allowance seeded in 0097). **Four commits ahead of `origin/main`, none pushed.** Uncommitted and in progress at the end: `0098_ai_spend_ceiling.sql` (a money-based AI spend ceiling, i.e. AI-105) with edits to `schema.ts`, `doctor.ts` and `verify-migrations.ts`. Sections below written before these commits say "not built" for `web.search` and careers suggestions. Read this row as the correction: both are **built in code, unpushed, off until keys and migration 0097 are applied** |
| `origin/main` / production | `e41b368` "feat(db): enforce the per-company contact cap…" (migration 0096), version **0.8.0** |
| Working tree | **Not clean.** Uncommitted edits in `CHANGELOG.md`, `packages/ai/src/{client,index,task}.ts`, `packages/ai/src/tasks/research-company.ts`, `packages/ai/scripts/verify-tasks.ts`, `packages/jobs/scripts/verify-jobs/company-research.ts`, `packages/jobs/src/handlers/fetch-company-signals.ts`. They add careers-page source suggestions and let research reuse pages Huntloop already read (`fetchMaxUses`, `suppliedPages`). Another session appears to be editing these files right now. This report describes them as **in progress, uncommitted** |
| Production probe | `GET https://huntloop.pro/api/health` on 7 Dec 2026, read-only (result in §10.1) |
| CI / workflow probe | `gh run list`, read-only (result in §10.1) |
| Size of the codebase | 1,527 tracked files, 458 commits (10 Aug → 7 Dec 2026), 97 migration files, 21 AI tasks, 40 job handlers, about 75 workspace pages plus public, auth and onboarding pages, 18 HTTP route handlers, 39 server-action files |

### 0.1 How this was done

1. **Discover.** Listed the whole tree, every package, migration, AI task, job handler, provider adapter, route, page and server-action file.
2. **Inspect.** Read the code that decides behaviour: the route registry, the proxy, the job registry and runner, AI model routing, the Firecrawl adapter and render path, the onboarding actions, the first-run engine stages, and the request path's engine helpers.
3. **Cross-reference.** Read the project's own documentation and compared it with the code: the README, `HUNTLOOP_MASTER_SYSTEM_GUIDE.md`, `COMMAND.md` (the 246 KB screen-by-screen interaction map), `docs/**`, audit passes 15–24, `audit/BACKLOG.md`, `strategy/**`, `design/redesign/**`, the CHANGELOG and the Git log.
4. **Verify.** Extracted, by script, every page's server actions, links, RPCs, table writes and job names (`apps/web/app/**`). Probed production health and CI history. Spot-checked documentation claims against code; where they disagree, the code wins and the disagreement is listed in §9.5.
5. **Identify gaps, re-inspect, consolidate.** Every claim below carries one of the confidence marks that follow.

### 0.2 Confidence marks used throughout

| Mark | Meaning |
|---|---|
| **✅ Verified** | Checked directly in this audit, against code, the production health endpoint or CI history |
| **📄 Documented** | Taken from the project's own docs or audits, consistent with the code wherever it was spot-checked, but not every detail was re-checked line by line |
| **❓ Unverified** | Could not be checked here (needs a dashboard, a live key, a signed-in session or a real vendor). Never assumed true |

### 0.3 Sources that were not available

- **Vercel, Supabase, GitHub settings dashboards**: environment variables per environment, Supabase Auth settings, pg_cron contents, Vercel deployment checks. ❓
- **Live third-party behaviour**: no AI, data, mailbox, CRM or rendering key is configured anywhere, so no real model or vendor call has ever been observed. ❓
- **Signed-in production use**: by rule, production was not signed into.
- **Past chat sessions**: not read in full. Only the assistant's saved memory notes were used (owner decisions dated 29 Nov–7 Dec 2026: work directly on `main`; projects as a layer; home page v2 and the tour hero; the pixel companion to be rebuilt; Firecrawl phases built; design taste). Anything those sessions decided that is not in Git or memory is **not** in this report.
- **PDFs** (`Huntloop_Product_Encyclopedia*.pdf`, `Huntloop_Product_Overview*.pdf`, `strategy/*.pdf`): generated from Markdown sources in the repo, which were read instead. The PDFs themselves were not opened.
- **`Huntloop-Documents/`**: a folder of exported product, strategy and design documents. Indexed but not read file by file. Its sources are the docs listed above.

---

## 1. Executive summary

**Huntloop is a multi-tenant B2B sales-intelligence product.** It finds companies that match a seller's ideal-customer profile (ICP), researches them with Claude, scores each one on eight named dimensions with a reason and a "why now", ranks who to contact, drafts outreach that a person approves, sends it from the seller's own Gmail or Outlook, reads the replies, and proposes and tests changes to its own scoring from the outcomes. Every claim it shows is labelled **fact** (with a source), **inference** (a model concluded it) or **unknown**.

**Built vs running.**

- **In code:** the whole loop is built, unusually thoroughly. There are 97 migrations with row-level security (RLS) on every tenant table, a Postgres job queue, 40 job handlers, 21 AI tasks, and a learning loop with held-back experiments and automatic revert. A second product, **Exchange** (a buyer-side intent marketplace), is also built.
- **Tests:** passing against stand-ins. Pass 24 recorded 643 web tests, 932 migration checks and 484 browser tests, and CI is green on `e41b368`.
- **In production (`huntloop.pro`):** almost none of it runs. ✅ The health endpoint reports `ok:false`. The engine heartbeat is `never`. There is no cron secret and no Inngest, so nothing drives the queue, and every scheduled "Engine tick" run fails. No AI, data, mailbox, email or monitoring integration is configured, and credential encryption is off.
- **What a production user can do today:** sign up, finish onboarding (the first run degrades to "skipped" stages without keys), create a workspace, import a CSV, and look at screens that stay empty until the engine runs.
- **Without a database:** the app serves a clearly labelled demo. That demo is what CI and the browser tests exercise.

**What blocks production is almost entirely owner-only.** Set `CRON_SECRET` and the tick target URL, choose an engine driver, add the Anthropic, Apollo, Hunter, ZeroBounce, Resend and OAuth keys plus `MAILBOX_ENCRYPTION_KEY`, configure Sentry and PostHog, supply the 15 legal facts, and decide billing. Code-side, the critical items from the latest audit (pass 24) were fixed on 7 Dec 2026: the AI schema sanitiser, request deadlines, the reply-only classifier, fact-checking against the pages actually read, the trigger-age rule, the contact cap, project privacy, CI gating migrations, and the local-to-production guard. **None of these fixes has been tested against a real model or vendor.**

**Newest work:**

- **Polite web reading:** robots.txt, per-host pacing, Markdown, PDFs, whole-site reads and a 7-day site cache. Live from v0.8.0.
- **Firecrawl rendering for JavaScript pages:** behind a `web.render` capability and migration 0097. Committed locally, not pushed, off until a key is set.

**Biggest open decisions:**

- Billing (none exists; Stripe variables are declared but unused).
- Which engine driver to use (Inngest, or Vercel Pro cron).
- Legal posture: lawful basis in each market, DPAs, Exchange as data controller.
- Whether and when to switch Exchange on.
- Autonomy-level semantics.
- Whether the repository stays public.

---

## 2. Product identity and vision

### 2.1 The problem ✅📄

Finding companies that match a filter is a commodity (Apollo, ZoomInfo and many others sell lists). What is unsolved is **which of those companies is worth a message today, and what to say in it**. The usual result: sequences sent to plausible companies at arbitrary times, "personalised" with a merge field, with poor reply rates (`docs/product/what-it-is.md`).

### 2.2 What Huntloop does ✅📄

It treats an opportunity as **a claim that has to be evidenced**:

1. Learns the seller's **product** and **ICP** from their website and their edits.
2. **Discovers** companies through a provider search built from the ICP (Apollo), monitored **sources** (feeds, sites, job boards) and CSV import.
3. **Enriches** them, recording every field with its provenance.
4. Watches for **triggers**: hiring, funding, launches, page changes, what a source said.
5. **Qualifies** each company against the ICP with a model: eight named score dimensions, a priority (`HOT` / `WARM` / `WATCH` / `IGNORE`) with a mandatory reason, and a "why now" that cites evidence.
6. **Ranks buyers** inside the company by fit, not by seniority alone.
7. **Drafts and sends** outreach through the user's own mailbox, at a chosen autonomy level. By default a person approves every message. It then reads the replies.
8. **Learns** from outcomes: it proposes changes a human approves, tests each against a held-back group, keeps it only if the data agrees, and remembers what failed.

The unit of the product is the **opportunity**, unique on `(company, icp)`. There is deliberately **no `leads` table**.

```mermaid
flowchart LR
  S[Signal<br/>something happened] --> C[Context<br/>who the company is]
  C --> I[Intent<br/>is this worth doing]
  I --> O[Opportunity<br/>company × ICP, scored, evidenced]
  O --> E[Engage<br/>right buyer, right message]
  E --> L[Learn<br/>what actually worked]
  L -.feeds back.-> I
```

### 2.3 Positioning and differentiation ✅📄

| Most tools | Huntloop |
|---|---|
| A list of companies matching filters | An opportunity with evidence and a reason to act now |
| One opaque score | Eight named dimensions, each shown. Unmeasured dimensions are `NULL` ("Unknown"), never 0, and there is no invented weighting formula |
| Confident answers everywhere | "Unknown" is a first-class answer. Fact, inference and unknown are colour- and label-coded everywhere |
| Merge-field personalisation | A message written from the specific trigger and evidence, with every personalised claim citing evidence |
| Automation you trust or don't | A six-rung autonomy ladder per campaign (0 draft-only to 5 autonomous). Approval before send is the default |
| Enrichment costs discovered on the invoice | Cache → budget → circuit breaker → append-only ledger before any vendor call. Every AI call is recorded with its cost *before* it is made |
| Shared sending infrastructure | Bring your own mailbox. No warm-up networks, no rotation (deliberate) |

**What it is not:** not a CRM (it pushes to HubSpot), not a sending service, not a data vendor (providers are pluggable), not a lead database.

Public positioning on the home page (✅ `app/(marketing)`): "A list has names. You need reasons." There are use-case pages for founder-led sales, outbound teams, agencies and consultants, and account-based selling, plus comparison pages against list tools, AI SDRs, hiring an SDR, and doing it manually.

### 2.4 Target users ✅

Onboarding asks for a role (stored on `profiles`), and `lib/data/personalization.ts` reorders the Command Center by it. Personalisation **reorders, never removes**.

| Role | Leads with |
|---|---|
| `founder` | Why now |
| `gtm_generalist` (founder-led sales) | Why now (also the fallback) |
| `sales` (AE) | Priority counts |
| `sdr` | Sending capacity |
| `revops` | Learning loop |
| `marketing` | Why now / signals |
| `agency` | Priority counts (runs the motion for clients; Projects support this) |

Two entry motions:

- **Discover:** ICP → provider search. Needs a data key.
- **Qualify:** bring your own list via CSV or sources. Needs only an Anthropic key.

Explicitly **not** for, today: enterprise buyers who need SSO/SCIM, teams that want shared sending infrastructure, anyone who needs a CRM other than HubSpot, and EU-only prospecting without a legal review.

### 2.5 B2B and B2C ✅📄

- **B2B (seller side): the core product.**
- **Personal workspaces.** A person with no company ("I'm exploring on my own") gets a personal workspace (`workspace_kind = 'personal'`). It can research single companies and import lists, and can later become a company workspace.
- **Exchange (buyer side), built but switched off** (`HUNTLOOP_EXCHANGE`, migrations 0059–0069, 0074):
  - A buyer, either a company or a personal workspace (decision EX-6), states a need in a conversational intake: "a CRM for a 6-person startup, under ₹5k a month, deciding this quarter".
  - The need is matched to supplier offerings on named dimensions.
  - Suppliers see demand at the buyer's chosen visibility level (0 counted only → 3 open to intros, with k-anonymity ≥ 10), may request introductions, and accepted intros become `origin = exchange` opportunities.
  - A **firewall** guarantees that declared buyer data never goes through enrichment or cold outreach.
  - Scope: the spec targets software and business services bought by SMEs. The owner later decided every category and region from the start (23 Nov 2026), but every category ships with matching off.
  - This is Huntloop's only consumer-adjacent surface. There is no consumer (B2C) product beyond it.
- **"Universal discovery network"** (`docs/product/discovery-network-*.md`, 23 Nov 2026): a research brief and a 97-item build plan to grow Huntloop into a two-way discovery network for businesses and individuals. Exchange is the first realisation. The plan's later phases (breadth, beyond the first vertical) are **planned, not built**.

### 2.6 Business model ✅

- **Plans** live in the `plans` table, seeded by migration 0007, and the pricing data is read from those same rows:

  | Plan | Price | Opportunities | AI runs | Emails | Enrichments | Seats |
  |---|---|---|---|---|---|---|
  | Free | $0 | 50 | 100 | 0 | 25 | 2 |
  | Growth | $99/mo | 1,000 | 3,000 | 5,000 | 1,000 | 10 |
  | Scale | $299/mo | 10,000 | 20,000 | 50,000 | 10,000 | 50 |

  A later migration (0097, unpushed) adds a `render` allowance for rendered pages.
- **Enforcement:** `check_quota_internal` guards opportunities, AI runs, emails, enrichments and seats (`docs/product/plans-and-quotas.md` banner; 📄).
- **There is no payment path at all.** `STRIPE_*` variables are declared and read by zero lines of code, and the `subscriptions` table is unused. Billing is **open decision #1**.
- **Planned revenue lines (not built):** Exchange monetisation (`marketplace-spec.md` §12, e.g. paid introductions or supplier plans; DN-38 is "mechanism only, numbers await DN-07"), and per-seat and usage tiers.
- **Unit economics (estimated, pass 24 `07_COSTS.md`):** about **$25 per run** that discovers, researches and qualifies 25 companies and drafts first messages to 50 contacts (range $10–90). About 80% of that is model tokens, mostly Opus research and qualification. Because the AI ceiling counts *runs*, not *money* (AI-105, open), a Growth workspace could spend about $900 of model cost on a $99 plan.

### 2.7 Long-term vision 📄

1. The seller loop running for real, with measured results and a learning loop that proves its own changes.
2. Projects as a layer inside a workspace (decided 4 Dec 2026), so agencies and multi-product teams share mailboxes, suppressions and team while separating context.
3. A workspace co-pilot ("Ask Huntloop") that moves from answering questions to proposing and, in phases, taking actions under approval (`assistant_runs`, 0084; owner decision O-6).
4. Exchange, then a two-way discovery network, where declared demand becomes the strongest "why now" signal a seller can receive.

---

## 3. Current implementation status matrix

Statuses follow the brief's classification. "Working in code" means built and tested against stand-ins. Production status is listed separately because **in production the engine has never run**.

### 3.1 Fully implemented and verified working in production ✅

Only things that do not need the engine or a vendor key:

| Capability | Evidence |
|---|---|
| Public website (`/`, `/for/*`, `/compare/*`, `/changelog`, `/llms.txt`, `/robots.txt`, `/sitemap.xml`) | Production serves v0.8.0. Home tour hero live since 6 Dec 2026 |
| Database schema through 0096, RLS on tenant tables, migration ledger | `/api/health` `schema:"complete"`, `requiredMigration:"0096"` |
| Health endpoint | `/api/health` answers, correctly reporting `ok:false` |
| Release workflow and CI-gated migration workflow | `gh run list`: Release and Migrate run after a green CI (PROD-001 fixed) |
| Sign-up / sign-in by magic link, sessions, `/orgs`, workspace creation, onboarding screens, CSV import, manual records (companies, sources, competitors, memory, scoring rules), team invitations (links), privacy exports and erasure | Code paths need only Supabase. **Not exercised by this audit in production** (no sign-in by rule), so strictly ❓ for production, ✅ in code |

### 3.2 Implemented but not verified (working in code, never run against the real service)

| Capability | Where | Blocked by |
|---|---|---|
| Discovery via Apollo search, scheduled hunts | `handlers/schedule-discovery.ts`, `discover-companies.ts`, `providers/adapters/apollo.ts` | Apollo key, engine driver |
| Source scans (RSS, sites, ATS job boards) with robots.txt, pacing, Markdown, PDFs, page-change evidence | `handlers/scan-source.ts`, `jobs/src/web/*`, `page-change.ts`, `ats.ts` | Engine driver |
| Company profiling (own fetcher; homepage, pricing and contact pages; 7-day cache) | `handlers/profile-company.ts`, `web/site.ts`, `site-cache.ts`, migration 0095 | Engine driver |
| AI research, qualification, why-now, personalisation, signal extraction, reply classification, ICP drafting, source recommendation, rules drafting, performance analysis, workspace assistant, opportunity agent, competitor research and summary, demand clustering, preference inference, Exchange intake, matching explanations, supply-page reading | `packages/ai/src/tasks/*` (21) | `ANTHROPIC_API_KEY`. Pass 24 judged the first real call likely to fail on schema keywords (AI-101); fixed in code on 7 Dec, still unproven against the real API |
| Contact discovery (Apollo people), email finding (Hunter), verification (ZeroBounce), ranking | `rank-contacts.ts`, `enrich-person.ts`, adapters | Keys. The Apollo people endpoint has never been confirmed (PROV-103) |
| Approval-gated sending through Gmail/Outlook: at-most-once, warm-up, daily caps, business hours, suppression, unsubscribe, per-company cap | `send-message.ts`, `schedule-sends.ts`, `mailbox/*`, 0017, 0048, 0096 | OAuth clients, `MAILBOX_ENCRYPTION_KEY`, engine |
| Reply sync and classification (rule-first opt-out and bounce, then Haiku), replies only | `sync-mailbox.ts`, `classify-reply.ts` | Same |
| HubSpot push (private-app token) | `packages/crm/src/hubspot.ts`, `sync-hubspot.ts` | A real portal, engine |
| Learning loop (analysis → findings → approved changes → held-back experiments → daily verdicts → auto-revert → guardrails → drift check) | `analyze-performance.ts`, `experiments.ts`, `score-drift.ts`, 0081, 0082 | Engine, AI key, live outcomes. Validated in simulation only |
| Product emails: invitations, digests, assignment, usage, Exchange notifications | `packages/jobs/src/email/*`, `send-notifications.ts`, `send-digests.ts` | `RESEND_API_KEY`, `EMAIL_FROM` |
| Anonymous company read at `/discover` | `app/(marketing)/discover`, `jobs/src/public-research.ts` | `ANTHROPIC_API_KEY` + `PUBLIC_RESEARCH_ENABLED` + daily limit |
| Firecrawl rendering of JavaScript pages | `providers/adapters/firecrawl.ts`, `jobs/src/web/render.ts`, 0097 | Not pushed; `FIRECRAWL_API_KEY` |
| Error monitoring and engine-stopped alert (Sentry), server-side analytics (PostHog) | `lib/engine-monitor.ts`, `lib/analytics.ts`, Sentry configs | DSN and key |
| Two-step sign-in (TOTP), aal2 enforced in RLS | `lib/two-step.ts`, 0077, 0088 | Works in code; production use not observed |
| Workspace purge after deletion | `enforce-retention.ts` | `WORKSPACE_PURGE_DAYS` unset, so deleted workspaces are never removed |

### 3.3 Partially implemented

| Capability | What exists | What is missing | Evidence |
|---|---|---|---|
| Score explainability | Dimensions + explanation on `ScorePill` | Model label, scored-at date; "What they do" and the trigger chip lack kind and source (TRUST-001/002/003) | pass-24 findings, not in CHANGELOG fixes |
| Score and priority ageing | Freshness bands for display; Stale view (60/90 days) | No scheduled rescore when a trigger ages out (FLOW-002 in pass 24) | ✅ no code reference |
| Duplicate detection | `resolve_entity` after Apollo discovery | Not run after scans, imports, Analyze, competitor prospecting or Exchange (FLOW-003) | pass 24 |
| AI spend ceiling | Run-count quotas, atomic reserve for providers | Ceiling in money; billed failures counted; atomic AI check (AI-105) | ✅ no code reference |
| Provider ceilings | Per-org credit budget, cache, breaker, ledger | Money-denominated limits. The Free plan's 25-credit ceiling cannot complete one run (PROV-102) | pass 24 |
| HubSpot | Push contacts, companies and deals | Idempotent deal create, pipeline and stage on create, scope check, **scheduled read-back** (CRM-101–106) | ✅ `schedule_syncs` schedules mailboxes only |
| Projects | Table, members-only RLS on parents and children (0090–0094), switcher, export | Only about five loaders filter by project. Reports ignore the switcher. Project export allows a lower role than workspace export (SEC-003) | pass 24, master-loop report |
| AI memory controls | `ai_memory_settings` (0089), modes | Policy fails open (SEC-005) | pass 24 |
| Saved lists | Shows `saved_views` filters | Hand-picked lists need 0086. The page comment says "not applied", but production is past 0096, so the page's live state is ❓ | `contacts/lists/page.tsx` |
| Assistant instructions and permissions | Pages explain the policy | Written instructions and adjustable permissions need 0087 (same caveat). The assistant takes no actions yet beyond proposing a next step or a preference | `assistant/preferences`, `assistant/settings` |
| Cross-device sign-in links | `confirmEmailLink` code done | Off until the owner changes three Supabase email templates; login CSRF needs a fix first (SEC-004) | pass 24 |
| Autonomy levels | Ladder 0–5 stored per campaign | Levels 0–1 and 3–5 behave alike today; 4–5 promise things that do not exist (ML-5, owner decision) | owner-actions |
| Exchange "off" switch | Screens and actions refuse when off | Tables and RPCs remain callable by members (SEC-006) | pass 24 |

### 3.4 Implemented but broken or disconnected

| Item | Status | Evidence |
|---|---|---|
| **Engine tick in production** | Broken: no `CRON_SECRET`; the GitHub variable `HUNTLOOP_URL` points at `www`, which answers 308; GitHub runs the 5-minute schedule only every 4–9 hours | ✅ `gh run list`: every "Engine tick" since 29 Nov failed (latest 7 Dec 04:10Z); `/api/health` heartbeat `never` |
| Inngest driver | Dead path (route and slice of the protocol built; not configured) | ✅ health `inngest:false` |
| Stray Vercel project `huntloop` | Fails on every commit; `huntloop-web` is the real one | 📄 pass 24 |
| Preview environment | Env pulled 18 Sep shows another domain and no DB | 📄 PROD-004 ❓ |
| `STRIPE_*` variables, `subscriptions` table | Declared, never read | 📄 |
| Role `defaultFilter` | Defined per role; COMMAND §14.2 says it is now used by the Opportunities list and Needs you | 📄 |

### 3.5 Currently under development (7 Dec 2026)

| Item | State |
|---|---|
| Firecrawl `web.render` (web-reading phases 4–6) | Committed locally (`7718073`), not pushed; migration 0097 waits for the owner's go-ahead |
| Careers-page source suggestions; research reusing pages Huntloop already read (cutting Claude `web_fetch` use) | Committed during the audit as `a65eae9` (behind a flag), unpushed |
| `web.search` via Exa (open-web company discovery, candidates only; each read on its own site before anything is claimed) | Committed during the audit as `51f3ac5`, unpushed; needs an Exa key and 0097 |
| AI spend ceiling in money (AI-105), migration 0098 | Uncommitted, in progress at the end of the audit |
| Pixel-art companion | Exists (`_companion/Companion.tsx`); the owner said on 6 Dec it will be recreated. Do not invest in the current one |

### 3.6 Planned but not implemented

| Item | Source |
|---|---|
| Billing (Stripe or removal) | Decision #1 |
| ~~`web.search` (Exa) for discovery from the open web~~ | Built during the audit (`51f3ac5`, unpushed). See §3.5 |
| Champion job-change tracking (ML-3) | owner-actions |
| Person detail page (UX-102); full-name contact search (UX-103) | pass 24 |
| Score ageing (FLOW-002); `resolve_entity` everywhere (FLOW-003) | pass 24 P2 |
| HubSpot read-back and source-of-truth table | Decisions #2, #3 |
| LinkedIn and call steps, subject-line variants | owner-actions §09 |
| Round-robin assignment | owner-actions §15 |
| SSO / SCIM | Deliberately deferred |
| Slack integration (channel model undecided) | owner-actions §16 |
| Third-party intent data, website-visitor identification | owner-actions §06 (needs vendor and GDPR review) |
| Assistant write tools in phases (`assistant_runs`, 0084) | design/redesign SPEC, O-6 |
| Exchange items: counsel review (DN-20 etc.), verified buyers (DN-88, EX-4), supplier invites, real Phase 0 transcripts, tuned `read_supply_page`, monetisation (DN-07) | `discovery-network-build-plan.md` progress log |
| A development database separate from production | PROD-010 (code guard done, owner must create the project) |
| Post-deploy production smoke, failed-tick alert | TEST-103/104 |

### 3.7 Discussed but not formally planned

- A universal, two-way discovery network for individuals and businesses beyond Exchange's first vertical (`discovery-network-exploration.md`).
- The Batches API for background research (50% cheaper) (pass 24 07_COSTS).
- Running research and qualification at `medium` effort (cost and latency).
- A separate buyer brand or domain (EX-1; `HUNTLOOP_BUYER_HOST` exists, `/find` is the buyer front door).
- Passkeys (waits on Supabase WebAuthn).
- Cloudflare Turnstile on sign-up (code supports `NEXT_PUBLIC_TURNSTILE_SITE_KEY`; owner to enable).

### 3.8 Deprecated or abandoned

| Item | Replaced by |
|---|---|
| `/welcome/start` "first job" fork (K1) | Two-screen onboarding (About you → Objectives); the route forwards old links |
| Particle hero, dial, lens pipeline and pixel-scene home heroes | Tour hero (6 Dec); rejected variants kept at `/dev/hero-engine` (dev only) |
| Home page v1 | v2 (5 Dec); v1 at commit `c612183` |
| Vercel cron in `vercel.json` | GitHub Actions tick (stopgap); Inngest or Vercel Pro recommended |
| Key-sniffing provider selection | Explicit variables per capability |
| `middleware.ts` | `proxy.ts` (Next 16) |
| `company_gaps` table, unused views, `provider_budget_for_org` | Dropped (0078–0080) |
| Six status documents | Single `docs/status/README.md` (26 Nov; old versions at tag `pre-cleanup`) |
| Firecrawl `/extract`, `/agent`, `/crawl`, JSON mode | Deliberately never used; plain scrape only |

### 3.9 Blocked by external dependencies or owner decisions

Engine driver and secrets · every vendor key · Sentry and PostHog · 15 legal facts plus a lawyer's review · DPAs with subprocessors · billing provider · Supabase email templates · Google sign-in in Supabase · `WORKSPACE_PURGE_DAYS` · branch protection with required checks · public vs private repository · Exchange decisions EX-1, EX-3, EX-4, EX-6–EX-10 with counsel · the Firecrawl DPA (Enterprise-only, US-only) and spend cap · autonomy semantics (ML-5) · table-column option (ML-37) · free-mail list migration (ML-43) · mailbox ownership on member removal.

---

## 4. Technical architecture

### 4.1 Technology stack ✅

| Layer | Choice |
|---|---|
| Language | TypeScript throughout (Node ≥ 22.12; CI and Vercel on Node 24) |
| Web app | Next.js 16 (App Router, React Server Components, Server Actions, Turbopack), `proxy.ts` (the Next 16 replacement for middleware) |
| UI | Own design system `packages/ui` (tokens, Button, Modal on native `<dialog>`, Menu, DataTable, ClaimBadge, ScorePill, Freshness…), Tailwind classes, Vitest |
| Database and auth | Supabase: Postgres with RLS, Supabase Auth (magic link, Google OAuth, TOTP), PostgREST via `@supabase/supabase-js` |
| Background work | A Postgres job queue (`job_executions`) drained by `/api/jobs/tick` (GitHub Actions schedule today) or `/api/inngest` (an Inngest-protocol slice, no SDK) |
| AI | Anthropic Claude 5.5 family (Opus, Sonnet, Haiku) via the Anthropic SDK, structured outputs, adaptive thinking with `effort`, server-side `web_fetch` restricted to the company's domains |
| Data vendors | Apollo (company search, enrichment, people, job postings and signals), Hunter (email finding), ZeroBounce (verification), Firecrawl (JavaScript page rendering, unpushed) |
| Mail | Gmail API and Microsoft Graph via OAuth (tokens AES-256-GCM encrypted); Resend for product email |
| CRM | HubSpot (private-app token) |
| Monitoring | Sentry (errors, engine-stopped alert), PostHog server-side events only (no browser SDK, by decision) |
| Hosting | Vercel project `huntloop-web` → `huntloop.pro`, region `syd1`; Supabase project host `hnoycsbdddpmsivtmrws` (region ❓) |
| Tests | Node test runner suites per package, PGlite (in-memory Postgres) for migrations, RLS and simulations, Playwright (demo build, a11y with axe, mobile audit, live suite), `scripts/audit.mjs` (≈40 mechanical site checks), a bundle budget (275 kB) |
| CI/CD | GitHub Actions: `ci.yml` (verify + e2e), `migrate.yml` (applies migrations after CI passes on the same commit), `release.yml` (version tags and changelog), `tick.yml` (engine tick) |

### 4.2 Monorepo ✅

```
apps/web            Next.js app: marketing, auth, onboarding, workspace (/[org]/**), API routes, lib/ (data loaders, rules, fixtures)
packages/db         migrations/0001–0097, typed clients (tenant vs admin), env, crypto, rules, needs-you, contact rules, testing harness (PGlite + PostgREST subset)
packages/ai         21 tasks, model routing (models.ts), client (client.ts), claims (assertValidClaim), untrusted-input fencing, intake logic, evals
packages/jobs       queue, runner, registry, 40 handlers, mailbox adapters, web reading (web/*), gate (send content checks), first-run stages, firewall
packages/providers  provider contract, registry, call path (breaker → cache → pause → reserve → call → ledger), adapters: apollo, hunter, zerobounce, firecrawl
packages/crm        HubSpot contract and client
packages/ui         design system
e2e, e2e-live       Playwright suites
scripts             audit.mjs, bundle budget, release, live-check, dev-demo, changelog data
docs, audit, design, strategy (untracked), encyclopedia, brochure
```

Hard rules enforced mechanically:

- `packages/ai` never imports a database client.
- Nothing under `apps/` imports the service-role client except an allow-list (`SEC-ADMIN`, `check-admin-imports.ts`).
- Every nav entry has a route and every route has a registry entry (`NAV-01`, `NAV-04`).
- Every demo screen says it is a demo (`FEAT-DEMO`).
- The Exchange firewall is checked (`FW-01`).

### 4.3 System architecture

```mermaid
flowchart LR
  U[Browser] --> P[proxy.ts<br/>CSP nonce, session refresh via getUser,<br/>aal2 gate, 404 for unknown/non-member]
  P --> W[apps/web<br/>RSC pages · Server Actions · /api routes]
  W --> UI[packages/ui]
  W -->|tenant client, RLS| DB[(Supabase Postgres<br/>~105 tables, RLS)]
  W -->|request-path AI: Analyze, onboarding,<br/>assistant, agent, rules drafting| AI[packages/ai]
  W -->|first-run stages only| JOBS
  GH[GitHub Actions tick.yml<br/>every 5 min, really every 4–9 h] -->|POST Bearer CRON_SECRET| T[/api/jobs/tick/]
  IN[Inngest] -.->|HMAC, not configured| I2[/api/inngest/]
  T --> JOBS[packages/jobs<br/>sweep + claim + 40 handlers]
  I2 -.-> JOBS
  JOBS -->|service role, OrgScope| DB
  JOBS --> AI
  JOBS --> PRV[packages/providers<br/>Apollo · Hunter · ZeroBounce · Firecrawl]
  JOBS --> CRM[packages/crm<br/>HubSpot]
  JOBS --> MB[Gmail / Outlook APIs]
  JOBS --> RS[Resend]
  AI --> ANT[Anthropic API]
  W --> SEN[Sentry]
  W --> PH[PostHog server-side]
```

**Key architectural decision: the request path never writes `job_executions`.** Server Actions ask for work by writing columns that the sweepers read, using the tenant client under RLS. Examples: `sources.next_scan_at`, `companies.research_requested_at`, `enrich_requested_at`, `crm_sync_requested_at`, `request_score_recompute` (RPC), `learning_runs` (status `requested`), and the competitor research-request columns (0039). On the next tick, a sweeper turns them into jobs. This keeps the service-role key off public POST endpoints and gives `job_executions` a single writer (`apps/web/lib/data/engine.ts` header). **The consequence: with no engine driver, every "do this now" button only records a request.** The UI says so (`engineReadiness`): Scan now and Run an analysis are disabled with a reason.

The one exception is onboarding's **Building** screen. It calls `stageDiscover/Enrich/Score/Contacts/Explain` from `@huntloop/jobs` directly, one stage per request (Vercel's function deadline), so the first run works without the tick, provided the keys exist (`welcome/building/actions.ts`). If the tab is closed mid-run, the daily discovery query picks up later.

### 4.4 Data model ✅

97 migration files (0001–0097), 111 `create table` statements (a few later dropped). Tables grouped by domain:

| Domain | Tables |
|---|---|
| Identity and tenancy | `organizations`, `memberships`, `profiles`, `invitations`, `join_requests`, `projects`, `project_members`, `plans`, `subscriptions` (unused), `usage_counters`, `rate_limits`, `platform_pauses` (kill switch), `audit_logs` |
| Targeting | `products`, `icps`, `icp_versions`, `personas`, `scoring_rules`, `discovery_queries`, `discovery_runs`, `discovery_results`, `sources`, `source_documents`, `source_events`, `site_reads` (0095) |
| Accounts and evidence | `companies`, `company_domains`, `company_merges`, `merge_candidates`, `company_triggers`, `company_problems`, `company_competitor_signals`, `people`, `contact_points`, `enrichment_records`, `external_ids`, `evidence`, `evidence_citations`, `public_research`, `public_research_attempts` |
| Opportunities and scoring | `opportunities`, `opportunity_scores` (append-only: `model_score`, `score`, `rule_trace`, eight dimensions), `score_recompute_requests`, `score_health`, `human_overrides`, `contact_fit_scores`, `ai_decisions` |
| Outreach | `campaigns`, `sequences`, `sequence_steps`, `enrollments`, `mailboxes`, `contact_send_lanes`, `contact_frequency`, `threads`, `messages`, `message_events`, `message_unsubscribe_tokens`, `suppressions` |
| Activity and CRM | `activities` (ledger, 0037), `outcomes`, `hubspot_connections`, `attention_snoozes`, `saved_views`, `lists`, `list_members` (0086) |
| Learning and memory | `learning_runs`, `learning_findings`, `learning_experiments`, `experiment_exposures`, `memories`, `memory_evidence`, `ai_memory_settings`, `preference_signals`, `preference_state`, `user_questions`, `assistant_instructions` (0087), `assistant_runs` (0084), `conversations`, `conversation_messages` |
| Competitors and demand | `competitors`, `competitor_profiles`, `competitor_evidence`, `demand_signals`, `demand_themes`, `demand_state` |
| Providers and AI accounting | `provider_accounts`, `provider_breakers`, `provider_cache`, `provider_calls` (ledger), `ai_runs` (written before every model call) |
| Engine | `job_executions`, `events` |
| Notifications | `notifications` (0073), `notification_preferences` |
| Exchange | `exchange_categories`, `exchange_needs`, `exchange_intake_sessions`, `exchange_provider_profiles`, `exchange_offerings`, `exchange_offering_evidence`, `exchange_matches`, `exchange_intros`, `exchange_messages`, `exchange_outcomes`, `exchange_notifications`, `exchange_reveal_log`, `exchange_reports`, `exchange_suspensions`, `exchange_policy` |

```mermaid
erDiagram
  organizations ||--o{ memberships : has
  organizations ||--o{ projects : has
  organizations ||--o{ products : sells
  products ||--o{ icps : "targeted by"
  icps ||--o{ discovery_queries : drives
  icps ||--o{ personas : has
  organizations ||--o{ sources : watches
  sources ||--o{ source_documents : yields
  companies ||--o{ company_triggers : has
  companies ||--o{ people : employs
  people ||--o{ contact_points : "reached at"
  companies ||--o{ evidence : about
  companies ||--o{ opportunities : is
  icps ||--o{ opportunities : is
  opportunities ||--o{ opportunity_scores : "scored, append-only"
  opportunities ||--o{ activities : ledger
  opportunities ||--o{ outcomes : ends
  campaigns ||--o{ sequences : has
  sequences ||--o{ sequence_steps : has
  opportunities ||--o{ enrollments : "enrolled in"
  enrollments ||--o{ messages : produces
  threads ||--o{ messages : contains
  mailboxes ||--o{ messages : sends
  exchange_needs ||--o{ exchange_matches : matched
  exchange_offerings ||--o{ exchange_matches : matched
  exchange_matches ||--o{ exchange_intros : "may become"
  exchange_intros ||--o| opportunities : "creates, origin=exchange"
```

**Load-bearing invariants in the schema:**

- `evidence.claim_kind` is an enum (`fact` / `inference` / `unknown`), and a `fact` needs a source.
- Score dimensions are nullable on purpose: unknown is not 0.
- There is no weights column.
- `opportunity_scores` is append-only.
- `origin = 'exchange'` is permanent on people, opportunities and companies. Triggers refuse enrichment, enrollment and provider contact points for such rows.
- Suppressions survive erasure as hashes.
- Send at-most-once uses a compare-and-swap on `send_attempted_at` and the idempotency key `send:<messageId>`.
- Members-only projects hide child rows via restrictive policies (0094).
- aal2 is enforced inside `user_org_ids()` and `has_org_role()` (0077, 0088).

### 4.5 Authentication and authorisation ✅📄

- **Sign-in:** a magic link (email OTP) is the default. Google OAuth appears when `NEXT_PUBLIC_AUTH_GOOGLE=true`. There are no passwords.
- **Second step:** TOTP is optional per person. When enrolled, the proxy sends an aal1 session to `/login/verify`, and RLS refuses tenant rows below aal2.
- **Proxy (`apps/web/proxy.ts`):** refreshes the session with `getUser()`; 404 for `/kitchen-sink` and `/dev/*` in production; 503 when the production database is not ready; anonymous access to a protected route → 307 to `/login?next=` (or `/signup?next=` for invites); unknown paths → 404, never a login wall. `?next=` is validated by `safeNextPath`. Protected shapes: `/orgs`, `/welcome`, `/invite`, `/api`, and `/{org}/{section}` for 25 sections (`lib/protected-routes.ts`).
- **Workspace gate:** `app/(app)/[org]/layout.tsx` returns `notFound()` for non-members (404, not 403, so workspace slugs don't leak).
- **Roles:** owner › admin › member › viewer. `mutate(org, name, fn, { minRole })` wraps most Server Actions with plain-language refusals. UI gating (`canWrite`, `canSpend`, `canAdmin`, `canOwn`) is a convenience. **RLS is the boundary.**
- **Engine endpoints:**
  - `/api/jobs/tick` requires `Bearer CRON_SECRET`: 503 when the secret is unset, 404 when it is wrong, constant-time compare.
  - `/api/inngest` is HMAC-signed.
- **Token endpoints:** unsubscribe and notification-unsubscribe links carry their own authority (random UUID or HMAC). POST acts; GET only confirms.
- **Local-to-production guard (PROD-010, 7 Dec):** engine routes refuse to run, and health and `db:doctor` warn, when a local process points at the production database, unless `HUNTLOOP_I_KNOW_THIS_IS_PRODUCTION=1`.

### 4.6 AI subsystem ✅

`packages/ai/src`:

- `client.ts`: the single place a model is called; structured output with a schema sanitiser, a `web_fetch` tool capped at 5 uses × 20k tokens and allowed only on the company's domains, a deadline, no SDK retries.
- `task.ts`: `runTask` writes `ai_runs` **before** the call, parses and validates, records cost and latency, and records billed failures.
- `claims.ts`: `assertValidClaim` enforces fact / inference / unknown.
- `untrusted.ts`: `wrapUntrusted` fences web text and email text with a random delimiter, against prompt injection.
- `models.ts`: routing and prices.

Prices used: Opus $4/$20, Sonnet $2/$10, Haiku $0.10/$0.50 per million tokens.

| Task | Model / effort | Used by |
|---|---|---|
| `research_company` | Opus / high, web fetch | onboarding, Analyze, `/discover`, product drafting, `research_company` job |
| `recommend_sources` | Opus / medium | onboarding Sources, Sources "Suggest" |
| `extract_signals` | Haiku / medium | `scan_source` (excerpt must appear in the document) |
| `qualify_opportunity` | Opus / high, web fetch | `score_opportunity`, Analyze |
| `explain_why_now` | Opus / medium | Analyze "Check timing", opportunity why-now, first-run Explain |
| `personalize_message` | Opus / medium | `advance_enrollments` (refuses `origin=exchange`) |
| `classify_reply` | Haiku / low | `sync_mailbox` (rule-first for opt-out and bounce; replies only since 7 Dec) |
| `sales_agent` | Opus / medium | Opportunity AgentPanel "Ask about {company}" |
| `draft_scoring_rules` | Opus / high | onboarding rules stage, Scoring "Draft from my ICP" |
| `analyze_performance` | Opus / high | `analyze_performance` job → learning findings |
| `research_competitor` | Opus / high | `research_competitor` job |
| `draft_icp` | Opus / high | onboarding ICP step |
| `explain_performance` | Sonnet / medium | Performance "Summarise this period" (numbers must be in cited facts) |
| `summarize_competitor` | Sonnet / medium | Competitor detail battlecard |
| `workspace_assistant` | Sonnet / medium | Ask Huntloop |
| `cluster_demand` | Sonnet / medium | `cluster_demand` job |
| `infer_preferences` | Sonnet / medium | `learn_preferences` job |
| `intake_classify` | Haiku / low | Exchange new request |
| `intake_turn` | Sonnet / low | Exchange questionnaire turns (code decides when to stop, 8-turn cap) |
| `explain_match` | Sonnet / medium | `match_needs` (top 20 candidates) |
| `read_supply_page` | Sonnet / medium | Exchange supplier "Read the page" (each value dropped unless its quote is on the page) |

**With no `ANTHROPIC_API_KEY`**, every task returns a labelled **worked example** (never saved as live; the live flag is HMAC-sealed) or refuses. Memory and preferences reach prompts as style or reference material, never as citable facts (workspace memories stay citable records).

### 4.7 Background processing ✅

**Driver.** `tick()` claims due jobs with `for update skip locked` and per-org fair lanes (0056). `sweep()` must be called by every driver; it enqueues sweepers with time-bucketed idempotency keys. Stalled jobs are re-queued after about 10 minutes. Delivery is at-least-once: every handler tolerates running twice. A kill switch (`platform_pauses`, 0053) stops work by org, job or provider.

**Sweepers, every tick** (cross-tenant, service role): `schedule_scans`, `schedule_syncs`, `schedule_sends`, `advance_enrollments`, `schedule_discovery`, `schedule_recomputes`, `schedule_signal_fetches`, `schedule_followups`, `send_notifications`, `create_intro_opportunities`, `send_exchange_notifications`.

**Hourly:** `schedule_learning` (an org is due when its last analysis was more than 6 days ago), `send_digests`, `schedule_demand`, `schedule_preferences`, `schedule_matching`.

**Daily:** `enforce_retention`, `evaluate_experiments`, `check_score_drift`. (✅ `packages/jobs/src/runner.ts`, `SWEEPERS`, `HOURLY`, `DAILY`.)

**Job graph** (producer → job). ✅ Derived by searching every handler for the job names it enqueues.

| Job | Enqueued by | Does | Writes / calls |
|---|---|---|---|
| `schedule_discovery` | sweep | due `discovery_queries` (backlog cap respected) | → `discover_companies` |
| `discover_companies` | schedule_discovery, first run | Apollo company search (≤5 pages × 25) | `companies`, `discovery_results`; → `resolve_entity`, `profile_company`, `research_company` |
| `resolve_entity` | discover_companies only (FLOW-003) | duplicate detection and merge candidates | `merge_candidates`, `company_merges` |
| `profile_company` | discover_companies | reads homepage, pricing and contact pages with the own fetcher (robots, pacing, 7-day `site_reads`) | `companies`, `evidence` |
| `schedule_scans` → `scan_source` | sweep / `sources.next_scan_at` | read feed, site, ATS or PDF; render JS shells via Firecrawl (unpushed); page-change fingerprints | `source_documents`, `evidence`, `company_triggers`; `extract_signals` inline; → `resolve_competitor_mentions`, `score_opportunity` |
| `schedule_followups` | sweep | per-company next steps: research, enrich, contacts, CRM push, competitor research and prospecting (request columns honoured; at most 5 hand-added companies per tick, once a day) | → `research_company`, `enrich_company`, `rank_contacts`, `sync_hubspot`, `research_competitor`, `prospect_competitor_customers` |
| `research_company` | followups, discovery, prospecting, first run | `research_company` AI (Opus + fetch) | `evidence`, `company_problems`; → `score_opportunity`, `resolve_competitor_mentions` |
| `enrich_company` | followups, first run | Apollo enrich | `companies`, `enrichment_records` |
| `schedule_signal_fetches` → `fetch_company_signals` | sweep (48 h staleness, `MAX_PER_TICK`) | Apollo job postings and signals (uncommitted edits add careers-page source suggestions) | `company_triggers`, `evidence`, suggested `sources` |
| `score_opportunity` | research, scans, competitor mentions, recompute, first run | rules + `qualify_opportunity` AI; opportunities quota; only hot or warm → `qualified`; model priority kept (0096); at most one re-qualification a day per company | `opportunities`, `opportunity_scores` |
| `schedule_recomputes` → `recompute_scores` | sweep / `request_score_recompute` | re-applies rules to stored verdicts **without a model call** | `opportunity_scores` |
| `rank_contacts` → `enrich_person` | followups, first run | Apollo people search, fit ranking (`ENRICH_TOP=2`), Hunter find, ZeroBounce verify; never guesses an address | `people`, `contact_points`, `contact_fit_scores` |
| `advance_enrollments` | sweep | moves enrollments to their next step; drafts with `personalize_message` (≤12 evidence items); applies redraft notes | `messages` (unapproved drafts) |
| `schedule_sends` → `send_message` | sweep / approved messages | gate checks, `can_contact` (suppression, cadence, per-company cap), warm-up, daily cap, business hours, at-most-once CAS, unsubscribe header | Gmail/Outlook API; `messages`, `message_events`, `activities` |
| `schedule_syncs` → `sync_mailbox`, `check_mailbox_domain` | sweep | reads mailboxes, threads replies, classifies replies to Huntloop threads only; MX/SPF/DKIM/DMARC daily | `threads`, `messages`, `suppressions`, `outcomes`, `demand_signals` |
| `sync_hubspot` | followups (`crm_sync_requested_at`) | push contacts, companies, deals; stage read as evidence | HubSpot; `external_ids` |
| `resolve_competitor_mentions` | research, scans | links mentions to competitors | `company_competitor_signals`; → `score_opportunity` |
| `research_competitor`, `prospect_competitor_customers` | followups | battlecard research; find the competitor's customers as prospects | `competitor_profiles`, `competitor_evidence`; → `research_company` |
| `schedule_learning` → `analyze_performance` | hourly / "Run an analysis" | findings from outcomes, overrides, ratings, competitors, demand | `learning_runs`, `learning_findings` |
| `evaluate_experiments`, `check_score_drift` | daily | verdicts, guardrails, auto-revert; ranking-quality drift | `learning_experiments`, `score_health`, `notifications` |
| `schedule_preferences` → `learn_preferences` | hourly | infer personal preferences from signals (at most every 6 h per person) | `memories`, `preference_state` |
| `schedule_demand` → `cluster_demand` | hourly / "Group new statements" | propose demand themes | `demand_themes` |
| `send_notifications`, `send_digests` | sweep / hourly | product emails (Resend) | `notifications` |
| `schedule_matching` → `match_needs` | hourly | Exchange matching with recall + `explain_match` | `exchange_matches` |
| `create_intro_opportunities`, `send_exchange_notifications` | sweep | accepted intro → opportunity; Exchange alerts and digests | `opportunities`, `exchange_notifications` |
| `enforce_retention` | daily | contact retention, workspace purge (needs `WORKSPACE_PURGE_DAYS`), Exchange prune and expiry | many |
| `purge_contact_data` | **no producer in app or handler code** (only test scripts enqueue it) | erasure as a retryable job | ✅ Privacy → Erase calls the `erase_contact_for_org` RPC directly, so this handler is effectively orphaned. It may be meant as an operator path (❓) |

### 4.8 Caching ✅📄

- `provider_cache`: per-capability TTL and org-scoped. A cache hit costs no credits. Failures are never cached. Rendered pages are cached 24 h.
- `site_reads`: a 7-day cache of a company's site pages (0095).
- `public_research`: cached anonymous readings, swept daily by pg_cron.
- Request-level caching for Needs you (shared between the badge and the dashboard).
- Anthropic prompt caching, with Sonnet cache-read prices corrected (AI-112).
- `explain_match` answers cached per candidate with a key of what was read.

### 4.9 Infrastructure and deployment ✅

- **Pushing to `main`** → CI (`verify`: typecheck, lint, all tests, `audit:site`, build, bundle budget; plus Playwright e2e) → on success, `migrate.yml` applies new migration files with a ledger (one transaction per file) and `release.yml` tags. Vercel deploys `huntloop-web` on every push, **independently of CI** (PROD-001 is fixed for migrations; whether Vercel waits for checks is ❓). Branch protection exists but requires no status checks (📄 pass 24).
- **Owner rule:** a commit that adds a migration is pushed only when the owner says so, because a push applies it to production. This is why `7718073` (0097) sits unpushed.
- **Regions:** Vercel `syd1` (`apps/web/vercel.json`); Supabase region ❓. `vercel.json` has no `crons` block.

### 4.10 Security and privacy ✅📄

- **Tenancy:** RLS on every tenant table, isolation tests running as a non-superuser role, the service-role allow-list, 404 for non-members.
- **Secrets:** OAuth tokens AES-256-GCM encrypted; connection refused without the key. A Git history scan found no leaked secrets (pass 24).
- **Prompt injection:** untrusted text fenced; `web_fetch` is the only model tool, limited to the company's own domains; a fact must cite a page actually read, and qualification quotes must appear on that page (AI-104, fixed 7 Dec).
- **Outreach compliance:** approval by default; signed one-click unsubscribe (RFC 8058); postal address required before sending; suppression on bounce, complaint and opt-out; erasure keeps hashed suppression; the per-company cap (0096); sending pauses above 5% bounces in 14 days.
- **Headers:** CSP with a per-request nonce, report-only until `CSP_ENFORCE=true`.
- **Open security items** (pass 24, not addressed since):
  - SEC-003: project export allows a lower role than workspace export.
  - SEC-004: login CSRF once cross-device links are switched on.
  - SEC-005: memory policy fails open.
  - SEC-006: with Exchange off, its tables and RPCs stay callable.
  - DB-002: the PGlite harness makes REVOKE a no-op, so permission regressions are invisible to tests.
  - A public repository holding internal audits and plans.
- **Legal:** ten legal pages built and gated until `apps/web/lib/legal.ts` `IDENTITY` and `DECISIONS` hold 15 owner facts; plus a compliance register, a ROPA, an LIA, incident response and data-request runbooks under `docs/legal/`.

### 4.11 Performance and scalability 📄

Estimates from pass 24 (production has no data to measure):

- Every workspace page pays +0.25–0.6 s for the Needs-you gather behind the sidebar badge (PERF-101).
- The opportunity detail page takes 0.6–1.2 s and the list 0.5–1.5 s at 500 rows.
- The inbox ships every message body (PERF-105).
- The bundle is 228.6 of 275 kB.

The queue scales by adding tick concurrency (claims are lock-safe). The real limit today is the driver: a GitHub schedule runs every few hours, and Vercel Hobby allows only a daily cron. The Exchange load test covered 5,000 needs × 5,000 offerings on PGlite.

### 4.12 Testing and observability ✅📄

- Per pass 24: 643 web unit tests, package suites (AI tasks against stand-ins, jobs against a simulated backend, 932 migration and RLS checks on PGlite, providers), 79 site checks, 484 Playwright tests on a demo build (desktop, mobile, axe a11y), and an Exchange security catalogue test. CI is green on `e41b368` (✅).
- **Gaps:** no production smoke test after deploy, no failed-tick alert, nothing tested against real vendors, harness REVOKE blind spots, missing tests for 0089–0091, signed-in flows covered only by the live suite against an isolated PGlite backend.
- **Observability in production: none configured** (no Sentry, no PostHog). `/ops` (Engine) shows dead jobs, job backlog, provider health and a provider scorecard. `/analytics` shows AI spend, including "stranded" runs.

### 4.13 Environment variables (names only) ✅

| Group | Variables |
|---|---|
| Required for the app | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (legacy alias `…ANON_KEY`), `SUPABASE_SECRET_KEY` (alias `SUPABASE_SERVICE_ROLE_KEY`), `NEXT_PUBLIC_SITE_URL` |
| Engine | `CRON_SECRET`; or `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` (+ `INNGEST_BASE_URL`, `INNGEST_API_BASE_URL`, `INNGEST_ENV`); GitHub-side `HUNTLOOP_URL`, `ENGINE_DRIVER` |
| Migrations | `DATABASE_URL` (GitHub secret), `MIGRATIONS_BASELINE` |
| AI | `ANTHROPIC_API_KEY`, `HUNTLOOP_AI_TIMEOUT_MS` |
| Data and web | `APOLLO_API_KEY`, `ENRICHMENT_API_KEY` (Hunter), `EMAIL_VERIFICATION_API_KEY` (ZeroBounce), `FIRECRAWL_API_KEY` (unpushed work) |
| Mail | `MAILBOX_ENCRYPTION_KEY`, `GOOGLE_CLIENT_ID/SECRET`, `MICROSOFT_CLIENT_ID/SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO`, `EXCHANGE_EMAIL_FROM` |
| Features | `HUNTLOOP_EXCHANGE`, `HUNTLOOP_BUYER_HOST`, `PUBLIC_RESEARCH_ENABLED`, `PUBLIC_RESEARCH_DAILY_LIMIT`, `PUBLIC_RESEARCH_SALT`, `WORKSPACE_PURGE_DAYS`, `CSP_ENFORCE`, `NEXT_PUBLIC_AUTH_GOOGLE`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` |
| Monitoring | `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG/PROJECT/AUTH_TOKEN`, `NEXT_PUBLIC_POSTHOG_KEY/HOST` |
| Links | `NEXT_PUBLIC_FEEDBACK_URL`, `NEXT_PUBLIC_HELP_URL`, `NEXT_PUBLIC_SUPPORT_URL` |
| Safety | `HUNTLOOP_I_KNOW_THIS_IS_PRODUCTION` (override for the local-to-production guard), `NEXT_PUBLIC_HUNTLOOP_DEV_BYPASS` (development only) |
| Declared, unused | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` |

---

## 5. The Huntloop engine, end to end

How data moves from a user's first input to a sent message and back into learning.

```mermaid
flowchart TD
  A1[Onboarding: website → research_company] --> A2[draft_icp → ICP]
  A2 --> A3[recommend_sources → sources]
  A4[CSV import] --> CO
  A5[Analyze a URL] --> OP
  A6[Exchange accepted intro] --> OP
  A2 --> DQ[discovery_queries]
  DQ --> DC[discover_companies · Apollo] --> CO[(companies)]
  A3 --> SC[scan_source · robots · pace · md · pdf · render] --> TR[(company_triggers · evidence)]
  CO --> PF[profile_company] --> TR
  CO --> RC[research_company · Opus+fetch] --> TR
  CO --> EC[enrich_company · Apollo] --> CO
  CO --> SG[fetch_company_signals · Apollo jobs] --> TR
  TR --> SO[score_opportunity · rules + qualify AI] --> OP[(opportunities + scores)]
  OP --> RK[rank_contacts → enrich_person · Apollo · Hunter · ZeroBounce] --> PE[(people · contact_points)]
  OP --> NY[Needs you + nextAction · pure ranking]
  NY --> EN[enroll in campaign]
  EN --> AE[advance_enrollments · personalize_message] --> DR[draft]
  DR -->|person approves| SS[schedule_sends → send_message · can_contact · cap · warm-up]
  SS --> MBX[Gmail / Outlook]
  MBX --> SY[sync_mailbox → classify_reply] --> TH[(threads · outcomes · suppressions · demand_signals)]
  TH --> NY
  TH --> LA[analyze_performance] --> LF[findings]
  LF -->|person accepts| EX[experiments with holdout · daily verdict · auto-revert]
  EX --> SO
  OP --> HS[sync_hubspot]
```

| Stage | How it works (code) | State |
|---|---|---|
| **Discovery and search** | The ICP becomes an Apollo query (`ensureDiscoveryQuery`, "From your customer profile"). Daily by default, paused when open opportunities reach the backlog cap (default 250). Sources: feeds, sites, ATS boards, PDFs, social, funding, regulatory, custom. `/discover` for anonymous visitors | Code ✅, never run live |
| **Company research** | Own fetcher reads the homepage, pricing and contact pages (robots.txt, 1 req/s per host, Markdown, 7-day cache); `research_company` (Opus, fetch ≤5 pages) produces cited facts, inferences and unknowns | Code ✅; uncommitted work passes already-read pages to research |
| **Lead generation** | No "leads": opportunities = company × ICP. Created by scoring, Analyze "Save", imports (then engine), Exchange intros | ✅ |
| **Contact discovery and enrichment** | Apollo people search → fit ranking (persona title patterns, seniority, `contact_fit_scores.reason`) → top 2 per company → Hunter email find → ZeroBounce verify. No guessed addresses. Suppressed addresses are never shown as `mailto:` | Code ✅; Apollo people endpoint unconfirmed |
| **Demand and supply intelligence** | Seller side: *prospect demand*, i.e. objections and requests from replies, lost reasons and feedback notes, clustered into themes (`cluster_demand`); "Shipped" re-surfaces the deals that asked. Market side: Exchange needs vs offerings, market demand by category and region (k ≥ 10) | Code ✅; Exchange off |
| **Intent detection** | Triggers (hiring, funding, launches, page changes, source mentions, competitor signals) with dates; `Freshness` bands 7/30/90; trigger-age rule (90 days) in `nextAction`; Exchange intent band (specificity, budget, timeline). No third-party intent data | Partial (no score ageing) |
| **Matchmaking** | Exchange `match_needs`: recall by full-text search over the category, then named dimensions (category, geography, budget in one currency, quantity vs MOQ, availability ≤30 days, trust, requirement coverage via `explain_match`); score null when fewer than two dimensions are measured | Code ✅, off |
| **Scoring and ranking** | Eight dimensions from `qualify_opportunity`; rules may adjust (±40), veto or floor, but never touch dimensions; everything recorded in `rule_trace`; human overrides survive rescore. Needs-you ranking = kind weight × priority weight × stage weight + age | ✅ |
| **Opportunity discovery** | As above, plus competitor-customer prospecting and look-alike previews from example domains | ✅ code |
| **Recommendation systems** | `nextAction` (pure; shows its inputs); source recommendations; scoring-rule suggestions from corrections (≥3 same-direction overrides in one industry); ICP suggestions from decisions; learning findings | ✅ code |
| **Outreach and communication** | Campaigns → sequences → steps (email / wait / condition); autonomy 0–5; drafts in the Inbox approval queue with pre-approval checks (`checkContent`, banned phrases); redraft with a note; send from your own mailbox | ✅ code, never sent live |
| **CRM** | Built-in pipeline (11 statuses, board and table, deal values, last touch, next step), activity ledger, outreach log; HubSpot push only | ✅ / partial |
| **Continuous monitoring** | Sources scanned on intervals (15 min–weekly); signals every 48 h; page-change fingerprints; mailbox and domain health daily; score drift weekly | Code ✅; needs the engine |
| **Notifications** | In-app feed (`notifications` 0073 + Exchange 0064) with bell, categories, mute, archive; emails (digest, assignment, usage 80/100%, join approved, Exchange alerts) via Resend | Code ✅; email needs keys |
| **Analytics** | Performance (funnel, cohort reply rates with Wilson intervals, segments, dimension bands, loss reasons, pipeline value, pace, cost), share report, AI spend, provider scorecard, activation card | ✅ code; empty without data |
| **AI agents and automation** | Opportunity agent (`sales_agent`), workspace assistant (answers only; proposes a next step or a preference), learning loop, preference learning from edits, just-in-time questions | ✅ code |
| **Background processing** | §4.7 | Broken in production (no driver) |

---

## 6. Firecrawl, web reading and external intelligence

### 6.1 Web reading today ✅

Decision (`docs/decisions/web-reading.md`, proposed and built 7 Dec 2026): **keep the own fetcher, add politeness and breadth, and use Firecrawl only for JavaScript-shell pages.** Rejected: a self-hosted headless browser, and sending every page through Firecrawl.

| Phase | What | State |
|---|---|---|
| 1 Polite crawler | robots.txt before every read (sources, pasted links, company sites), per-host pacing ≥1 s, site-requested crawl delay | ✅ live (v0.8.0) |
| 2 Better text + PDFs | HTML → Markdown; PDFs up to 10 MB through the bounded reader Memory uses | ✅ live |
| 3 Whole-site read | homepage + pricing + contact/demo pages, facts cite their page; `site_reads` 7-day cache (0095) | ✅ live |
| 4 Firecrawl for JS pages | `web.render` capability; adapter pins `proxy:"basic"` and **discards** any page fetched through an anti-blocking proxy; 1 credit per page; 24 h `provider_cache`; `maxAge` 0 for page-change scans; plan `render` allowance (0097); used by `scan_source`, `research_company`, pasted links | Built, **committed locally, not pushed**; off until `FIRECRAWL_API_KEY` |
| 5 Show it | Sources show "needs a browser", with a per-source render switch (`setSourceRenderingAction`); `/ops` "Web reading" panel (pages needing a browser, pages closed by robots.txt) | Built (same commit) |
| 6 Legal and docs | subprocessor rows, legal copy | Built; the owner still has to decide the DPA |

Never used, on purpose: Firecrawl `/extract` (removed by the vendor 10 Dec 2026, per the adapter comment), `/agent`, `/crawl`, JSON mode. `readSite` and Claude do those jobs more cheaply. Research and qualification still read pages through **Claude `web_fetch`** as well. The uncommitted work starts passing Huntloop-read pages instead, lowering the fetch budget. A 20-company cost comparison is pending (memory note).

**Cost:** Firecrawl Standard is about $0.001 per page, negligible next to Opus input tokens. The real levers are model, effort, caching and reading each site once (pass 24 07_COSTS).

**Risks:** the vendor DPA is Enterprise-only and US-hosted (a GDPR transfer question); the no-bypass stance must be confirmed by the owner; credit spend needs a Firecrawl-side cap; rendering logged-in pages is refused by design.

### 6.2 Other third-party services ✅

| Service | Use | Auth | Production |
|---|---|---|---|
| Supabase | DB, Auth, PostgREST, pg_cron prune | keys | Configured |
| Anthropic | 21 tasks | API key | Not configured |
| Apollo | company search, enrich, people, job postings and signals | API key | Not configured |
| Hunter | email finding | API key | Not configured |
| ZeroBounce | email verification | API key | Not configured |
| Firecrawl | JS page rendering | API key | Not deployed |
| Google (Gmail) / Microsoft (Outlook) | mailbox OAuth, send, sync | OAuth clients | Not configured |
| HubSpot | CRM push | admin-pasted private-app token | Never connected |
| Resend | product email | API key | Not configured |
| Sentry / PostHog | errors / server-side events | DSN / key | Not configured |
| Inngest | alternative engine driver | signing key | Not configured |
| Cloudflare Turnstile | bot check on auth forms | site key | Off |
| GitHub Actions | CI, migrations, release, tick | secrets | Running (tick failing) |
| Vercel | hosting | — | Running |

### 6.3 Untapped capabilities and alternatives

- **`web.search`** (Exa) to discover companies from the open web, beyond Apollo's index. **Built during this audit** (`51f3ac5`, unpushed): one plain-language search per new discovery run, candidates only, never people search, counted against a plan `search` allowance.
- **Batches API** for background research and qualification (−50%).
- **Change monitoring on tracked companies' key pages** (pricing, careers, product). Page-change fingerprints exist for sources; extending them to every live opportunity would turn monitoring into a trigger feed.
- **Careers-page sources** (uncommitted work in progress) to read hiring signals without Apollo credits.
- **Alternatives** named in pass 24 `08_WEB_READING.md`: Spider and Jina (the adapter is generic over "URL → Markdown + status"), and other data vendors behind the provider seam. Each is a contract and a cost decision.

---

## 7. Every route and end-to-end flow

### 7.0 How to read this section

For each screen: **purpose · how you get there · every control → what happens** (next screen, Server Action (SA), RPC, table write, request column, or background job) · **errors and alternate paths** · **verification**.

- **Action names, table writes, RPCs and links were extracted from the code by script** (`apps/web/app/**`) and are ✅.
- Copy text, exact thresholds and visual behaviour come mostly from `COMMAND.md` (updated 6 Dec 2026) and are 📄. Where `COMMAND.md` disagrees with the code, the code is used and the disagreement is listed in §9.5.
- **Every write runs through RLS.** Most go through `mutate(org, …)`, which refuses with a plain sentence when there is no database ("nothing to save to"), the caller is not a member, the role is read-only, or the action needs admin or owner.
- **Engine-dependent results** ("queued for the next run") never happen in production today, because nothing drives the queue (§10).

**Demo mode.** With no Supabase configured, every workspace page renders fixtures under a "Demo data" banner. Writes answer "no database connected", and `/orgs` and the auth callback land on `/demo/dashboard`. This is what CI tests.

### 7.1 Route inventory ✅

| Group | Routes |
|---|---|
| Public marketing | `/`, `/for`, `/for/[useCase]` (founder-led-sales, outbound-teams, agencies, account-based), `/compare`, `/compare/[approach]` (list-tools, ai-sdr, hiring-an-sdr, doing-it-manually), `/discover?d=`, `/find` (Exchange buyer front door, only with Exchange on), `/changelog`, `/privacy`, `/terms`, `/acceptable-use`, `/legal`, `/legal/{ai,cookies,data-requests,dpa,security,subprocessors}`; machine: `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/humans.txt`, `/.well-known/security.txt`, `/opengraph-image`, `/apple-icon` |
| Auth | `/login`, `/login/verify`, `/login/confirm`, `/signup`, `GET /auth/callback`, `POST /auth/signout` |
| Onboarding | `/welcome`, `/welcome/objectives`, `/welcome/company`, `/welcome/goals`, `/welcome/icp`, `/welcome/sources`, `/welcome/building`, `/welcome/review`, `/welcome/start` (legacy redirect) |
| Account | `/orgs`, `/invite/[token]` |
| Workspace `/{org}/…` | `dashboard`, `updates`, `whats-new`; **Discover:** `opportunities`, `opportunities/[id]`, `companies`, `companies/[id]`, `analyze`, `imports`, `sources`; **Contacts:** `contacts`, `contacts/lists`; **Outreach:** `needs-you`, `outreach`, `outreach/log`, `inbox`; **Pipeline:** `pipeline`; **Learn:** `performance`, `performance/report`, `intelligence`, `competitors`, `competitors/[id]`, `learn`, `learn/experiments`, `demand`, `memory`, `memory/settings`, `assistant`, `assistant/{knowledge,context,preferences,settings}`, `settings/product`, `settings/icp`; **Exchange (flag):** `exchange`, `exchange/new`, `exchange/requests/[id]`, `exchange/requests/[id]/compare`, `exchange/intros`, `exchange/intros/[id]`, `exchange/supplier`, `exchange/market`, `exchange/privacy`, `exchange/updates` (→ 308), `exchange/notifications` (→ 308); **Settings:** `settings/overview`, `settings`, `settings/you`, `settings/projects`, `team`, `team/assignments`, `settings/usage`, `settings/activity`, `settings/mailboxes`, `settings/sending`, `settings/scoring`, `settings/integrations`, `settings/privacy`, `ops`, `analytics` |
| File exports | `GET /{org}/performance/export`, `GET /{org}/settings/activity/export`, `GET /{org}/settings/projects/[id]/export` |
| Token pages | `/unsubscribe/[token]`, `/api/unsubscribe/[token]`, `/api/notifications/unsubscribe`, `/api/notifications/exchange-unsubscribe` |
| Machine and API | `/api/health`, `/api/jobs/tick`, `/api/inngest`, `/api/csp-report`, `/api/mailboxes/[provider]/start`, `/api/mailboxes/[provider]/callback`, `/api/memory/extract` |
| Development only (404 in production) | `/kitchen-sink`, `/dev/onboarded`, `/dev/*` |

### 7.2 Request pipeline and global rules (every request) ✅📄

```mermaid
flowchart TD
  R[Request] --> H{Production and dev-only path?}
  H -- yes --> N404[404]
  H -- no --> E{Supabase configured?}
  E -- no --> D{Production and not / and not allow-listed?}
  D -- yes --> S503[503 temporarily unavailable]
  D -- no --> DEMO[pass through: demo mode]
  E -- yes --> SP{Schema probe}
  SP -- missing or partial in prod --> S503
  SP -- complete --> GU[getUser refreshes cookies]
  GU --> A{Signed out and path protected?}
  A -- yes --> L["307 /login?next= (invites: /signup?next=)"]
  A -- "signed out, unknown path" --> NF[404 page]
  A -- signed in --> M{Authenticator enrolled and session aal1?}
  M -- yes --> V["307 /login/verify?next="]
  M -- no --> OK[page, with CSP nonce]
```

- **Workspace pages** additionally check membership. A non-member gets a 404.
- **Workspace error boundary:** "This screen failed to load. Nothing was changed." with **Try again** (re-render) and **Go to the home page**, reported to Sentry when configured.
- **Loading:** skeleton (title + 6 rows).

### 7.3 Workspace shell (every `/{org}/*` page) ✅ (structure from `lib/navigation/registry.ts`)

**Rail sections and panel pages** (current code, which differs from `COMMAND.md` §1.1.3; see §9.5):

| Rail | Panel pages |
|---|---|
| **Home** | Command Center `/dashboard` (Updates and What's new are reached from the bell and More menu) |
| **Discover** | Opportunities · Companies · Research a company (`/analyze`) · Import a list (`/imports`) · Searches & sources (`/sources`) |
| **Contacts** | People (`/contacts`) · Saved lists (`/contacts/lists`) |
| **Outreach** | Needs you (count badge) · Drafts & campaigns (`/outreach`) · Inbox · Outreach log |
| **Pipeline** | Pipeline |
| **Learn** | Performance · Intelligence · Competitors · What we've learned · Experiments · Prospect demand · Memory · *AI Assistant group:* Conversations (`/assistant`) · Business knowledge (→ What you sell `/settings/product`, Who buys it `/settings/icp`) · AI context · Preferences & instructions · Assistant settings |
| **Exchange** (only with `HUNTLOOP_EXCHANGE=on`; absent otherwise) | My requests · New request · Introductions · Supplier profile · Market demand · Privacy |
| **Settings** (rail foot) | Overview · General · You · Projects · Team (→ Assignments) · Usage & activity (→ Activity log) · Mailboxes & domains · Sending rules · Scoring · Integrations · Data & privacy · Engine (`/ops`) · AI spend (`/analytics`) |

**Top bar controls** (📄 COMMAND §1.1.2, structure ✅):

| Control | Does |
|---|---|
| ☰ (below lg) | Opens the mobile drawer. Closes on scrim, Esc, a page change or a jump |
| **Workspace switcher** | Menu listing up to 7 workspaces (choosing one keeps the same page; on a record page, its list), plus **All workspaces** → `/orgs` |
| Location trail | Section › parent pages (links) › this page |
| **Search or jump to…** (⌘K / Ctrl K / `/`) | **Jump-to palette.** Scope chips All / Pages / Commands / Records. Prefixes: `>` commands, `#` companies and opportunities, `@` people. Groups: Continue (top 3 Needs-you items), Recent (`localStorage`), Create, Go to, page commands, and actions such as "Analyze {domain}" → `/analyze?url=` (never auto-runs), "Opportunities at {q}", and "Show hot/warm/watch". Records come from `searchRecordsAction`. A query of 3+ words or ending in "?" offers "Ask Huntloop" → `/assistant?c=new&q=` (filled in, not sent). A failed record search says pages still work |
| **Bell** | ≥ md: a popover with the newest 30, an Unread toggle, Mark all read, category chips, a Needs-you strip, and View all → `/updates`. < md: a link to `/updates`. Badge: unread *needs action* count, or a dot. Join requests and Exchange intro requests can be approved or declined inline |
| **Create (+)** / key `c` | Menu of the current section's verbs, then: Research a company, Add a company (`/companies?new=1`), Import a CSV, Add a source (`/sources?new=1`), Add a competitor (`/competitors?new=1`), New Exchange request (flag), Invite a teammate (`/team?invite=1`, admins), Ask Huntloop. Hidden for viewers and in demo |
| **More (⋯)** | Help & docs ↗, Keyboard shortcuts (`?`), turn single-key shortcuts on/off, Send feedback ↗, What's new → `/whats-new`, Huntloop home page |
| **Avatar** | Account menu: Profile & preferences → `/settings/you`; Notifications → `/settings/you#notifications`; Account & privacy → `/settings/privacy`; Workspace settings → `/settings`; Members (admins) → `/team`; Integrations; Activity log (admins); Theme System/Light/Dark (cookie `hl-theme`); **Sign out** → hidden POST form to `/auth/signout` → 303 `/login`. In demo: Sign in |

**Injected on every workspace page:**

- **DataSourceBanner:** demo, or "migrations not applied".
- **SetupCard** "Finish setting up your workspace", until onboarding is complete. It links to the missing pieces (`/welcome/company`, `/welcome/icp`, `/welcome/sources`) plus **Continue setup** → the stored step.
- **QuestionCard:** at most one just-in-time question per screen (dashboard, inbox, assistant, analyze); at most 3 handled per day. Saving calls `answerQuestionAction` → a stated personal preference. **Not now** snoozes for 7 days; **Don't ask again** dismisses (`declineQuestionAction`).
- **Pixel companion** (desktop, content column): a click opens help; it can be dragged, tucked away, or turned off in Settings → You. It is due to be recreated (owner, 6 Dec).

**Keyboard:** ⌘K palette · `?` shortcuts · `[` `]` previous / next record · `c` create · on Needs you: `j`/`k`/Enter/`s`.

**Shared controls:**

- **ConfirmButton:** two presses within 4 s, used for every destructive row action. Exceptions: Sources remove (one press + **Undo**), and Privacy erase/delete (type-to-confirm).
- **Modal:** native `<dialog>`; closes on Esc or backdrop.
- **Outcomes:** shown in an inline FormMessage (no toasts are used).

### 7.4 Public site ✅📄

**`/` Home** (`(marketing)/_home-v2/*`). Each section fits one screen with scroll snapping.

| Area | Controls → result |
|---|---|
| Sticky nav | Logo → `#top`; How it works / Why Huntloop / Who it's for / FAQ → in-page anchors (MobileNav below lg); theme toggle; **Sign in** → `/login`; **Create a workspace** → `/signup`. Signed-in visitors get one **Continue setup / Open workspace** button instead (`continueTarget`: `/welcome`, `/orgs`, the setup step, or `/{org}/dashboard`) |
| 1 Hero (tour) | **Create a workspace** → `/signup`; **See it work** → `#how`; tour tabs Needs you / Evidence / Outreach (jump to a scene); Pause/Play. The tour uses invented companies and ends on Approve, never on "Sent" |
| 2 Problem | **Find the reasons / Back to the list** toggles the sort animation |
| 3 How it works / 4 Why Huntloop | Seven-stage loop carousel and five differentiator demos; pause/play controls; pressing a name shows its demo |
| 5 Who it's for | Use-case tabs → link to `/for/<slug>` |
| 6 Comparison | Static table; links to `/compare/list-tools` and `/compare/ai-sdr` |
| 7 FAQ | Search over 43 Q&As, topic chips, `<details>` rows |
| 8 Closing | **Create a workspace**; Watch the loop again → `#how` |
| Footer | See what's new (version) → `/changelog`; product anchors; use-case and compare links; Contact (`mailto:`, only once the legal contact is set); Sign in, Create an account; Legal links **only when `legalIsComplete()`** (false today) |

The home page carries no pricing (owner decision, 30 Nov). In dev builds a "Dev: open onboarded workspace" link goes to `/dev/onboarded`.

**DomainInput** (closing CTA, `/for/*`, `/compare/*`, `/discover` error). "yourcompany.com" + **See what Huntloop finds** → `/discover?d=` when anonymous research is on; otherwise → `/signup?d=`. Today `PUBLIC_RESEARCH_ENABLED` is unset in production (❓, with no AI key it cannot run anyway). The home page decides with the real flag; the other three call sites default to true (📄).

**`/discover?d=` (anonymous company read)**, via SA `discoverAction`:

- **Signed in** → redirect to their destination. **No `d`** → `/`.
- **Outcomes:**
  - Invalid or free-mail domain → error page.
  - Research disabled → error page.
  - Cached reading → result ("Someone already looked this up").
  - Rate-limited or over budget → error. The `reserve_public_research` reservation allows 5 per source per hour and `PUBLIC_RESEARCH_DAILY_LIMIT` (default 200) per day; a reservation that cannot be made at all refuses rather than running unmetered.
  - No model → worked example.
  - Model refused or failed → error.
- **What is read:** only `https://{domain}/`.
- **Result page:** fact source links; **Continue with a free account** → `/signup?d={domain}`. **Error page:** **Create a free account**, or try another address.
- Readings are cached in `public_research` and **claimed at sign-up** by the same domain's workspace. The page is `noindex`.

**`/for/*`, `/compare/*`:** static pages with two DomainInputs and "Also for / Also compared to" links. Unknown slugs → 404.

**Legal pages:** marked "Draft, not in force" and `noindex` until the 15 facts in `lib/legal.ts` are supplied. Unlinked meanwhile. `/.well-known/security.txt` returns 404 until a contact email is set.

**`/find`** (Exchange buyer front door, only when the flag is on, optionally on `HUNTLOOP_BUYER_HOST`). A buyer types a need in the browser. Nothing leaves the browser until a workspace exists (DN-74). ❓ The live behaviour was not exercised in this audit.

**503 page** (production, database not ready) and **404 page:** single link → `/`.

### 7.5 Authentication ✅📄

| Screen / route | Controls → result | Errors and alternates |
|---|---|---|
| **`/login`** | Work email + **Email me a sign-in link** → SA `sendMagicLink` (`mode=login`, `shouldCreateUser:false`, redirect `/auth/callback?next=`) → "Check your email…" (the same wording whether or not the account exists) with **Resend** and **Use a different address**. **Create one** → `/signup`. Google button when enabled | Invalid email → inline; Supabase error → "That didn't work…"; rate limit (`request_rate_limit`); `?error=missing_code` / `invalid_link` explained; no Supabase → note + link to `/demo/dashboard` |
| **`/signup`** | The same form with `mode=signup`. `?d=` variant ("Keep going, we've already read {domain}") makes `next=/welcome?d=`; `?next=` (invites) wins. Agreement line only when the legal pages are complete | As `/login` |
| **`GET /auth/callback?code&next`** | `exchangeCodeForSession` → `next` if given, else `resolveDestination`: no memberships → `/welcome`; one → `/{slug}/dashboard`; several → `/orgs`; demo → `/demo/dashboard` | Missing code → `/login?error=missing_code`; bad link → `/login?error=invalid_link` |
| **`/login/confirm`** | Cross-device token-hash confirmation (SA `confirmEmailLink`). **Off** until the owner switches three Supabase email templates | SEC-004 login-CSRF must be fixed first (❓ live) |
| **`/login/verify?next=`** | Six-digit TOTP + **Continue** → SA `verifySecondStep` (`mfa.challengeAndVerify` against each factor) → aal2 → `next`. **Sign out** (POST) | Wrong code → "That code didn't match…"; 429 → "Too many codes…"; nothing to ask → `next` |
| **`POST /auth/signout`** | Supabase `signOut()` (local scope) → 303 `/login` | POST only (CSRF-safe) |

### 7.6 Onboarding, step by step ✅ (actions and links verified in code) 📄 (copy)

**Shape (current code):** two screens to the workspace, then company setup inside the workspace when it is needed. The server-side marker is `organizations.onboarding_step` ∈ you, company, goals, icp, sources, building, review, done (CHECK in 0024). Steps 3–7 require `?org=`; without it they redirect to `/welcome/company`.

```mermaid
flowchart LR
  SU[/signup or /login/] --> CB[/auth/callback/]
  CB -->|no workspace| Y[1 About you /welcome]
  Y -->|saveAboutYou: create workspace from domain or a personal one; site research runs after the response| O[2 Objectives /welcome/objectives]
  Y -->|"?job=buy (Exchange on)"| EXN["/{org}/exchange/new"]
  O -->|"saveObjectivesAction (or Skip)"| D["/{org}/dashboard"]
  D -.->|SetupCard / PersonalStartCard 'Find customers for me'| C[/welcome/company/]
  C -->|researchCompanyAction → saveCompanyAction| G[/welcome/goals/]
  C -.->|Ask to join an existing workspace| JR[join request → admins approve on /team]
  G -->|saveGoals| I[/welcome/icp/]
  I -->|saveIcp| S[/welcome/sources/]
  S -->|saveSources| B[/welcome/building/]
  B -->|runStageAction × 6, then advanceStep review| R[/welcome/review/]
  B -.->|nothing found: Adjust my profile| I
  B -.->|Import my own list| IMP["/{org}/imports"]
  R -->|finishOnboarding| D
```

**Shell (every step):** logo → `/`, theme toggle, progress dots (a link once reached; furthest step kept in `sessionStorage`), **← Back**, and **Finish later. Open workspace →** `/{org}/dashboard` once `?org=` exists. Each step's progress is saved, so leaving is safe.

#### 1 · About you `/welcome[?new][&d][&job=buy][&edit]`

- **Server branches:**
  - No session → `/login?next=/welcome`.
  - A role already set and no `?new` / `?org` / `?edit` → forwarded: buyer → `/{slug}/exchange/new`; finished → `/{slug}/dashboard`; unfinished → `/welcome/objectives?org=`.
  - Workspaces on the same email domain → a **Join an existing workspace** panel first.
- **Controls:**
  - Your name (prefilled).
  - Role cards (7 roles).
  - Company name + Website (prefilled from `?d` or the email domain; free-mail domains prefill nothing).
  - **No company yet, or I'm exploring on my own** (turns the fields off → personal workspace).
  - **Continue** → SA `saveAboutYou`:
    - Saves the profile.
    - Provisions the workspace through the `create_organization` RPC: from the website domain (slug from the domain), or "{First name}'s workspace" (personal).
    - The site research runs in `after()`, never on screen.
    - Sets the last-workspace cookie, then → `/welcome/objectives?org={slug}` (a buyer → `/{slug}/exchange/new`).
- **Errors:** "That doesn't look like a website address."; field errors; a general alert; "Saving…".

#### 2 · Objectives `/welcome/objectives?org=`

Objective cards, multi-select (buy and sell only with Exchange on). **Open my workspace** → SA `saveObjectivesAction` → `/{org}/dashboard`. **Skip for now** → the same action with nothing picked. No session → `/login`; no target workspace → `/welcome`.

#### 3 · Your company `/welcome/company[?org][&d]`

Phases: input → researching → review → saving.

**Input:**

- Agency toggle "A client / My own agency" (changes the copy).
- **JoinExisting** panel (from the `discoverable_workspaces` RPC) → **Ask to join** → SA `requestJoinAction` → "✓ Asked". Endpoint: a join request is visible to that workspace's admins on `/team` and in the bell.
- Website + **Research my company** → SA `researchCompanyAction`:
  - No `org` → `createWorkspace`.
  - The same domain read anonymously → reuse it (`claimResearch`).
  - Otherwise run `research_company` (Opus).
- Slug preview ("can't be changed later").

**Review:**

- Editable company name and findings. Editing a finding turns it into a user-asserted fact. Source links open in a new tab.
- **Start over.**
- A worked-example warning when there is no model.
- **Looks right: continue** → SA `saveCompanyAction` (live flag checked by HMAC seal; a personal workspace becomes a company one and is renamed) → `/welcome/goals?org=`.

**Errors:** rate-limited block; "That didn't work"; both return to input.

#### 4 · Goals `/welcome/goals?org=`

Five goal cards (Discover / Qualify / Enrich / Reach out / Learn), at most 2 (a third drops the oldest). Channel radios: work email / LinkedIn or by hand / export to CRM / not sure. **Continue** (needs ≥1 goal and a channel) → SA `saveGoals` → `/welcome/icp?org=`. Saved answers reload on return.

#### 5 · Ideal customer `/welcome/icp?org=`

- **On load:** SA `draftIcpAction` (Opus, from the stored research).
  - Loading: "Working out who you should be selling to…".
  - Error: **Try again**, or **Build it myself** (empty fields).
  - No stored research → an error that says so.
- **Chip fields:**
  - Segments or industries\*, Company size\* (options), Regions\* (options), Buying triggers\*, Job titles\*, Lookalike-but-wrong titles, Exclusions.
  - "Sharpen it further": technologies, business model, pain points, use cases, example companies, seniority, departments.
  - Example companies + **Preview what these add** → SA `previewLookAlikesAction` (reads ≤5 domains, saves nothing).
  - Each drafted value shows an *inference* badge and "Because your site says…".
- **Reach bar** (900 ms debounce) → SA `estimateReachAction`:
  - "About N companies match · per Apollo", or **"No company-search provider is connected"** (production today).
  - > 50,000 → "very broad"; < 50 → "small, precise market".
- **Continue to sources** (disabled until the required fields are filled; "Still needed…" links focus the missing field) → SA `saveIcp` → `/welcome/sources?org=`. A dev-only "Continue anyway (dev)" skips the client-side check.

#### 6 · Sources `/welcome/sources?org=`

- **On load:** SA `recommendSourcesAction` (Opus).
  - No ICP → an empty state with **Build my ideal customer** → step 5.
  - Error → **Try again** / **Carry on without sources**.
- **Ready:** recommended sources, each with kind, why, "Because you said", a link, and an **On ✓ / Add +** toggle. "Your own" URL + **Add**.
- **Start hunting** → SA `saveSources` → `/welcome/building?org=`.

#### 7 · Building `/welcome/building?org=`

- The client calls SA `runStageAction(org, stage)` once per stage, in order: **discover → enrich → score → contacts → explain → rules**.
  - Stages 1–5 call `@huntloop/jobs` `stage*` functions directly.
  - `rules` calls `draftRulesAction` (Opus).
- Each row shows waiting, running, done, skipped (e.g. no provider) or failed. A failed stage does not stop the next. Then SA `advanceStep(review)`.
- **Controls:** **Skip: I'll wait in the workspace** (`continueInBackgroundAction` marks the saved search as due) → review. **See what we found** → review. Auto-advance after 900 ms when anything was found. Nothing-found panel: **Adjust my profile** → step 5; **Import my own list** → `/{org}/imports`.
- **In production today** (no Apollo or Anthropic key), discover, enrich, contacts and rules are skipped or refused, so the review is empty. ❓ Not run live in this audit.

#### 8 · Review `/welcome/review?org=`

- Top 3 opportunities (priority, ScorePill, why now, why a fit, fact/inference counts), each with **See the working** → `/{org}/opportunities/{id}`.
- Empty state: "Nothing has cleared the bar yet", with **Review my profile** → `/{org}/settings/icp` and **Import my own list** → `/{org}/imports`.
- **Adjust the profile** / **Review sources** → `/settings/icp` / `/sources`.
- "We also drafted N rules" → **Read the proposed rules** → `/settings/scoring`.
- **Take me to my workspace** → SA `finishOnboarding` (`completed_at`, workspace cookie) → `/{org}/dashboard`. A failure is shown on screen, not lost.
- Secondary call to action by goal: **Connect a mailbox** → `/{org}/outreach` (reach_out); **Import my accounts** → `/imports` (qualify); else **Invite a teammate** → `/team`.

#### Other account screens

- **`/orgs`:** demo → `/demo/dashboard`; 0 workspaces → `/welcome`; 1 → its dashboard; ≥2 → cards with role, "Last used", "Setup unfinished", usage this month. Buttons: **Finish setup** → the stored step; **Open** → dashboard; **Create another workspace** → `/welcome?new=1`.
- **`/invite/[token]`:**
  - Anonymous → the proxy sends them to `/signup?next=/invite/{token}`.
  - Signed in → **Accept** → SA `acceptInvitationAction` (`accept_invitation` RPC; the email must match; expires after 14 days) → the workspace.
  - Wrong account → sign-out (POST) offered. Invalid or expired → message.

### 7.7 Workspace pages

Notation: **SA** = Server Action (✅ names verified). "→ request" = writes a request column that a sweeper turns into a job on the next tick (§4.3). Role gates: `canWrite` = member+, `canSpend` = member+ that may use AI, admin = admin/owner.

#### Home

**`/dashboard` Command Center.**

- **Purpose:** what changed, and what needs you. Section order and lead sentence follow the person's role and first goal: counts, whyNow, loop, capacity, signals.
- **Header:**
  - Refresh (`router.refresh()`).
  - **Sources** → `/sources`.
  - **Hunt now** (`canSpend`) → SA `huntNowAction` → `followActiveIcp(runNow)` marks the ICP's discovery query due ("New companies arrive on the engine's next run"). With no ICP: "Define a customer profile first". Rate-limited.
  - **Analyze a URL** → `/analyze`.
- **Alert chips:** "N new triggers in 24h" (static) · "N awaiting review" → `/opportunities` · "Analyze a company URL" → `/analyze`.
- **Cards:**
  - **PersonalStartCard** (personal workspace with no ICP): **Research a company** → `/analyze` · **Import a list** → `/imports` · **Find customers for me** → `/welcome/company?org=`.
  - **LearningNewsCard:** **Review or undo** → `/settings/you`; **Got it** → SA `acknowledgeLearningAction`.
  - **QuestionCard.**
- **Sections:**
  - Priority counts → `/opportunities?priority=…`.
  - Why now: company → opportunity; Evidence (n) disclosure.
  - Loop cards: Discovered → `/opportunities`, Researched → `/companies`, Contacted → `/outreach`, Replied → `/inbox`, Meetings / Won → `/pipeline`.
  - Capacity quota bars (only when mailboxes exist).
  - Signals breakdowns.
- **First action** when there is nothing to triage, by goal or role:
  - reach_out → Connect a mailbox (`/outreach`)
  - qualify → Import (`/imports`)
  - learn / RevOps → Scoring
  - agency → Set up another client (`/welcome?new=1`)
  - otherwise → Add a source (`/sources`)
- **Nudges** (at most one): LearningNudge → `/learn` (dismiss in `localStorage`); IcpQualityCard → **Sharpen my profile** → `/settings/icp`.
- **Needs-you rail** (top 5): see Needs you below. **Open the queue** → `/needs-you`.
- **Errors:** shell error boundary. An empty live workspace shows the first-action state.

**`/updates`.**

- Category chips (All, For you, Replies & messages, Opportunities & signals, Exchange, Team, System) and Everything / Unread / Archived (URL params). Grouped by day; similar rows collapse.
- Inline actions:
  - Join request → **Approve / Decline** (admins; `approveJoinAction` / `declineJoinAction`).
  - Exchange intro → **Accept / Decline** (`decideIntroAction`).
- Opening a row marks it read. ✓ marks read. Archive for 90 days. **Mark all read** → SAs `markNotificationsReadAction` (RPCs `notifications_mark_read`, `exchange_mark_notification(s)_read`), `archiveNotificationsAction` (`notifications_archive`).
- **Writers** (database triggers, 0073): join request, inbound reply, opportunity turned Hot, assignment, member joined, usage 80/100%, experiment verdict, score drift. Muted categories are not written (`notifications_set_muted`).

**`/whats-new`:** product changelog generated from `CHANGELOG.md` (read-only).

#### Discover

**`/opportunities` list.** `?priority=`, `?company=`, `?product=`, `?view` saved filters.

| Control | Result |
|---|---|
| Product select (≥2 products) · priority chips All/Hot/Warm/Watch/Ignore · search (Company/Domain/Industry) · **Stale (n)** toggle (found ≥60 days ago, never contacted, no trigger in 90 days) | Client-side filters; the URL is updated with `replaceState` |
| Row checkbox / select all → **Add to campaign** | Inline EnrollPanel: campaign select (campaigns without an email step are disabled) → **Add n** → SA `enrollOpportunitiesAction` → `enrollments.insert` (skips already-enrolled; refused for Exchange-origin companies). Errors: campaign gone / no email step / batch too large |
| **Archive** (ConfirmButton) | SA `archiveOpportunitiesAction` (≤200) → `opportunities.status = archived` **only before contact**, next step cleared; a message counts those left alone; paused discovery can resume |
| Sortable headers; company cell → `/opportunities/{id}`; "Also fits" chips → the sibling opportunity; badge hovers | — |
| Empty | Filtered: **Clear filters**. None at all: **Research a company** → `/analyze`, **Review sources** → `/sources` |

**`/opportunities/[id]` detail** (anchors `#decision-makers`, `#ask`; unknown id → 404).

| Control | Result |
|---|---|
| ← All opportunities; domain link ↗; priority, score and status badges (hover explanations); **How the score moved** (newest 8 scorings with dimension deltas) | — |
| **Next step bar**: sentence from `nextAction` + **Based on** inputs (trigger age shown; "recent" only within 90 days) | **Set next step** → SA `setNextStepAction` (text ≤280, due date) · **Done** / **Clear** → SA `clearNextStepAction` (Done also logs a note) · **Edit** |
| **Assign** | Owner select → SA `assignOpportunityAction` (emails the new owner when email is configured) |
| **Add to campaign** | SA `enrollOpportunitiesAction` (off for Exchange companies) |
| **Disagree** | Priority + reason → SA `overridePriorityAction` (RPC `record_override` → `human_overrides`; a learning signal) |
| **Not a fit** | Reason (7 options) + detail → SA `disqualifyAction` → `outcomes` (disqualified), priority Ignore, status archived; sequences stop on their next run |
| **Push to HubSpot** (when connected; RPC `org_has_hubspot`) | SA `requestCrmPushAction` → `companies.crm_sync_requested_at` → request → `sync_hubspot`. Not connected → "An admin can connect it under Settings → Integrations" |
| **Research this** ("What would raise confidence") | SA `askResearchAction` → `research_requested_at` → request → `research_company` → `score_opportunity`. Hidden for Exchange companies |
| **Refresh why now** | SA `refreshWhyNowAction` (`explain_why_now`) |
| **Deal value** | SA `setDealValueAction` |
| Decision makers: verified email `mailto:`, LinkedIn ↗, buying-group coverage per persona, "not sent to" reasons (bounced, suppressed, risky…) | Empty: "Buyer identification incomplete" |
| **Activity**: timeline (50 newest); **Log activity** (what, channel, direction, with whom, when, notes, then a next step) | SA `logActivityAction` → `activities.insert`; the stage moves forward only (meeting / replied / contacted); an inbound reply records an outcome and stops sequences. **Remove** own manual rows → SA `deleteActivityAction` (soft delete) |
| **AgentPanel "Ask about {company}"** (suggested prompts only fill the box) | **Send** → SA `askAgentAction` (`sales_agent`) → `conversations.upsert`, `conversation_messages.insert`; answers list "Not established" items and **Based on (n)** citations. `?ask=write` pre-fills "What should I write?" |
| Viewers | See an owner badge; no controls |

**`/companies`.**

- **Add a company** → inline form → SA `saveCompanyAction` (`companies.insert/update`; duplicate-domain errors inline). Hand-added companies are researched and scored by the engine (≤5 per tick, once a day).
- ✏ Edit · **Remove** (ConfirmButton) → `deleteCompanyAction` (soft delete).
- Merge candidates → **Merge** → SA `mergeCompaniesAction` (RPC `merge_companies_for_org`) / **Not the same** → `rejectMergeAction`.
- Name → `/companies/{id}`; "{n} open" → `/opportunities?company=`.

**`/companies/[id]`:** read-only. Every opportunity of the company (company × profile), Not qualified yet, one combined history timeline, people on file (LinkedIn), funding and leadership, recent merges.

**`/analyze` "Research a company"** (`?url=` prefill; `&run=1` runs once then strips itself; viewers → PermissionDenied).

- URL + **Analyze** → SA `analyzeUrlAction` (`research_company` + `qualify_opportunity` against the active ICP; request path, with a deadline).
- Verdict card: priority, score, summary, evidence ↗.
- **Check timing** → SA `whyNowAction` (urgency This week/month/quarter or "No reason today").
- **Save as an opportunity** (live result only, never a worked example) → SA `saveQualificationAction` (`opportunities` insert/update, `opportunity_scores.insert`, `evidence` insert/update) → **Open it** → detail.
- **Analyze another.**
- **Errors:** rate-limited; "That didn't work"; no model → worked example, Save hidden.

**`/imports` "Import a list".**

- Paste CSV or **Choose a file** → live client preview (recognised columns, rows usable/skipped, warnings, >1,000 truncated).
- **Import n companies** → SA `importCsvAction` (`companies.upsert` without overwriting, `people.insert`, `contact_points.insert`; an invalid email cell is not stored as an address) → "What happened" card.
- **Refused:** no rows, no company or domain column. Read-only role: textarea disabled. The engine researches and scores the rows later.

**`/sources` "Searches & sources".**

| Control | Result |
|---|---|
| **Scan now** (only when the engine is driven; else aria-disabled explaining `CRON_SECRET`) | SA `scanSourceNowAction` → `sources.next_scan_at = now` → request → `scan_source` |
| **Add a source** (name, kind, URL) | SA `saveSourceAction` → `sources.insert` (enabled) |
| Row: scan interval (15 min…weekly) · ⏸ Pause · 🗑 Remove (one press) + **Undo** · render switch (JS pages) | SAs `setScanIntervalAction`, `setSourceEnabledAction`, `deleteSourceAction` / `restoreSourceAction`, `setSourceRenderingAction` (in the unpushed commit) |
| **Suggest sources** → recommendations → **Accept** / **Dismiss** | SA `suggestSourcesAction` (`recommend_sources`); `setSourceEnabledAction(true)` / `deleteSourceAction`. `adoptFeedAction` adopts a discovered feed |
| Banners | "Nothing is reading these sources on a timer" (production today) · degraded sources · "Discovery is paused" at the backlog cap → **triage them** / Settings |
| Per-source "Led to n companies · qualified · meetings · won"; saved-search performance; page-change evidence explained | Read-only |

#### Contacts

- **`/contacts` People:** search + decision-maker filter (GET form, shareable). Rows: name, company → `/companies/{id}` (there is **no person page**, UX-102), LinkedIn, reach. Empty → **Research a company** → `/analyze`.
- **`/contacts/lists` Saved lists:** shows saved filters (`saved_views`, 0075) labelled as filters, each opening the page it filters. Hand-picked lists need `lists` / `list_members` (0086). ❓ The page comment says 0086 is not applied, while production is past 0096. The live state was not observed.

#### Outreach

**`/needs-you`** (`?filter=mine|unassigned|everyone`; the default comes from the role).

- **What lands here:** inbound replies (positive first; out-of-office, bounce and unsubscribe never surface); drafts awaiting approval; next steps due; "gone quiet" (outbound, no reply ≥ N business days, no active sequence); untouched Hot; meeting or proposal with no next step; pending learning findings; discovery paused; failing sources; old scores; "Now shipped" demand.
- **Per item:**
  - Primary link (Reply / Review draft / Find the right person / Open…) → inbox thread, draft or opportunity.
  - **Log touch** → SA `logActivityAction`.
  - **Draft** → `/opportunities/{id}?ask=write#ask` (not sent).
  - **Snooze** (later today / tomorrow / next week) → SA `snoozeAttentionAction` (`attention_snoozes.upsert`, ≤30 days; viewers may snooze).
- **Page controls:** "Reached out today" strip with the weekly goal; **Set a goal** → `/performance#goals`. "{n} snoozed" → **Bring them back now** → SA `clearSnoozesAction`.
- **Keyboard:** j/k/Enter/s.
- **Empty:** "Nothing needs you right now".

**`/outreach` "Drafts & campaigns"** (`?mailbox_connected=` / `?mailbox_error=` notices).

| Control | Result |
|---|---|
| **New campaign** (name) | SA `saveCampaignAction` → draft, autonomy 0 |
| Campaign **Edit**: name, **Autonomy 0–5**, status draft/active/paused/archived · **Archive** | SA `saveCampaignAction` / `deleteCampaignAction` (ends enrollments, withdraws queued mail) |
| **Add a sequence** · **Add step** / **Edit** (email / wait / condition, delay, subject, body) · **Remove this step** | SAs `createSequenceAction`, `saveStepAction`, `deleteStepAction` |
| **Show who's enrolled** → pause / resume / stop | SAs `listEnrollmentsAction`, `setEnrollmentStatusAction` |
| Per-step results ("n sent · replied · positive · meetings", reply rate with 95% range from 10 sends) | Read-only |
| **Connect Gmail / Connect Outlook** (needs live DB, OAuth clients and `MAILBOX_ENCRYPTION_KEY`; otherwise "Connect a mailbox" is aria-disabled with the reason) | → `GET /api/mailboxes/{provider}/start` → consent → `/callback` → `mailboxes.insert/update` (tokens encrypted) → `/outreach?mailbox_connected={email}` (flow in §7.9) |
| Mailbox rows: warm-up stage, "sent today" bar, 30-day health (bounce %, opt-out %, complaints; "Within limits" / "Bounces at 2% or more" / "Over 0.3% spam") · **Disconnect** | SA `disconnectMailboxAction` → `mailboxes.update` |

Enrolment happens from Opportunities. Drafts appear in the Inbox.

**`/inbox`.**

| Control | Result |
|---|---|
| **Waiting for your approval** queue (every unsent, unapproved outbound draft); "Check before you approve" warnings from `checkContent` and banned phrases (advice only) | — |
| **Approve** | SA `approveMessageAction` → `messages.update` (approved) → `schedule_sends` → `send_message` on the next tick. Disabled with no recipient |
| **Edit** (subject one line ≤200, body) → **Save changes** | SA `editDraftAction` (stores the AI original once; stays unapproved; edit features recorded as a learning signal) |
| **Redraft with a note** | SA `redraftAction` → `enrollments.update` (`redraft_note`), draft withdrawn → `advance_enrollments` rewrites it on the next tick |
| **Reject** (+ why) | SA `rejectDraftAction` → soft delete; the enrollment is parked |
| "Written with N preferences" → **Not here** / **Stop using it** / Manage → `/settings/you` | SAs `dismissAppliedAction`, `setPreferenceStatusAction` |
| Thread: status open/snoozed/closed · **Who handles** · **Reply** → **Queue reply** · relabel classification · **Try again** on a failed send | SAs `setThreadStatusAction`, `assignThreadAction`, `replyToThreadAction` (`messages.insert`, queued), `relabelThreadAction` (can write `suppressions`, `outcomes`), `retrySendAction` (refused for withdrawn mail) |
| Empty | "Nothing here yet…" |

**`/outreach/log`.** Filters for period, channel, person and outcome (URL). Outcome is derived: Replied / Waiting / No response after the quiet period. Account → opportunity; email → inbox thread. **Got a reply** → SA `logActivityAction` (inbound). Empty → **Open Needs you**.

#### Pipeline

**`/pipeline`** (board / `?view=table`).

- 11 statuses: Discovered, Researching, Qualified, Assigned, Contacted, Replied, Meeting, Proposal, Won, Lost, Archived (the last two shown together as Closed).
- Cards show the company → detail, priority, owner, deal value, last touch, next step and sequence progress.
- **Stage select** → SA `setOpportunityStatusAction` (`opportunities.update`, `outcomes` insert/update/delete; reopening deletes demand signals drawn from the loss).
- Choosing **Lost** → "Why was {company} lost?" (reason, competitor, detail) → **Mark lost** / **Skip** / **Cancel**.
- Column counts and value totals. No drag-and-drop.

#### Learn

- **`/performance`** (`?period=`, `?scope=mine|everyone`):
  - Activation card; "What the data says" (statistically gated insights).
  - **Summarise this period** → SA `explainPerformanceAction` (`explain_performance`; not persisted).
  - Funnel; reply, meeting and time-to-answer rates; pipeline value; replies by channel, source, trigger, priority, owner or product; results by score dimension; why deals ended; your pace with **Set goals** → SA `saveGoalsAction` (`organizations.settings.goals`); stalled deals; what it cost → `/analytics`.
  - **CSV** → `GET /performance/export?table=funnel|segments|reasons|stalled` (members; formula cells neutralised).
  - **Share report** → `/performance/report`: a print layout with **Print or save as PDF**.
- **`/intelligence`:** read-only. Fact / inference / open-question / trigger counts, evidence list, triggers, decisions and overrides.
- **`/competitors`:**
  - **Add a competitor** → SA `addCompetitorAction`.
  - Proposed (from sources) → Accept / dismiss → SA `setCompetitorStatusAction`.
  - Row → detail.
- **`/competitors/[id]`:**
  - Edit positioning, where we win / where they win → SA `updateCompetitorAction`.
  - **Research** → SA `requestCompetitorResearchAction` → request → `research_competitor` (refused when nothing drives the engine).
  - Battlecard summary → SA `summarizeCompetitorAction` (`summarize_competitor`).
  - Delete → SA `deleteCompetitorAction`.
  - Deals won where they were present; deals lost to them.
- **`/learn` "What we've learned":**
  - Engine warning.
  - **Run an analysis** → SA `requestAnalysisAction` → `learning_runs.insert` (requested) → `analyze_performance`. Disabled when not driven or already running.
  - Findings with citations → **Accept** → SA `approveFindingAction`: an inactive `scoring_rules` row or a `memories` row, plus a `learning_experiments` row with a holdout. **Decline** → SA `rejectFindingAction`.
  - Links to Scoring and Memory.
  - **How changes are tested** (admin) → SA `saveLearningSettingsAction`.
  - Score health (read-only).
- **`/learn/experiments`:** experiment cards with results; **Keep for everyone** / **Revert** (admin) → SA `decideExperimentAction` (revert deactivates the rule or pauses the note).
- **`/demand` "Prospect demand":**
  - **Group new statements** → SA `requestGroupingAction` → `demand_state.upsert` → `cluster_demand`.
  - Themes: Accept, status Open → Planned → Shipped / Won't do / Dismissed → SA `setThemeStatusAction` ("Shipped" puts the deals that asked back into Needs you for 30 days); rename / merge → `renameThemeAction` / `mergeThemeAction`.
  - New theme → `createThemeAction`. Unassigned statement → **Add to theme** → `assignStatementAction`.
- **`/memory`:**
  - **Add a document** (from a link, or a file: PDF, DOCX, txt/md/csv ≤4 MB; PDF and DOCX text via `POST /api/memory/extract`, which stores nothing) → editable "What will be stored" → **Store it** → SA `ingestMemoryAction` (reference material).
  - **Add a memory** (scope organization / team / user / account / opportunity, subject, label, text) → SA `saveMemoryAction`.
  - Edit / **Remove** → `deleteMemoryAction`.
  - Personal memories are not listed here (they are under You).
- **`/memory/settings`:** memory mode per feature (workspace limit vs your choice; "in force for you now") → SA `saveMemoryPolicyAction` (`ai_memory_settings`). Pass 24 SEC-005: the policy fails open.
- **`/assistant` Conversations (Ask Huntloop):**
  - Conversation list (≤50) and **New** (`?c=new`).
  - Focus select (≥2 products).
  - "What it can see" panel → Memory and You links.
  - Question → SA `askAssistantAction` (`workspace_assistant`, Sonnet; own records only) → `conversations`, `conversation_messages`. Answers cite records ("Not in your records" when there are none).
  - Proposed actions run only when pressed → `setNextStepAction` / `savePreferenceAction`.
  - Usual-question chips. **Delete conversation** → `deleteConversationAction`. No key → worked example.
- **`/assistant/knowledge`:** summary of product and ICP with links to their editors. **`/assistant/context`:** what the assistant reads. **`/assistant/preferences`:** the preference editor (as in You); written instructions need 0087. **`/assistant/settings`:** states that the assistant answers only, and shows the phased write-tool policy (owner decision O-6; adjustable defaults need 0087).
- **`/settings/product` "What you sell":**
  - Product cards → select; **Add a product**.
  - **Draft it** from a website → SA `draftProductFromWebsiteAction` (`research_company`; nothing saved until Create).
  - Save / Create → `saveProductAction`; **Remove** → `deleteProductAction`.
  - "{n} open opportunities" → `/opportunities?product=`.
- **`/settings/icp` "Who buys it":**
  - ICP list → select. **Make active** → SA `activateIcpAction` (rebuilds the discovery query, requests a rescore).
  - Form (product, segments, sizes, regions, triggers, example companies, not-a-fit) → **Save** → `saveIcpAction` (saving the active ICP rebuilds its search + rescore). **Preview what these add** → `previewLookAlikesAction`.
  - **Suggested from your decisions** → `applyIcpProposalAction`. **Remove** → `deleteIcpAction`.
  - Personas → `savePersonaAction` / `deletePersonaAction`.
  - Read-only: "What this searches for", and "How closed deals went, by criterion".

#### Exchange (only with `HUNTLOOP_EXCHANGE=on`)

**Off (production today):** every route returns 404, every action answers "The Exchange is not switched on", and the rail section is absent. All actions live in `exchange/actions.ts` and write through the session or a security-definer RPC. **None enqueues a job.** Matching, alerts and intro opportunities run when the engine does.

| Route | Controls → result |
|---|---|
| `/exchange` My requests | **New request**; title → request; badges "Matching not open yet", intent band |
| `/exchange/new` | Description + **Continue** → SA `startIntakeAction` (`intake_classify`): a buying need → questionnaire; "sell" → **Go to supplier profile**; no model or budget → plain form. Answers, quick replies, skip, **Review now** → `answerIntakeAction` (`intake_turn`). Summary card (each value said / suggested / unknown; visibility 0–3; supplier-view preview) → **Save request** → `submitNeedAction` (`exchange_needs.insert`) → request page. Refused: unconfirmed email, 10 a day, a budget without a currency |
| `/exchange/requests/[id]` | Suppliers asking → **Accept / Decline** (`decideIntroAction`); match cards with dimensions → **Shortlist / Dismiss / restore** (`setMatchStateAction`, RPC `exchange_set_match_state`); **Introduce me** → `requestIntroAction` → intro thread; visibility, **Pause / Reopen / Mark fulfilled** (`updateNeedAction`); **Still needed** (`reconfirmNeedAction`, RPC `exchange_confirm_need`); Remove (`deleteNeedAction`); **Compare shortlisted** → `/compare` (read-only table) |
| `/exchange/intros`, `/intros/[id]` | Accept/Decline (buyer), **Withdraw**, message **Send** (`sendIntroMessageAction`), **Share my contact details** (`shareContactAction`), outcome (`reportOutcomeAction`, closes the thread), mark read on open, **Open the opportunity** (supplier), **Report** |
| `/exchange/supplier` | Profile (admins) → `saveProviderProfileAction`; offerings (draft/active/paused, dated availability) → `saveOfferingAction` / `deleteOfferingAction`; evidence → `addEvidenceAction` / `deleteEvidenceAction`; **Read the page** → `readSupplyPageAction` (`read_supply_page`); matched request cards (bands only; every view logged for the buyer) → **Ask for an introduction** (20 a week) / Report |
| `/exchange/market` | Demand counts by category and region (k ≥ 10); no supplier profile → **Create a supplier profile** |
| `/exchange/privacy` | Visibility per request; who has seen each request; **Export** (`exportExchangeDataAction`, JSON); delete questionnaire transcripts (`deleteMyIntakeSessionsAction`) |
| `/exchange/updates`, `/exchange/notifications` | 308 redirects to `/updates?category=exchange` and `/settings/you#exchange-alerts` |

**Report** (`reportAction`) appears on offerings, cards, intros and messages: 10 a day, and the same answer whether the target exists or was never shown. Moderation is done by the operator in SQL (`docs/operations/exchange-moderation.md`).

#### Settings

- **`/settings/overview`:** "Needs attention" (from the same data the pages show) + a searchable map of every settings page.
- **`/settings` General:**
  - **Plan and usage** (read-only; the counters enforcement reads; "Close to the limit" from 80%; "To change the plan, contact support").
  - **Organisation** (admins): name, fixed slug, **postal address (required before sending)**, contact retention days → SA `saveOrgSettingsAction`.
  - **Voice and limits:** tone, competitors, where you sell, backlog limit (default 250), follow-up quiet days (default 4) → SA `saveOrgProfileAction`.
  - Notification preferences → `saveNotificationPreferencesAction`.
- **`/settings/you`:**
  - Profile → `saveProfileAction`. Picture (cropped to 256 px in the browser, metadata stripped) → `savePictureAction`. Change email → `changeEmailAction`. Sign out other devices → `signOutOtherDevicesAction`.
  - **Two-step sign-in:** set up → QR → code → `startAuthenticatorAction` / `confirmAuthenticatorAction`. Remove → `removeAuthenticatorAction`. Up to 2 factors.
  - Notifications mute → `setMutedCategoriesAction`; email digest, hour and time zone; Exchange alerts.
  - **Learning:** pause / resume → `setLearningPausedAction`; export → `exportMyLearningAction` (RPC `export_my_learning`); reset → `resetLearnedAction`.
  - Proposed preferences **Yes / No** → `setPreferenceStatusAction`. Add / edit → `savePreferenceAction`. Pause / share / make workspace policy (admins) / forget → `setPreferenceStatusAction`, `sharePreferenceAction`, `promotePreferenceAction`, `forgetPreferenceAction`.
  - "Is it working?" stats; workspace policy (read-only).
  - Viewers can edit their own settings.
- **`/settings/projects`:**
  - Project list (name, purpose, colour, visibility **Everyone in the workspace / Members only**, members).
  - **New project** → `createProjectAction` (fixed in 0094: DB-001). Edit → `updateProjectAction`. Members → `setProjectMembersAction`. Archive / Delete (RPC `delete_project`) → `archiveProjectAction` / `deleteProjectAction`.
  - **Export** → `GET /settings/projects/{id}/export` (SEC-003: a lower role than workspace export).
  - The top-bar project switcher → `setCurrentProjectAction`. Only some loaders filter by project.
- **`/team` (Members):**
  - Asking to join → **Approve / Decline** → `approveJoinAction` / `declineJoinAction`.
  - **Invite** (email, role) → `inviteMemberAction` (link always shown with **Copy**; emailed via Resend when configured; expires after 14 days; re-inviting a pending address replaces it).
  - Role select → `setMemberRoleAction` (owner rules; the last owner is protected).
  - **Remove** → `removeMemberAction` (unassigns their open deals and threads).
  - Pending invitations → **Resend** / **Revoke** → `resendInvitationAction` / `revokeInvitationAction`.
- **`/team/assignments`:** unassigned vs assigned lists; owner select → `assignOpportunityAction`.
- **`/settings/usage`:** the counters enforcement reads; "Who changed what" → `/settings/activity`.
- **`/settings/activity`** (admins): newest 200 audit rows; **Download CSV** → `GET /settings/activity/export` (admin-only; up to 50,000 rows; recorded as `data.exported`).
- **`/settings/mailboxes` "Mailboxes & domains":** daily `check_mailbox_domain` results (MX, SPF, DKIM, DMARC) with "What to fix"; connecting stays on `/outreach`.
- **`/settings/sending` "Sending rules":** "Always on" rules the send path enforces in code, and "Your rules", each linking to the one form that changes it.
- **`/settings/scoring`:**
  - **Write a rule** (when / test / value / then: adjust ±40, floor at least, never) → **Save** → `saveRuleAction`; **Test it** → `previewRuleAction` / `testRuleAction` (50 most recently scored).
  - **Draft from my ICP** → `draftRulesAction` (Opus; proposed, inactive). **Propose this rule** from corrections → `proposeRuleFromCorrectionsAction`.
  - **Turn on/off** → `setRuleActiveAction`. **Remove** → `deleteRuleAction`.
  - **Rescore all opportunities** → `recomputeScoresAction` → RPC `request_score_recompute` → `recompute_scores` (no model call since 0096).
- **`/settings/integrations`:** HubSpot private-app token → **Connect HubSpot** → `connectHubspotAction` (`hubspot_connections.upsert`) / **Disconnect** → `disconnectHubspotAction` (also clears `external_ids`). Admin only.
- **`/settings/privacy` "Data & privacy":**
  - Contact email → **Export everything held** → `exportContactAction` (RPC `export_contact_for_org`, JSON download).
  - Retype → **Erase permanently** → `eraseContactAction` (RPC `erase_contact_for_org`: deletes contact points and the person, redacts bodies to and from them, keeps a hashed suppression, removes earlier plaintext suppressions, deletes demand statements drawn from them).
  - **Export this workspace** → `exportOrganizationAction`.
  - **Delete workspace** (owner, type the slug) → `deleteOrganizationAction` → `/orgs`.
  - **Delete my account** (type the phrase; needs aal2; refused if sole owner) → `deleteOwnAccountAction` → `/login`.
  - Admin-only controls. Disabled in demo.
- **`/ops` Engine:**
  - "Nothing is running the queue" (production today).
  - Dead jobs with verbatim error and payload → **Retry once** / **Cancel** (admin) → `retryJobAction` / `cancelJobAction` (RPCs `retry_job`, `cancel_job`).
  - By-job table; provider health (24 h); provider scorecard (30 days); web-reading panel (unpushed); "this organisation is most of the queue" warning.
- **`/analytics` AI spend:** read-only. 30-day total, cache hit rate, failed, "no outcome" (stranded after 15 min), spend by task and model, runs table.

### 7.8 Token pages and machine endpoints ✅

| Route | Caller | Behaviour |
|---|---|---|
| `/unsubscribe/[token]` | prospect clicking the footer link | **Unsubscribe me** → SA `unsubscribeAction` (RPC `record_unsubscribe`) → confirmation. Invalid token → "not valid"; no DB → "reply and ask to be removed". `noindex`, no account needed |
| `POST /api/unsubscribe/[token]` | mail client one-click (RFC 8058) | 200 / 400 invalid / 404 unknown / 503 no DB. `GET` → 303 to the page (a click confirms rather than acts). Suppression also stops scheduled follow-ups |
| `GET/POST /api/notifications/unsubscribe` | daily-digest email | GET shows **Stop the daily email**; POST turns it off |
| `GET/POST /api/notifications/exchange-unsubscribe` | Exchange emails | Own HMAC token; cannot switch off the digest, and the digest link cannot switch this off |
| `GET /api/health` | monitors, owner | JSON booleans: version, commit, DB host, schema, required migration, queue, heartbeat, cron secret, Inngest, encryption, integrations (no values) |
| `GET/POST /api/jobs/tick` | GitHub Actions `tick.yml` (or Vercel cron) | `Bearer CRON_SECRET`; 503 unset, 404 wrong; refuses on a local→production mismatch; runs `sweep()` + `tick()` and returns a report |
| `/api/inngest` | Inngest | 404 unconfigured; 401 bad HMAC; drives the engine |
| `GET /api/mailboxes/[provider]/start` → `/callback` | Outreach Connect buttons | OAuth with a 10-minute httpOnly flow cookie; refusals → `/outreach?mailbox_error=…` (not a member → `/`); success → `mailboxes` upsert (unique org+email) → `?mailbox_connected=` |
| `POST /api/memory/extract` | Memory "Add a document" | writers only; type by magic bytes; zip-bomb and PDF bounds (64 MB expanded, 500 pages, 20 s); returns text, stores nothing |
| `POST /api/csp-report` | browsers | 204 |
| `/llms.txt`, `/.well-known/security.txt` | AI crawlers, security researchers | static summary; security.txt is 404 until a contact is set |

### 7.9 End-to-end flows

**A. Visitor → first results (the activation path).**

```mermaid
sequenceDiagram
  actor V as Visitor
  participant H as / (home)
  participant D as /discover
  participant A as /signup + /auth/callback
  participant W as /welcome…
  participant E as first-run stages (request path)
  participant DB as Postgres
  V->>H: lands, presses Create a workspace (or types a domain)
  H->>D: domain → discoverAction (if PUBLIC_RESEARCH_ENABLED + AI key)
  D->>DB: public_research (cached, claimable)
  D-->>V: reading + "Continue with a free account"
  V->>A: email → magic link → callback
  A->>W: no workspace → /welcome (About you)
  W->>DB: profiles, create_organization (research runs in after())
  W-->>V: Objectives → /{org}/dashboard (SetupCard)
  V->>W: Find customers / Continue setup → company → goals → ICP → sources
  W->>E: building: discover → enrich → score → contacts → explain → rules
  E->>DB: companies, opportunities, scores, people, scoring_rules (proposed)
  W-->>V: review: top 3 opportunities → workspace
```

**Production today:** the AI and data keys are missing, so `/discover` cannot run, research returns worked examples (not saved as live), the ICP draft is an example, reach says "no provider", and building skips its stages. The user reaches an empty workspace. ❓ Not walked live.

**B. The daily engine loop** (needs a driver; never run in production): §5 diagram. Tick cadence and sweepers: §4.7.

**C. Draft → approval → send → reply.**

```mermaid
sequenceDiagram
  actor U as Seller
  participant O as Opportunities / detail
  participant J as Engine (tick)
  participant I as Inbox
  participant M as Gmail/Outlook
  participant P as Prospect
  U->>O: Add to campaign (enrollOpportunitiesAction)
  J->>J: advance_enrollments → personalize_message (Opus, ≤12 evidence)
  J->>I: draft (unapproved message)
  U->>I: Approve / Edit / Redraft with note / Reject
  J->>J: schedule_sends → send_message: gate, can_contact (suppression, cadence, company cap 3/30d), warm-up, daily cap, business hours, postal address, CAS
  J->>M: send with List-Unsubscribe
  M->>P: email
  P-->>M: reply / bounce / unsubscribe
  J->>M: sync_mailbox (replies to Huntloop threads only)
  J->>J: preclassify (rules) → classify_reply (Haiku) → suppressions / outcomes / demand_signals
  J-->>U: Needs you (Reply) + bell notification
```

- **Autonomy ≥ 3** sends without per-message approval. Pass 24 / ML-5 notes that levels 0–1 and 3–5 behave alike today.
- **Alternate paths:**
  - Bounce rate >5% in 14 days pauses the mailbox.
  - A suppressed recipient is refused.
  - A missing postal address or site URL makes sends wait.
  - A withdrawn message cannot be retried.
  - "Delivery unknown" is permanent: no blind resend.

**D. Learning loop.** `schedule_learning` (weekly per org) or **Run an analysis** → `analyze_performance` → findings on `/learn` → **Accept** → an inactive rule (must be turned on in Scoring) or a memory note, plus an experiment with a holdout → `evaluate_experiments` daily → supported / inconclusive / harmful → auto-revert on harm or guardrail (bounces, unsubscribes, complaints) → verdict notifications → **Keep / Revert** (admin). `check_score_drift` weekly → a drift notification links to `#score-health`. Personal learning: edits, rejections, overrides and assistant corrections → `preference_signals` → `learn_preferences` → proposed personal preferences → Settings → You.

**E. Exchange (flag off).** Buyer: `/exchange/new` intake → need (visibility 0–3) → hourly `match_needs` → matches → shortlist / compare → **Introduce me** (or accept a supplier's request) → accepted → messages / share contact → outcome. Supplier: profile + offerings + evidence → matched cards (bands, k-anonymity) → ask for intro (20 a week) → accepted → `create_intro_opportunities` makes a HOT, `origin=exchange` opportunity with a fact citing the intro; cold sequences at that company stop permanently.

**F. Data rights.** Prospect unsubscribe (§7.8) · admin erasure or export (Privacy) · workspace deletion → soft delete → purge after `WORKSPACE_PURGE_DAYS` (unset today, so never) · account deletion (aal2, not the sole owner) · retention (`contact_retention_days`, default NULL = keep) via `enforce_retention`.

**G. Team.** Invite → link / email → `/invite/{token}` → sign up or sign in with the matching email → `accept_invitation` → member. Join request (same email domain) → admins approve on `/team` or the bell → `approve_join_request` → "join approved" email.

### 7.10 Errors, empty states and edge cases (global) 📄✅

| Situation | User sees | Ends at |
|---|---|---|
| Unknown URL, or a non-member on `/{org}` | 404 "There is nothing at this address" + home link | `/` |
| Anonymous on a protected path | 307 to `/login?next=` | back to `next` after sign-in |
| Workspace page throws | In-shell error with Try again / home, digest reference | retry |
| Production DB not ready | 503 page | `/` |
| No Supabase | Demo banner, fixtures, writes refused | — |
| No AI key | "No model is connected / worked example"; results not saveable as live | — |
| AI rate limit or quota | `RateLimited` with an absolute retry time (rate) vs an "upgrade"-style limit message (quota); they are deliberately different | — |
| Viewer role | Controls hidden, disabled with a note, or aria-disabled with the reason | — |
| Engine not driven | Warnings on Sources, Learn, Engine; Scan now and Run an analysis disabled with the reason | — |
| Session expired mid-action | "Your session expired. Sign in again." | `/login` manually |
| Expired or used magic link | `/login?error=…` with an explanation | login |
| Long lists | Opportunities capped with a notice; imports at 1,000 rows; activity export 50,000 | — |
| Destructive actions | ConfirmButton (4 s); Sources remove has Undo; Privacy uses type-to-confirm | — |

---

## 8. How the systems connect

### 8.1 Connected workflows ✅

- Onboarding → ICP → discovery query → discovery → research → scoring → opportunities → Needs you → campaign → drafts → Inbox approval → send → reply sync → Needs you, demand, outcomes → learning → rules and memory → scoring.
- Sources → scans → triggers and evidence → scoring; competitor mentions → competitors → battlecards → drafts and findings.
- Overrides, edits and rejections → personal preferences and rule suggestions → AI context.
- Exchange intro → seller opportunity (firewalled).
- Every AI call → `ai_runs` → AI spend; every provider call → `provider_calls` → scorecard.
- Usage counters → quotas → Plan & usage, and notifications at 80/100%.

### 8.2 Disconnected or one-way

| Gap | Effect | Ref |
|---|---|---|
| Nothing drives the engine in production | Every background stage is dormant | JOBS-001/002 |
| HubSpot is push-only; no scheduled read-back | Rep stage changes never return; no source-of-truth table | CRM-104, decisions #2–3 |
| `resolve_entity` only after Apollo discovery | Duplicates from scans, imports, Analyze and prospecting | FLOW-003 |
| Score ageing | A "Hot" verdict from an old trigger never decays without new evidence | FLOW-002 |
| `purge_contact_data` handler has no producer | Erasure runs synchronously via RPC instead; the job is orphaned | §4.7 |
| Reports and most loaders ignore the project switcher | Projects don't fully scope analytics | master-loop report |
| Exchange off switch closes screens, not tables | Data plane reachable while "off" | SEC-006 |
| Mailboxes have no owner | A removed member's mailbox keeps sending | master-loop report (owner decision) |
| Billing ↔ plans | Plans displayed and enforced, nothing can be bought | Decision #1 |
| CI ↔ Vercel deploys | Code deploys don't wait for CI (migrations now do) | PROD-001 partial ❓ |

### 8.3 Duplicate or overlapping functionality

- Claude `web_fetch` and Huntloop's own reader both read company sites (research and qualify fetch the same pages). The uncommitted work starts merging them.
- Product and ICP editors appear under both Learn → Business knowledge and Settings (one editor each; two entry points, by design).
- The Updates feed and the Needs-you queue overlap for join requests and intros (both act inline).
- `COMMAND.md`, `HUNTLOOP_MASTER_SYSTEM_GUIDE.md`, `docs/product/features.md`, the encyclopedia and the audit feature inventories are overlapping descriptions that drift (§9.5).

### 8.4 Manual processes that should be automated

- Moderation of Exchange reports (operator SQL by design; no platform-admin role).
- Removing two-step factors for a locked-out user (operator).
- Kill switch (SQL).
- Engine monitoring (no Sentry, no failed-tick alert, no post-deploy smoke).
- Migrations wait for the owner to say "push".
- Release notes are generated, but the legal pages and copy approvals are manual.

---

## 9. History, plans and decisions

### 9.1 Timeline ✅ (Git)

| When | Milestone |
|---|---|
| 10–12 Aug 2026 | Monorepo, design system, Command Center, first AI tasks (`research_company`, `recommend_sources`, `qualify_opportunity`). The decision log says Huntloop is a *second draft* of an earlier reference system whose weighted scoring was never used. That system is not in this repo |
| Aug–Sep 2026 (94 commits) | Core schema 0001–0036: identity, ICP and evidence, companies and opportunities, outreach, providers, discovery, competitors, contacts v2, outreach safety, compliance, research requests. Vercel cron added, then removed (Hobby limit) |
| Oct 2026 (15) | v0.1.0 (8 Oct): daily loop (0037 activity ledger), discovery backpressure, demand, assistant, personal learning (K-phases) |
| Nov 2026 (185) | Security and integrity passes (0046–0058), **Exchange** built 23–24 Nov (0059–0069), audit passes 15–22, docs consolidation (26 Nov, tag `pre-cleanup`), v0.2.0. Owner decision 29 Nov: work directly on `main`, no PRs |
| 1–3 Dec | v0.3–0.5: notifications (0073), MFA enforcement (0077), learning experiments and guardrails (0081–0082), redesign plan approved 3 Dec (`design/redesign/APPROVAL.md`) |
| 4–6 Dec | Projects layer chosen (option A) and built (0090–0092); objectives, assistant runs, saved lists, instructions (0083–0087); home v2 → tour hero; master-loop runs ML-41–63; v0.6–0.7.9 |
| 7 Dec | Pass 24 audit → P0/P1 fixes (0094 project privacy, CI-gated migrations, local→prod guard, AI schema, deadlines and provenance, contact cap 0096); web reading phases 1–3 (0095, v0.8.0); Firecrawl phases 4–6 (0097, unpushed) |

### 9.2 Changes in direction

- **Lead tool → evidenced-opportunity tool** (from the start: no leads table).
- **Seller-only → two-sided** (Exchange, 19–24 Nov), then paused behind a flag pending counsel.
- **Eight-step onboarding → two screens + setup when needed** (redesign, 3 Dec).
- **Single workspace context → projects inside workspaces** (4 Dec).
- **Cron on Vercel → GitHub schedule stopgap → recommend Inngest or Vercel Pro** (still unresolved).
- **Claude `web_fetch` only → own polite reader + Firecrawl for JS pages** (7 Dec).
- **Pricing on the home page → removed** (30 Nov, onboarding first).
- **Hero designs:** several rejected → tour hero (6 Dec).

### 9.3 Architectural decisions (accepted; full log in `docs/decisions/README.md`)

| Decision | Rejected alternative | Why |
|---|---|---|
| Queue is a Postgres table | SQS, Inngest step functions | Transactional with the data, backed up with it, visible in SQL |
| At-least-once, idempotent handlers | Pretend exactly-once | Avoids duplicate emails by design |
| No Inngest SDK | Durable step functions | One definition of outstanding work |
| No public REST API yet | Versioned API | No consumer |
| RLS is the boundary; 404 not 403 | Middleware tenancy | Bypass-proof; no slug leaks |
| AI package never touches the DB | — | No second path around RLS |
| Own fetcher + Firecrawl for JS only | Headless browser; all-Firecrawl | Cost, politeness, control |
| Opportunity, not lead; 8 dimensions, no weights; rules can't touch dimensions; unknown ≠ 0 | Composite weighted score | Don't present invented arithmetic as fact |
| Never guess an email | Pattern guessing | Bounces land on the customer's domain |
| Autonomy ladder; draft-and-stop at 0–1 | On/off automation | Safety |
| HubSpot stage = evidence | Two-way sync | Open decision #2 |
| Bring your own mailbox | Shared infrastructure | Consequences stay with the sender |
| Single-vendor CRM | CRM abstraction | No premature abstraction |
| Mechanical checks over style guides | Docs-only conventions | Survives deadlines |
| PGlite isolation suite | Hosted test project | Always runs |
| Server-side analytics only; CSP report-only first | posthog-js, Session Replay; enforcing CSP immediately | Bundle size, privacy; safe rollout |
| Cache before budget | Budget before cache | Never deny already-paid data |
| Suppressions survive erasure (hashed) | Delete everything | Otherwise the person becomes contactable again |
| Projects are a layer (option A) | Separate workspaces | Shared suppressions, mailboxes, team |
| No platform-admin role; Exchange moderation in SQL | In-app admin | A security decision on its own |

### 9.4 Unfinished, deferred and abandoned

- **Unfinished:** §3.3 / §3.6.
- **Deferred:** SSO/SCIM, passkeys, Slack, LinkedIn/call steps, round-robin, third-party intent, champion tracking, Exchange monetisation and verified buyers.
- **Abandoned:** §3.8.
- **Outstanding recommendations from pass 24 (P2/P3, not done):** DB tests for 0089–0091 and harness roles (DB-002/003); migration checksums (DB-004); SEC-003/004/005/006; provenance on score pill, "What they do" and trigger chip (TRUST-001–003, AI-109); score ageing; `resolve_entity` everywhere; HubSpot hardening and read-back; money-denominated provider ceilings and Apollo shape guards (PROV-101–105); shell and loader performance (PERF-101–105); post-deploy smoke and failed-tick alert (TEST-103/104); stray Vercel project and preview env (owner); person page and full-name search (UX-102/103); divider lines in app screens (UX-101, the owner's design rule); AI spend in money (AI-105).

### 9.5 Conflicting or outdated documentation ✅ (found in this audit)

| Document | Says | Code says |
|---|---|---|
| `COMMAND.md` §1.1.3 (sidebar) | Rails Home / Hunt / Engage / Learn / Exchange / Company / Team / Operate / Settings | **Home / Discover / Contacts / Outreach / Pipeline / Learn / Exchange / Settings** (`lib/navigation/registry.ts`). Team and Operate moved under Settings; labels "Research a company", "Import a list", "Searches & sources", "Drafts & campaigns", "Conversations" |
| `COMMAND.md` §0.1 | 21 protected workspace sections | 25 (adds contacts, exchange, updates, whats-new) |
| `COMMAND.md` §8.1 | Mailboxes have "no disconnect control" | `disconnectMailboxAction` is wired in `OutreachManager.tsx` (COMMAND §14.2 itself says it was closed) |
| `COMMAND.md` §7.2 | "Rows are not clickable (no company detail page exists)" | `/companies/[id]` exists and rows link to it |
| `COMMAND.md` §4.7 | Review "Connect a mailbox" → `/{org}/settings` | → `/{org}/outreach` |
| `COMMAND.md` | No coverage of `/contacts`, `/contacts/lists`, `/settings/overview`, `/settings/usage`, `/settings/mailboxes`, `/settings/sending`, `/settings/projects`, `/assistant/*` subpages, `/learn/experiments`, `/memory/settings`, `/find` | They exist (documented here from code) |
| `docs/status/README.md` | Production 0.5.0 / `a0f7d65` / schema 0092; audit pass 22 as latest | Production 0.8.0 / `e41b368` / 0096; pass 24 is latest |
| `docs/product/plans-and-quotas.md` body | Only seats and AI runs enforced | Its own banner and the code: five metrics checked |
| `docs/decisions/README.md` | "Firecrawl is not yet added"; `scripts/audit.mjs` "40 checks" | Firecrawl adapter committed (unpushed); check count not re-counted ❓ |
| `apps/web/.../contacts/lists`, `assistant/preferences`, `assistant/settings` page comments | Migrations 0086 / 0087 "not applied yet" | Production schema is complete through 0096, so these comments are stale or the pages detect the columns at runtime ❓ |
| Audit finding IDs | IDs such as FLOW-002, SEC-005, TRUST-001 refer to *different* findings in different passes | A code comment citing an ID is not evidence that pass 24's finding of that ID is fixed |
| `docs/OPERATIONS.md`, `.env.example` | Still carry older reasoning (cron middle state, key sniffing) | Noted in the decision log as stale |

---

## 10. Production readiness

### 10.1 Deployment state ✅ (7 Dec 2026)

```text
GET https://huntloop.pro/api/health →
ok:false · production:true · version 0.8.0 · commit e41b368 · siteUrl https://huntloop.pro
database: host hnoycsbdddpmsivtmrws.supabase.co · schema complete · requiredMigration 0096 · serviceKey true
jobs: queue ok · heartbeat never · cronSecret false · inngest false
credentialEncryption false
integrations: anthropic, apollo, enrichment, emailVerification, gmail, outlook, sentry, posthog, email = all false
```

- **GitHub Actions:** CI green on `e41b368`, `04ff5be` and `506dd75`; one cancelled CI (`830b116`) superseded by the next push; Release and Migrate ran after CI. **Engine tick: every scheduled run failed** (latest 7 Dec 04:10Z, earlier 6 Dec 22:58Z, 16:45Z, 07:50Z, 00:14Z: hours apart, not 5 minutes).
- **Local HEAD:** `7718073` (0097) is ahead and unpushed. The working tree has uncommitted edits.

### 10.2 Functional vs non-functional in production

- **Functional:** public site, auth (❓ not exercised), onboarding screens, workspace CRUD, imports, settings, privacy tools, health, CI/CD.
- **Non-functional:** everything that needs the engine, AI, data vendors, mail, CRM, email or monitoring (§3.2).

### 10.3 Security posture

**Strong:** RLS everywhere, aal2 in RLS, encrypted tokens, fenced untrusted input, CSRF-safe sign-out, safe redirects, no cross-tenant path found.

**Open:**

- SEC-003–006, DB-002.
- **The public repository** contains internal audits, findings and plans. The owner must decide whether it stays public.
- Branch protection without required checks; deploys not gated on CI.
- CSP report-only.
- Turnstile off.
- Local `.env.local` historically pointed at production (guard now in code; a separate development project still needs creating).

### 10.4 Technical debt and data quality

- Debt is low by code hygiene (no TODOs, mechanical checks) but high in documentation volume and drift.
- **Data quality risks:**
  - Duplicates outside Apollo discovery.
  - No score ageing.
  - Facts now checked against what was read, but quotes in research (as opposed to qualification) are checked only by page ❓.
  - Vendor responses lack shape guards (PROV).

### 10.5 Performance, scalability, infrastructure

See §4.11. The real bottleneck is the engine driver (GitHub schedule every few hours; Hobby daily cron). Supabase region vs `syd1` is unverified (latency risk).

### 10.6 Missing configuration (owner)

`CRON_SECRET` (Vercel + GitHub) · `HUNTLOOP_URL=https://huntloop.pro` · engine driver (Inngest or Vercel Pro) · `ANTHROPIC_API_KEY` · `APOLLO_API_KEY` · `ENRICHMENT_API_KEY` · `EMAIL_VERIFICATION_API_KEY` · `MAILBOX_ENCRYPTION_KEY` · Google and Microsoft OAuth clients · `RESEND_API_KEY` + `EMAIL_FROM` · `SENTRY_DSN` (+ alert rule) · PostHog key · `WORKSPACE_PURGE_DAYS` · `PUBLIC_RESEARCH_ENABLED` + daily limit · `FIRECRAWL_API_KEY` (after pushing 0097) · Supabase email templates and Google provider · Turnstile · remove unused `STRIPE_*` · delete the stray Vercel project · a separate dev Supabase project.

### 10.7 Testing gaps

No live-vendor tests (by design until keys exist; `npm run live-check` and `docs/operations/first-live-run.md` are ready) · no post-deploy smoke · harness REVOKE blind spot · migrations 0089–0091 untested · signed-in browser coverage only in the isolated live suite.

### 10.8 Operational cost (estimate)

About $25 per 25-company/50-contact run, about 80% AI. Recurring: about 375 Apollo credits/month for 25 live companies (signals); about $0.055 per later sequence step; re-qualification at most daily per company. Free plan's provider ceiling (25 credits) cannot finish one run (about 76–80 Apollo credits). Vendor prices per credit are not recorded in the repo. Hosting: Vercel (Hobby vs Pro is open decision #6), Supabase plan ❓.

### 10.9 Legal, privacy, compliance

- Ten legal pages built and gated on 15 facts (`docs/legal/HANDOFF.md`). Lawyer review advised.
- GDPR lawful basis per market (decision #4), with an LIA drafted. Default retention policy (#5).
- DPAs with every subprocessor (Anthropic, Apollo, Hunter, ZeroBounce, Resend, Sentry, PostHog, Supabase, Vercel, Firecrawl: Enterprise-only, US-only).
- Exchange: Huntloop is probably a controller; counsel needed (EX-*).
- Incident roles to name.
- CAN-SPAM / PECR mechanics are built (postal address, one-click unsubscribe, suppression).
- Unattended sending (autonomy ≥3) needs a legal view.
- Compliance register: `docs/legal/compliance-register.md`.

### 10.10 Known bugs (open, code-side)

FLOW-002 score ageing · FLOW-003 duplicates · TRUST-001–003 unlabelled decision surfaces · AI-105 spend not in money · PROV-102 Free plan cannot finish a run · CRM-101–106 · SEC-003–006 · DB-002–004 · PERF-101–105 · UX-101–103 · mailbox owner on member removal · pending intros remain after a request is removed (Exchange) · ML-49 shared address moves to whoever was enriched last (parked). Source: pass 24 `03_FINDINGS.md`, master-loop report; status re-checked against the CHANGELOG only.

---

## 11. Remaining work and roadmap

### 11.1 Confirmed existing plans (from pass 24 `06_PLAN.md`, owner actions, decision logs)

| # | Item | Status | Purpose | Priority | Depends on | Value | Complexity | Risk | Acceptance criteria |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Switch the engine on (secret, apex URL, driver) | Owner | Run anything in the background | P0 | — | Critical | XS | Spend starts. Set Firecrawl and AI caps first | `/api/health` heartbeat recent; tick runs ≥ every 5 min; `/ops` shows claimed jobs |
| 2 | Add AI key, run the AI-01 live check | Owner + code | Prove 21 tasks against the real API | P0 | 1 | Critical | S | Schema or deadline surprises | `npm run live-check` green; first-live-run checklist done; `ai_runs` succeeded rows |
| 3 | Separate dev database | Owner | Stop local writes to production | P0 | — | High | S | — | Local health shows a non-production host |
| 4 | Data keys + mailbox OAuth + encryption key + Resend | Owner | Discovery, contacts, sending, email | P0/P1 | 1, 2 | Critical | S | Deliverability and compliance | One full loop: discover → draft → approve → send → reply classified |
| 5 | Sentry, PostHog, failed-tick alert, post-deploy smoke | Owner + code | See failures | P1 | — | High | S–M | — | A forced failure alerts within minutes |
| 6 | Legal facts + lawyer review | Owner | Publish legal pages; sign-up agreement | P1 | — | High | — | Liability | `legalIsComplete()` true; footer links visible |
| 7 | Billing decision and implementation | Owner, then code | Take money | P1 | 6 | High | M–L | Pricing vs AI cost (AI-105) | Checkout, webhooks, plan changes reflected in `plans` / usage |
| 8 | AI spend ceiling in money (AI-105), provider ceilings in money (PROV-102) | Code | Unit economics | P1 | — | High | M | — | A workspace stops at a $ limit; Free plan completes one run |
| 9 | Score ageing (FLOW-002) | Code | Priorities that decay | P2 | 1 | Medium | M | Rescore cost (no model call now) | A 120-day-old trigger lowers freshness on schedule |
| 10 | `resolve_entity` everywhere (FLOW-003) | Code | No duplicates | P2 | — | Medium | M | Merge errors | Import, scan, Analyze, prospecting all produce merge candidates |
| 11 | Provenance on score pill, "What they do", trigger chip | Code | Keep the "every claim has a source" promise | P2 | — | Medium | M | — | Each surface shows kind, source and date |
| 12 | HubSpot hardening + read-back + source-of-truth table | Code + decision #2/#3 | Real CRM fit | P2 | decisions | Medium | M | Overwrites | Idempotent deals; scheduled read-back records stage as evidence |
| 13 | SEC-003/004/005/006, DB-002–004 | Code | Close intra-tenant gaps; test permissions | P2 | — | Medium | S each | — | Harness asserts REVOKEs; Exchange tables closed when off |
| 14 | Performance PERF-101–105 | Code | Fast shell | P2 | data | Medium | M | — | Workspace page floor < 150 ms server time |
| 15 | Person page, full-name search | Code | Contacts usability | P2 | — | Medium | M | — | `/contacts/[id]` with history; "Jane Doe" finds Jane Doe |
| 16 | Push 0097 + Firecrawl key + cost comparison | Owner + code | JS-page reading | P2 | 1 | Medium | S | DPA, cost | Rendered pages counted against `render`; no proxy-bypassed page stored |
| 17 | Autonomy semantics (ML-5), table columns (ML-37), free-mail list (ML-43), mailbox ownership | Owner decisions + code | Clarity and safety | P2 | — | Medium | S–M | — | Each level documented and enforced distinctly |
| 18 | Exchange launch decisions + counsel, then Phase 0 demand test | Owner | Second side of the market | P3 | 6 | Potentially high | L | Legal, liquidity | EX decisions recorded; demand test results; flag on in one category |
| 19 | Assistant write tools in phases (O-6) | Code | Co-pilot that acts | P3 | 2 | High | L | Wrong actions | Every action proposed, approved, logged in `assistant_runs` |
| 20 | Pixel companion rebuild | Design + code | Brand and help | P3 | — | Low–Med | M | — | Owner-approved new companion |

### 11.2 Newly identified in this audit (recommendations)

| Item | Why | Priority | Acceptance |
|---|---|---|---|
| Decide what happens to `purge_contact_data` (wire it as the erasure path, or delete it) | Orphaned handler; the erasure path is synchronous | P2 | Either a producer exists and erasure retries, or the handler is gone |
| Regenerate `COMMAND.md` §1 and the status page from code (registry + health) | Docs drift is the biggest knowledge-transfer risk | P2 | A script fails CI when the nav table differs from the registry |
| Make audit finding IDs globally unique (prefix with pass, e.g. `P24-FLOW-002`) | IDs collide across passes | P3 | New findings carry pass-scoped IDs |
| Move internal audits and strategy out of the public repository (or make it private) before launch | Exposes known weaknesses | P1 | Repo private, or `audit/` moved |
| Run the first-run (onboarding) stages with real keys before any marketing | Activation is the product's first impression | P1 | A new workspace sees ≥3 real opportunities within 5 minutes |
| A spend dashboard in money per workspace before billing | Pricing depends on it | P1 | `/analytics` shows $ with a vendor price table |

---

## 12. Innovation and unexplored opportunities (recommendations, not plans)

1. **Declared demand as the moat.** Exchange's insight (a stated need is the strongest why-now signal) is bigger than the marketplace. Seller customers could *invite their own prospects* to state needs (a "tell us what you need" link in every email), making declared intent a feature of outreach before Exchange liquidity exists. The firewall still applies.
2. **Evidence graph as a product.** Every claim is sourced and dated. That is a reusable asset: change alerts ("the pricing page changed", "they're hiring a RevOps lead") sold as monitoring to account managers and CS, not only to SDRs.
3. **Retention and expansion motion.** The same loop pointed at *existing customers* (sources, triggers, champion moves via ML-3) gives churn-risk and expansion signals: a second buyer (CS) and a second budget.
4. **Agency multi-tenant mode.** Projects plus Exchange supply suggest a "Huntloop for agencies" tier: white-label reports (the share report already prints), per-client projects, per-client billing.
5. **Prove-it pricing.** The learning loop measures what worked with holdouts. A plan that prices per *qualified meeting* or offers outcome guarantees would be credible here in a way it is not for list vendors. Needs live data first.
6. **Open-web discovery.** `web.search` + own reader + Haiku extraction could find companies Apollo does not index (new startups, non-US SMEs), reducing vendor dependence and cost.
7. **Network effects without sharing data.** Aggregate, k-anonymous learning across workspaces ("triggers that converted in your category") is a privacy-safe network effect. It needs a legal basis and opt-in.
8. **Cost structure.** The Batches API, medium effort, reading each site once and Haiku pre-screens before Opus could cut the per-run AI cost several-fold. That changes which plans are viable.
9. **B2C, carefully.** The personal workspace and Exchange's personal buyers are the only consumer surfaces. A consumer "concierge" for big purchases (agencies, contractors, software for freelancers) could reuse intake + matching + firewall. It is high legal and quality risk; validate with the Phase 0 manual test first.
10. **Assistant as the interface.** With actions logged in `assistant_runs` and approvals already the norm, "Ask Huntloop" could become the primary daily surface: one chat that proposes the day's queue, drafts and approves in bulk.

**Assumptions to challenge:**

- "Bring your own mailbox only" limits volume teams.
- "No public API" may block agency and CRM partners.
- "Opus at high effort everywhere" may be unnecessary for most qualification.
- Activation depends on paid vendors on day one. A "qualify your own list" path with only an AI key is cheaper to launch.

---

## 13. Questions and decisions for the founder

| # | Question | Why it matters | Alternatives |
|---|---|---|---|
| 1 | **Which engine driver?** | Nothing runs without it | Inngest (recommended in docs) · Vercel Pro minute cron · external cron service · keep GitHub (unreliable) |
| 2 | **Billing: Stripe now, or remove pricing until launch?** | Can't take money; pricing implies you can | Stripe Checkout + portal · manual invoicing for design partners · remove pricing and `STRIPE_*` |
| 3 | **Bound spend in money per plan?** | A $99 plan could cost ~$900 in AI | Money cap per plan · per-run pricing · cheaper models or effort |
| 4 | **Launch market and lawful basis** (GDPR, ePrivacy, India, US) | Decides whether EU prospecting is allowed and what the legal pages say | US-first · India-first · EU with LIA + DPAs |
| 5 | **Supply the 15 legal facts and pick a lawyer** | Legal pages and sign-up agreement stay hidden | — |
| 6 | **Public or private repository?** | Internal audits are public | Private repo · move `audit/` to `strategy/`-style untracked |
| 7 | **What does each autonomy level mean? Allow unattended sending at all?** | Levels 0–1 and 3–5 behave alike; legal exposure | Collapse to 3 levels · keep 6 with distinct behaviour · no unattended sending at launch |
| 8 | **Exchange: when, where, which category?** (EX-1…EX-10) | Second product; controller obligations | Keep off until seller loop proven · run the Phase 0 manual demand test · launch one category |
| 9 | **HubSpot: may its stage overwrite Huntloop's status?** | Two-way sync design | Evidence-only (today) · HubSpot wins for stages after Contacted · per-workspace choice |
| 10 | **Firecrawl: accept a US-only DPA and the no-bypass stance; set a spend cap** | JS-page reading | Firecrawl · Spider or Jina · no rendering |
| 11 | **Default retention for contacts and deleted workspaces** | Purge never runs today | 30 / 90 / 365 days; per-plan |
| 12 | **Who is the first customer profile?** (founder-led sales vs SDR teams vs agencies) | Drives onboarding defaults, pricing, first category | — |
| 13 | **Mailbox ownership when a member leaves** | A departed member's mailbox keeps sending | Pause automatically · transfer to an admin · require reconnect |
| 14 | **Round-robin assignment, SSO/SCIM, Slack: in or out for v1?** | Enterprise readiness vs focus | Defer all (current) · Slack only |
| 15 | **The new pixel companion: brief and timing** | Already announced as being rebuilt | — |
| 16 | **Data vendors beyond Apollo, Hunter and ZeroBounce?** | Coverage outside the US, cost | Add one EU/India vendor · open-web discovery first |

---

## 14. Glossary (plain language)

| Term | Meaning |
|---|---|
| **Workspace / organization (org)** | One customer account (`organizations`); everything is scoped to it |
| **Project** | A layer inside a workspace (e.g. one client or product) with its own context and, optionally, members-only visibility |
| **ICP** | Ideal customer profile: who you sell to (segments, sizes, regions, triggers, titles) |
| **Persona** | A buyer role inside the ICP (title patterns, seniority, pains) |
| **Opportunity** | One company × one ICP, scored and evidenced. The product's main object (there are no "leads") |
| **Evidence / claim** | A stored statement labelled **fact** (seen at a source), **inference** (a model concluded it) or **unknown** |
| **Trigger** | A dated event that makes now a good time (hiring, funding, launch, page change) |
| **Why now** | A short reason, citing evidence, for contacting a company now |
| **Eight dimensions** | ICP fit, problem severity, evidence strength, trigger strength, trigger freshness, buying likelihood, product relevance, decision-maker accessibility |
| **Priority** | HOT / WARM / WATCH / IGNORE, always with a reason |
| **Scoring rule** | A workspace rule that adjusts the score, floors a priority or vetoes. It never changes a dimension |
| **Needs you** | The ranked to-do queue: replies, approvals, due steps, quiet deals |
| **Campaign / sequence / step / enrollment** | Outreach container / ordered steps / one email, wait or condition / one opportunity's run through a sequence |
| **Autonomy level** | 0–5 per campaign: how much Huntloop may do without asking |
| **Suppression** | Do-not-contact record (bounce, unsubscribe, complaint, manual), kept as a hash after erasure |
| **Engine / tick / sweep** | Background worker / one run of the queue / enqueuing scheduled work |
| **Request column** | A database field a screen sets to ask the engine for work on the next tick |
| **Worked example** | Labelled sample output shown when no AI key is configured; never saved as real |
| **Learning loop / experiment / holdout** | Proposing changes from outcomes; testing them against a group that doesn't get the change; keeping or reverting by the data |
| **Memory / preference** | Notes the AI may use: workspace memories (citable) and personal preferences (style only) |
| **Exchange** | Buyer-side marketplace (off): buyers state needs, suppliers are matched, introductions by mutual consent |
| **Firewall** | Rule that Exchange-declared data never goes to enrichment or cold outreach |
| **Visibility level 0–3** | How much a buyer's request a supplier may see (counted only → open to intros) |
| **RLS** | Row-level security: Postgres rules that decide which rows each user may see or change |
| **aal2** | Session that has passed the second sign-in step |
| **Provider / capability** | An external data vendor / one thing it does (company.search, person.email, email.verify, web.render…) |
| **Demo mode** | The app running on built-in sample data when no database is configured |

---

## 15. Source references

**Code (read or extracted in this audit):**

- `apps/web/proxy.ts`, `apps/web/lib/navigation/registry.ts`, `apps/web/lib/protected-routes.ts`, `apps/web/lib/data/engine.ts`
- `apps/web/app/(onboarding)/welcome/**` (page, actions, building/actions, review)
- `apps/web/app/(app)/[org]/**` (all pages, actions by script)
- `apps/web/app/api/**`, `apps/web/vercel.json`
- `packages/jobs/src/{registry,runner,queue,first-run}.ts`, `packages/jobs/src/handlers/*` (producer graph by script), `packages/jobs/src/web/render.ts`
- `packages/ai/src/models.ts`, `packages/ai/src/tasks/*`, `packages/ai/src/{client,task}.ts` (diff)
- `packages/providers/src/adapters/firecrawl.ts`
- `packages/db/migrations/*` (names and `create table` statements)
- `.github/workflows/*`, `package.json`

**Docs:**

- `README.md`, `HUNTLOOP_MASTER_SYSTEM_GUIDE.md`, `COMMAND.md`, `CHANGELOG.md`
- `docs/status/{README,owner-actions}.md`
- `docs/product/{what-it-is,audiences,vision-and-principles,plans-and-quotas,marketplace-spec,discovery-network-brief,discovery-network-build-plan}.md`
- `docs/decisions/{README,web-reading,exchange}.md`
- `audit/pass-24/{README,00_SUMMARY,01_SYSTEM_MAP,02_FEATURES,05_ENV,06_PLAN,07_COSTS}.md`
- `strategy/master-loop-report-2026-12-06.md`, `strategy/onboarding-journey-2026-12/README.md`
- `design/redesign/APPROVAL.md`

**Live:** `https://huntloop.pro/api/health` (7 Dec 2026), `gh run list` (CI, Release, Migrate, Engine tick).

**Memory notes (owner decisions):** work on `main`, projects layer (4 Dec), home v2 (5 Dec), tour hero (6 Dec), pixel companion rebuild (6 Dec), Firecrawl built (7 Dec), complete without asking (6 Dec), design taste.

**Not used:** the PDFs and the `Huntloop-Documents/` exports (derived from the Markdown above), full past-session transcripts, and the Vercel, Supabase and GitHub dashboards.

*End of report.*
