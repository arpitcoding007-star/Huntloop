---
description: >-
  Everything only the owner can change, section by section: what to do now,
  what to decide later, and what else is open.
---

# Owner actions by section

> **Layer:** Internal · **Audience:** owner · **Checked:** 8 Dec 2026

The code cannot do any of these: each needs a key, a setting outside the
repository, money, a lawyer or a product decision. Everything code alone could
do has been done or is listed in the master-loop tracker. Production on
8 Dec 2026 (`/api/health`): version 0.14.0, schema complete through 0105, `ok:false`, no cron secret, no Inngest, no
AI, data, mail or monitoring keys, credential encryption off, the engine has
never run.

**Now** blocks the product or a page from working today. **Later** is a
decision or a cost that can wait. **Other** is worth knowing.

## The five that unblock most

1. Set `CRON_SECRET` (Vercel and GitHub) and `HUNTLOOP_URL=https://huntloop.pro`, and move the tick to Inngest or a paid Vercel cron. Without this nothing in the engine runs.
2. Add `ANTHROPIC_API_KEY` and `MAILBOX_ENCRYPTION_KEY`, then the data keys (Apollo, Hunter, ZeroBounce) and `RESEND_API_KEY` + `EMAIL_FROM`. Then `npm run live-check` and [the first live run](../operations/first-live-run.md).
3. Answer the 15 legal questions in [the legal handoff](../legal/HANDOFF.md), and have a lawyer read the pages before they publish.
4. Set `SENTRY_DSN` (plus a Crons alert rule) and the PostHog key, so a production failure is visible.
5. Protect `main`, decide whether the repository stays public, and disconnect the failing Vercel project `huntloop`.

## By section

| Section | Now | Later | Other |
|---|---|---|---|
| 01 Website | Answer the legal questions (above); turn on `/discover` with `ANTHROPIC_API_KEY`, `PUBLIC_RESEARCH_ENABLED` and a daily spend cap you choose | Approve the FAQ for the use-case pages (ML-32b); PostHog for the sign-up funnel | Legal pages are built and gated; they publish with no code change once `legalIsComplete()` is true |
| 02 Accounts | Change the three Supabase email templates (SETUP.md, Step 5) so sign-in links survive mail scanners; enable Google sign-in in Supabase Auth | Turn on Cloudflare Turnstile (`NEXT_PUBLIC_TURNSTILE_SITE_KEY` + Supabase CAPTCHA); approve a migration that lengthens the free-mail list used for joining by email domain (ML-43: 16 domains today, `yahoo.co.uk`, `rediffmail.com`, `web.de` and others are missing) | Passkeys wait on Supabase support for WebAuthn factors |
| 03 Targeting | Nothing blocking | — | Learns from won/lost only once live outcomes exist |
| 04 Discovery | Data keys and the engine schedule (top five, 1–2) | `FIRECRAWL_API_KEY` (pages built in the browser) and `EXA_API_KEY` (one plain-language company search per run): each is a cost, needs a monthly cap in the vendor's dashboard and a data agreement, and both are already on `/legal/subprocessors`. Each extra data provider is a contract and a cost | Shared company record (Knowledge Network): `HUNTLOOP_KN_INGEST=on` reads a profiled company's homepage and security.txt into it (no model, no paid provider); off until you choose. Set `HUNTLOOP_REMOVAL_SECRET` so `/remove` proofs survive a service-role key rotation |
| 05 Contacts | Hunter and ZeroBounce keys. Migration 0105 (consent, address verification, Reveal work email) is applied; it waits on the engine ([ledger](../data-intelligence/HUNTLOOP_DATA_INTELLIGENCE_IMPLEMENTATION_LEDGER.md)) | Read each provider's contract and record it in `packages/providers/src/licence.ts` (all unreviewed, so licensed data stays in the paying workspace); F-5 and `HUNTLOOP_REVEAL_PUBLIC_SITE`; an SMS provider for phone verification; legal review of the 15 consent purposes; keep or change `organizations.is_discoverable` defaulting to true | The provider scorecard on Operate shows which one earns its cost once live. Address codes need `RESEND_API_KEY` and the engine running |
| 06 Research | Nothing blocking beyond the AI key | Champion job-change tracking (ML-3: a migration plus provider spend per re-check); approve or rewrite the signal → next-step table (ML-13); third-party intent and website visitor identification need a vendor, cost and a GDPR/ePrivacy review | — |
| 07 Scoring | Nothing blocking | — | Calibration needs live wins and losses |
| 08 Pipeline | — | Pick option A, B or C for table columns (ML-37) | — |
| 09 Outreach | Connect a mailbox (Google/Microsoft OAuth) once `MAILBOX_ENCRYPTION_KEY` is set | Decide what each autonomy level means (ML-5: levels 0–1 and 3–5 behave alike today, and 4–5 promise things that do not exist); a lawyer's view on unattended mail | LinkedIn/call steps and subject-line variants each need a migration |
| 10 Inbox | Same mailbox setup as Outreach | — | The first send → reply → classify loop has only run against stand-ins |
| 11 AI | `ANTHROPIC_API_KEY` | Run the email-drafting evaluation's judge and pilot (needs the key on the machine that runs them); then decide `HUNTLOOP_AI_ROUTES=economy` (cheaper model for some tasks) and `HUNTLOOP_AI_BATCH=on` (half-price feed reading), each after a capped test run you approve | Every AI task is proven against stand-ins only |
| 12 Competitors | — | — | The battlecard summary runs live once the AI key is set |
| 13 Demand | — | Which activity notes the AI may read (a privacy decision) | Live capture needs mailbox, AI key and engine |
| 14 Analytics | PostHog key | — | — |
| 15 Team | — | Round-robin assignment (a product decision, then a migration); SSO/SCIM tier | Sign-in events in the activity log need Supabase Auth log access |
| 16 Integrations | Sentry, PostHog, Inngest keys; approve migration 0106 (connected assistants) and the push that carries it, then connect Claude or ChatGPT once to a test workspace | Slack: choose the channel model; Salesforce is out by design unless you change that | — |
| 17 Exchange | Keep `HUNTLOOP_EXCHANGE` and `exchange_policy.enabled` off | Decide EX-1, EX-3, EX-4, EX-6 to EX-10 with a lawyer (Huntloop is probably a controller there) | The moderation screen is left out of the app on purpose |
| 18 Trust | Set `WORKSPACE_PURGE_DAYS` (unset, deleted workspaces are never removed); sign data agreements with every vendor on `/legal/subprocessors`; name the incident roles in `docs/legal/incident-response.md` | Whether a workspace can require two-step sign-in for everyone, and where it is enforced (ML-10); SSO/SCIM (a paid Supabase add-on) | security.txt appears once a contact email is in `lib/legal.ts` |
| 19 Plans | Remove the unused `STRIPE_*` variables from Vercel and `.env.local` (ML-34) | Billing: provider, prices, checkout, terms | Usage emails send once `RESEND_API_KEY` and `EMAIL_FROM` are set |
| 20 Platform | Top five, 1 and 5; run the restore drill (`docs/operations/restore-drill.md`) | A deploy gate on `/api/health`; any new migration still needs your word before it is pushed | Fuzzy company-name matching waits for `pg_trgm` and similarity search for `pgvector` (0103 uses full-text only): enabling either is a Supabase extension plus a migration you approve |

## Repository rules that still hold

- A commit that adds a migration is pushed only when you say so: a push to `main` applies it to production.
- Strategy and competitor notes stay in `strategy/`, untracked, while the repository is public.
