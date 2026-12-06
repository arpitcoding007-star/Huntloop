# Pass 24 · Web reading: Firecrawl and the alternatives

> Checked against each vendor's own documentation and pricing pages on 7 Dec 2026. Sources are listed at the end. Anything marked **unverified** was not settled by a primary document. This page supersedes parts of [docs/decisions/web-reading.md](../../docs/decisions/web-reading.md), which was written earlier the same day from memory. The corrections are listed first.

## Corrections to the web-reading plan

1. **Firecrawl `/extract` is removed on 10 Dec 2026, 15:00 UTC.** Its replacements are `/scrape` with JSON format (5 credits a page) and `/agent` for multi-page work ([FX]). Nothing in Huntloop may build on `/extract`.
2. **Firecrawl's `proxy` parameter is deprecated.** The default, `auto`, retries through "enhanced" proxies when a site answers 401, 403 or 429, at no extra cost ([FPX], [FEM]). Left at its default, Firecrawl gets past a site's refusal without telling us. That breaks the plan's "no anti-bot bypass" rule. **Before shipping:** confirm with Firecrawl that `proxy: "basic"` is honoured. If it isn't, fail any page that was fetched through an enhanced proxy.
3. **Firecrawl's DPA and Zero Data Retention (ZDR) are Enterprise-only.** Processing is US-only, with no EU residency. SOC 2 Type II is "renewal in progress" ([FSEC]). Open question 2 in the plan ("sign the DPA") can't be done on the Hobby or Standard plans.
4. **A Firecrawl cache hit still costs 1 credit.** The default `maxAge` is 2 days ([FS]). So Huntloop's own cache is the real cost control. Page-change scans must set `maxAge: 0` or use `changeTracking`.
5. **Exa:** `findSimilar` is deprecated (use Search with a query that describes the reference company). The Research API is retired and returns HTTP 410 ([EXF]).
6. **Claude web_search 20260209+ and web_fetch 20260209+ use dynamic filtering.** That makes them *not* ZDR-eligible unless `allowed_callers: ["direct"]` is set ([CWS], [CWF]).
   - **No JavaScript:** web_fetch does not render JavaScript.
   - **robots.txt:** it refuses URLs that robots.txt disallows (`url_not_allowed`). So Huntloop's research path already respects robots.txt, which corrects a line in the plan.
7. **Jina Reader is now sold and invoiced by Elastic** ([JR]).

## Firecrawl in full

**Endpoints**

- **Scrape**
  - Formats: markdown, summary, html, rawHtml, screenshot, links, json, images, branding, product, audio, video, query, question, highlights.
  - Location (`location.country`, US by default).
  - Actions: write, press, click, wait, screenshot.
  - Cache controls: `maxAge` (2 days by default, about 7 days at most), `minAge`, `storeInCache` ([FS]).
- **Crawl**
  - Scope: `limit` (10,000 pages by default), `maxDiscoveryDepth`, include and exclude regexes.
  - Sitemap: include, skip or only.
  - A natural-language `prompt` option; `delay` forces concurrency to 1.
  - Signed webhooks (HMAC-SHA256).
  - **robots.txt is respected unless `ignoreRobotsTxt` (Enterprise only) is on** ([FC]). For single-page scrape the docs don't say (**unverified**).
- **Map:** 1 credit per call.
- **Search:** 2 credits per 10 results, plus scrape cost for any results it scrapes ([FB]).
- **Batch scrape:** available.
- **JSON mode:** +4 credits per page.
- **Agent:** model `spark-2`, with effort levels.
  - `maxCredits` defaults to 2,500.
  - Typical cost is about 100–500 credits a task.
  - 5 free runs a day.
  - Failed runs aren't charged ([FA]).
- **Monitoring:** page, website or recurring-search checks, from every 5 minutes.
  - Markdown diffs, or field-level JSON diffs (for example `plans[0].price`).
  - Optional LLM "goal" judging at +1 credit.
  - Webhooks.
  - 1 credit per URL per check ([FM]).
