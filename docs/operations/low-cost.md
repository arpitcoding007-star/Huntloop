---
description: >-
  Running all of Huntloop for $30 to $40 a month: what to switch on, what each
  part costs, the limits and licences behind it, and when to spend more.
---

# Running Huntloop for $30 to $40 a month

> **Layer:** operations · **Audience:** the owner · **Checked:** 16 Dec 2026. Prices and limits change; the links are the authority.

## The setup

| Part | Choice | Monthly |
|---|---|---|
| Site, app and the engine's clock | Vercel Pro (one seat) | $20 |
| Database and sign-in | Supabase Free | $0 |
| AI | `HUNTLOOP_AI_ROUTES=lean`, with a $15 limit in the Anthropic Console | up to $15 |
| Finding local companies | `HUNTLOOP_OPEN_PLACES=on` (Overture Maps) | $0 |
| Finding other companies | Your own lists, and Exa's free monthly credit | $0 |
| Reading websites | Huntloop's own reader | $0 |
| Addresses to write to | Company sites, your own contacts, Hunter's free credits | $0 |
| Checking addresses | ZeroBounce's free 100 a month | $0 |
| Sign-in and alert email | Resend Free: 3,000 a month, 100 a day | $0 |
| Sending outreach | Each user's own Gmail or Outlook | $0 |
| Backups | `.github/workflows/backup.yml` to Cloudflare R2's free 10 GB | $0 |
| **Total** | | **$20 to $35** |

**Vercel's free plan is not an option.** Its terms allow personal,
non-commercial use only, and its clock runs once a day.

## What $15 of AI buys

On the lean routes Haiku reads and judges, and Sonnet writes what customers
see. Estimates from prompt sizes, not a bill:

| | Standard | Lean |
|---|---|---|
| Read and judge one company | 64 cents | about 1 cent |
| One AI-written message | 6 cents | about 2 cents |
| One message for a whole campaign | 0 | 0 |
| **$15 covers about** | 23 companies | 1,000 companies and 250 messages |

Lean turns on Huntloop's own site reader, because Haiku has no web tool. An
answer that fails its checks is tried once more on Sonnet, never Opus. The
AI spend page shows how often; above 5%, look at why.

**Its verdicts have not been compared with Opus on real companies.** Every
citation and format check still applies, but a weaker judgement passes those.
Run `npm run eval:qualify` before relying on the priorities.

## Open map data

Overture publishes tens of millions of businesses each month as open files.
Huntloop reads only the blocks it needs, with no key, account or server.

- **Good for:** businesses in a city. 512 dentists with their own website in
  Austin, read in under a minute (16 Dec 2026).
- **Not for:** a country, a company size, a technology or people. Those go to
  the next provider, or are refused with the reason.
- **Thin where businesses have no website.** The same search for seafood
  sellers in Delhi found 9. Huntloop needs a domain to keep one company one
  row, so shops known only by a social page are left out.
- **Phone numbers and email addresses in it are not read.** For small
  businesses they are often a person's own.
- **Licence:** CDLA-Permissive-2.0 and Apache-2.0. Commercial use and keeping a
  copy are allowed; the source is named in `NOTICE` and beside the list.

## Limits that will bite first

| Limit | What happens | Then |
|---|---|---|
| Supabase Free: 500 MB | Writes are refused near the limit. Caches are now cleared daily | Supabase Pro, $25 |
| Supabase Free: paused after a week unused | The engine's clock keeps it in use. If the clock stops, so does the database | Fix the clock |
| Supabase Free: no backups | The nightly workflow is the only copy | Supabase Pro |
| Resend Free: 100 emails a day | Sign-in links stop for the day | Resend Pro |
| ZeroBounce: 100 checks a month | Addresses stay unchecked, and unattended sending refuses them | Buy credits, or approve each send |
| Anthropic limit reached | AI stops until next month. Lists, campaigns in your own words and sending carry on | Raise the limit |

**Move to Supabase Pro with the first paying customer.** That takes the total to
about $60, and it is the one saving here that risks someone else's data.

## Switching it on

1. Anthropic Console: create a key and set the workspace's monthly limit to $15.
   This is the hard stop. Huntloop's own limits are per workspace.
2. Vercel: move to Pro. Set `ANTHROPIC_API_KEY`, `HUNTLOOP_AI_ROUTES=lean`,
   `HUNTLOOP_OPEN_PLACES=on` and `CRON_SECRET`. Set a spend limit there too.
3. The clock: follow [the heartbeat](heartbeat.md), option C.
4. Backups: create a private R2 bucket and the secrets listed at the top of
   `backup.yml`, then run it once by hand.
5. `npm run live-check`, then [the first live run](first-live-run.md).

## Restoring a backup

Download the newest file, then, into an empty project and never over
production:

```bash
gpg --decrypt huntloop-2026-12-16.dump.gpg > huntloop.dump
pg_restore --no-owner --dbname "$EMPTY_PROJECT_URL" huntloop.dump
```

Check it with `npm run db:restore-check`, as in
[the restore drill](restore-drill.md). Do this once before you rely on it: the workflow has not yet run
against a real project, and a Supabase project already has an `auth` schema, so
expect to restore that part as data only.

## Considered and left out

| Option | Why not |
|---|---|
| Monid's free people search | 30 calls a day, a promotion it may end at any time. Its terms forbid building something that replaces a provider's product, and it passes on no more rights than the provider gave. The profiles come from LinkedIn |
| Free AI tiers (Gemini) | Google may use what is sent to improve its products, and its terms require a paid plan for users in the EEA, UK and Switzerland |
| Google Places | Its terms forbid keeping most of what it returns |
| Scraping LinkedIn or Google Maps | Breaks their terms, and breaks often |
| Our own server (about $6) | Saves about $14, and you become the one who patches and restarts it. Reasonable later |
| Cloudflare instead of Vercel (about $5) | Needs an adapter whose support for this version of Next.js is not confirmed. Worth a trial, not a plan |
