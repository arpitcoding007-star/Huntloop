# Visual plan: numbered screens

**3 December 2026.** 63 screens, each in light and dark (126 PNGs) in [screens/](screens/). Desktop frames are 1440 px wide at 1.5×. Mobile frames are 390 px wide at 2×. Every screen is a prototype on Huntloop's real tokens (`packages/ui/src/tokens.css`), with synthetic sample content (".example" domains, invented people). Rebuild them with `node design/redesign/source/render.mjs` and then `node design/redesign/source/build-index.mjs`.

Open [gallery.html](gallery.html) to page through them, or send feedback as `14: change X`. The plan itself is [SPEC.md](SPEC.md). Dispositions are explained in [DISPOSITION.md](DISPOSITION.md).

## Onboarding

| # | Screen | Purpose | Disposition | Light | Dark | Your feedback |
|---|---|---|---|---|---|---|
| 01 | Sign up | Google first, magic link second. No password. One promise line. | improve | [light](screens/01-signup-light.png) | [dark](screens/01-signup-dark.png) | |
| 02 | Sign up after /discover | The domain researched before sign-up is carried in, so nothing is retyped. | improve | [light](screens/02-signup-from-discover-light.png) | [dark](screens/02-signup-from-discover-dark.png) | |
| 03 | Check your email | Magic-link path only. Opens the mailbox directly. Resend timer. The tab stays useful. | improve | [light](screens/03-check-email-light.png) | [dark](screens/03-check-email-dark.png) | |
| 04 | About you, pre-filled | Name from Google and company from the email domain. Website optional. One row of role chips. | improve | [light](screens/04-about-you-light.png) | [dark](screens/04-about-you-dark.png) | |
| 05 | About you, no company or website | Branch: the user is exploring alone. A personal workspace, nothing blocked. | improve | [light](screens/05-about-you-no-company-light.png) | [dark](screens/05-about-you-no-company-dark.png) | |
| 06 | About you, missing fields | Error state: what's missing, and why it's asked, in place. | improve | [light](screens/06-about-you-error-light.png) | [dark](screens/06-about-you-error-dark.png) | |
| 07 | Objectives, none picked | Replaces the first-job fork and the goals step. Multi-select. Skippable. | merge | [light](screens/07-objectives-light.png) | [dark](screens/07-objectives-dark.png) | |
| 08 | Objectives, two picked | Says what the choice changes before the user commits. | merge | [light](screens/08-objectives-picked-light.png) | [dark](screens/08-objectives-picked-dark.png) | |
| 09 | A teammate's workspace exists | Branch: same email domain. Ask to join, or start a separate workspace. | retain | [light](screens/09-join-existing-light.png) | [dark](screens/09-join-existing-dark.png) | |

## First-run workspace

| # | Screen | Purpose | Disposition | Light | Dark | Your feedback |
|---|---|---|---|---|---|---|
| 10 | Home, first run (founder, website given) | No empty metrics. Six starting actions ordered by objectives. Research runs in the background. The Hub is open. | improve | [light](screens/10-home-first-run-light.png) | [dark](screens/10-home-first-run-dark.png) | |
| 11 | Home, first run (no website) | Branch: personal workspace. Actions that need no company come first. | improve | [light](screens/11-home-first-run-personal-light.png) | [dark](screens/11-home-first-run-personal-dark.png) | |
| 12 | Home, first run (SDR with a list) | Objective 'Work through my list' leads with Import. | improve | [light](screens/12-home-first-run-list-light.png) | [dark](screens/12-home-first-run-list-dark.png) | |
| 13 | Onboarding Hub, expanded | Milestones come from real rows (org_activation). One action each. Collapse and dismiss. Never a wizard. | replace | [light](screens/13-hub-expanded-light.png) | [dark](screens/13-hub-expanded-dark.png) | |
| 14 | Onboarding Hub, collapsed and dismissed | Collapsed: a pill with progress. Dismissed: reopen from the account menu or ⌘K 'Setup'. | replace | [light](screens/14-hub-collapsed-light.png) | [dark](screens/14-hub-collapsed-dark.png) | |
| 15 | Home, research finished: confirm | The background research becomes a short card of what was understood, each line tagged and cited. One press confirms. | improve | [light](screens/15-home-research-done-light.png) | [dark](screens/15-home-research-done-dark.png) | |
| 16 | Home, research partial or failed | Honest state: what worked, what didn't, what to do. Nothing else is blocked. | improve | [light](screens/16-home-research-failed-light.png) | [dark](screens/16-home-research-failed-dark.png) | |

