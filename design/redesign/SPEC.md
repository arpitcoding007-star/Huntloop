# Huntloop experience redesign: plan

**3 December 2026 · Stage 1 (plan) of `/redesign-experience` · Status: waiting for owner review.**
Audited at `665c7a0` on `main`. Nothing in `apps/` or `packages/` was changed in this stage.

Files in this plan:

| File | What it holds |
|---|---|
| `SPEC.md` (this file) | Audit, research and the design of the eight areas, A to H |
| [DISPOSITION.md](DISPOSITION.md) | Every existing screen and capability, with what happens to it |
| [JOURNEYS.md](JOURNEYS.md) | Current and proposed journeys, every branch |
| [INDEX.md](INDEX.md) | The numbered screens, `01`–`52`, light and dark |
| `screens/` | The PNGs. `source/` rebuilds them (`node design/redesign/source/render.mjs`, then `build-index.mjs`) |
| `gallery.html` | The same screens to page through, also published privately: https://claude.ai/artifact/AFSUP32RfAveUvX2mw7AZJ |

**How claims are labelled.** `CODE` means traced in source, with the path. `DOC` means only a document says so. `SEEN` means watched in the running app. Nothing in this pass is `SEEN`: the app needs a signed-in live database and AI keys to show real onboarding. The 59-screen capture of 2 December (`strategy/onboarding-journey-2026-12/`) ran in demo mode, so it stands as `SEEN (demo)` for layout only.

> **North star.** Who should I pursue next, why are they a good fit, what evidence supports that, and what should I do about it?

---

## 0. Summary

Huntloop is already strong at what it does. The problem is the *order* it asks things in and *how much* the user sees on day one.

1. **Onboarding goes from 8 screens to 2.** After sign-in, the user sees "About you" (name, role, company, optional website, all pre-filled), then "What do you want to do?" (multi-select, skippable). The workspace opens straight away. ICP, goals and sources leave onboarding and are asked inside Discover the first time they matter.
2. **Home starts small and grows.** A new workspace sees six starting actions picked for its role and objectives, the background research as it runs, and an Onboarding Hub. The full Command Center (priority counts, loop stats, signals) appears section by section as real data arrives. It never shows empty metrics.
3. **The AI Assistant has two surfaces and one system.** A labelled **AI Assistant** button in the top bar (⌘J) opens a resizable side panel on every page, for quick help and doing tasks. **Learn → AI Assistant** keeps the full-page experience: conversations, AI context, business knowledge, preferences and instructions, and assistant settings. Both read and write the same stores (§6.5). It knows the page and the selection. It can run the same server actions the buttons run, behind the same permission and quota checks. It shows a plan, a cost estimate and an approval step before it spends or sends.
4. **Nine sections become seven.** The new set is Home, Discover, Contacts, Outreach, Pipeline, **Learn** and Settings (plus Exchange behind its flag). Learn keeps its name and its pages. Product and ICP become **Business knowledge** under Learn → AI Assistant. Engine and AI spend move under Settings → Admin.
5. **Every spend asks first, using a sample.** Apollo's best idea is adapted to fit Huntloop's evidence trail: score a small sample, show the hit rate and an estimate, then ask before running the rest.

Migrations this needs (written later, applied only by the owner): **0083** objectives (the goals CHECK caps them at 2), **0084** assistant runs and approvals, **0085** provenance on business-profile fields. Details in §9.

---

## 1. Audit: what exists

The full inventory is [DISPOSITION.md](DISPOSITION.md). Below are the findings it supports.

### 1.1 Shape of the product today

* **45 in-app routes** under `[org]`, 8 onboarding routes, auth, `/orgs`, `/invite`. One registry feeds the nav, the trail and the tab titles (`CODE` `apps/web/lib/navigation/registry.ts`).
* **9 sections**: Home, Hunt, Engage, Learn, Exchange (behind a flag), Company, Team, Operate, Settings (`CODE` `registry.ts:243-332`). Learn alone has 6 entries. The 26 Nov inventory already flagged that "six entries compete for attention" (`DOC` `audit/PROJECT-INVENTORY-2026-11-26.md` §3).
* **Onboarding** has 8 recorded steps: `you, company, goals, icp, sources, building, review, done` (`CODE` `lib/onboarding/steps.ts:31`), with a CHECK in migration 0024. A first-job fork with 6 jobs sits between `you` and `company` (`CODE` `steps.ts:206`). The short hunt path of 2 Dec skips goals, ICP and sources once the research is confirmed (`CODE` commit `dcf6e96`, `lib/onboarding/quick-start.ts`).

### 1.2 Overlaps and duplicates

