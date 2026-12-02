# Journeys: today and proposed

**3 December 2026.** Part of the redesign plan ([SPEC.md](SPEC.md)). Numbers in brackets point at screens in [INDEX.md](INDEX.md).

## 1. Today: from sign-up to the first opportunity

Traced in code (`lib/onboarding/steps.ts`, `welcome/*`, commit `dcf6e96`). The layout was seen in demo mode on 2 Dec.

```mermaid
flowchart TD
  A[Home page] --> B{Came from /discover?}
  B -- yes --> C[Sign up, domain carried]
  B -- no --> D[Sign up]
  C --> E[Check email: magic link]
  D --> E
  E --> F[Step 1: name + role, 7 descriptions]
  F --> G{First job: 3 shown + More}
  G -- research --> R[Asks website on same screen] --> W1[Workspace: Analyze]
  G -- import --> I[Imports page] --> W2[Workspace]
  G -- explore --> W3[Empty personal workspace]
  G -- hunt --> H[Step 2: company website]
  H --> H2[Research runs, on screen]
  H2 --> H3{Confirm what we understood}
  H3 -- short path --> BLD
  H3 -- set up in detail --> GO[Step 3: goals, pick 2] --> ICP[Step 4: ICP, 5 required fields] --> SRC[Step 5: sources] --> BLD
  BLD[Building: 6 stages, blocking] --> REV[Top 3 results] --> DASH[Command Center: priority counts, loop stats, signals]
```

**Where it hurts:**

* the magic-link round trip;
* up to **8 screens** on the detailed path;
* building blocks the screen;
* the dashboard opens on zeros for anyone who skipped;
* setup prompts are spread over 5 cards.

## 2. Proposed: main path

```mermaid
flowchart TD
  A[Home page or /discover] --> S[Sign up: Google first 01/02]
  S -- magic link --> M[Check email 03]
  S -- Google --> Y
  M --> Y[About you 04: name, role chips, company, website, all pre-filled]
  Y --> J{Domain has a workspace?}
  J -- yes --> JW[Join or create 09]
  J -- no --> O
  JW --> O[What do you want to do? 07/08 multi-select, skippable]
  Y -. website known .-> BG[(Research runs in background)]
  O --> H[Home: Start stage 10, starting actions + Hub + research line]
  BG -. done .-> HC[Home card: Here's what I understood 15]
  HC --> D1[Discover first visit 17: We assumed... confirm]
  H --> D1
  D1 --> CAP[Sample hunt: estimate + cap + confirm 18]
  CAP --> RUN[Sample running, page usable 19]
  RUN --> RES[Hit rate, estimate, run the rest? 20]
  RES --> OPP[Opportunities 21] --> DET[Opportunity detail 22]
  DET --> CT[Contacts: who do you talk to? 23] --> DR[First draft: sign-off and length asked inline 25]
  DR --> SEND{Send?}
  SEND -- needs mailbox --> MB[Connect at moment of need 26]
  SEND -- export / manual --> DONE
  MB --> DONE[Hub: first outreach done]
  DONE --> E[Home Early stage 38] --> CC[Command Center 39 after 20+ opportunities and a send or 14 days]
```

**Screens before the workspace opens:** 2, or 3 with a magic link. The first spend always needs a confirmation.

## 3. Branches

### 3.1 No website

```mermaid
flowchart LR
  Y[About you 05: website left blank] --> O[Objectives] --> H[Home: no research line, personal-friendly actions 11]
  H --> D[Discover] --> Q[Asks in one sentence: what do you sell? catalog context.offer]
  Q --> P[Draft profile from the sentence, labelled Assumed] --> CAP[Sample hunt 18]
```

### 3.2 No company yet

```mermaid
flowchart LR
  Y[About you 05: tick No company yet] --> W[Personal workspace]
  W --> H[Home 11: Research a company, Import a list, Ask Huntloop first]
  H -- later wants to hunt --> A[Ask panel: conversational setup 36] --> P[Business profile, You said]
```

### 3.3 Skipped questions

* **Skip objectives:** Home uses the role's defaults (`personalization.ts`). The Hub adds "Tell Huntloop what you want to do" as an optional row.
* **Skip the Discover assumption check:** the hunt still runs on the drafted ICP, labelled **Assumed**, and "We assumed…" stays above the results until it's answered.
* **Skip a contextual question:** it isn't asked again for 14 days on that surface (the planner already enforces one question at a time). It is never asked on a second surface.

### 3.4 Imported list

