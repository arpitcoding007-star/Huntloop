---
description: >-
  Every capability Huntloop has built, is building or is weighing, with its
  status and what it still needs. Generated from the capability catalogue.
---

# Feature reference

> **Layer:** Public · **Audience:** product, engineering, customers' technical evaluators

{% hint style="info" %}
**Generated. Do not edit by hand.** This page is written by
`node scripts/features-doc.mjs` from `brochure/catalogue.mjs`, the same list
the Product Overview PDFs are built from. `npm run
audit:site` fails (DOC-FEATURES) when the two disagree. To change a status,
change the catalogue, then regenerate this page.
{% endhint %}

The code outranks this page on the question of what exists. Each row's
evidence (a recorded end-to-end check, a test suite, a production probe or a
code search) is named in the catalogue; the audit records behind it are
internal.

## Summary

322 capabilities.

| Status | Count |
|---|---|
| Live | 8 |
| Built and tested | 276 |
| Partial | 13 |
| Not working | 0 |
| Not implemented | 0 |
| Planned | 12 |
| Under consideration | 13 |

## How to read it

| Status | Meaning |
|---|---|
| Live | Works in production today |
| Built and tested | The code is complete and passes its tests; it is not live until what it needs is configured |
| Partial | Some of it works; the gap is named |
| Not working | Built, and fails where it runs |
| Not implemented | No code |
| Planned | Committed to, not started |
| Under consideration | An idea, not a commitment |

**Needs** names what must be configured before a built capability runs in
production. It is empty when nothing further is needed.

## Public Website

What anyone can use without an account.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| View product and use-case pages | Live |  |  |
| Browse 44 searchable answers on the home page, grouped by topic | Built and tested |  |  |
| Watch the home page examples, tiles and loop play by themselves, with pause buttons | Built and tested |  |  |
| Compare approaches: list tools, AI SDRs, hiring, manual work | Live |  |  |
| Switch between light, dark and system themes | Live |  |  |
| Read terms, privacy and acceptable-use pages | Partial |  | Published as drafts, unindexed and unlinked; seven company facts and legal review outstanding |
| Read any company’s website before signing up | Built and tested | AI key (ANTHROPIC_API_KEY) | Switched off in production: /discover redirects to the home page until it is turned on |
| Open the site at huntloop.pro without www | Live |  |  |
| Describe the site to machines: structured data, llms.txt and security.txt | Partial |  | Structured data, the home page's FAQPage and llms.txt are live; security.txt answers 404 until the contact email is supplied |

## Accounts and Onboarding

From sign-up to a working workspace.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Open the sign-in and sign-up pages | Live |  |  |
| Sign in with an email link, without a password | Built and tested |  | Email sign-in is enabled in production; delivery of a link was not tested |
| Sign in with Google | Built and tested |  | Disabled in the production authentication settings |
| Add a second sign-in step with an authenticator app, enforced by the database as well as the app | Built and tested |  |  |
| Complete guided setup: about you and objectives, then company, goals, profile, sources and first run from the dashboard | Built and tested | AI key (ANTHROPIC_API_KEY) |  |
| Draft product and ideal customer profile from a website | Built and tested | AI key (ANTHROPIC_API_KEY) |  |
| Receive AI source recommendations during setup | Built and tested | AI key (ANTHROPIC_API_KEY) |  |
| Run a first search, with research and scoring, during setup | Built and tested | AI key (ANTHROPIC_API_KEY); Data provider keys; Engine schedule (CRON_SECRET and a scheduler) |  |
| Resume an unfinished setup | Built and tested |  |  |
| Choose who can find you during setup, each choice off until you turn it on | Built and tested |  |  |
| Create and switch between workspaces | Built and tested |  |  |
| Use a personal, one-person workspace | Built and tested |  |  |
| Edit your name and kind of work | Built and tested |  |  |
| Change the sign-in email address | Partial |  | Built; the confirmation emails have not been tested against the live sign-in service |
| Add a profile picture | Built and tested |  |  |

## B2B Lead Generation

