---
description: Huntloop's record of processing activities (GDPR Article 30), written from the code.
---

# Record of processing activities

> **Layer:** Internal · **Audience:** owner, counsel, regulator on request
> **Last reviewed:** 2026-12-07

GDPR Article 30 asks for two records: one for processing Huntloop does as a
**controller** (its own users, its website) and one for processing it does as
a **processor** (customers' workspaces). The organisation's name and contact
details are `IDENTITY` in `apps/web/lib/legal.ts` and are not yet supplied.

Hosting for every activity: Supabase (AWS ap-southeast-2, Sydney) and Vercel
(syd1). Sub-processors: `PROCESSORS` in `apps/web/lib/legal.ts`, published at
`/legal/subprocessors`. Security measures: `/legal/security` and
[docs/security/model.md](../security/model.md).

## As controller

| Activity | People | Data | Purpose | Basis | Recipients | Retention |
|---|---|---|---|---|---|---|
| User accounts | Customers' users | Email, name, avatar URL, role, two-step settings | Provide the service, sign-in | Contract | Supabase, Vercel; Google if signing in with Google | While the account exists; deleted from Settings |
| Product email | Users | Email, the email's content | Invitations, join requests, digest | Contract; digest has an off switch | Resend | Resend's log retention |
| Product analytics | Users | Opaque user and workspace ids, onboarding step, timing, refusal reason | Improve onboarding | Legitimate interests | PostHog (EU host by default) | PostHog project retention |
| Error monitoring | Users | Exception messages, stack traces; `sendDefaultPii: false` | Fix faults | Legitimate interests | Sentry | Sentry project retention |
| Sign-in bot check | Visitors to sign-in/sign-up | IP address, browser signals | Stop automated sign-ups | Legitimate interests | Cloudflare | Cloudflare's |
| Website domain check | Anonymous visitors | Domain typed, research result, salted hash of request source | Offer the free check, prevent abuse | Legitimate interests | Anthropic (research), Supabase | Results 30 days; attempts 2 days |
| Activity log | Users | Who did what, when | Security, accountability | Legitimate interests | Workspace admins | While the workspace exists |
| Data requests | Anyone who asks | Email, the request, the outcome | Answer the request | Legal obligation | None | Log kept per [data-requests.md](data-requests.md) |
| Exchange (flag off) | Buyers and suppliers who join | Declared needs, profile, reveal log | Matching | **Counsel: C-7** | | |

## As processor, for each customer

| Item | Content |
|---|---|
| Controller | The customer whose workspace it is |
| Categories of people | Prospects (people at target companies), and the customer's own users |
| Categories of data | `PROSPECT_FIELDS` in `apps/web/lib/legal.ts`; message content to and from prospects; notes and activities |
| Processing | Discovery, enrichment (Apollo, Hunter, ZeroBounce), reading public company web pages (Huntloop's own fetcher, robots.txt respected; Firecrawl renders pages built in the browser, sent only the page URL), plain-language company search (Exa, sent a description of the target market, no personal data), AI research and scoring (Anthropic), drafting, sending and reply sync via the customer's own Gmail or Outlook, CRM sync (HubSpot) |
| Transfers | Australia (hosting), US (most sub-processors; Firecrawl processes only in the US and offers a DPA and zero data retention only on its Enterprise plan, see C-2). Mechanism: `DECISIONS.transferMechanism`, undecided |
| Retention | Customer-set window for unmessaged contacts (minimum 30 days, `enforce-retention` job); otherwise while the workspace exists; suppressions kept as hashes after erasure. Public company web pages read by `readSite`: 7 days, shared across workspaces, service role only (`site_reads`, 0095). Rendered pages: 24 hours per workspace in `provider_cache` |
| Erasure | `erase_contact()`: contact points, enrichment and person deleted, messages redacted, hashed suppression kept. Not propagated to a connected CRM (HubSpot is the customer’s own system; the customer erases there). A suppressed person is never pushed to HubSpot (CRM-106) |
| Connected assistants (off by default) | When an admin allows it and a user connects one, the assistant's provider receives what it asks for: opportunities, companies, evidence, and contacts' names and titles; never email addresses, phone numbers or the words of a reply. The user chose that provider under their own agreement. Whether the DPA should say so: **Counsel** |
| Security | `/legal/security` |
