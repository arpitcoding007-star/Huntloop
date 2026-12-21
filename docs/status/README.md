---
description: >-
  What Huntloop can do today, what is built but not switched on, what is
  planned, and what was dropped. The one status page; every other document
  defers to it and to the code.
---

# Status

> **Layer:** Public · **Audience:** everyone · **Checked:** 21 Dec 2026 against the code on `main` and against production

**The rule:** the code outranks every document on the question of what exists.
When this page and the code disagree, the code is right and this page is out of
date. The capability-by-capability list is the generated
[feature reference](../product/features.md); this page is the summary.

## Production today

`huntloop.pro` runs the latest release of `main`. Every push that changes the
product becomes a numbered release, so the current number is in the site footer
and the [changelog](https://huntloop.pro/changelog), not here. The public
`/api/health` answers `ok: false`: the deployment is up, but it is not yet
configured to run the product's engine.

| Part | State on 21 Dec 2026 |
|---|---|
| Website (home, use-case and comparison pages, changelog) | **Operational** |
| Sign-up and sign-in (email link, optional authenticator app) | **Operational**; Google sign-in is built and switched off |
| Workspaces, onboarding, ICPs, products, lists, pipeline, settings | **Operational** as software; everything that needs research, AI or data waits on the engine |
| The engine (discovery, research, scoring, contact finding, sending, reply reading, learning) | **Built and tested, not running in production yet.** It switches on once its services are connected there |
| Public "read any company's website" page (`/discover`) | **Built, switched off.** It redirects to the home page |
| Legal pages (terms, privacy, DPA, sub-processors, cookies, AI, security, data requests) | **Drafts.** Reachable, marked "Draft: not in force", kept out of search and unlinked until the company facts are supplied and a lawyer has read them |
| `security.txt` | **Not published** until a security contact is chosen |
| Billing | **None.** There is no payment path; plan tiers in the database set limits only |

Nothing that depends on an outside service (AI output, vendor data, mailbox
sending and reply reading) has yet been seen working against the real service;
each is proven against stand-ins in the test suites.

## What each status means

| Status | Meaning |
|---|---|
| **Operational** | Works in production today |
| **Built, not live** | Complete and tested; runs once what it needs is configured |
| **Built, switched off** | Complete, and off by a deliberate decision until a stated condition is met |
| **Partial** | Some of it works; the gap is named in the feature reference |
| **Planned** | Committed to, not started. Never described elsewhere as existing |
| **Under consideration** | An idea, not a commitment |
| **Discontinued** | Dropped. Not built, or removed, and not coming back without a new decision |

## Built, switched off by decision

| Capability | Why it is off |
|---|---|
| **Exchange** (needs, offerings, introductions between member companies) | Off in the database (`exchange_policy.enabled`) and in the app (`HUNTLOOP_EXCHANGE`) until its legal questions are answered and it has been tested by hand |
| **Shared company record** (Knowledge Network) | Off until the owner chooses to switch it on (`HUNTLOOP_KN_INGEST`) |
| **Reveal work email on the public site** | Off (`HUNTLOOP_REVEAL_PUBLIC_SITE`) pending legal review of consent purposes |
| **Connected assistants** (Claude, ChatGPT and others over MCP) | Built and deployed; off in each workspace until an owner or admin turns it on |
| **Low-cost mode** (smaller AI models, open map data) | Built; off until switched on |
| **Content Security Policy enforcement** | The policy runs in report-only mode; enforcing is a switch (`CSP_ENFORCE`) |

## Planned

What is committed to but not built. None of it is described anywhere as
existing.

* **Billing and checkout.** Prices, a payment provider and the checkout are not
  decided or built.
* **A job clock that does not depend on GitHub's scheduler** (Vercel Cron on a
  paid plan, or Inngest). Today the only driver is a GitHub Actions schedule.
* **Introductions between any two members** (an extension of Exchange): off until
  a hand test passes.
* The rest of the planned and under-consideration capabilities are listed, with
  status, in the [feature reference](../product/features.md).

## Discontinued

| What | Decided | Note |
|---|---|---|
| Licensed contact-data integration with a third-party data vendor (Doott) | 16 Dec 2026 | Dropped; its code was never merged and was deleted |
| An expert advice marketplace | 15 Dec 2026 | Not built, and not shown as "coming soon" |
| Hardware as a target vertical | 16 Dec 2026 | Postponed with no date |
| Stripe billing variables | 2026 | Never used by the code; to be removed from deployment settings |
| Vercel Cron schedule in `apps/web/vercel.json` | 16 Dec 2026 | Reverted: the current Vercel plan refuses sub-daily schedules |

## Deliberate limits (not debt)

* No general REST API. Outside assistants use the MCP endpoint, scoped to one
  person's access.
* No shared sending infrastructure: outreach goes from the customer's own Gmail
  or Outlook mailbox.
* One CRM (HubSpot). CRM stage is recorded as evidence, not obeyed.
* No SSO or SCIM.
* No weights column on opportunity scores: eight named dimensions, each shown.

## Where the detail is

* [Feature reference](../product/features.md): every capability with its status
  and what it still needs (generated from `brochure/catalogue.mjs`)
* [CHANGELOG.md](../../CHANGELOG.md): what shipped, by release
* [Security model](../security/model.md) and [Privacy](../security/privacy.md)

Operational runbooks, audit findings, the owner's action list and legal
workings are internal and are not kept in this public repository.