## Progressive setup

| # | Screen | Purpose | Disposition | Light | Dark | Your feedback |
|---|---|---|---|---|---|---|
| 17 | Discover, first visit: confirm the assumptions | The ICP is asked only now, drafted from the research, as collapsed 'We assumed' rows. The detailed form is one click away. | relocate | [light](screens/17-discover-first-visit-light.png) | [dark](screens/17-discover-first-visit-dark.png) | |
| 18 | Sample search: estimate and confirm | Replaces 'Hunt now'. Shows what it will use against what's left, a cap and an early stop, then asks. | replace | [light](screens/18-hunt-estimate-light.png) | [dark](screens/18-hunt-estimate-dark.png) | |
| 19 | Sample search running | Real stage progress from the job queue. Results appear as they're scored. The rest of the app stays usable. | replace | [light](screens/19-hunt-running-light.png) | [dark](screens/19-hunt-running-dark.png) | |
| 20 | Sample result: hit rate, estimate, run the rest? | Apollo's best moment, Huntloop's way: the hit rate, the share with cited evidence, an estimate, the assumption check, then a choice. | replace | [light](screens/20-hunt-result-light.png) | [dark](screens/20-hunt-result-dark.png) | |
| 21 | Opportunities, steady state | Adds the evidence-strength line and one-tap fit feedback with a reason. Sticky toolbar (unchanged). | improve | [light](screens/21-opportunities-light.png) | [dark](screens/21-opportunities-dark.png) | |
| 22 | Opportunity detail | Verdict, why now with evidence, the evidence-strength line, feedback, next step, share. Contact discovery inline. | improve | [light](screens/22-opportunity-detail-light.png) | [dark](screens/22-opportunity-detail-dark.png) | |
| 23 | Contacts, first visit: who do you talk to? | A new page over existing contacts. Personas are asked here, inferred first. One question, with the reason. | introduce | [light](screens/23-contacts-first-visit-light.png) | [dark](screens/23-contacts-first-visit-dark.png) | |
| 24 | Contacts list, with a lookup limit | People across companies, with verified state and fit feedback. The plan limit shows inline with a fitting alternative. | introduce | [light](screens/24-contacts-list-light.png) | [dark](screens/24-contacts-list-dark.png) | |
| 25 | Outreach, first draft with inline questions | Sign-off and length are asked beside the first draft (existing catalog questions), never up front. | improve | [light](screens/25-outreach-first-draft-light.png) | [dark](screens/25-outreach-first-draft-dark.png) | |
| 26 | Sending needs a mailbox: asked at the moment of need | Mailbox and channel are asked on the first send, with alternatives that need no connection. | relocate | [light](screens/26-outreach-connect-mailbox-light.png) | [dark](screens/26-outreach-connect-mailbox-dark.png) | |
| 27 | Import a list | Columns are inferred, then confirmed. Ranks against the profile, or by fit signals when there is no profile yet. | improve | [light](screens/27-import-list-light.png) | [dark](screens/27-import-list-dark.png) | |
| 28 | Research a company | Renamed from 'Analyze a URL'. Cost is shown before it runs. The result is fully cited. | improve | [light](screens/28-research-company-light.png) | [dark](screens/28-research-company-dark.png) | |

## Ask Huntloop