Turning a target profile into qualified companies.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Define the ideal customer profile: segments, sizes, regions, triggers, exclusions | Built and tested |  |  |
| Maintain several profiles, one active at a time | Built and tested |  |  |
| Keep a version history of each profile | Built and tested |  |  |
| See won and lost deals per profile criterion, and wins from outside the profile | Built and tested |  |  |
| Describe several products and link profiles to them | Built and tested |  |  |
| Define buyer personas by title and seniority | Built and tested |  |  |
| Draft a product from a website | Built and tested | AI key (ANTHROPIC_API_KEY) |  |
| Receive profile suggestions based on past decisions | Built and tested |  |  |
| Measure profile completeness | Built and tested |  |  |

## Business Discovery

Finding companies that match.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Search business databases from the profile | Built and tested | Data provider keys; Engine schedule (CRON_SECRET and a scheduler) |  |
| Start a search on demand with Hunt now | Built and tested | Data provider keys; Engine schedule (CRON_SECRET and a scheduler) |  |
| Repeat saved searches on a schedule | Built and tested | Data provider keys; Engine schedule (CRON_SECRET and a scheduler) |  |
| Report profile criteria the provider cannot search | Built and tested | Data provider keys |  |
| Estimate market reach from provider totals | Built and tested | Data provider keys |  |
| Preview look-alikes of known good customers | Built and tested | Data provider keys |  |
| Monitor news, blogs, job boards, funding and custom feeds | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Suggest sources from the profile | Built and tested | AI key (ANTHROPIC_API_KEY) |  |
| Scan a source immediately or set its interval | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Pause, remove and restore sources | Built and tested |  |  |
| Adopt a feed found on a monitored page | Built and tested |  |  |
| See what each source and saved search led to: companies, qualified, meetings, wins | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Notice when a monitored page changes, and record it on the company | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Pause discovery when the review backlog is full | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Analyze a single company by URL | Built and tested | AI key (ANTHROPIC_API_KEY) |  |
| Connect a project's website and fill its brief from it | Built and tested | AI key (ANTHROPIC_API_KEY) |  |
| Complete the brief by answering questions, or from your own assistant's draft | Built and tested |  |  |
| See the companies to talk to next, with what each side gets | Built and tested |  |  |
| Sort every company by fit without AI, and download the list | Built and tested |  |  |
| Choose how deep searches look, with the cost shown first | Built and tested |  |  |
| Carry a search on past its first pages until every match is read | Built and tested | Data provider keys; Engine schedule (CRON_SECRET and a scheduler) |  |
| Find local businesses in open map data, with no key or credits | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Be told when a customer profile looks too broad or too early | Built and tested |  |  |

## Contact Discovery

Finding the right person and a deliverable address.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Find people at a company by role | Built and tested | Data provider keys; Engine schedule (CRON_SECRET and a scheduler) |  |
| Rank contacts by fit with the buyer persona | Built and tested | Data provider keys; Engine schedule (CRON_SECRET and a scheduler) |  |
| Find a work email address | Built and tested | Data provider keys; Engine schedule (CRON_SECRET and a scheduler) |  |
| Verify an email address before use | Built and tested | Data provider keys; Engine schedule (CRON_SECRET and a scheduler) |  |
| Show LinkedIn profile and phone when a provider supplies them | Built and tested | Data provider keys; Engine schedule (CRON_SECRET and a scheduler) |  |
| Reject guessed and placeholder addresses | Built and tested |  |  |
| Show why a contact's address is not sent to: bounced, opted out, risky or undeliverable | Built and tested |  |  |
| Open a page for each person, with every address and where it came from | Built and tested |  |  |
| Keep hand-picked lists of people, shared with the workspace | Built and tested |  |  |
| Reveal a work email: the workspace's records, then members who chose to share, then the company's site, a provider and verification | Partial | Data provider keys; Engine schedule (CRON_SECRET and a scheduler) | The free steps work; reading the company's website for it is off until the owner decides (F-5) |
| Search the professionals and companies who chose to be found | Partial |  | Read-only: a result cannot yet be acted on |
| Mark an address verified when its owner replies | Built and tested | Google or Microsoft mailbox sign-in |  |
| See which buying-group personas have someone with a usable address | Built and tested | Data provider keys |  |
| Fall back to a second provider when the first fails | Built and tested | Data provider keys; Engine schedule (CRON_SECRET and a scheduler) |  |

## Company Research and Intelligence

