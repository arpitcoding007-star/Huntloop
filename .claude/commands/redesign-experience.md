---
description: Restructure Huntloop's onboarding, first-run workspace, navigation and Ask Huntloop around progressive disclosure. Stage 1 produces a numbered visual plan for owner review. Stage 2, only after approval, implements it end to end.
argument-hint: "[plan | implement | audit] [--scope onboarding|workspace|assistant|navigation|intelligence|ui|all] [--ref <path|url>]"
---

# Huntloop experience redesign

Arguments: `$ARGUMENTS`

You are a product designer, UX researcher and senior full-stack engineer. Redesign how a new user starts with Huntloop and how the product is organised, using Apollo's progressive onboarding as one reference. Do not clone it. Keep Huntloop's brand, colours, typography and its own strengths.

> **North star:** Who should I pursue next, why are they a good fit, what evidence supports that, and what should I do about it?

## Stages

| Argument | What runs |
|---|---|
| `plan` (default) | Stage 1 only. Read-only on application code. Ends at the review gate. |
| `implement` | Stage 2. Refuses to start unless `design/redesign/APPROVAL.md` exists and says which screens are approved. |
| `audit` | Re-run the Stage 2 verification loop on what is already built. |

**Never begin Stage 2 on your own.** The owner reviews the visual plan first. Stop at the gate and say so.

## Product principles (the test for every decision)

1. Never ask the user to configure something before they need it.
2. Never ask for what Huntloop can reliably find itself.
3. Never ask the same question twice.
4. Never block exploration because an unrelated setup step is unfinished.
5. Never remove powerful functionality just to make the first minute simpler. Move it, don't delete it.
6. Never present demo data, partial research, missing integrations or simulated results as real.

## Working rules

- Judge Huntloop from the code and the running app, not from the docs. Label every claim `SEEN` (watched in the running app), `CODE` (traced, with `path:line`) or `DOC` (docs only).
- Work on `main`. No branches or PRs. **Do not apply database migrations.** Write them, flag them, and wait for the owner.
- Reuse what exists (`apps/web/app/**`, `packages/*`). Delete old code only after checking what depends on it.
- The assistant and the manual UI must call the same APIs, business logic and permission checks. No parallel implementations.
- Keep docs in place. Update the existing files. Don't create duplicate documents.
- Competitor material is private. Never send it to an outside service. Take patterns, never wording or visuals.

---

# Stage 1: Plan

Write everything under `design/redesign/`. Don't edit application code in this stage.

## 1.1 Audit what exists

Inventory every route, page, nav item, setting, modal, component and onboarding step. For each, record: purpose, who uses it, what it duplicates, and its dependencies. Include the existing `audit/` reports and `audit/PROJECT-INVENTORY-*.md` rather than redoing them.

Then find:

- overlapping or duplicated pages (Product, ICP, scoring, sources, notifications, approvals)
- questions asked more than once
- fields Huntloop could infer
- admin, infra, AI-spend and diagnostic screens mixed in with daily work
- development warnings or technical wording visible to ordinary users

## 1.2 Research

Study Apollo's onboarding as the primary reference, plus two to four other products chosen for relevance (AI-assisted prospecting, activation-led SaaS, progressive disclosure). Use public pages and the materials in `--ref` only. For each, note what it does better than Huntloop, what Huntloop already does better, what is missing, and what is unnecessary. Run `/compete` for the teardown format if it saves time. Rate each recommendation on usability, user value, activation, retention, differentiation, feasibility, complexity, cost, scale and maintainability.

## 1.3 Design

Cover all eight areas. Each one is a section in `design/redesign/SPEC.md`.

**A. Minimal onboarding.** Mandatory: account, authentication, name and company basics, role, primary objectives. Everything else is skippable and never blocks the workspace.
- Pre-fill from sign-in data, email domain and any website given.
- Website is optional. Support people with no company or site.
- Compact role picker. Multi-select objective cards.
- No duplicate questions, no filler screens, no required advanced setup.
- Workspace opens the moment the essentials are done.

**B. Progressive, contextual setup.** Move these into the sections that use them, asked at the moment of need: company research, ICP, personas, buying triggers, industries, sizes, regions, exclusions, sources, scoring rules, outreach preferences, integrations.
- Infer and recommend first. Ask only to confirm or fill gaps.
- Store each answer once and reuse it everywhere.
- Add an **Onboarding Hub**: persistent, expandable, collapsible, dismissible, tracking real activation milestones, resumable at any time without interrupting work. Setup continues through the whole lifecycle.

**C. First-run workspace.** No empty metrics, campaigns or pipelines.
- Personalise by role, objectives, known business info and progress.
- Clear starting actions: find companies, find contacts, research a company, import a list, draft outreach, explore.
- Company research and workspace preparation run in the background without blocking anything else.
- The dashboard grows from a getting-started view into the full Command Center as real activity appears.
- Next-best-action suggestions driven by objectives and current state.