| # | Screen | Purpose | Disposition | Light | Dark | Your feedback |
|---|---|---|---|---|---|---|
| 29 | Ask Huntloop, closed | Out of the nav. A launcher in the global bar (⌘J) on every page, and ⌘K hands questions to it. | replace | [light](screens/29-ask-launcher-light.png) | [dark](screens/29-ask-launcher-dark.png) | |
| 30 | Ask Huntloop, open with page context | Docked, resizable, collapsible. Knows the page and the 2 selected rows. Shows what it used. Suggests from state. | replace | [light](screens/30-ask-panel-context-light.png) | [dark](screens/30-ask-panel-context-dark.png) | |
| 31 | Ask Huntloop, multi-step plan | A plan with real progress from the job queue: done, running, next. The page stays usable. | introduce | [light](screens/31-ask-plan-light.png) | [dark](screens/31-ask-plan-dark.png) | |
| 32 | Ask Huntloop, approval before spending | The same approval rules as the manual button, checked on the server. Cost against what's left, a cap, Confirm / Change / Cancel. | introduce | [light](screens/32-ask-approval-light.png) | [dark](screens/32-ask-approval-dark.png) | |
| 33 | Ask Huntloop, partial result with evidence | Says what's done and what isn't, cites each record, names its limits, and offers next steps as one tap. | introduce | [light](screens/33-ask-partial-light.png) | [dark](screens/33-ask-partial-dark.png) | |
| 34 | Ask Huntloop, plan limit with alternatives | Exact numbers in the sentence, a default that fits the plan, and the reset date. The work so far stays. | introduce | [light](screens/34-ask-limit-light.png) | [dark](screens/34-ask-limit-dark.png) | |
| 35 | Learn › AI Assistant: Conversations (full page) | The full-page assistant stays in Learn. Same threads as the top-bar panel: expanding the panel opens this page on the same conversation; 'Back to panel' returns to where you were. | improve | [light](screens/35-ask-full-screen-light.png) | [dark](screens/35-ask-full-screen-dark.png) | |
| 36 | Ask Huntloop, conversational setup | Branch: no company or website. The assistant asks follow-ups and writes the same profile fields, with a diff to confirm. | introduce | [light](screens/36-ask-onboarding-light.png) | [dark](screens/36-ask-onboarding-dark.png) | |
| 37 | Mobile: Ask Huntloop as a sheet | Below lg, the panel is a full-height sheet from the bottom bar's Ask tab. | replace | [light](screens/37-mobile-ask-light.png) | [dark](screens/37-mobile-ask-dark.png) | |

## Home grows

| # | Screen | Purpose | Disposition | Light | Dark | Your feedback |
|---|---|---|---|---|---|---|
| 38 | Home, early stage (week 1) | First real data: the Today queue, new since your last visit, first results, next-best actions. Starting actions shrink to a row. | improve | [light](screens/38-home-early-light.png) | [dark](screens/38-home-early-dark.png) | |
| 39 | Home, Command Center (mature workspace) | Today's dashboard, re-cut: the queue first, then priority, why now and the loop. Every section has data, or it doesn't appear. | improve | [light](screens/39-home-command-center-light.png) | [dark](screens/39-home-command-center-dark.png) | |

## Learn

| # | Screen | Purpose | Disposition | Light | Dark | Your feedback |
|---|---|---|---|---|---|---|
| 40 | Business knowledge with provenance | Product, ICP, personas, triggers, competitors and memory in one place. Every item: provenance, evidence, confidence, edit. | merge | [light](screens/40-business-profile-light.png) | [dark](screens/40-business-profile-dark.png) | |
| 41 | Business knowledge, correcting an assumption | Inline edit. An Assumed item becomes You said. Huntloop never overwrites what a person said; it proposes instead. | merge | [light](screens/41-business-profile-edit-light.png) | [dark](screens/41-business-profile-edit-dark.png) | |
| 42 | Learn › What we've learned: what changed and why | What we've learned plus Performance. Each change is a tested hypothesis with its result and an undo. Feedback alone proves nothing. | merge | [light](screens/42-learning-light.png) | [dark](screens/42-learning-dark.png) | |
| 43 | Learn › Intelligence: market and competitors | Intelligence, Competitors and Prospect demand on one page with tabs. | merge | [light](screens/43-market-light.png) | [dark](screens/43-market-dark.png) | |
| 60 | Learn › AI Assistant: AI context | What the assistant reads, in one list. Nothing is stored here: each row points to the one place that thing lives, so the panel and the full page can never disagree. | improve | [light](screens/60-learn-ai-context-light.png) | [dark](screens/60-learn-ai-context-dark.png) | |
| 61 | Learn › AI Assistant: Preferences & instructions | What it learned from your corrections, with where it learned it, and your own standing instructions. Personal by default; admins can add workspace-wide ones. | improve | [light](screens/61-learn-preferences-light.png) | [dark](screens/61-learn-preferences-dark.png) | |
| 62 | Learn › AI Assistant: Assistant settings | What the assistant may do without asking. One set of rules for the panel and the full page; anything that spends or sends always asks. | introduce | [light](screens/62-learn-assistant-settings-light.png) | [dark](screens/62-learn-assistant-settings-dark.png) | |
| 63 | AI Assistant: two surfaces, one system | The top-bar panel is for doing; Learn › AI Assistant is for depth and set-up. Both read and write the same stores, so nothing is held twice. | introduce | [light](screens/63-assistant-one-system-light.png) | [dark](screens/63-assistant-one-system-dark.png) | |

## Navigation & settings