- **Interact/Browser:** 2–7 credits per browser minute.
- **PDF:** 1 credit per page.
- **Add-ons:** PII redaction, prompt-injection check and "lockdown" at +4 credits each ([FB]).
- **MCP server:** `mcp.firecrawl.dev/v2/mcp` ([FMCP]).
- **SDKs:** in most major languages, plus a CLI.

**Pricing** ([FP])

| Plan | Monthly / annual per month | Credits/month | Concurrency |
|---|---|---|---|
| Free | $0 | 1,000 | 2 |
| Hobby | $19 / $16 | 5,000 | 5 |
| Standard | $99 / $83 | 100,000 | 25 |
| Growth | $399 / $333 | 500,000 | 50 |
| Scale | $749 / $599 | 1,000,000 | 100 |

**Credit cost per feature** ([FB])

| Feature | Credits |
|---|---|
| Scrape or crawl | 1 per page |
| JSON | +4 |
| ZDR | +1 (Enterprise) |
| PDF | 1 per page |
| Enhanced proxy | +0 |

**Self-hosting** ([FGH], [FOS])

- Licensed AGPL-3.0, run with Docker Compose (Redis, Postgres, a browser service).
- Missing compared with the cloud: Agent, Browser/Interact, enhanced proxies, managed anti-bot and enterprise controls.
- LLM formats need our own model endpoint.

**Data handling** ([FSEC], [FT])

- US-only processing.
- DPA and ZDR on Enterprise only.
- Subprocessors: GCP, Supabase, Vercel, WorkOS.
- No default retention period is published.

## Alternatives

| Option | What it does | Price | JS rendering | Data handling | Fit for Huntloop |
|---|---|---|---|---|---|
| **Crawl4AI** (Apache-2.0, v0.9.6) | Browser crawling, schema extraction with or without an LLM, deep crawl, PDF, Docker API | Free self-hosted; Cloud from $10/mo ([C4]) | Yes | In-house | Only if rendering ever moves onto our own infrastructure: the path the plan rejected |
| **Jina Reader / Search** | `r.jina.ai` gives Markdown with headless rendering by default; PDFs natively | Billed in tokens; 10M free; dollar rate **unverified** ([JP]) | Yes | `DNT` header turns off caching and logging; owned by Elastic | Cheap fallback renderer |
| **Browserless** | Hosted Chrome | $25–350/mo; self-hosting under SSPL needs a commercial licence ([BL]) | Yes | Session replays kept 1–90 days | Raw infrastructure, not extraction |
| **Apify** | Actor marketplace; Website Content Crawler | $0–999/mo; about $0.2–5 per 1k pages ([AP], [APW]) | Yes | Configurable | **Exclude the LinkedIn and G2 actors**: LinkedIn's User Agreement §8.2 forbids scraping ([LI]) |
| **Exa** | Semantic search; `company` and `people` entity categories; contents; Websets (verified entity lists); monitors | Search $4–15 per 1k; contents $1 per 1k; Websets $0.10/ACU + $5 per 1k searches (ACU undefined) ([EXP]) | Yes (contents) | ZDR from the Growth plan; DPA on Enterprise | **Discovery:** the best fit for "companies like X" and plain-language ICP queries |
| **Tavily** | Search, extract, map, crawl, research | About $0.005–0.008 per credit ([TV]) | **Unverified** | **Unverified** | Generic |
| **Spider.cloud** | Crawl, scrape, search | About $0.02–0.16 per 1k pages ([SP]) | Yes | ZDR at 2.5×; `respect_robots` on by default | **Cheapest renderer at scale**; DPA unverified |
| **Parallel.ai** | Search, Extract, Task, Monitor, FindAll entity discovery | Search $1–5 per 1k; FindAll $0.25 + $0.03 per match ([PA]) | Yes | Not stated | Discovery alternative to Exa: worth a head-to-head test |
| **ScrapingBee / ZenRows** | Built to get past bot protection | $49–199/mo | Yes | — | **Not recommended**: conflicts with Huntloop's stance |
| **Claude web_search** | Search inside the model turn | $10 per 1k searches + tokens ([CWS]) | — | ZDR only with `allowed_callers: ["direct"]` | Ad-hoc research only |
| **Claude web_fetch** | Fetch inside the model turn | Tokens only (≈2,500 tokens per 10 kB page) ([CWF]) | **No** | Respects robots.txt | **Today's research path:** every page is billed as Opus input, on every run |