| What | Where it lives twice or more | Evidence |
|---|---|---|
| Product and ICP | Company section **and** Settings section | `CODE` `registry.ts:293,321-329` ("Product and ICP appear here and under Company") |
| What Huntloop knows about you | `/memory`, Settings → You ("what Huntloop learned about them"), the account menu link | `CODE` `registry.ts:190,229`; `DOC` nav plan §2 |
| What Huntloop knows about the business | Settings → Product, Settings → ICP, Competitors, the research shown in onboarding, `org-profile` | `CODE` `registry.ts:208-214`, `packages/db/src/org-profile.ts` |
| Things waiting for a person | Needs you (page), dashboard rail, Outreach approvals, Inbox | `CODE` `dashboard/page.tsx:641`, `needs-you.ts` kinds `reply, approval…` |
| Setup prompts | `SetupCard` in the layout, `PersonalStartCard`, `IcpQualityCard`, `LearningNudge`, `QuestionCard` | `CODE` `[org]/layout.tsx`, `dashboard/page.tsx:569-598` |
| Market intelligence | Intelligence, Prospect demand, Competitors, Exchange → Market demand | `CODE` `registry.ts:186,192,203,213` |
| Outcomes and learning | Performance, What we've learned, the learning-news card | `CODE` `registry.ts:182,189` |
| Goals and first job | Two questions that both only reorder the dashboard | `CODE` `steps.ts:147` ("the answer's only job is to rank the dashboard"), `steps.ts:254` |

### 1.3 Questions asked more than once, or asked too early

| Question | Asked at | Could instead |
|---|---|---|
| Your role | Welcome step 1 | Keep. One tap, and it changes the layout |
| What you do first (6 jobs) **and** your goals (pick 2) | Two screens | Merge into one multi-select "objectives" |
| Company website | Company step; again on `/discover` before sign-up | Carry from `/discover` (already done, `CODE` `signup/page.tsx:57`); pre-fill from email domain |
| ICP, five required fields | Onboarding ICP step | Ask in Discover, drafted from research, confirm-only |
| Sources | Onboarding Sources step (pre-accepted) | Auto-accept and show in Discover → Sources |
| Outreach channel | `CHANNEL_OPTIONS` (`CODE` `steps.ts:269`) | Ask on the first send |

### 1.4 Fields Huntloop can infer

* **Name**: from Google sign-in. Not used today (`CODE` `YouForm.tsx` asks for it).
* **Company name and website**: from a work email domain (skip free-mail domains). Today only `/discover` carries a domain.
* **Goals**: from the objective picked, then from behaviour.
* **ICP, sources, competitors**: from the research. Already drafted and cited (`CODE` `welcome/icp/IcpStep.tsx`, `recommend-sources.ts`, `research-competitor.ts`).
* **Personas**: from the ICP's buyer roles plus the contacts the user opens.
* **Email sign-off and length**: from the edits the user makes to drafts (`CODE` `ai/tasks/infer-preferences.ts`).

### 1.5 Admin and diagnostics mixed with daily work

* **Operate** (Engine, AI spend) is a top-level rail section that every member sees (`CODE` `registry.ts:303`). It answers "is the engine running", which matters to an admin, rarely to an SDR.
* **The Activity log** sits beside Scoring and Integrations.
* **The dashboard footer** shows the fact/inference/unknown legend on every visit (`CODE` `dashboard/page.tsx:605`). It is useful, but it belongs once in the help, and beside the claims themselves.

### 1.6 Developer wording visible to users

* "Continue anyway (dev)" on the ICP step (`CODE` `welcome/icp/IcpStep.tsx:757`). It is dev-only by guard, so it's low risk, but it belongs behind the dev flag visually too.
* "Demo mode" copy on the building screen when stages skip (`SEEN (demo)` screen 29 of the 2 Dec capture).
* Quota categories named after internals: `ai_runs`, `enrich` (`DOC` `docs/product/plans-and-quotas.md`).
* The upgrade path says "contact support" (`CODE` `settings/UsageCard.tsx:24`).

### 1.7 What must not be lost (strengths)

From the Apollo teardown (`strategy/competitors/apollo-onboarding-2026-12/README.md`), each re-checked in code:

* research **before** sign-up on `/discover`;
* a claim-level evidence trail, with fact, inference and unknown kept apart;
* scores that break down by criterion;
* first-job routing for people who aren't hunting;
* the typed question catalog that asks one question at a time, only where it matters (`CODE` `lib/questions/catalog.ts`);
* the learning loop that treats every learned change as a tested hypothesis (migrations 0081–0082);
* no passwords.

---

## 2. Research

**Sources.** Apollo comes from the 31-screen teardown of 2 Dec, which this plan builds on rather than repeats. Clay, Attio and HubSpot come from public pages and third-party flow captures, searched today. The third-party captures are indicative, not authoritative.