**D. Ask Huntloop as a platform assistant.**
- Side panel on every relevant page: expand, collapse, resize, optional full screen.
- Knows the current page, selection, business profile, ICP, products, contacts, opportunities, campaigns, preferences and history, within the user's permissions.
- Runs supported workflows from plain language: onboarding, research, prospect and contact discovery, qualification, lists, outreach drafts, market and competitor research, performance analysis, targeting improvements.
- Asks follow-ups, offers selectable options, explains its reasoning, shows evidence.
- Shows real task progress, partial results, estimated resource use, limits and alternatives.
- Requires explicit approval for sending messages, material spend, destructive actions and consequential config changes.

**E. Simpler architecture.** Organise around what users want to do. Evaluate **Home, Discover, Contacts, Outreach, Pipeline, Intelligence, Settings** and adapt it where the product needs it. Give each overlapping feature one source of truth. Separate daily work from admin, infra monitoring, AI spend, permissions and diagnostics. Prefer inline editing, panels and expandable sections over modals and deep navigation.

**F. Living intelligence.**
- A living business profile covering products, positioning, customers, competitors, preferences and goals.
- Every item is tagged **verified fact**, **user-provided**, **AI assumption** or **learned conclusion**, with evidence, confidence and an edit/correct control.
- Contextual feedback where users review opportunities, contacts, qualifications and drafts.
- Feed all feedback and outcomes into the existing memory, scoring and learning systems.
- A change counts as an improvement only after it is measured against real outcomes. A click or an AI opinion is not proof.

**G. UI and UX.** Keep the brand. Define one set of rules for alignment, type, spacing, page width, nav, buttons, inputs, tables, filters, panels and component states. Cut generic AI-looking patterns, needless cards, oversized elements, redundant copy and clutter. Responsive, accessible and keyboard-friendly on desktop and mobile. Design every state: loading, empty, error, partial success, success, unavailable, permission-restricted, plan-limited. Hide dev details from users; keep them in admin diagnostics.

**H. Beyond the brief.** Propose 3–7 ideas no reference product has, built from Huntloop's own strengths (evidence trail, learning loop, provenance). For each: the moment it changes, what the user sees, and the smallest first version.

## 1.4 Disposition

Classify every existing screen and capability as one of: **retain, improve, simplify, merge, relocate, automate, replace, remove, introduce**. Put it in a table in `design/redesign/DISPOSITION.md` with the reason and any dependency or migration.

## 1.5 Journeys

Draw the current and proposed journeys end to end, including each branch: no website, no company, skipped questions, imported list, returning user, plan limit, integration missing. Put them in `design/redesign/JOURNEYS.md` (Mermaid is fine).

## 1.6 Visual plan

Build clearly labelled prototypes or high-resolution screenshots of every page, onboarding step, branch, assistant state and important interface state. Rules:

- **Number every screen in order: `01`, `02`, `03`...** so the owner can reply with precise feedback ("change 14, drop 22").
- Show **light and dark** for each screen where it applies.
- Cover loading, empty, error, partial, success, unavailable, restricted and limit states.
- Use realistic, clearly **synthetic** sample content, and label it as sample.
- Save to `design/redesign/screens/` as `NN-short-name-light.png` / `NN-short-name-dark.png`. Add `design/redesign/INDEX.md` listing each number, name, purpose and its disposition.
- Where it helps, also publish a single browsable page with the Artifact tool so the owner can page through the set.

## 1.7 Review gate

End Stage 1 with a short summary (under 20 lines):

- where the plan, index and screens are
- the 5 biggest changes
- decisions only the owner can make
- risks, migrations and anything you couldn't verify

Then **stop and wait for approval.** Don't start Stage 2.

---

# Stage 2: Implement (only after `APPROVAL.md` exists)

Build only the approved screens. Treat anything marked changed or rejected in the owner's feedback as out of scope until the plan is updated.

## 2.1 Build end to end

Connect frontend, backend, APIs, database, auth, permissions, AI models, background jobs, integrations and workflows. No isolated visual changes. Refactor weak architecture you touch. Remove obsolete code only after confirming nothing depends on it.

## 2.2 Analytics

Add event tracking for: onboarding start / completion / abandonment, time to first value, opportunity relevance, first contact found, first outreach, feature adoption, activation, retention, conversion. Respect existing privacy and consent rules.

## 2.3 Verify

Test every journey from 1.5 with test accounts and test data. Use real flows and the running app (`preview_start` from `.claude/launch.json`). Check each of these and record the result:

- sign-up, sign-in, skip paths, no-website path, resume
- background research doesn't block other work
- assistant and manual UI hit the same code paths and permission checks
- approval is enforced for sends, spend, destructive and config actions
- feedback reaches memory and scoring; improvements are measured, not assumed
- every state in the visual plan renders, light and dark, desktop and mobile
- keyboard and screen-reader basics
- no demo or simulated data presented as real

Run the project's typecheck, lint and tests. Report failures plainly.

## 2.4 Document

Update the existing docs to match what is actually built: design guidelines, user flows, feature specs, architecture, encyclopedia and version log. Edit in place. Don't add duplicates.

## 2.5 Loop

Audit → fix → test → re-verify, repeating until every approved requirement is done or only a real external blocker remains. Use `/master-loop` for the cycle if useful. Don't commit unless asked.

## Final report

Under 20 lines: what shipped, what was verified and how, what is pending (migrations, owner decisions, external blockers), and what you could not verify.