Claude prices as reported from [CPR] on 7 Dec 2026:
- Opus 5.5: $4/MTok input, $0.20 cached read, $20 output; the Batch API halves these.
- Haiku 5.5: $0.10/MTok input.

Today's research call can read 5 × 20k tokens, which is up to about **$0.40 of Opus input per run** before output and continuation turns.

## What each option is best at

★ marks the best choice for that need.

| Need | Own fetcher (plan) | Firecrawl | Spider | Exa | Claude tools |
|---|---|---|---|---|---|
| Static page | ★ free, SSRF-guarded | 1 credit | ~$0.0001 | $1 per 1k | Opus tokens |
| JS page | ✗ | ★ quality | ★ cost | Yes | ✗ |
| A company's key pages | ★ `readSite` | crawl/map (overkill) | crawl | subpages | model wanders |
| Extraction to a schema | ★ Claude (Haiku/Sonnet, batch) on cached Markdown | +4 credits per page | — | summary schema | same |
| Discovery search | ✗ | 2 credits per 10 results | $0.001 | ★ semantic | $10 per 1k |
| Lookalike companies | ✗ | agent | ✗ | ★ company category / Websets | weak |
| People | Apollo ★ | ✗ | ✗ | cross-check only | ✗ |
| Change monitoring | ★ sentence hash (static) | Field JSON diffs (rendered) | — | Monitors | — |
| News and intent | ★ RSS + ATS JSON | search | — | ★ `news` category with dates | search |
| 100k pages a month | ≈$0 + compute | $99 (Standard); $399 with JSON | ★ ~$4–16 | ~$100 | ~$1,000 Opus input |
| Compliance | ★ in-house | US-only; DPA Enterprise-only | ZDR 2.5× | ZDR from Growth | ZDR with `direct` |

## Where Firecrawl is redundant or poor value for Huntloop

| Firecrawl feature | What Huntloop already has | Verdict |
|---|---|---|
| JSON mode (5 credits a page) | Claude extraction over cached Markdown | Redundant |
| `/agent` (100–500 credits a task) | research-company | Redundant |
| Crawl / map | `readSite` | Redundant |
| Monitor on static pages | Free sentence-hash diffs | Redundant |

**What's actually worth buying:** JavaScript rendering, and possibly field-level JSON diffs for *rendered* pricing pages.

## Recommendation by stage

| Stage | Stack | Web-layer cost per month |
|---|---|---|
| **A. Pre-revenue** (under 5k pages/mo) | Own fetcher. Firecrawl Free/Hobby behind `web.render`, scrape only. Claude `web_search` (direct callers, `max_uses` 2–3) for ad-hoc research | About $30–60 above current LLM spend |
| **B. 50 tenants** (30–60k reads, 5–12k renders, 5–10k discovery searches) | `readSite` with a 7-day cache shared across tenants (public pages). Render with Firecrawl Standard ($99) or Spider (~$1–2): **decide on DPA availability**. Exa search for discovery (~$70–90). Haiku/Sonnet batch extraction (~$20–80) | About $200–300 |
| **C. 1,000 tenants** (0.5–1M reads, 100–200k renders, 100k+ searches) | Negotiate Firecrawl Enterprise (DPA, ZDR, robots.txt stays on), or Spider with ZDR. Self-host Crawl4AI or Firecrawl only once someone owns operations. Exa vs Parallel tested head to head; Websets piloted (ACU pricing) | About $1.5–3k, against at least ~$1k a month of Opus input alone if research stays on web_fetch |

