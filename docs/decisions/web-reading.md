---
description: >-
  How Huntloop reads the web: what our own fetcher keeps doing, what we build,
  and the one narrow job we hand to Firecrawl. Proposed 7 Dec 2026.
---

# Reading the web: our fetcher plus Firecrawl for the hard cases

> **Layer:** Internal · **Audience:** engineering, owner · **Status:** ✅ Accepted; phases 1–6 built in code (7 Dec 2026). Rendering stays off until the owner sets `FIRECRAWL_API_KEY` and applies 0097

## The decision in one paragraph

Keep `packages/jobs/src/fetch.ts` as the way Huntloop reads the web. Build the
missing pieces that don't need a browser ourselves: robots.txt, reading several
pages of one company's site, cleaner text and PDFs. Add **Firecrawl** as a new
provider behind `packages/providers`, used **only** when a page turns out to be
a JavaScript shell our fetcher can't read. It is off until a key is set and
stays inside the existing budget, ledger and breaker.

**Rejected:**

- **Build all of it ourselves, a headless browser included.** Running untrusted
  JavaScript on our workers, plus a browser binary on serverless, is a large
  security and operations burden for something that isn't the product.
- **Use Firecrawl for everything.** We would pay per page for feeds and static
  pages we already read for free. Every customer's target list would also pass
  through a third party, and one vendor outage would stop every scan.

***

## Where Huntloop reads the web today

| # | Caller | What it reads | What the gap costs |
|---|---|---|---|
| 1 | `handlers/scan-source.ts` | A source URL: a feed or one page | JavaScript pages fail as "unfetchable"; PDFs are refused |
| 2 | `page-change.ts` (from scan-source) | One page, diffed by sentence hash | Can't watch JavaScript-rendered pricing or careers pages, which are the pages it exists for |
| 3 | `handlers/profile-company.ts` | The **homepage only**, scanned for tags (HubSpot, Calendly, Stripe…) | Misses tags on /pricing, /demo and /contact; misses everything on JavaScript sites |
| 4 | `handlers/fetch-company-signals.ts` + `ats.ts` | Greenhouse, Lever, Ashby and Workable job boards | Works. Careers pages on other systems are not read |
| 5 | `memory/actions.ts`, `exchange/actions.ts` | A URL a user pastes | JavaScript pages and PDFs fail in front of the user |
| 6 | `research-company`, `research-competitor`, `public-research.ts` | Claude's `web_fetch` tool (`packages/ai/src/client.ts`), at most 5 pages of 20k tokens each | Every page costs Opus input tokens on every run; no robots.txt; nothing cached between runs; the model chooses which pages to read |

Row 6 is the expensive one. Whatever we build for rows 1–5 should also feed the
research model, so the model stops being our most costly crawler.

***

## Architecture

```mermaid
flowchart TD
  C[Caller: scan, profile, research, paste] --> R[readPage / readSite<br/>packages/jobs/src/web/]
  R --> RB{robots.txt allows?}
  RB -->|no| X[Refused: the site asks not to be read]
  RB -->|yes| F[fetchPage: SSRF-guarded, capped]
  F --> T{Content type}
  T -->|feed| E[extract: RSS / Atom / JSON Feed]
  T -->|PDF| P[pdf text]
  T -->|HTML| H[htmlToMarkdown]
  H --> S{JavaScript shell?}
  S -->|no| OUT[ReadPage]
  S -->|yes| PV[callProvider 'web.render'<br/>Firecrawl adapter]
  PV -->|configured, budget left| OUT
  PV -->|refused| OUT2[ReadPage, marked needsBrowser]
```

A new folder, `packages/jobs/src/web/`, holds the shared parts. `fetch.ts` and
`extract.ts` keep their current behaviour and tests; the new code wraps them.

### The one new type

```ts
interface ReadPage {
  url: string;              // after redirects
  title: string | null;
  markdown: string;         // headings, lists and tables kept
  text: string;             // what extract() produces today, for hashing and diffs
  publishedAt: string | null;
  via: "fetch" | "render";  // render = Firecrawl, so a ledger row exists
  needsBrowser: boolean;    // a JavaScript shell we could not render
  truncated: boolean;
}
```

***

## Phases

Each phase ships on its own and leaves Huntloop working.