| # | Screen | Purpose | Disposition | Light | Dark | Your feedback |
|---|---|---|---|---|---|---|
| 44 | Navigation: seven sections | Home, Discover, Contacts, Outreach, Pipeline, Learn, Settings. Learn keeps its name and gains the AI Assistant. The old routes redirect. | simplify | [light](screens/44-navigation-light.png) | [dark](screens/44-navigation-dark.png) | |
| 45 | Settings, with Admin set apart | Team moves in. Engine, AI spend and Activity log sit under Admin, which only owners and admins see. | simplify | [light](screens/45-settings-light.png) | [dark](screens/45-settings-dark.png) | |
| 46 | Plan & usage: upgrade path | Plain names, not internal ones. Two variants of the upgrade path while billing is undecided (owner decision O-3). | improve | [light](screens/46-plan-limit-light.png) | [dark](screens/46-plan-limit-dark.png) | |
| 47 | Admin: Engine diagnostics | Technical detail lives only here: queue health, schedule, provider keys. Members see one plain line elsewhere. | relocate | [light](screens/47-admin-engine-light.png) | [dark](screens/47-admin-engine-dark.png) | |

## States

| # | Screen | Purpose | Disposition | Light | Dark | Your feedback |
|---|---|---|---|---|---|---|
| 48 | States: loading, empty, error, partial, success | One component per state. Loading keeps the final size. Empty names one action. Partial says what's missing. | introduce | [light](screens/48-states-core-light.png) | [dark](screens/48-states-core-dark.png) | |
| 49 | States: unavailable, restricted, plan limit, sample | Unavailable integration, permission-restricted, plan-limited, and sample or demo data, each with a word as well as a colour. | introduce | [light](screens/49-states-limits-light.png) | [dark](screens/49-states-limits-dark.png) | |

## Mobile

| # | Screen | Purpose | Disposition | Light | Dark | Your feedback |
|---|---|---|---|---|---|---|
| 50 | Mobile: Home, first run | Bottom bar with the five daily destinations. Starting actions stack. The Hub is a pill above the bar. | improve | [light](screens/50-mobile-home-light.png) | [dark](screens/50-mobile-home-dark.png) | |
| 51 | Mobile: About you | The same two onboarding screens at 390px. Chips wrap. The primary action stays reachable. | improve | [light](screens/51-mobile-about-you-light.png) | [dark](screens/51-mobile-about-you-dark.png) | |
| 52 | Mobile: Onboarding Hub as a sheet | Tapping the pill opens a sheet. Same milestones, same single action each. | replace | [light](screens/52-mobile-hub-light.png) | [dark](screens/52-mobile-hub-dark.png) | |

## Additions

| # | Screen | Purpose | Disposition | Light | Dark | Your feedback |
|---|---|---|---|---|---|---|
| 53 | Top bar: usage chip and popover | What's left this month is one glance away from anywhere. Plain names, the limit that runs out first, and one way to more. | introduce | [light](screens/53-usage-popover-light.png) | [dark](screens/53-usage-popover-dark.png) | |
| 54 | Settings overview | Settings opens on a map, not the first form. Anything that needs attention is on top. Search finds a setting by what it does. | introduce | [light](screens/54-settings-overview-light.png) | [dark](screens/54-settings-overview-dark.png) | |
| 55 | Settings search: find by what it does | Matches names, descriptions and synonyms ("spam" finds DMARC). Each result says where it lives. Admin results show a lock for members. | introduce | [light](screens/55-settings-search-light.png) | [dark](screens/55-settings-search-dark.png) | |
| 56 | Outbound: Mailboxes & domains | The domain check that already runs (MX, SPF, DMARC, DKIM) gets a home. Each record says what it means and how to fix it. | relocate | [light](screens/56-settings-mailboxes-light.png) | [dark](screens/56-settings-mailboxes-dark.png) | |
| 57 | Outbound: Sending rules | Sending rules scattered across onboarding questions and Outreach live in one place. Defaults are safe; nothing sends without approval. | merge | [light](screens/57-settings-outbound-light.png) | [dark](screens/57-settings-outbound-dark.png) | |
| 58 | Contacts: saved lists | Lists are real, named sets of people or companies: static, or kept up to date by a saved filter. They feed outreach and exports. | introduce | [light](screens/58-contacts-saved-lists-light.png) | [dark](screens/58-contacts-saved-lists-dark.png) | |
| 59 | Import people, with enrichment and its cost | An imported people list is matched to companies, then optionally enriched (role, verified email). The cost and what's left show before it runs. | improve | [light](screens/59-import-enrich-light.png) | [dark](screens/59-import-enrich-dark.png) | |