## Should semantic search change how discovery works?

**Yes, as a complement, not a replacement.**

- **Apollo stays the record for contacts.** It also keeps doing firmographic filtering.
- **Plain-language ICP and "companies like our best customer" queries** are what a filter search can't express. Exa `category: "company"` (or Websets criteria) answers them. Parallel FindAll is the alternative.
- **Proposed flow:**
  1. Semantic search finds candidate domains.
  2. Huntloop's own `readSite` verifies each candidate on the company's own pages, as cited evidence.
  3. Apollo, Hunter and ZeroBounce supply people and verified email.
- **Never build on `findSimilar`** (deprecated).
- **Never LinkedIn scraping.**

## Changes this implies for the plan

1. **Phase 4 (Firecrawl adapter):**
   - Pin the proxy or fail enhanced-proxy fetches.
   - Set `maxAge` explicitly.
   - Never use `/extract`.
   - Keep the adapter generic so Spider or Jina can stand in.
2. **Phase 6 (legal):** record that Firecrawl's DPA and ZDR are Enterprise-only and processing is US-only.
3. **Research escape hatch:** use `allowed_callers: ["direct"]` where ZDR matters.
4. **New capability `web.search`** (Exa first, Parallel as alternative), metered through the same budget and ledger.

## Unverified, and what would settle it

| Item | What would settle it |
|---|---|
| Jina's dollar price per token | A quote from Elastic |
| Exa's cost per ACU (so the cost per verified Websets company) | A 100-company pilot |
| Whether Firecrawl's single-page scrape obeys robots.txt | A test against a disallowed path |
| Whether Firecrawl honours `proxy: "basic"` | Ask Firecrawl support, plus a test against a site that answers 403 |
| Whether Tavily and Parallel render JavaScript, and how long they keep data | Their support or DPA |
| Whether Spider offers a DPA | Ask Spider |

## Sources

- **FP** https://www.firecrawl.dev/pricing
- **FB** https://docs.firecrawl.dev/billing
- **FS** https://docs.firecrawl.dev/features/scrape.md
- **FPX** https://docs.firecrawl.dev/features/proxies.md
- **FEM** https://docs.firecrawl.dev/features/enhanced-mode.md
- **FC** https://docs.firecrawl.dev/features/crawl.md
- **FX** https://docs.firecrawl.dev/developer-guides/usage-guides/choosing-the-data-extractor.md
- **FM** https://docs.firecrawl.dev/features/monitoring.md
- **FA** https://docs.firecrawl.dev/features/agent.md
- **FSEC** https://docs.firecrawl.dev/security.md
- **FT** https://trust.firecrawl.dev
- **FOS** https://docs.firecrawl.dev/contributing/open-source-or-cloud.md
- **FGH** https://github.com/firecrawl/firecrawl
- **FMCP** https://docs.firecrawl.dev/mcp-server.md
- **EXP** https://exa.ai/pricing
- **EXS** https://docs.exa.ai/reference/search
- **EXC** https://docs.exa.ai/reference/contents-retrieval
- **EXF** https://docs.exa.ai/reference/find-similar-links
- **EXW** https://docs.exa.ai/websets/overview
- **TV** https://docs.tavily.com/documentation/api-credits
- **CWS** https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
- **CWF** https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool
- **CPR** https://platform.claude.com/docs/en/about-claude/pricing
- **JR** https://jina.ai/reader/
- **JP** https://jina.ai/api-dashboard/pricing
- **C4** https://docs.crawl4ai.com/
- **AP** https://apify.com/pricing
- **APW** https://apify.com/apify/website-content-crawler
- **BL** https://www.browserless.io/pricing
- **SP** https://spider.cloud/pricing
- **PA** https://docs.parallel.ai/getting-started/pricing
- **SB** https://www.scrapingbee.com/pricing/
- **ZR** https://www.zenrows.com/pricing
- **LI** https://www.linkedin.com/legal/user-agreement