> **Built (7 Dec 2026): phases 1–3,** in `packages/jobs/src/web/`. What
> differs from the text below:
>
> - **robots.txt that answers 5xx or not at all** refuses the page for now
>   (retryable), as RFC 9309 §2.3.1.4 requires, rather than allowing it. A 4xx
>   still means "no rules".
> - **Robots cache and pacing are per process,** not a table and not in the
>   runner's claim step. One tick's jobs share them; two workers on the same
>   host at once is a rare overlap of two polite crawlers.
> - **The PDF reader** is the one Memory uploads already used, moved from
>   `apps/web/lib/document-text.ts` to `@huntloop/jobs/pdf` so its
>   decompression-bomb guard has one home.
> - **`profile_company`** reads the homepage, pricing and contact/demo pages
>   fresh (it needs markup the cache does not keep) and refreshes the cache.
> - **Research site-first is built, behind a flag:** with
>   `HUNTLOOP_RESEARCH_READS_SITE=1`, `research_company` reads the site with
>   `readSite` (about, pricing, customers, integrations, security; 6 pages,
>   the 7-day cache, up to 3 renders) and gives the model the pages as
>   untrusted blocks (12,000 characters a page, 60,000 in all); its own
>   `web_fetch` drops to `max_uses: 2`. A fact citing a supplied page is
>   grounded against it. A site that cannot be read falls back to the model
>   fetching. Off until `npm run compare-research -- --file companies.txt`
>   (20 known companies, both ways, cost and fact counts) says it is as good.
>   The same flag covers competitor research, onboarding research and the
>   public research page (the public page reads without rendering: there is
>   no workspace to bill a render to).
> - **Careers pages off the four ATSs** are suggested as sources by
>   `fetch_company_signals`: pending (`is_enabled = false`), never twice for
>   one address.
> - **`site_reads`** is migration 0095. Until it is applied, every site read
>   is a cache miss and nothing else changes.

### Phase 1: Be a polite crawler (S)

Needed whether or not Firecrawl is ever turned on.

- **`web/robots.ts`:** fetch and parse `/robots.txt` through `fetchPage`
  (64 kB cap), match our `HuntloopBot` user agent with `*` as the fallback,
  honour `Disallow`, `Allow` and `Crawl-delay`. Cache it per host for 24 hours
  in memory, plus a small table if workers don't share memory. If robots.txt
  can't be fetched (404 or 5xx), allow; that's the convention.
- **Per-host pacing:** at most one request per host at a time, a 1-second
  minimum gap or the `Crawl-delay`, whichever is longer. Enforced in the job
  runner's claim step for `scan_source` and in `readSite`.
- **Callers:** every row in the table above. A page refused by robots.txt is a
  permanent failure for that source, with a message the user can act on.
- **Model fetching:** robots.txt can't be enforced inside Claude's `web_fetch`.
  Phase 3 removes most of that path.
- **Tests:** a robots parser fixture suite (wildcards, `$`, longest match wins,
  agent groups) and a scan-source test showing a disallowed path is refused.

### Phase 2: Better text, plus PDFs (S–M)

- **`web/markdown.ts`:** HTML to Markdown with no browser. Drop `nav`,
  `header`, `footer`, `aside`, `script`, `style`, `form`, cookie banners and
  elements whose role or class says navigation. Keep `h1`–`h4`, lists,
  tables, links and `main`/`article` when present. Hand-rolled, like the
  feed parser, or a small audited library; the input is hostile either way.
- **`text` stays the same,** so content hashes, deduplication and
  page-change fingerprints don't shift and fire a wave of false "page changed"
  events. Only new fields use the Markdown.
- **PDFs:** accept `application/pdf` up to 10 MB in `scan-source` and in pasted
  URLs; extract text with a maintained parser that doesn't execute anything.
  Fixes `UnreadableContent` for filings, case studies and decks.
- **Tests:** golden fixtures from real page shapes (marketing page, pricing
  table, blog post, docs page), each with expected Markdown.

### Phase 3: Read a company's whole site (M), the biggest win

**`web/site.ts`: `readSite(domain, { want, maxPages })`**

1. Read the homepage. Collect same-site links from `nav`, the header and the
   footer.
2. Read `/sitemap.xml` (and a sitemap index, one level deep, capped at
   2,000 URLs) if robots.txt or the homepage lists one.
3. Score candidate paths against what the caller wants: `pricing`, `about`,
   `customers`/`case-studies`, `careers`/`jobs`, `security`/`trust`,
   `integrations`, `blog`/`news`/`press`, `contact`/`demo`.