What is known, and how it is known.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Re-read a company's own site weekly when the company asks, recording only what changed | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Enrich size, industry, location, funding and technologies | Built and tested | Data provider keys; Engine schedule (CRON_SECRET and a scheduler) |  |
| Research a company’s own website | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Request fresh research on demand | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Label every claim as fact, inference or unknown | Built and tested |  |  |
| Require a source for every fact | Built and tested |  |  |
| Count distinct sources behind a claim | Built and tested |  |  |
| Browse all evidence, triggers and decisions | Built and tested |  |  |
| View company pages with history and people | Built and tested |  |  |
| Summarize the problem, current approach, gap and use case | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |

## Buying Signals and Intent

Evidence that timing is right.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Detect funding, hiring, launch, leadership, expansion and partnership signals | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Detect acquisitions, regulation, incidents, layoffs, complaints and technology adoption | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Read open roles from public job boards | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Read open roles from a data provider | Built and tested | Data provider keys; Engine schedule (CRON_SECRET and a scheduler) |  |
| Date each signal and expire stale ones | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Explain why now, with the date written | Built and tested | AI key (ANTHROPIC_API_KEY) |  |
| Verify quoted excerpts against the source page | Built and tested | AI key (ANTHROPIC_API_KEY) |  |
| Track contact job changes | Under consideration |  |  |
| Use third-party intent data | Under consideration |  |  |
| Identify companies visiting a website | Under consideration |  |  |
| Apply Web3 signal packs | Under consideration |  |  |

## Lead Scoring and Prioritization

Who to work first, and why.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Score opportunities on eight named dimensions | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Show unmeasured dimensions as Unknown | Built and tested |  |  |
| See how an opportunity's score moved, and which dimensions moved it | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Assign Hot, Warm, Watch or Ignore with a reason | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Write scoring rules that adjust, veto or set a floor | Built and tested |  |  |
| Preview a rule against real opportunities | Built and tested |  |  |
| Draft rules from the profile; saved inactive | Built and tested | AI key (ANTHROPIC_API_KEY) |  |
| Suggest a rule from repeated priority corrections; saved inactive | Built and tested |  |  |
| Override a priority and keep the correction | Built and tested |  |  |
| Rescore after a profile or rule change | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |

## Lead Lists and Management

Keeping the list accurate.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Import companies and contacts from CSV, with preview | Built and tested |  |  |
| Add, edit and remove companies | Built and tested |  |  |
| Detect and merge duplicate companies | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Review and merge contacts held twice, with undo | Built and tested |  |  |
| Filter by product, priority and text | Built and tested |  |  |
| Identify stale opportunities | Built and tested |  |  |
| Archive in bulk | Built and tested |  |  |
| Add to a campaign from the list | Built and tested |  |  |
| Mark as not a fit, with a reason | Built and tested |  |  |
| Search companies, opportunities and people from the top bar | Built and tested |  |  |
| Find pages, records and actions from the command bar | Built and tested |  |  |
| Keep bulk actions in view on a long list | Built and tested |  |  |

## CRM and Sales Pipeline

Managing the deal after qualification.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Save your own filters as named views on Opportunities and Companies | Built and tested |  |  |
| Work a ranked daily queue in Needs you | Built and tested |  |  |
| Say whether a meeting happened and was worth it | Built and tested |  |  |
| Work Needs you from the keyboard | Built and tested |  |  |
| See a contacted deal gone still for two weeks, with a new signal since its last touch, as a fresh reason to write again | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Snooze items and bring them back | Built and tested |  |  |
| Log calls, meetings and LinkedIn touches | Built and tested |  |  |
| Set next steps with due dates | Built and tested |  |  |
| Move deals through pipeline stages | Built and tested |  |  |
| View the pipeline as a board or a sortable table | Built and tested |  |  |
| Record a reason for every lost deal | Built and tested |  |  |
| Correct won and lost outcomes | Built and tested |  |  |
| Record deal values and open pipeline | Built and tested |  |  |
| Review the full activity timeline | Built and tested |  |  |
| Use a role-based home screen | Built and tested |  |  |
| Flag stalled and silent deals | Built and tested |  |  |

## Outreach and Campaign Management

