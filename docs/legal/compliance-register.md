---
description: Every legal, privacy, security and compliance gap found in Huntloop, what was done about it, and what still needs the owner or a lawyer.
---

# Compliance register

> **Layer:** Internal · **Audience:** owner, counsel, engineering
> **Last reviewed:** 2026-12-06 · **Next review due:** 2027-03-06
> **Kept current by:** [compliance-loop.md](compliance-loop.md). LEGAL-FRESH in `scripts/audit.mjs` warns when the review date is more than 90 days old.

Status key: **Done** (in the code or docs and checked), **Owner** (needs a
fact or a decision only the business has), **Counsel** (needs a qualified
lawyer), **Later** (real, not yet worth doing, with the trigger that makes it
worth doing).

## Needs the owner: facts

These are `IDENTITY` in `apps/web/lib/legal.ts`. Until every one is filled in,
all legal pages stay noindexed, disallowed in robots.txt, and unlinked from
the footer and the sign-up form. Huntloop therefore has **no live privacy
notice**, while it stores and emails people who are not its users. This is
the single largest exposure.

| Fact | Used by |
|---|---|
| `entityName`: registered company name | Every page, the DPA counterparty |
| `registeredAddress` | Privacy, sender identification |
| `registrationNumber` (optional) | Terms |
| `jurisdiction`: governing law and lead regulator | Terms, Privacy |
| `privacyContactEmail` (a monitored mailbox) | Privacy, data requests |
| `contactEmail` | Footer, Terms, security.txt, vulnerability reports |
| `art27Required`: does Huntloop need an EU/UK representative? | Privacy |
| `prospectLawfulBasis` | Privacy. Needs the [LIA](legitimate-interests-assessment.md) first |

## Needs counsel: decisions

These are `DECISIONS` in `apps/web/lib/legal.ts`, added on 6 December 2026.
Each has a suggested starting point in its code comment.

| Decision | Why it cannot be guessed |
|---|---|
| `targetMarkets` | Decides which rows of [markets.md](markets.md) apply |
| `liabilityCap` (and indemnities, warranty disclaimer) | Enforceability depends on governing law and commercial model |
| `transferMechanism` | Data is in Australia (no EU adequacy) with US sub-processors |
| `breachNoticeToCustomers` | A contractual promise in the DPA |
| `subprocessorNotice` | A contractual promise in the DPA (GDPR Art. 28(2)) |
| `aiDraftDisclosure` | Policy choice; no current legal requirement found for one-to-one B2B email |
| `deletedWorkspaceRetention` | Must match `WORKSPACE_PURGE_DAYS` in production (see F-07) |
| `safeHarbour` | Wording has legal effect |

Also for counsel, outside the code:

* **C-1** Sign the [legitimate interests assessment](legitimate-interests-assessment.md), and decide whether a DPIA (GDPR Art. 35) is required for large-scale profiling of prospects from third-party sources.
* **C-2** Signed DPAs and transfer terms with every sub-processor on `/legal/subprocessors`, filed where they can be produced. Check whether each US vendor is certified under the EU–US Data Privacy Framework.
* **C-3** Review the Apollo, Hunter and ZeroBounce terms: does each supplier warrant a lawful basis and an Art. 14 notice for the data it supplies, and does each permit the use Huntloop makes of it?
* **C-4** Country-specific B2B cold-email rules (Germany's UWG §7, CASL implied consent, PECR's sole-trader rule): decide whether the product should warn or block by recipient country.
* **C-5** India DPDP Act: if Indian residents' data is in scope, prospect processing without consent has to be assessed before core duties start on 13 May 2027.
* **C-6** Australian Privacy Act: confirm whether Huntloop's entity is covered (turnover threshold), given hosting in Sydney.
* **C-7** Exchange (behind `HUNTLOOP_EXCHANGE`): Huntloop is likely a **controller** there, not a processor, for matching and reveals. It needs its own section in the Privacy Policy before the flag is turned on in production.
* **C-8** Billing terms (refunds, renewal, cancellation, consumer-law cooling-off where relevant) before any payment path ships.

## Findings and what was done