```mermaid
flowchart LR
  O[Objective: Work through my list] --> H[Home: Import a list first 12] --> U[Upload CSV 27] --> MAP[Columns inferred, confirm] --> RANK[Ranked against profile, or against fit signals if no profile yet] --> OPP[Opportunities]
```

### 3.5 Returning user

```mermaid
flowchart LR
  L[Sign in] --> H{Home stage}
  H -- Start --> S[Starting actions + Hub, where they left off]
  H -- Early --> E[Today queue, New since last visit, What I learned 38/42]
  H -- Command Center --> C[Today queue first, then priority and loop 39]
  E --> A[Ask panel keeps the last conversation]
```

### 3.6 Plan limit

```mermaid
flowchart LR
  X[Any spend: hunt, contact lookup, research] --> EST[Estimate vs left]
  EST -- fits --> OK[Confirm 18]
  EST -- partly fits --> FIT[Offer the part that fits: 'Run 25 of 140 now, the rest on 1 Jan' 34]
  EST -- none left --> LIM[Limit card: reset date + upgrade or contact us, O-3 46]
  FIT --> OK
```

### 3.7 Integration missing

* **No AI key or engine (admin):** Settings → Admin → Engine names the missing key (47). Members see "Research isn't available right now. An admin has been told," with no env-var names (49).
* **No mailbox:** drafts work. Send opens "Connect Gmail or Outlook", or "Copy / export instead" (26).
* **No CRM:** export to CSV is always available. HubSpot is offered on the first export.

### 3.8 Assistant-led path

```mermaid
flowchart LR
  P[Any page] --> K[Ask: Find 20 fintechs in the UK hiring for compliance]
  K --> PL[Plan shown 31] --> AP[Approval card: about 25 research runs of 90 left, cap 30 32]
  AP -- confirm --> RUN[Same hunt server action as Discover] --> PR[Partial results with evidence 33]
  AP -- change --> PL
  PR --> NX[Choices: find contacts / save as list / draft first lines]
```

### 3.9 Panel to full page and back

```mermaid
flowchart LR
  P[Any page] --> B[AI Assistant button or ⌘J] --> PN[Panel: quick question or task]
  PN -- expand --> FP[Learn → AI Assistant → Conversations, same thread 35]
  FP -- back to panel --> P
  PN -- correction: from now on… --> PR[Preferences & instructions 61]
  FP --> CX[AI context 60] --> M[Memory / Business knowledge, where each lives]
```

### 3.10 Import people with enrichment

```mermaid
flowchart LR
  U[Upload people CSV] --> MAP[Columns 27] --> MC[Match companies, score] --> EN[Choose enrichment, cost shown 59]
  EN -- enough lookups --> RUN[Enrich all] --> L[Saved list 58]
  EN -- not enough --> CH{Choose}
  CH --> PART[Best-fit now, queue the rest] --> L
  CH --> NOE[Import without emails] --> L
```

## 4. What the analytics will measure (Stage 2)

| Event | Fires when |
|---|---|
| `signup_started` / `signup_completed` | Auth screen shown / account created |
| `onboarding_step_viewed` / `_completed` (`about_you`, `objectives`) | Existing event, new step names |
| `onboarding_skipped` | Objectives skipped |
| `workspace_opened` | First Home render. Gives time to workspace |
| `research_background_done` / `_failed` | The research job ends |
| `profile_confirmed` / `profile_edited` | Discover assumption check |
| `hunt_estimated` / `hunt_confirmed` / `hunt_continued` | Sample, confirm, run the rest |
| `first_value` | First opportunity viewed with evidence opened. Gives time to first value |
| `opportunity_feedback` | Good fit / Not a fit, with the reason |
| `first_contact_found` / `first_draft` / `first_send` | Hub milestones 4–6 |
| `assistant_opened` / `assistant_tool_proposed` / `_approved` / `_declined` | The panel |
| `hub_collapsed` / `hub_dismissed` / `hub_item_clicked` | The Hub |
| `assistant_expanded` / `assistant_collapsed` | Panel to full page, and back |
| `assistant_preference_added` / `_removed` | A correction becomes a preference, or one is removed |
| `usage_popover_opened` | Top-bar usage chip |
| `settings_searched` (query, result clicked) | Settings search |
| `list_created` (static or filter) / `import_enriched` (lookups used, queued) | Saved lists, import enrichment |
| Activation, retention, conversion | `org_activation` (0054) plus PostHog cohorts. No new tracking table |