4. Read the best page for each wanted kind; **default 8 pages, hard cap
   15**, same registrable domain only, every hop through `fetchPage` and
   robots.txt.
5. Cache the result per domain for 7 days in a new `site_reads` table: page
   URL, kind, content hash and Markdown, plus a retention job. This is the one
   new copy of third-party text, so it gets the same retention treatment as
   `source_documents`.

**Callers that switch to it:**

- **`profile-company`** runs `detectSiteFacts` across homepage, pricing, demo
  and contact instead of the homepage only. More facts, same evidence rows,
  each citing the page it was found on.
- **`research-company`, `research-competitor` and public research** get the
  site's pages as Markdown in `userContent`, and `fetchDomains` shrinks to an
  escape hatch with `max_uses: 2`. The model reads pages it's given instead of
  wandering. Expected effect: fewer tokens per run, cacheable input, robots.txt
  respected, and the same company never read twice in a week. **Measure it:**
  run 20 known companies both ways and compare cost and the research-quality
  checks before switching over.
- **Careers pages not on the four applicant tracking systems:** when
  `readSite` finds a careers page and `ats.ts` finds no board, record the
  careers page as a source the user can watch (a suggestion, never added
  silently, the same rule as `discoveredFeeds`).

> **Built (7 Dec 2026): phases 4–6,** with audit pass 24's corrections
> (`audit/pass-24/08_WEB_READING.md`). What differs from the text below:
>
> - **The adapter** (`packages/providers/src/adapters/firecrawl.ts`) calls
>   `/v2/scrape` only, pins `proxy: "basic"` and **discards any page the
>   vendor reports fetching through another proxy**, since the default `auto`
>   mode would silently get past a 401/403/429. The site's own status is
>   reported, so a 403 stays a refusal. `maxAge` is 0 for page-change scans
>   and a day otherwise. Never `/extract` (removed by the vendor 10 Dec 2026),
>   `/agent`, `/crawl` or JSON mode.
> - **Shell detection** is `looksLikeJavaScriptShell` in `web/read.ts`
>   (built with phase 2), not a separate `shell.ts`.
> - **Rendering is a hook** (`web/render.ts`): `readPage`/`readSite` take a
>   `render` option; `scan_source` and pasted links build one with
>   `providerRenderer`. Each runs `assertFetchable` and robots.txt before the
>   vendor is asked. A refused or failed render never fails a scan; the
>   source records `needs_browser` and why.
> - **Page-change baseline:** a page read a new way (shell → rendered or the
>   reverse) starts a new fingerprint instead of reporting a change.
> - **Plan allowance:** migration 0097 adds a `render` plan limit and a
>   four-argument `reserve_provider_credit`; a renderer's spend counts against
>   `render`, not `enrich`. Seeded at 50 / 2,000 / 20,000 for Free / Growth /
>   Scale, an operator edit in `plans.limits`.
> - **Settings → Data providers** does not exist as a screen; the health
>   endpoint reports `pageRendering`, `npm run live-check` checks the key, and
>   `/ops` shows `web.render` in the provider panels plus a Web reading panel.
> - **Research jobs** are still on Claude's `web_fetch` (now with
>   `allowed_callers: ["direct"]`); the 20-company comparison needs keys.

### Phase 4: Firecrawl for JavaScript pages only (M)

**Detecting a JavaScript shell** (`web/shell.ts`): a 2xx HTML response whose
extracted text is under ~400 characters while the markup is mostly
`<script>`, or which contains an empty app root (`<div id="root"></div>`,
`__next`, `ng-app`) or a "please enable JavaScript" `<noscript>`. Pure
function, fixtures for each framework.

**The provider.** Huntloop already has a vendor seam with budget, cache,
breaker and ledger. Firecrawl goes through it like Apollo does:

- New capability **`web.render`** in `packages/providers/src/contract.ts`.
  Input: URL. Output: `{ url, title, markdown, status }`.
- **`adapters/firecrawl.ts`:** env var `FIRECRAWL_API_KEY`; scrape endpoint,
  Markdown only, main content only, **no stealth or anti-bot proxy modes**
  (see Out of scope); `verifyCredentials()` for the existing configuration-time
  check; 1 credit per page, recorded the same way Apollo's credits are.