| ID | Finding | Status |
|---|---|---|
| F-01 | No privacy notice, terms or AUP | Done (Sept 2026): drafted, gated until facts are supplied |
| F-02 | **Resend** (product email) and **Cloudflare Turnstile** (sign-in bot check) received personal data and were not disclosed | Done: added to `PROCESSORS`; LEGAL-PROC now fails the build if an adapter or outbound email service has no row |
| F-03 | Cookie list said four cookies; code set seven (`hl-vision`, `hl_seen_*`, `hl-project-*` missing). Browser storage not disclosed | Done: `COOKIES` with evidence files, `DEVICE_STORAGE`, `/legal/cookies`; LEGAL-COOKIES fails the build on an unlisted cookie-writing file |
| F-04 | Terms "Paid plans" condition inverted: the live page would have shown a REQUIRES LEGAL REVIEW block | Done: fixed |
| F-05 | Hosting location (Sydney) and international transfers not disclosed anywhere | Done: `HOSTING`, Privacy "Where it is stored", DPA, sub-processor page. Mechanism is a decision |
| F-06 | No DPA, though the Terms say Huntloop is the customer's processor | Done: `/legal/dpa`, mapped clause by clause to GDPR Art. 28(3) |
| F-07 | Privacy Policy promised deleted workspaces are "removed", but purge only runs if `WORKSPACE_PURGE_DAYS` is set; default is unset, so they are kept indefinitely | Partly done: wording now depends on `deletedWorkspaceRetention`. **Owner: set `WORKSPACE_PURGE_DAYS` in production to match** |
| F-08 | No route for a non-user to exercise rights | Done: `/legal/data-requests`, `npm run data-request -w @huntloop/db`, [data-requests.md](data-requests.md) runbook |
| F-09 | No sub-processor page for procurement | Done: `/legal/subprocessors` |
| F-10 | No AI-use disclosure | Done: `/legal/ai` |
| F-11 | No vulnerability disclosure policy; no security overview | Done: `/legal/security`; safe harbour is a decision |
| F-12 | No incident or breach procedure | Done: [incident-response.md](incident-response.md). Roles need names (Owner) |
| F-13 | No record of processing (Art. 30) | Done: [ropa.md](ropa.md) |
| F-14 | Anonymous domain check on the website not disclosed | Done: Privacy section added |
| F-15 | US state privacy rights not addressed | Done: Privacy paragraph (no sale or share, rights, non-discrimination, agents) |
| F-16 | Terms had no termination section; DPA not referenced | Done |
| F-17 | No periodic compliance review | Done: [compliance-loop.md](compliance-loop.md), `/compliance-audit` skill, LEGAL-* audit checks |
| F-18 | Legal pages were hard-coded in robots, proxy, footer and audit separately | Done: `LEGAL_PAGES` is the single list; LEGAL-PAGES checks each has a gated page |
| F-19 | Page rendering (web-reading plan, phase 4) adds **Firecrawl** as a sub-processor: it receives the URL of a public page, which can reveal which companies a workspace researches. US-only processing; its DPA and zero data retention are Enterprise-only; SOC 2 Type II renewal in progress (vendor security page, 7 Dec 2026). New third-party copy: `site_reads` (0095), 7 days | Done in code: `PROCESSORS` row, ROPA, off until `FIRECRAWL_API_KEY` is set; never pages behind a login; proxy pinned to `basic` and any page fetched through an enhanced proxy is discarded, so a site's refusal is never got around. **Owner/counsel: C-2 for Firecrawl before setting the key in production (Enterprise for a DPA, or accept the gap in writing); confirm the no-bypass stance** |
| F-20 | Plain-language discovery search adds **Exa** as a sub-processor: it receives a description of the kind of company a workspace targets (built from its ICP) and domains to exclude. No personal data. US processing; ZDR from the Growth plan, DPA on Enterprise (audit pass 24, file 08) | Done in code: `PROCESSORS` row, ROPA, off until `EXA_API_KEY` is set; never people search, never `findSimilar`; results are candidates read on their own sites before any claim. **Owner/counsel: C-2 for Exa before setting the key in production** |

## Known product gaps that affect compliance

| ID | Gap | Status |
|---|---|---|
| P-1 | CSP is report-only | Later: flip to enforce after a quiet week of reports (docs/security/model.md). The Security page says so |
| P-2 | No SSO/SCIM, no SOC 2 or ISO 27001 | Later: trigger is the first enterprise deal that asks. The Security page says so |
| P-3 | Default outreach footer has no link to the sender's privacy notice | Later / C-4: helps the customer meet GDPR Art. 14 at first contact |
| P-4 | No country-aware sending warnings (Germany, Canada) | Later / C-4 |
| P-5 | Data-request intake is by email; no ticket log | Later: a `data_requests` table needs a migration, which needs the owner's go-ahead. Until then the runbook keeps a log outside the database |
| P-6 | `audit_logs` covers application actions; sign-ins live in Supabase Auth's log | Accepted (docs/security/model.md) |

## Log

| Date | Change |
|---|---|
| 2026-12-06 | Register created. F-02 to F-18 addressed; DECISIONS added; LEGAL-PROC, LEGAL-COOKIES, LEGAL-PAGES, LEGAL-FRESH added to the audit |