| Product | Does better than Huntloop | Huntloop already does better | Take | Leave |
|---|---|---|---|---|
| **Apollo** | Two one-tap questions, then the app. The agent works as sample → hit rate → estimate → ask. Limits appear inside the answer. A rewarded checklist | Evidence on every claim. Personalization you can inspect and edit. Honest empty states. Research before sign-up | Sample-first spending. One-tap structured replies. A checklist tied to real actions. Limit cards that offer a fitting default | Stacked scarcity cues. A big database counter on an empty page. Password sign-up. Questions that change nothing |
| **Clay** | The first table opens with three AI-suggested searches drawn from sign-up data. The first enrichment runs on 10 rows, with a cost shown per row. Activation is defined as "first enrichment on a live table" ([Supademo teardown](https://supademo.com/user-flow-examples/clay)) | Clay is a builder. It asks the user to design the workflow. Huntloop decides and explains | Suggested first searches from what's known. A small first run with its price visible | The spreadsheet as the main mental model |
| **Attio** | Google sign-up, then a usable workspace in minutes. AI proposes the workspace setup and the data model from a company description ([Attio setup](https://attio.com/setup), [SaaSFrame flow](https://www.saasframe.io/flows/attio-ai-concierge-onboarding)) | Attio's AI fills attributes. Huntloop cites where each value came from | AI-proposed setup the user confirms instead of builds | Five-phase adoption playbooks: too heavy for a small team |
| **HubSpot Breeze** | The assistant panel shows which context it used. Agent actions need approval by default and are limited by the user's permissions ([HubSpot KB](https://knowledge.hubspot.com/ai/use-breeze-assistant), [MIT AI Agent Index](https://aiagentindex.mit.edu/2025/breeze-agents)) | Huntloop's assistant already cites each record and acts only when pressed (`CODE` `assistant/page.tsx` header) | A "what I used" strip. Approval by default. Actions limited by role | An agent builder for end users |

**Patterns adopted** (each tested against the six principles):

1. **Ask-on-need** (principle 1). This is the existing question catalog, widened to Discover, Contacts, Outreach and Settings.
2. **Confirm, don't fill** (principle 2). Every inferable field arrives drafted, with its source, plus Yes and Edit.
3. **One store, many readers** (principle 3). Each answer is written once, to the business profile or the person's memory, and every surface reads it from there.
4. **Open by default** (principle 4). No route checks onboarding completion. A feature that lacks data says what it needs, inline.
5. **Relocate, never delete** (principle 5). Every advanced page stays reachable within two clicks or one ⌘K.
6. **Label the provenance** (principle 6). Demo, sample, inferred, partial and unavailable each get a word, not just a colour.

**Scoring of the main recommendations.** H = high, M = medium, L = low. For effort, complexity, cost and maintenance, L is good.

| Recommendation | Usability | Value | Activation | Retention | Differentiation | Feasibility | Effort | Complexity | Cost | Scale | Maintenance |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 2-screen onboarding | H | M | H | M | L | H | M | L | L | H | L |
| Home that grows | H | H | H | H | M | H | M | M | L | H | M |
| Onboarding Hub | M | M | H | M | L | H | S–M | L | L | H | L |
| Ask Huntloop panel with actions | H | H | M | H | H | M | L | H | M (model) | M | M |
| Sample-first spending | M | H | M | M | H | H | M | M | **saves** | H | L |
| 7-section navigation | H | M | M | M | L | H | M | M | L | H | **better** |
| Business profile with provenance | M | H | M | H | H | M | M | M | L | H | M |
| Contextual feedback into learning | M | H | L | H | H | H | M | M | L | H | M |

---

## 3. A. Minimal onboarding

**Goal:** a workspace that opens within 60 seconds of signing in, with nothing asked that Huntloop could know.

### Flow (screens 01–09)

| Step | Required | Pre-filled from | Screen |
|---|---|---|---|
| Sign up: Google first, then a magic link | Yes | n/a | 01, 02 |
| Check your email (magic-link path only) | Yes | n/a | 03 |
| **About you**: name, role (compact chips), company name, website (optional) | Name and role. Company name unless "No company yet" is ticked | Google profile. Email domain: company name and website, skipped for free-mail domains. `/discover` domain | 04, 05, 06 |
| **What do you want to do?** Multi-select objective cards | No ("Skip for now") | n/a | 07, 08 |
| Teammate already has a workspace at this domain | Choice | Domain | 09 |
| → **Workspace opens** | | | 10 |

**Rules.**

* **Role chips.** The 7 roles stay (`USER_ROLES`), shown as one row of chips. The description appears under the chip once picked, not as 7 paragraphs.
* **Objectives** (multi-select, 6 cards, plus 2 more when the Exchange flag is on):
  1. Find new customers
  2. Research a company
  3. Work through my list
  4. Find the right contacts
  5. Write outreach
  6. See what's working
  7. Find a supplier or partner (flag)
  8. List what I sell (flag)

  These replace both `FIRST_JOBS` and `GOALS`. The mapping lives in one table in `lib/onboarding/steps.ts` and needs migration **0083** (§9).
* **No company or website.** Tick "No company yet" or leave the website blank, and the workspace is created as `personal` (this already exists: `workspaceKind`, `CODE` `dashboard/page.tsx:575`). Nothing is blocked. Discover asks "what do you sell?" when it needs it (`context.offer` in the catalog).
* **Website given.** Research starts **in the background** the moment "Continue" is pressed on About you (it uses the existing `research-company` task). It is never awaited on screen.
* **Moved out of onboarding:** goals, ICP, sources, building and review. The **building** and **review** screens become the first **sample hunt** inside Discover (§4). The steps stay in the 0024 CHECK and are written as auto-advanced. The short path already does this, so no step migration is needed.
* **Removed:** the 5-step progress bar. Two screens don't need one. A "1 of 2" caption is enough.
* **Kept:** magic-link security and no passwords. Turn Google on in production (owner decision O-2).

---

## 4. B. Progressive, contextual setup

### 4.1 Where each setting is now asked

| Setting | Asked when | Where | Drafted from | Stored in (one place) |
|---|---|---|---|---|
| Business profile (what you sell, to whom) | First visit to Discover, or confirmed from the Home research card | Home card 15 → Discover 17 | Research | Business profile (`products`, `org_profile`) |
| ICP: industries, sizes, regions, exclusions, triggers | Before the first hunt | Discover 17, inline and collapsed: "We assumed…" rows | Research + `draft-icp` | `icps` |
| Buyer personas | First visit to Contacts | Contacts 23 | ICP roles + research | ICP `buyer_roles` |
| Sources | Never asked. Auto-accepted with the first hunt | Discover → Sources (to review) | `recommend-sources` | `sources` |
| Scoring rules | When the user disagrees with a score | Score panel → "Adjust how this is scored" | `draft-scoring-rules` (inactive until accepted) | `scoring_rules` |
| Spend cap per run | Before any hunt or bulk enrichment | Confirmation 18 | Plan and quota | Per run (0084) |
| Sign-off, length, tone | First draft | Outreach 25 (existing catalog questions) | `infer-preferences` | Memory |
| Channel and mailbox | First send | Outreach 26 | n/a | `mailboxes` |
| CRM and integrations | First export or sync | The export menu → Settings → Integrations | n/a | `integrations` |
| Teammates | After the first good result: "Share this with a teammate?" | Opportunity → Share | n/a | `memberships` |
| Research focus | First company research | Research a company (catalog `research.focus`) | n/a | Memory |

### 4.2 Onboarding Hub (screens 13, 14, 52)

A small panel docked bottom-left above the account area on desktop, and a sheet on phones. It is **not** a modal and it never covers content.

* **States:**
  * **expanded**: a list of milestones;
  * **collapsed**: a pill showing "Setup · 3 of 8" and a progress ring;
  * **dismissed**: gone. It can be reopened from the account menu → "Setup guide" and from ⌘K "Setup".
  The state is kept per person, in `localStorage` first and in user preferences once 0084 lands.
* **Milestones** are derived from rows, never from clicks (the `SetupCard` principle, `CODE` `SetupCard.tsx` header). Most come from `org_activation` (0054, `CODE` `lib/data/activation.ts`).

  | # | Milestone | Done when | Value line shown |
  |---|---|---|---|
  | 1 | Account ready | Membership exists | – |
  | 2 | Huntloop understands your business | Business profile confirmed, or research done | "Scores are measured against this" |
  | 3 | First companies worth pursuing | `firstOpportunityAt` | "See who fits, and why now" |
  | 4 | First contact found | A contact with a verified email exists | "Reach the right person" |
  | 5 | First outreach drafted | A draft exists | "Messages grounded in evidence" |
  | 6 | First message sent | `firstSendAt` | Shown only if the objectives include outreach |
  | 7 | First reply or outcome logged | `firstReplyAt`, or an outcome recorded | "This is what Huntloop learns from" |
  | 8 | Huntloop learned something | The first accepted experiment (0081) | "See what changed and why" |
  | + | Invite a teammate | Shown after milestone 3, optional | |

* **Order follows the objectives.** "Write outreach" puts 5 before 3, for example. Milestones irrelevant to the objectives sit under "More".
* Each row has **one action button**, which deep-links to the place that does it. It never opens a wizard.
* After 7 of 8 are done, or after 30 days, the Hub turns into a quiet "What's new for you" entry and stops counting.

---

## 5. C. First-run workspace: Home that grows

**Stage logic** (computed from rows, so it can't drift):

| Stage | When | Home shows | Screen |
|---|---|---|---|
| **Start** | No opportunities | Greeting. **Starting actions** (6 cards, ordered by objectives and role). The **research card** (running → understood → confirm). The Hub. A "What Huntloop can do" line that opens Ask | 10, 11, 12, 15, 16 |
| **Early** | First opportunities, fewer than 20, or under 7 days | A **Today** queue (Needs you), **New since your last visit**, **first results** (top 3 with evidence), next-best actions. Starting actions shrink to a row | 38 |
| **Command Center** | 20+ opportunities **and** (a send or 14 days) | Today's queue, priority counts, why-now, loop this week, outcomes, sending capacity, signals: today's dashboard, re-cut | 39 |

* **A section appears only when it has data.** Today's dashboard already hides empty capacity and empty rails (`CODE` `dashboard/page.tsx:89-96`). This extends the same rule to whole stages.
* **Next-best actions.** Up to 3 suggestions, from a small rules table (objective × state → action):
  * "Find contacts at your 4 hot companies";
  * "Draft a first message to Northwind (sample)";
  * "Connect a mailbox to send the 3 approved drafts".
  Each is a button that runs or deep-links. It is the same list the assistant's suggestions read from.
* **Background work** shows as one compact status line ("Reading acme.com · 3 of 5 · you can keep working"). It never shows as a blocking screen. When it finishes, the line turns into the "Here's what I understood" card.
* **Role personalization** keeps today's rule: it **reorders, never removes** (`CODE` `dashboard/page.tsx:150-155`).

---

## 6. D. Ask Huntloop as a platform assistant

### 6.1 Shape (screens 29–37)

* **Launcher.** A labelled **AI Assistant** button in the top bar (not a bare icon), plus ⌘J. On phones, it sits in the bottom navigation.
* **Side panel.** Docked right. 400px by default, resizable from 320px to 50% of the viewport, collapsible to the launcher, with an **expand** toggle that opens Learn → AI Assistant → Conversations (`/[org]/assistant`) on the same conversation. The page reflows beside it rather than sitting under it (inline before overlay, design-system principle 4). Below `lg` it becomes a full-height sheet.
* **The conversation continues across pages.** The panel keeps the open conversation while the user navigates (it lives in the org layout, like the shell).

### 6.2 What it knows

| Context | How | Permission |
|---|---|---|
| The current page and the selection | Pages register context with the existing `PageCommands` / `useCommands` hook: route id, record ids, filters | Only the ids the page already rendered for this viewer |
| Business profile, ICP, products | Server loaders that already exist | Row-level security, unchanged |
| Contacts, opportunities, campaigns, history | Existing `getAssistantVisibility` record set, scoped by the page | Row-level security |
| Preferences | `resolvePreferences` (already passed, `CODE` `workspace-assistant.ts:73`) | Own only |

A **"Using: this page · 3 selected · Business profile"** strip above the input shows what was sent. It can be removed per message (from Breeze).

### 6.3 What it can do

Today it can **open**, **set next step** and **remember** (`CODE` `workspace-assistant.ts:76`). It grows by **calling the same server actions the UI calls**, never new endpoints:

| Workflow | Server action it calls (exists today) | Approval |
|---|---|---|
| Research a company | `analyze` action | Shows its cost; one press |
| Find companies (sample hunt) | `dashboard/actions.ts` hunt → `first-run` jobs | **Always**: estimate, cap, confirm |
| Find contacts at selected companies | the `rank-contacts` + `enrich-person` jobs (today reached only through first-run's `contacts` stage, `CODE` `packages/jobs/src/first-run.ts:496`). A thin server action is added for the UI and the assistant to share | **Always** when it spends enrich quota |
| Qualify a list | `qualify-opportunity` via opportunities actions | Per batch |
| Build a list or saved view | `saved-views` actions | No (reversible) |
| Draft outreach | `personalize-message` via outreach actions | No to draft. **Always** to send |
| Change the ICP or scoring | ICP and scoring actions | **Always**, with a diff |
| Explain a score or a decision | Read-only | No |
| Market and competitor research | `research-competitor`, intelligence loaders | Shows its cost |
| Performance analysis | `analyze-performance` | No |
| Conversational onboarding | Writes the same fields as About you, the business profile and the ICP | Shows a diff and asks to confirm |

* **Tool contract.** One registry, `lib/assistant/tools.ts` (new). Each tool names its server action, its input schema (the Zod schemas already in `lib/validation.ts`), `requires: canSpend | canWrite | admin`, `approval: never | spend | send | destructive | config`, and a cost estimator that reads `lib/data/usage.ts`. The model only proposes a tool call. The **server** checks permission, quota and approval before it runs. That is why the manual UI and the assistant can't drift.
* **Turn shapes** (screens 31–34):
  * **plan**: done, running and next steps;
  * **choices**: one-tap buttons, like Apollo's radio replies;
  * **approval card**: what, cost against what's left, cap, Confirm / Change / Cancel;
  * **partial result**: what's done, what isn't, evidence links, limitations;
  * **limit card**: the exact numbers and a fitting alternative.
* **Run state** is stored in `assistant_runs` (migration **0084**), so a long job survives navigation and shows real progress from the job queue, not a spinner.

---

### 6.5 Two surfaces, one system (screens 35, 60–63)

The owner asked (3 Dec) to keep **Learn** in the sidebar and add an **AI Assistant** button to the top bar, as two distinct but connected experiences with no duplicated data.

| | Top-bar panel (⌘J) | Learn → AI Assistant |
|---|---|---|
| **For** | Immediate help and doing tasks without leaving the page | Depth: long conversations, research, managing what it knows, set-up |
| **Shape** | Side panel. Resizable (320px to 50%), collapsible, expandable | Full page with conversation list and search |
| **Pages** | One: the open thread, with page context as a removable chip | Conversations · Business knowledge · AI context · Preferences & instructions · Assistant settings |

**Each thing is stored once, and both surfaces use it:**

| Data | Lives in | Panel | Full page |
|---|---|---|---|
| Conversations | `assistant_runs` + conversation table (0084) | Reads and writes the open thread; header menu lists recent ones | Lists, searches, reopens all |
| Memory (team notes) | Learn → Memory (existing) | Reads; "remember this" writes | Links to Memory |
| Business knowledge | Product + ICP, with provenance (0085) | Reads | Edit here |
| Preferences (learned) and instructions | Existing preferences + 0087 | Reads; a correction adds a preference | Review, remove, write instructions |
| Permissions | Org jsonb (0087) | Enforced server-side on every tool | Set here (admins for workspace scope) |
| AI context | Nothing stored: a view over the rows above | Chip under the input | One list, each row linking to where it lives |

**Hand-off.** Expand in the panel opens the full page on the same thread. "Back to panel" returns to the page you came from with the thread still open. A correction in either place shows once in Preferences.

## 7. E. Simpler architecture

### 7.1 Proposed sections

| Section | Pages | From today |
|---|---|---|
| **Home** | Home (grows into the Command Center), Needs you, Updates, What's new | Home + Engage → Needs you |
| **Discover** | Opportunities, Companies, Research a company, Import a list, Searches & sources | Hunt + Company → Sources |
| **Contacts** | People (**new**: a list over existing contacts), saved lists | Introduce. Today contacts are reachable only inside companies and opportunities |
| **Outreach** | Drafts & campaigns, Inbox, Log (tab) | Engage → Outreach, Inbox, Outreach log |
| **Pipeline** | Board / Table | Engage → Pipeline |
| **Learn** | Performance, Intelligence (market + competitors), What we've learned, Experiments (**new** page over the rule and habit tests of 0081–0082), Prospect demand, Memory · **AI Assistant**: Conversations (full page), Business knowledge (Product + ICP), AI context, Preferences & instructions, Assistant settings | Learn + Company → Product, ICP, Competitors |
| **Exchange** | Unchanged, behind its flag | – |
| **Settings** | Overview (with search) · **Workspace**: General, You (profile, notifications), Team, Usage & activity · **Outbound**: Mailboxes & domains, Sending rules · **Data**: Scoring, Integrations, Data & privacy · **Admin**: Engine, AI spend | Settings + Team + Operate |

* **The AI Assistant** is both the top-bar panel and Learn → AI Assistant (§6.5). `/assistant` stays as the full-page route.
* **Why seven and not the brief's list unchanged:** Exchange stays its own section, because it is a different job (buying and selling) behind a flag. "Contacts" is justified because "find the right contacts" is a top objective, and there is no page for it today.
* **One source of truth:**
  * **Business facts** live in Learn → AI Assistant → Business knowledge. Scoring and Settings link to it and don't copy it.
  * **Approvals** live in one queue, Needs you. Outreach shows the same items, filtered.
  * **Notifications** stay in the bell and Updates (already merged, nav plan step 8).
  * **Team memory** (notes the team taught it) stays in Learn → Memory. **Personal preferences** (learned from corrections) and custom instructions live in Learn → AI Assistant → Preferences & instructions. Settings → You links there.
  * **Scoring** has one page (Settings → Scoring), opened in context from any score.
* **Admin separation.** Settings → Admin is visible to owners and admins only. Engine diagnostics (queue health, cron state, provider keys) appear **only** there. Members see a plain status line where it matters ("Discovery is paused. An admin has been told.").
* **Routes.** Old paths redirect (`next.config.ts` redirects) so links and bookmarks keep working. The registry changes in one file. `audit:site` NAV-01, -04 and -05 keep it honest.

---

### 7.2 Additions after the Apollo comparison (screens 53–59)

Approved by the owner on 3 Dec ("Yes, add them"). Patterns only; nothing copied.

| # | Addition | What it does | Builds on | Screens |
|---|---|---|---|---|
| 1 | **Usage chip and popover** | "65 runs left" in the top bar. Opens this month's runs, lookups and sending, which limit runs out first, and links to Usage & activity and plans | Plan & usage numbers already on Settings → General (`CODE`) | 53 |
| 2 | **Settings → Mailboxes & domains** | Connected mailboxes and the domain check (MX, SPF, DKIM, DMARC) with a plain meaning and fix for each | `check-mailbox-domain.ts` already runs these checks (`CODE`); today the result has no page | 56 |
| 3 | **Settings overview and search** | Settings opens on a map with "needs you" on top. Search matches names, descriptions and synonyms ("spam" finds DMARC); press / | New. A static index of settings in the registry | 54, 55 |
| 4 | **Outbound settings group** | Sending rules in one place: approval (always on), daily limit, send window, follow-ups, sign-off, unsubscribe line, never-contact | Values asked today in onboarding questions and Outreach | 57 |
| 5 | **Saved lists** | Named lists of people or companies: static, or a live filter. Feed drafting and export. Existing saved views become filter lists | `saved-views.ts` (`CODE`); migration **0086** | 58 |
| 6 | **Import that enriches people** | A people CSV is matched to companies and scored, roles filled, emails found and checked. The lookup cost and what's left show before it runs, with a partial option | Import mapping (screen 27), contact lookup quota | 59 |

Also fixed: screen 39 had an invented "meeting prep brief"; it now shows a real Needs-you item (a quiet account with a drafted follow-up).

## 8. F. Living intelligence

### 8.1 Business knowledge, formerly Business profile (screens 40, 41; Learn → AI Assistant)

* **One page** with sections: What you sell · Who buys it (ICP) · Buyer personas · Buying triggers · Competitors · Positioning · Objectives & preferences.
* **Provenance tag on every item:**

  | Tag | Meaning | Colour (the word is always shown) |
  |---|---|---|
  | **Verified** | Observed at a cited source | Green (fact) |
  | **You said** | Entered or confirmed by a person | Neutral, with the name and date |
  | **Assumed** | Inferred by a model, not yet confirmed | Blue (inference) |
  | **Learned** | Concluded from outcomes by a tested experiment | Violet, linked to the experiment |

  This extends the existing fact/inference/unknown rule. It does not replace it. **Verified** and **Assumed** map 1:1 onto `ClaimBadge` fact and inference. **You said** and **Learned** are new and need migration **0085** (a `provenance` column with source references on profile fields).
* **Each item shows its evidence** (hover or tap opens the source), its confidence (high, medium or low, as a word), and **Edit / Confirm / Remove**. Editing an **Assumed** item makes it **You said**. Huntloop never overwrites **You said** with a new inference: it proposes a change instead ("Research suggests you now also sell to…").

### 8.2 Contextual feedback

| Where | Control | Goes to |
|---|---|---|
| Opportunity card and detail | 👍 Good fit / 👎 Not a fit, plus a reason chip (wrong size, wrong industry, no budget, already a customer…) | `recordSignal` (already exists, `CODE` `assistant/actions.ts:93`) → scoring signals |
| Contact | Right person / Wrong person, plus "who instead?" | Personas |
| Score panel | "This seems off" → per-criterion disagree | `rule-suggestions` |
| Draft | Edits are captured as they happen (already done). "Why this line?" | `infer-preferences` |
| Assistant answer | Correct / Wrong, with a correction | `assistant_correction` signal (exists) |
| Recommendation | Done / Not useful | Next-best-action ranking |

**Measured, not assumed.** Feedback **proposes** a change. A change becomes active only through the experiment loop (0081 tested hypotheses, 0082 guardrails and drift). The Learning page shows each change with its test result and its undo. One click is never treated as proof.

---

## 9. Data, migrations and risks

| # | Migration | Why | Risk |
|---|---|---|---|
| **0083** | `organizations.objectives text[]` with a CHECK over the 8 values. `goals` kept and derived (top 2) for older readers | The goals CHECK caps it at 2 (`CODE` migration 0024 line 107) | Low. Additive |
| **0084** | `assistant_runs` (id, org, user, conversation, tool, input, estimate, cap, status, approved_by, approved_at, result ref) with RLS. `user_preferences.ui` jsonb for Hub and panel state | Approvals must be recorded server-side. Long runs must survive navigation | Medium. New table with RLS, so security tests are needed |
| **0085** | `provenance` + `source_ref` + `confirmed_by` on business-profile fields (products, ICP fields, competitors) | "You said" and "Learned" don't exist in the schema | Medium. Touches the ICP readers |
| **0086** | `lists` (id, org, name, kind static or filter, filter jsonb, entity people or companies, owner) and `list_members` with RLS. Existing saved views are copied in as filter lists | Saved lists (screen 58): static lists need membership rows | Low. Additive, saved-views kept until moved |
| **0087** | `assistant_instructions` (org, user nullable for workspace-wide, body, updated_by) with RLS. Assistant permissions as a jsonb on the org | Custom instructions and "may do without asking" (screens 61, 62) | Low. Additive |

**Not needing migrations:** Home stages, the Hub milestones (they come from `org_activation`), the Contacts list (it reads existing contacts), the navigation, redirects, starting actions, sample-first hunting (it reuses `first-run`, with a `limit` argument).

**Risks:**

* **The assistant's write tools widen the attack surface.** Mitigation: server-side gates, approval records, a per-run cap, the existing kill switch, and `UNTRUSTED_CONTENT_RULE` kept on every tool input.
* **Moving the ICP out of onboarding** means some users hunt with an unconfirmed ICP. Mitigation: the hunt always shows "We assumed…" first, and the first run is a sample.
* **Route moves break deep links** in emails already sent. Mitigation: permanent redirects, tested in e2e.
* **Production runs no engine today** (`DOC` inventory R-2, R-3). Nothing here can be `SEEN` live until keys and cron are set.

---

## 10. G. UI and UX rules

These extend `docs/architecture/design-system.md`. They don't replace it. The brand is unchanged: Geist, one blue (`#1f58f0` light, `#3f63bd` dark), canvas `#f7f8fa` / `#111111`.

| Area | Rule |
|---|---|
| Page widths | 880 for forms and profile pages. 1200 for lists and details. 1600 for Home (Command Center) and tables. The panel takes width from the page, never overlaps it |
| Alignment | The two left edges stay (page gutter and card inset) |
| Type | Unchanged scale. One `hl-heading` per page. No eyebrow above page titles (already the rule) |
| Cards | A card only when it groups something actionable. Starting actions are rows of 56px tiles, not tall hero cards. No card inside a card |
| Copy | One description line per page, at most 70 characters. No "AI-powered", no exclamation marks. Every empty state names one action |
| Buttons | One primary per view. A spend button shows its cost on the confirmation, not on the button |
| Panels | The assistant panel and the Hub use `bg-panel`, a hairline, and no shadow in dark mode. Resize handle 6px, with a 24px hit area |
| Tables | 40px rows, a sticky header, a selection bar replaces the toolbar (unchanged) |
| States | Loading, empty, error, partial, success, unavailable, restricted, plan-limited, demo/sample: one component each in `packages/ui`. `PartialResult`, `Unavailable` and `SampleLabel` are new (screens 48, 49) |
| Dev details | Only in Settings → Admin. A user-facing error says what happened and what to do, never a stack trace or an env var name |
| Mobile | Bottom bar with Home, Discover, Contacts, Outreach and Ask. The rest go under More. Sheets for the panel and the Hub. 32px targets on touch (unchanged) |
| Motion | Tokens only. Panels slide in 180ms. Reduced motion means instant |
| A11y | The panel is `role="complementary"` with a heading, and focus moves to its input only when the user opened it. Live progress is `role="status"`. Every new screen is added to `a11y.spec.ts` |

---

## 11. H. Beyond the brief

Ideas none of the reference products have, built from Huntloop's evidence trail and learning loop:

1. **Evidence strength line.**
   * *Moment:* every opportunity.
   * *User sees:* "4 sources · newest 6 days · 1 first-party", which turns amber when the evidence is old.
   * *First version:* count the cited claims and show the newest date (data exists).
2. **"What I learned this week".**
   * *Moment:* the return visit, on Home (screen 42).
   * *User sees:* "Stopped favouring firms under 20 people: 0 of 9 replied," with the test result and an Undo.
   * *First version:* the latest accepted experiment from 0081.
3. **Spend cap with an early stop.**
   * *Moment:* any hunt (screen 18).
   * *User sees:* "Use up to 50 AI runs. Stop early if fewer than 30% fit."
   * *First version:* the cap field alone.
4. **Assumption check at the moment of inference.**
   * *Moment:* first results (screen 20).
   * *User sees:* "I assumed you sell to fintechs in the UK. Right?" Answering re-ranks the list straight away.
   * *First version:* the existing "We assumed…" box, with Yes / Adjust.
5. **A brief that travels.**
   * *Moment:* sharing an account with a teammate.
   * *User sees:* a read-only, expiring page of the evidence and the suggested first line. The recipient's CTA is `/discover`.
   * *First version:* a public link to one opportunity's evidence panel. Needs an owner decision on public links.
6. **Ask "why not?"**
   * *Moment:* a company the user expected to see.
   * *User sees:* in the assistant, "Why isn't Acme here?" answered from the scoring breakdown and the ICP filters ("excluded: 4,000 staff, above your size band").
   * *First version:* a read-only tool over `discovery-preview` and the score explanation.

---

## 12. Decisions only the owner can make

| # | Decision | Default if no answer |
|---|---|---|
| O-1 | Approve migrations 0083–0087 | Build what doesn't need them first. The Hub state stays in `localStorage` |
| O-2 | Turn Google sign-in on in production (`NEXT_PUBLIC_AUTH_GOOGLE`) | Magic link stays first |
| O-3 | Billing: Stripe now, or keep "contact support"? Screen 46 shows both | Plan-limit cards offer "Contact us" |
| O-4 | Seven sections, plus Contacts as a new page | As proposed |
| O-5 | Public share links for briefs (idea 5) | Not built |
| O-6 | Assistant write tools: all at once, or read-only plus research first? | Phased: read and research, then spend, then send |
| O-7 | Reward the Hub with extra AI runs (needs a grants table) | No reward. The Hub is guidance only |
