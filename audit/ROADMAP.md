# Implementation roadmap

The [backlog](BACKLOG.md) sequenced. Four releases, ordered by one rule:

> **Nothing that costs money or leaks data ships un-instrumented, and nothing
> gets upgraded before something can tell you it broke.**

That single rule produces most of the ordering below. Sentry comes before CSP
because a CSP needs somewhere to send violation reports. Playwright comes
before the Next 16 upgrade because upgrading a framework with no end-to-end
tests is how a subtle regression reaches production. Rate limiting comes before
the live queries because the expensive paths should be bounded before more of
them exist.

Effort totals assume one engineer. They are the sum of the tasks, with no
allowance for review, discovery, or the live-Supabase dependency — treat them
as a floor.

---

## R0 — Done

Shipped during the audit. Baseline for everything below. R1 steps 1–2 have
since landed too; see that section.

**The critical fix:** model calls now refuse when the caller's org cannot be
resolved. Before this, any caller naming an org slug they didn't belong to got
a real Opus call with `web_fetch`, billed to us and recorded against nothing.

Also: security headers · `error.tsx` / `global-error.tsx` / `not-found.tsx` ·
`robots.ts` / `sitemap.ts` / `metadataBase` / Open Graph · crawler routes
excluded from the auth guard · 12 dead nav links marked unbuilt ·
documentation reconciled with reality · **`scripts/audit.mjs`, 32 checks,
gating CI**.

The last one is the durable part. Every finding closed above now has a check
behind it, so it fails a build rather than reappearing quietly.

---

## R1 — Make it safe to run in production · **Done**

**Goal:** the app can be exposed to real users and real money without anything
unbounded or unobserved.

| Order | Task | Status |
|---|---|---|
| 1 | **ANL-01a** Sentry | **Done** — server, edge, and client |
| 2 | **API-02** Rate limiting | **Done** — Postgres fixed-window, per-user and per-org, 7 tests |
| 3 | **RL-01** Close the unlimited-demo-mode configuration | **Done** — refuses when unenforceable *and* production |
| 4 | **API-01** `zod` on action inputs | **Done** — shape and bounds; found a `FormData` coercion bug |
| 5 | **API-02b** Magic-link limits | **Done** — no code needed; Supabase enforces them, documented |
| 6 | **UI-06** Render refusals as `RateLimited` | **Done** |
| 7 | **SEC-03** Nonce CSP | **Done** — report-only, with a rehearsed path to enforcing |
| 8 | **REPO-06** `npm audit` in CI | **Done** |
| 9 | **SEO-05** `app/icon.svg` | **Done** |

**Exit criteria, and where each stands:**

- `npm run audit:site` has zero `SEC-*` warnings — **met.**
- A deliberately thrown error appears in Sentry — **not met.** Needs a real
  DSN, and it is still the first thing to do after provisioning, because the
  wiring is verified only by build and types. The CSP report endpoint depends
  on it too.
- A load test against `analyzeUrlAction` is bounded — **not run.** The limiter
  is proven at the database level by seven tests; nothing has driven it through
  HTTP.

---

## R2 — Make it real · **Done**

**Goal:** the product stops rendering fixtures and starts being testable
against real rows.

| Order | Task | Status |
|---|---|---|
| 1 | **TEST-02** Playwright | **Done** — 68 tests, desktop + mobile, gating CI |
| 2 | **TEST-02b** Scripted-client tests for `lib/ai/*` | **Done** — SEC-01 is now "cannot regress", verified by falsification |
| 3 | **FEAT-02** Live opportunity queries | **Done** — both loaders return rows; seeded by `npm run db:seed` |
| 4 | **FEAT-04** Role-aware UI | **Done** — shipped against fixtures, live branch written |
| 5 | **PERF-01** `next/link` | **Done** |

Steps 1, 2, 4 and 5 landed ahead of the ordering, because none of them needed a
database. Step 3 waited, and the waiting was the right call: the join it would
have produced was wrong in three ways that only running it revealed — an
embed PostgREST cannot follow, a uuid comparison against a URL segment, and
soft deletes filtered at one level of a two-level result. All three are now
comments beside the code that handles them.

What unblocked it was not a credential. The credentials were already in
`apps/web/.env.local`; what was missing was *rows*. `npm run db:seed` is that,
made repeatable.

**Exit:** `audit.mjs` `FEAT-FIXTURE` passes — **met**. The audit now runs 36
checks with 0 failing and **0 warnings**.