Reaching out with control.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Create campaigns and multi-step sequences | Built and tested |  |  |
| Send one message to a whole campaign, with details filled in and versions by industry | Built and tested |  |  |
| Draft each email from evidence, with citations | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Stop a sequence at a condition step: no new signal, no longer a priority, or an unverified address | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Choose one of six autonomy levels per campaign | Partial |  | Levels 0–1 behave alike, and levels 3–5 behave alike |
| Restrict unattended sending to administrators | Built and tested |  |  |
| Send from a connected Gmail account | Built and tested | Google or Microsoft mailbox sign-in; Encryption key (MAILBOX_ENCRYPTION_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Send from a connected Outlook account | Built and tested | Google or Microsoft mailbox sign-in; Encryption key (MAILBOX_ENCRYPTION_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Stop a sequence when the recipient replies | Built and tested | Google or Microsoft mailbox sign-in; Engine schedule (CRON_SECRET and a scheduler) |  |
| Withdraw queued email when a campaign is archived | Built and tested |  |  |
| Review every touch in the outreach log | Built and tested |  |  |
| See what each campaign step led to: sent, replied, positive, meetings, opt-outs | Built and tested |  |  |

## Email and Inbox Management

Approvals, replies and deliverability safeguards.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Approve, edit, reject or redraft each email | Built and tested | AI key (ANTHROPIC_API_KEY) |  |
| Copy a draft to send from your own mail app | Built and tested |  |  |
| Keep the original AI draft beside the edit | Built and tested |  |  |
| Show the approver what the send checks find | Built and tested |  |  |
| Synchronize and classify replies | Built and tested | Google or Microsoft mailbox sign-in; AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Reply from the inbox | Built and tested | Google or Microsoft mailbox sign-in; Engine schedule (CRON_SECRET and a scheduler) |  |
| Assign conversations and set their status | Built and tested |  |  |
| Include unsubscribe and postal address in every campaign email | Built and tested |  |  |
| Honour one-click unsubscribe | Built and tested |  |  |
| Honour written opt-outs without AI | Built and tested | Google or Microsoft mailbox sign-in; Engine schedule (CRON_SECRET and a scheduler) |  |
| Prevent duplicate sends | Built and tested |  |  |
| Enforce daily, per-contact and per-company limits | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Warm up new mailboxes | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Check SPF, DKIM, DMARC and MX records | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Send only in the recipient’s business hours | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Pause a mailbox with a high bounce rate | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| See each mailbox's bounce, opt-out and negative-reply rates against the 0.3% spam line | Built and tested | Google or Microsoft mailbox sign-in |  |
| Show why a message is waiting | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |

## AI and Automation

Assistance that cites its sources.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Give the assistant standing instructions, your own and the workspace's | Built and tested | AI key (ANTHROPIC_API_KEY) |  |
| Run background jobs on a schedule | Built and tested | Engine schedule (CRON_SECRET and a scheduler) | Every scheduled production run fails: the engine secret is not set |
| Ask an agent about one opportunity | Built and tested | AI key (ANTHROPIC_API_KEY) |  |
| Ask Huntloop about the workspace | Built and tested | AI key (ANTHROPIC_API_KEY) |  |
| Store organization, team, account and opportunity memory | Built and tested |  |  |
| Add knowledge from a link, PDF or Word document | Built and tested |  |  |
| Learn individual writing preferences | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Review, pause, share or forget learned preferences | Built and tested |  |  |
| Propose findings from outcomes for approval | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Rank findings by expected value before review | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Test every approved change against a held-back group, with a stated prediction | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Judge each test daily with a two-proportion test and confidence intervals | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Switch off a learned change automatically when the data shows it hurts | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Keep or revert a tested change, and roll back a kept one | Built and tested |  |  |
| Tell owners and admins when a test reaches a verdict | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Feed what worked and what failed into the next analysis, and block repeats | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Set holdout, sample size, windows, concurrency and auto-revert per workspace | Built and tested |  |  |
| Test learned writing habits, pooled across everyone who has them | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Never relearn a habit whose test showed it hurts replies | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Put a hand-written scoring rule under test | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Revert a change that raises bounces, unsubscribes or spam complaints | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Check weekly whether scores still predict replies, and alert on drift | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Flag scores that shift up or down as a whole without replies following | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Pause a kept habit for the people it does not help, and tell them | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Attribute results to sources | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Record the cost of every AI call | Built and tested |  |  |
| Treat web content as untrusted input | Built and tested |  |  |
| Measure email drafts against a scored evaluation set | Built and tested | AI key (ANTHROPIC_API_KEY) | Built and self-tested; not yet run against the live model |

## Competitor Intelligence

Where competitors appear.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Maintain a competitor list | Built and tested |  |  |
| Research a competitor’s website | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Record where you win and where they win | Built and tested |  |  |
| Find competitor mentions among prospects | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| See deals won where a competitor was present, beside the deals lost to it | Built and tested |  |  |
| Write a cited battlecard summary from what is on file about a competitor | Built and tested | AI key (ANTHROPIC_API_KEY) |  |
| Prospect a competitor’s named customers | Built and tested | AI key (ANTHROPIC_API_KEY); Data provider keys; Engine schedule (CRON_SECRET and a scheduler) |  |
| Propose competitors found in sources | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Prevent outreach from naming restricted competitors | Built and tested | AI key (ANTHROPIC_API_KEY) |  |

## Market and Demand Intelligence

What prospects ask for.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Capture requests, objections and blockers from replies | Built and tested | Google or Microsoft mailbox sign-in; AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Group statements into themes | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Create, rename and merge themes manually | Built and tested |  |  |
| Track themes from open to shipped | Built and tested |  |  |
| Resurface deals when a requested feature ships | Built and tested |  |  |
| View anonymous market demand on Exchange | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |

## Analytics and Reporting

What is working.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| View the funnel with period comparison | Built and tested |  |  |
| Measure reply rate, meeting rate and time to answer | Built and tested |  |  |
| Track the five activation steps | Built and tested |  |  |
| See replies and wins by each score dimension's band | Built and tested | AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| See how long the first opportunity took after sign-up | Built and tested |  |  |
| Break results down by channel, source, trigger, owner and product, including wins | Built and tested |  |  |
| Summarize a period with AI, using computed figures only | Built and tested | AI key (ANTHROPIC_API_KEY) |  |
| Set team goals and track pace | Built and tested |  |  |
| Export reports to CSV | Built and tested |  |  |
| Print or save a share report | Built and tested |  |  |
| Review AI spend by task and model | Built and tested |  |  |
| Review engine and provider health | Built and tested |  |  |
| Score each data provider on answers, credits, confirmed and bounced addresses | Built and tested | Data provider keys |  |

## Team Collaboration

Working together.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Invite teammates by email link | Built and tested | Email sender (RESEND_API_KEY, EMAIL_FROM) |  |
| Use owner, admin, member and viewer roles | Built and tested |  |  |
| Approve join requests from colleagues | Built and tested |  |  |
| Assign opportunities and conversations | Built and tested |  |  |
| Email the new owner when work is assigned, as a personal choice | Built and tested | Email sender (RESEND_API_KEY, EMAIL_FROM) |  |
| Receive a daily Needs you digest | Built and tested | Email sender (RESEND_API_KEY, EMAIL_FROM); Engine schedule (CRON_SECRET and a scheduler) |  |
| Review administrative actions in an activity log | Built and tested |  |  |
| Export the activity log as CSV | Built and tested |  |  |
| Record two-step sign-in changes in the activity log | Built and tested |  |  |
| Receive in-app notifications: a bell and an Updates page | Built and tested |  |  |
| Approve joins and accept introductions from a notification | Built and tested |  |  |
| Mute notification categories | Built and tested |  |  |
| Read what's new in the product | Built and tested |  |  |
| See every release by version and date on the public changelog, with the current version in the footer | Live |  |  |

## Third-Party Integrations

Connected services.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Connect HubSpot with an encrypted token | Built and tested | Encryption key (MAILBOX_ENCRYPTION_KEY) |  |
| Push companies, contacts and deals to HubSpot | Built and tested | Encryption key (MAILBOX_ENCRYPTION_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Push a selection of opportunities to HubSpot in one press | Built and tested | Encryption key (MAILBOX_ENCRYPTION_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Carry the signal's date and the score's strongest, weakest and unmeasured dimensions onto each HubSpot deal | Built and tested | Encryption key (MAILBOX_ENCRYPTION_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Hold the first email to a company HubSpot already has as a customer or in an open deal, until a person resumes it | Built and tested | Encryption key (MAILBOX_ENCRYPTION_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Read the HubSpot deal stage back as evidence | Built and tested | Encryption key (MAILBOX_ENCRYPTION_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Use Apollo, Hunter and ZeroBounce for business data | Built and tested | Data provider keys |  |
| Use Gmail and Microsoft 365 mailboxes | Built and tested | Google or Microsoft mailbox sign-in; Encryption key (MAILBOX_ENCRYPTION_KEY) |  |
| Use Anthropic Claude for AI tasks | Built and tested | AI key (ANTHROPIC_API_KEY) |  |
| Connect Claude, ChatGPT or another assistant to read the workspace and save drafts | Built and tested |  | Off until an owner or admin turns it on; not yet tried with the hosted claude.ai or ChatGPT apps |
| Synchronize with a CRM in both directions | Under consideration |  |  |
| Send a test alert to the connected channel or webhook | Built and tested | Encryption key (MAILBOX_ENCRYPTION_KEY) |  |
| Tell Slack or a signed webhook when an opportunity turns hot, with a daily summary | Built and tested | Encryption key (MAILBOX_ENCRYPTION_KEY); Engine schedule (CRON_SECRET and a scheduler) | Not sent from members-only projects or the Exchange; nothing is sent until an admin saves an address |
| Use a public API | Under consideration |  |  |

## Huntloop Exchange

Buyers state needs; suppliers respond.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| File a request through a guided questionnaire | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE); AI key (ANTHROPIC_API_KEY) |  |
| File a request with a plain form | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |
| Show each detail as stated, suggested or unknown | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |
| Pause, reopen, reconfirm or fulfil a request | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |
| Publish a supplier profile and offerings | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |
| Fill an offering from a product page | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE); AI key (ANTHROPIC_API_KEY) |  |
| Publish evidence for an offering | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |
| Claim a company domain with a confirmed address | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |
| Receive updates, alerts and digests | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE); Email sender (RESEND_API_KEY, EMAIL_FROM); Engine schedule (CRON_SECRET and a scheduler) |  |
| Report a party | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |
| Moderate reports and suspend workspaces | Partial | Exchange switch (HUNTLOOP_EXCHANGE) | Works through operator SQL; no moderation screen |
| Remove anonymous cards from regulated categories | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) | Off until the category list is reviewed (EX-10) |
| Use a dedicated buyer website | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |

## Buyer and Supplier Matching

Explainable matching.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Match requests to offerings on named dimensions | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE); Engine schedule (CRON_SECRET and a scheduler) |  |
| Explain matches against published evidence | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE); AI key (ANTHROPIC_API_KEY); Engine schedule (CRON_SECRET and a scheduler) |  |
| Rematch open requests as suppliers join | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE); Engine schedule (CRON_SECRET and a scheduler) |  |
| Shortlist, dismiss and compare suppliers | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |
| Show suppliers anonymous request cards | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |
| Request, accept or decline introductions | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |
| Exchange messages after acceptance | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |
| Record outcomes from both sides | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |
| Create a stated-need opportunity for the supplier | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE); Engine schedule (CRON_SECRET and a scheduler) |  |
| Cover 15 sectors and 56 categories | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) | Seeded; matching opens per category once enough suppliers are active |
| Require a confirmed company address for open requests | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) | Off until decision EX-4 |
| Invite suppliers who are not registered | Planned | Exchange switch (HUNTLOOP_EXCHANGE) | Planned; requires legal review |
| Claim a listing from a public invitation page | Planned | Exchange switch (HUNTLOOP_EXCHANGE) |  |