- **Cache TTL 24 h.** A rendered page is reused by every caller and org that
  asks within a day: the scan, the profile and the research of one company
  cost one render.
- **SSRF:** Firecrawl fetches from its own network, so our address check
  doesn't protect our infrastructure from it. The risk becomes "we asked a
  vendor to read an internal URL". Run `assertFetchable` on the URL before
  calling it anyway, so the same URLs are refused either way.
- **The exchange firewall** (`refusesExchange`) runs before the provider is
  called, as it does today before the site is read.
- **Migration:** add `'web.render'` **and `'company.signals'`** to the
  `provider_accounts.capability` check. `company.signals` is missing today:
  0011 lists five capabilities and no later migration widens it, so
  `verifyCredentials()` in `registry.ts` fails its upsert for
  `company.signals` on every check and only logs a warning. Apollo's signals
  credential status is never recorded. One migration fixes both. **Owner
  applies.**

**When it's used:** only when `readPage` sees a JavaScript shell *and* the
capability is configured *and* the org's budget allows it. Otherwise the page
comes back with `needsBrowser: true` and the UI says so plainly: *"This page
is built in the browser. Huntloop can read it with page rendering, which uses
credits."*

**Where it's turned on, by default:**

| Caller | Renders? | Why |
|---|---|---|
| `scan-source` / page change | Yes, on each scan of a page flagged as a shell | Pricing and careers pages are the main reason |
| `readSite` | Yes, capped at 3 rendered pages per site read | Most of a company's site is usually static |
| Pasted URLs (memory, exchange) | Yes, once | The user is waiting |
| Feeds and job-board JSON | Never | Already structured |

### Phase 5: Showing it to users and ops (S)

- **Sources screen:** a source that needs a browser shows that state, its
  credit cost per scan, and a switch to allow rendering for it.
- **Settings → Data providers:** Firecrawl appears with the others: status,
  credentials check, monthly credit limit.
- **`/ops` Engine screen:** `web.render` calls, cache hit rate, robots.txt
  refusals, and pages still flagged `needsBrowser` with no provider.
- **Plans (`apps/web/lib/data/plans.ts`):** rendered pages per month as a plan
  limit through `usage_counters`, like other credits. Numbers are the owner's.

### Phase 6: Legal and docs (S, mostly owner)

- `/legal/subprocessors`: add Firecrawl (purpose: rendering public web pages;
  data sent: page URLs, which can reveal which companies a customer
  researches; location as their DPA states).
- `docs/legal/ropa.md` and `docs/legal/compliance-register.md`: add the
  processing; `site_reads` retention.
- `docs/architecture/providers.md`: seven capabilities, four adapters.
- This page moves to ✅ in the decision log.

***

## Out of scope, on purpose

- **Getting around a site that blocks us.** Firecrawl offers stealth and proxy
  modes that defeat bot protection. Huntloop identifies itself, respects
  robots.txt, and relies on legitimate interests for its processing; quietly
  bypassing a site's own blocking undercuts all three. A 403 or a challenge
  page stays a failure with a clear message. Changing this is an owner and
  legal decision, not an engineering one.
- **Crawling whole sites without limits.** `readSite` reads at most 15 chosen
  pages. Huntloop needs a company's key pages, not an index of the web.
- **Logged-in pages, LinkedIn and anything behind a login.** Never.
- **Screenshots.** No current feature needs them.

## Open questions for the owner

1. Firecrawl account and API key, and a **monthly spending cap** on their side
   as well as ours.
2. Sign Firecrawl's DPA and check its transfer basis (EU–US Data Privacy
   Framework or SCCs). Item C-2 in the compliance register applies.
3. Rendered-page allowance per plan.
4. Apply the `web.render` capability migration.
5. Confirm the stance in "Out of scope" on blocked sites.

## Order and size

| Phase | Size | Needs the owner? |
|---|---|---|
| 1 Polite crawler | S | No |
| 2 Markdown + PDFs | S–M | No |
| 3 Read the whole site | M | Migration for `site_reads` |
| 4 Firecrawl adapter | M | Key, DPA, migration; ships switched off without them |
| 5 UI and ops | S | Plan numbers |
| 6 Legal and docs | S | Subprocessor listing, DPA |

Phases 1–3 deliver most of the value and need no vendor. Phase 4 can be built
and merged switched off, then turned on the day the key and DPA exist.