Connecting to the project produced two new defects, both fixed:

- **`FEAT-07`** — closing `FEAT-02` silenced the demo-data banner, which was
  the only thing marking the Command Center's hard-coded pipeline figures as
  invented. A database made the §7 problem worse. `DemoFigures` has no quiet
  state; `FEAT-DEMO` fails the build without it.
- **`DB-04`** — a schema with `0001`–`0004` applied and `0005` missing reported
  as fully applied, so every screen rendered live rows while every model call
  threw. `npm run db:doctor` is the standing check.

Both are the argument for the release: neither was visible to four passes of
review, and both appeared within minutes of a real connection.

---

## R3 — Make it observable and pleasant · **Done**

| Order | Task | Status |
|---|---|---|
| 1 | **ANL-01b** PostHog — onboarding funnel first | **Done** — server-side, 0 kB of client bundle |
| 2 | **ANL-02** Cost dashboard over `ai_runs` | **Done** |
| 3 | **SEC-07** Next 15 → 16 | **Done** — all three advisories cleared |
| 4 | **UI-04** Fonts | **Done** — Inter and JetBrains Mono self-hosted |
| 5 | **UI-05** `loading.tsx` | **Done** — three route segments |
| 6 | **A11Y-01/02/03** | **Done** |
| 7 | **PERF-02** Auth off the client SDK | **Done** — 217 kB → 151 kB |

**On the ordering:** the Next upgrade stayed at position 3, after R2 delivered
Playwright, and that was the right call — it needed three follow-on changes
that were all silent, and the browser suite is what proved the app still
worked. See the fourth pass in VERIFICATION.md (archived at the `pre-cleanup` tag).

**Exit:** onboarding drop-off is instrumented per step. Spend per org has a
screen. Zero high-severity advisories. All met — though the funnel emits
nothing until `NEXT_PUBLIC_POSTHOG_KEY` is set, and the spend screen shows demo
figures until there is a database.

---

## R4 — Position it · mostly done

**Goal:** the product has a front door.

| Task | Status |
|---|---|
| **SEO-04** Decide what `/` serves | **Done** — redirects to `/login` |
| **DB-02** Backup / PITR / recovery | **Documented, not rehearsed** — `docs/OPERATIONS.md` |
| **DB-03** Generated Supabase types in CI | **Designed, blocked** — needs a project ref, and would be CI's first secret |
| **REPO-07** Branch strategy | **Done** — `CONTRIBUTING.md`; protection still needs a repo admin |
| **API-03** API versioning | **Decided** — no public API; Server Actions are not one. Recorded in `docs/OPERATIONS.md` |
| **ANL-03** Feedback link | **Done** — renders only when `NEXT_PUBLIC_FEEDBACK_URL` is set |

`/` now redirects to `/login`, which is the honest minimum for an
authenticated product with no public content: it stops the internal component
gallery being the canonical URL, the Open Graph `url`, and the first thing
every crawler and visitor saw.

A real landing page is `SEO-06` in the backlog rather than a line here, because
it is a marketing project with an effort range from a day to a fortnight and
padding an engineering roadmap with it helps nobody.

Once there is public content, re-run Phase 8 properly — the content-SEO half
of that phase is genuinely N/A today, and will not be then.

---

## R6 — Build the surface map · **Done**

**Goal:** the sidebar stops being a map of intentions. Every destination is a
screen that reads real rows and writes real ones.

Twelve modules, each following the shape the Product screen established: a
loader in `apps/web/lib/data/` with a live branch and a demo branch, a zod
schema, server actions co-located with the page, and a client form. The
`unbuilt` flag came off each nav entry in the change that added its page —
seventeen of seventeen are now gone.

| Module | Backed by |
|---|---|
| Settings · Organisation | `organizations` |
| Settings · ICP + personas | `icps`, `personas` |
| Companies | `companies`, with `opportunities` and `people` counts |
| Imports | CSV → `companies`, `people`, `contact_points` |
| Sources | `sources` — replaced the last fixture-backed screen |
| Members · Assignments | `memberships`, `opportunities.owner_id` |
| Pipeline | `opportunities.status` |
| Outreach | `campaigns`, `sequences`, `sequence_steps`, `mailboxes` |
| Inbox | `threads`, `messages`, `message_events` |
| Intelligence | `evidence`, `company_triggers`, `ai_decisions` |
| Memory | `memories`, respecting the §37 scope constraint |

**Four defects that only building found**, none of which a type or a build
would have caught:

- **`ICP-01`** — the seed wrote `criteria` as `{industries, employee_count,
  signals}` while the only reader looked for `{segments, sizes, regions,
  triggers}`. jsonb accepted both, the reader degraded every missing key to an
  empty list exactly as designed, and so on a seeded project `qualify` and
  `why_now` judged every company against an ICP asserting *nothing* — in a tone
  that reads as a finding. The one shape that must never disagree is the one
  both sides call the same thing.
- **`ROLE-01`** — `0001` guards `organizations` and `memberships` at `admin`
  while everything else sits at `member`, and nothing above the database knew.
  A member renaming the org got a Postgres policy error where a sentence
  belongs. `mutate()` grew a `minRole`.
- **`UI-08`** — the pipeline board let the whole document scroll sideways,
  dragging the sidebar with it. `overflow-x: auto` only clips what it is the
  containing block for, and the `sr-only` spans inside it were positioned
  against an ancestor further up. Invisible in every direction you would
  normally look: nothing renders on screen, every computed style reads
  correctly, and the offenders are 1px wide. The mobile Playwright project
  caught it.
- **`FEAT-08`** — the Sources screen reported "22 opportunities produced" per
  source, invented. The real quantity is evidence attributed to the source, and
  it is zero for every one of them, because nothing scans yet. It says zero.

**What is deliberately not built**, and says so rather than rendering a control
that cannot work: scheduled scanning, sending an email, connecting a mailbox,
and inviting a user. Each needs something outside the app — a scheduler, an
OAuth flow, or the service-role key `apps/web` may not import.

**Exit:** `npm run verify` clean — 38 audit checks, 0 failing, 0 warning; 100
unit tests; 128 Playwright tests across desktop and mobile. Plus
`scripts/check-queries.mjs`, which runs all 19 loader SELECTs against the live
project: the roadmap's own record of R2 is that three of one loader's joins
were wrong in ways only running them revealed, and that is not a mistake worth
making twice across twelve more.

---

## R5 — What only provisioning unblocks

Nothing in this release is engineering-limited. Every item is waiting on a
credential or a hosted service, and they are listed here so that the roadmap
does not read as though work remains where it does not.

| Needs | Unblocks |
|---|---|
| `ANTHROPIC_API_KEY` | `AI-01` — four tasks that have never called the real API |
| A Sentry DSN | `OPS-01` — a week of quiet CSP reports, then `CSP_ENFORCE=true` |
| `DATABASE_URL` (the database password) | `PERF-04`, because PostgREST cannot return a query plan; `DB-03`; and applying future migrations from the command line rather than by hand |
| `NEXT_PUBLIC_POSTHOG_KEY` | The onboarding funnel emitting anything at all |
| One query in the SQL editor | `DB-05b` — `select * from cron.job`, the only way to see whether `0006` scheduled |
| A second seeded org, or a hosted test project | `TEST-02c` — the membership-guard 404 needs an org the user is *not* in |
| The engine running, and `ANTHROPIC_API_KEY` | The learning loop on live data: findings, experiments, daily verdicts, guardrails, automatic revert, habit tests and drift checks. Built and validated in simulation ([The learning loop](../docs/architecture/learning-loop.md)); migrations 0081 and 0082 apply on push, and nothing in the loop still waits on code |

Two rows have now left this table. "A migrated Supabase project with seed data"
went when the project was connected and `npm run db:seed` made the rows
repeatable. "`0005` + `0006` applied" went in the sixth pass: all five are
applied, and the limiter was driven against the live project rather than
inferred from a name PostgREST exposes.

**Nothing on this list blocks another item on it.** That is new. The graph
below used to have a root; it now has four independent leaves, and each one is
a credential rather than a decision.

See AGENT-REACH.md (archived at the `pre-cleanup` tag) for the full account of what only a human
can provide.

---

## Re-audit cadence

The program is only worth what its last run proved.

| When | What |
|---|---|
| Every PR | `npm run audit:site` — automatic, gating |
| Every release | Re-run the phases the release touched. Add a script check for each finding closed |
| Quarterly | Full 10-phase pass. Update `FINDINGS.md`, re-baseline the backlog |
| On new integration | Phase 5 in full, plus Phase 1 for the new configuration surface |

The quarterly pass exists to catch what a script cannot: whether the
information architecture still matches the product, whether the roadmap is
still the right one, and whether decisions recorded as **Accepted** are still
the right trade-offs. Three are on file today — re-examine each one rather than
assuming it carries forward.