## C2B Connections

Individuals as buyers and suppliers.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| File a request from a personal workspace | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) | Uses the same buyer flow as a business |
| Register a supplier profile as an individual | Partial | Exchange switch (HUNTLOOP_EXCHANGE) | The profile type exists; verification without a company domain does not |
| Verify freelancers and individual suppliers | Under consideration |  |  |
| Offer services to individual consumers | Under consideration |  |  |

## Privacy, Security and User Controls

Control over data and actions.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Choose, purpose by purpose, what Huntloop may share about you, with a history and a download of your data | Built and tested |  |  |
| Classify your addresses and confirm them with an emailed code | Partial | Email sender (RESEND_API_KEY, EMAIL_FROM); Engine schedule (CRON_SECRET and a scheduler) | Phone numbers cannot be confirmed yet: no text-message provider |
| Keep data bought from a provider in the workspace that paid for it | Built and tested |  |  |
| Let a company remove itself from Huntloop's shared record without an account | Built and tested |  |  |
| Isolate each workspace’s data in the database | Live |  |  |
| Require approval for email by default | Built and tested |  |  |
| Encrypt mailbox and CRM credentials | Built and tested | Encryption key (MAILBOX_ENCRYPTION_KEY) |  |
| Export or erase a person’s data | Built and tested |  |  |
| Export or delete a workspace | Built and tested |  |  |
| Delete an account | Built and tested |  |  |
| Set retention for contact details | Partial | Engine schedule (CRON_SECRET and a scheduler) | Removes contact points only; wider scope awaits a policy decision |
| Remove deleted workspaces after a recovery period | Built and tested | Engine schedule (CRON_SECRET and a scheduler) | Off until the recovery period is decided |
| Stop sending, AI or data calls in an emergency | Built and tested |  | Operator control, not an in-app switch |
| Choose four visibility levels per Exchange request | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |
| Review who was shown each request | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |
| Share contact details only by explicit choice | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |
| Keep Exchange data out of cold outreach and enrichment | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |
| Export Exchange data | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |
| Enforce the content security policy | Partial |  | Report-only until monitoring is configured |
| Use SSO or SCIM | Under consideration |  |  |

