# Pass 24 · What one core-loop run costs

> Estimated from the code at `bba9b73`, not measured: no provider or model has run in production (JOBS-001). Model prices were cross-checked against Anthropic's published list prices (Opus 5.5 $4/$20, Sonnet 5.5 $2/$10, Haiku 5.5 $0.10/$0.50 per million tokens). Vendor prices per credit are **not recorded anywhere in the repo**, so the provider dollar figures are assumptions and marked as such. Web-reading vendors are priced in [08_WEB_READING.md](08_WEB_READING.md).

## Headline

**About $25 for one run that discovers, researches and qualifies 25 companies and drafts first messages to 50 contacts. The plausible range is $10–90. About 80% of it is model tokens, and about 85% of the model cost is two tasks:** company research and qualification, both on Opus at high effort with web fetch.


## Inputs taken from the code

 the models and efforts in `models.ts` ROUTES; prices in `models.ts` PRICES (Opus $4/$20, Haiku $0.10/$0.50; Sonnet cache read mis-set); `web_fetch` `max_uses: 5`, `max_content_tokens: 20_000` (client.ts:102-103); page size 25 and ≤5 pages per discovery run (discover-companies.ts:67-68); `ENRICH_TOP = 2` contacts per company (rank-contacts.ts:51); `DISCOVER_LIMIT = 25` people per search (rank-contacts.ts:68); Apollo credit weights search/enrich/people/jobs = 1 and match = 2, Hunter = 1, ZeroBounce = 1 (adapters); `MAX_EVIDENCE = 12` per draft (advance-enrollments.ts:60).

## Assumptions (unverified)

- Typical company site page ≈ 6k tokens. pass-24/08_WEB_READING.md puts web_fetch at about 2,500 tokens per 10 kB page, billed only as tokens.
- 3 fetches per run.
- Server-tool iterations re-bill the growing context once per fetch.
- Opus high-effort output (thinking + JSON) ≈ 5k (research) and 8k (qualify). Personalize ≈ 3.5k in / 2k out.
- Vendor money per credit is **not recorded anywhere in the repo**. I assumed list-price ranges of Apollo $0.025–0.05 per credit, Hunter $0.03–0.10 per search, ZeroBounce $0.004–0.01 per verification.

| Step | Calls | Unit | Run total |
|---|---|---|---|
| Discovery: Apollo company search | 1–5 pages | 1 credit | 1–5 Apollo credits |
| profile_company (homepage, own fetcher) | 25 | free | $0 |
| research_company: Opus high + fetch | 25 | ~40k in, 5k out ≈ **$0.26** (range $0.07–1.5) | **≈ $6.5** |
| enrich_company: Apollo | 25 | 1 credit | 25 credits |
| fetch_company_signals: Apollo job postings | 25 (then every 48 h) | 1 credit | 25 credits (+~375 per month recurring) |
| score_opportunity (qualify): Opus high + fetch | 25 | ~54k in, 8k out ≈ **$0.38** (range $0.12–1.8) | **≈ $9.5** |
| rank_contacts: Apollo people search | 25 | 1 credit | 25 credits |
| enrich_person: Hunter (Apollo 2 credits on fallback) | 50 | 1 credit | 50 Hunter |
| verify: ZeroBounce | ≤50 | 1 credit | ≤50 ZeroBounce |
| personalize_message: Opus medium, first step | 50 | ≈ $0.055 | **≈ $2.75** |
| extract_signals / classify_reply (Haiku) | per scan or reply | ≈ $0.0005–0.001 | < $0.10 |

- **AI per run: ≈ $19** (range ≈ $6–80). About 85% of it is the two Opus-high, web-reading tasks.
- **Provider credits per run (code weights):** Apollo ≈ 76–80, Hunter 50, ZeroBounce ≤50. **In money (assumed prices): ≈ $4–10.**
- **Headline: ≈ $25 per 25-company/50-contact run (≈ $10–90 range), about 80% of it model tokens.**
- Recurring after the run:
  - Signals: ~375 Apollo credits a month for 25 live companies.
  - Each re-qualification (scan hit, competitor mention, rule change) ≈ $0.38 per company (AI-106).
  - Each later sequence step ≈ $0.055 per contact.
- Failure multiplier: billed failures retry up to 3× (AI-101/102 could make this the dominant cost line, or the cost could be ~0 if the 400 happens before generation).
- Plan fit: Growth ($99) allows 3,000 runs. At ~$0.30 average per Opus run, that ceiling is ≈ $900 of model spend; Free (100 runs) ≈ $30 per free org per month. Firecrawl (not in code; pass-24/08) would cost ~$0.001 per page on Standard, which is negligible next to Opus input. The lever is model, effort and caching, not the fetcher.
- Biggest levers: AI-106 (no model call for rule changes, debounce re-qualify), qualify/research at `medium` (AI-102), the Batches API (50%) for background research and qualify, and reusing one site read across research and qualify (today both fetch the same pages).



## What this means for pricing

- **Growth ($99 a month, 3,000 model runs):** a heavy workspace can spend about $900 of model cost on a $99 plan, because the ceiling counts runs, not money (AI-105). Bound it in money before charging for it.
- **Free (100 model runs; provider ceiling 25 credits per vendor):** cannot finish one run, because one run needs about 76–80 Apollo credits (PROV-102).
- **A connected inbox** sends every message through `classify_reply` (AI-103). That is cheap per message on Haiku, but it counts against the same run ceiling, so a busy inbox can use up a month's runs and stop research and qualification.

## The levers, in order of savings

1. **Stop re-qualifying on rule changes** (AI-106). A scoring-rule edit needs only the deterministic re-score, not a new Opus run with web fetch. Debounce re-qualification on new evidence.
2. **Run research and qualification at `medium` effort**, and measure quality on the eval before and after. This also attacks the timeout risk in AI-102.
3. **Read each site once.** Research and qualification fetch the same pages today. Keep the fetched text and pass it to qualification, which also fixes the provenance gap in AI-104.
4. **Use the Batches API (50% off) for background research and qualification**, which nobody waits on.
5. **Record each vendor's price per credit** next to the credit weights, so the ledger can show spend in money (PROV-102).

The fetcher is not the lever: Firecrawl at about $0.001 a page is negligible next to Opus input tokens.