## Plans and Billing

Usage and payment.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| See your plan's limits inside the app | Built and tested |  |  |
| See what a free workspace includes on the public pricing page, with no paid plan shown until one is on sale | Built and tested |  |  |
| Enforce limits for AI runs and seats | Built and tested |  |  |
| Enforce limits for emails, enrichment and opportunities | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Enforce limits on Exchange requests and introductions | Built and tested | Exchange switch (HUNTLOOP_EXCHANGE) |  |
| See usage against each plan limit | Built and tested |  |  |
| Get an email when a plan limit is four fifths used, and when it is reached (owners and admins) | Built and tested | Engine schedule (CRON_SECRET and a scheduler); Email sender (RESEND_API_KEY, EMAIL_FROM) |  |
| Pay for a plan | Planned |  | No checkout code exists; billing decision open |
| Offer supplier plans with an introduction allowance | Planned |  |  |

## Operations

Running the service.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Report service readiness publicly | Live |  |  |
| Retry or cancel failed jobs | Built and tested |  |  |
| Share engine capacity fairly between workspaces | Built and tested | Engine schedule (CRON_SECRET and a scheduler) |  |
| Monitor errors and product usage | Partial |  | Sentry and PostHog code is in place; neither is configured |
| Alert when the engine stops | Built and tested | Engine schedule (CRON_SECRET and a scheduler) | Every tick checks in to a Sentry cron monitor and /api/health reports the last sweep; needs SENTRY_DSN and an alert rule |
| Back up the database nightly, encrypted, to storage the owner controls | Built and tested |  | Each copy is encrypted before it leaves the runner and read back before it is kept |
| Run on smaller AI models and open map data, with one switch (low-cost mode) | Built and tested | AI key (ANTHROPIC_API_KEY) | Off until switched on; quality against the larger models is not yet measured |
| Test and document a database restore | Partial |  | The runbook and a read-only check of the restored copy are built; the drill itself has not been run |

## Future Capabilities

Confirmed plans and ideas under review.

| Capability | Status | Needs | Gap |
|---|---|---|---|
| Activate production services and prove one live loop | Planned |  |  |
| Watch every company: weekly site re-read with change detection and dated news search | Planned |  |  |
| A weekly “This week” list in the app and by email, with one-click actions | Planned |  |  |
| New plans, their public prices and one spending ceiling across AI and data | Planned |  |  |
| Complete legal review and open Exchange | Planned |  |  |
| Add supplier invitations, with caps and consent | Planned |  |  |
| Add payments and supplier plans | Planned |  |  |
| Add an Exchange moderation screen | Planned |  |  |
| Add structured quotes: one request, many responses | Under consideration |  |  |
| Add buyer teams and CRM push of introductions | Under consideration |  |  |
| Add multilingual intake and semantic matching | Under consideration |  |  |
| Add labelled promoted listings | Under consideration |  |  |

## Related

* [Status](../status/README.md): what is operational, built but switched off, planned and discontinued
* [What Huntloop is](what-it-is.md)
