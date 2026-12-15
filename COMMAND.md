# COMMAND.md: Huntloop Website Interaction Map

> **Living document.** This is the single source of truth for every interactive element and user flow in the Huntloop web app (`apps/web`) and its shared UI kit (`packages/ui`). It documents **what the code implements today**, not what it should do. Any divergence is flagged `⚠️ FLOW MISMATCH` and collected in [§14](#14-unresolved-or-broken-flows).
>
> **Maintenance rule:** any change that adds, removes, renames, or rewires an interactive element, route, redirect, server action, or state must update this file in the same commit. The affected entry, every flow that links to it, and §14 if a mismatch is fixed or introduced.
>
> **Out of date in places (checked 26 Nov 2026).** The last full sync below predates migrations 0048 to 0071, including the whole Exchange. Entries for screens added since may be missing. Production now runs the schema through `0071`. For current status read [docs/status](docs/status/README.md); for screen-by-screen behaviour of newer features read [HUNTLOOP_MASTER_SYSTEM_GUIDE.md](HUNTLOOP_MASTER_SYSTEM_GUIDE.md) and `audit/pass-22/RESULTS.md`.
>
> Last full sync: **2026-10-12** on `feat/personal-learning`. Release **0.1.0** (P0–P6 of §16, §16.3-K, §16.3-L L1–L12) plus the unreleased work in [CHANGELOG.md](CHANGELOG.md), including the 2026-10-11 security audit's fixes. Migrations through `0047`; production has through `0045`, and `0046`–`0047` are not applied there yet.
>
> **Roadmap:** [§16](#16-product-roadmap) holds the product roadmap (added 2026-10-06). It is the only part of this file that describes **planned** behaviour; when a §16 item ships, document it in §0–§15 and mark it Shipped in §16 in the same commit.

**Entry format.** Complex elements use:
`Element → Action → Destination → New elements → Nested actions → Branches → Endpoint`.
Simple link lists use tables (`Element | Where | Goes to | Notes`).

**Notation.** `{org}` = workspace slug. `SA:` = Next.js Server Action (file path given). `RSC` = server component render. `router.push` = client navigation. `revalidate` = `revalidatePath` refresh of server data. "Demo mode" = no Supabase env or no schema (fixtures, `DataSourceBanner` shown).

---

## Contents

0. [System model: route gates, redirects, sessions](#0-system-model)
1. [Global navigation & shared components](#1-global-navigation--shared-components)
2. [Public / marketing site](#2-public--marketing-site)
3. [Authentication](#3-authentication)
4. [Onboarding (`/welcome/*`)](#4-onboarding)
5. [Workspace picker (`/orgs`)](#5-workspace-picker-orgs)
6. [Home: Command Center](#6-home-command-center)
7. [Hunt: Opportunities, Companies, Analyze, Imports](#7-hunt)
8. [Engage: Outreach, Outreach log, Inbox, Pipeline](#8-engage)
9. [Learn: Performance (and its share report), Intelligence, What we've learned, Memory, Ask Huntloop](#9-learn)
10. [Company & Settings](#10-company--settings)
11. [Team & Operate](#11-team--operate)
    11B. [Exchange](#11b-exchange)
12. [Public token pages & external integrations](#12-public-token-pages--external-integrations)
13. [Errors, empty states & edge cases](#13-errors-empty-states--edge-cases)
14. [Unresolved or broken flows (⚠️ FLOW MISMATCH register)](#14-unresolved-or-broken-flows)
15. [Cross-page flow reference](#15-cross-page-flow-reference)
16. [Product roadmap](#16-product-roadmap)

---

## 0. System model

### 0.1 Request pipeline (`apps/web/proxy.ts`)

Every request except static assets, `robots.txt`, `humans.txt`, `llms.txt`, `.well-known/security.txt`, `sitemap.xml` and image files passes through `proxy()`:

```mermaid
flowchart TD
  R["Request"] --> P{"Production AND path in HIDDEN_IN_PRODUCTION<br/>/kitchen-sink, /dev/onboarded"}
  P -- yes --> N404["404 Not found"]
  P -- no --> E{"Supabase env set?"}
  E -- no --> NR1{"Production AND path is not '/' AND not in SERVED_WHILE_NOT_READY?"}
  NR1 -- yes --> U503["503 'Huntloop is temporarily unavailable'<br/>link: Back to the home page"]
  NR1 -- no --> PASS["Pass through: demo mode"]
  E -- yes --> S{"Schema probe"}
  S -- none --> NR1
  S -- "partial + production" --> U503
  S -- "complete, or partial outside production" --> A["supabase.auth.getUser: refresh session cookies"]
  A --> G{"No user AND path not public AND path is not '/'"}
  G -- no --> T{"Signed in, path not public and not '/', a verified authenticator, session still aal1?"}
  T -- no --> PASS2["Pass + CSP nonce"]
  T -- yes --> TS["307 to /login/verify?next=path"]
  G -- yes --> K{"isProtectedRoute(path)?"}
  K -- no --> NF["Rewrite to /__not-found (404 page)"]
  K -- yes --> L{"path starts with /invite/?"}
  L -- yes --> SU["307 to /signup?next=path"]
  L -- no --> LI["307 to /login?next=path"]
```

- **Public prefixes** (no session needed): `/login`, `/signup`, `/auth`, `/kitchen-sink`, `/api/csp-report`, `/unsubscribe`, `/api/unsubscribe`, `/discover`, `/for`, `/compare`, `/privacy`, `/terms`, `/acceptable-use`, `/opengraph-image`, `/apple-icon`, `/api/jobs/tick`, `/api/inngest`, `/api/health`, `/dev/onboarded`, and `/` itself.
- **Protected shapes** (`lib/protected-routes.ts`): `/orgs*`, `/welcome*`, `/invite*`, `/api*`, and `/{org}/{section}` where section ∈ analytics, analyze, assistant, companies, competitors, dashboard, demand, imports, inbox, intelligence, learn, memory, needs-you, opportunities, ops, outreach, performance, pipeline, settings, sources, team (`WORKSPACE_SECTIONS`, 21 entries). Anything else anonymous → 404 page (not a login wall).
- **`?next=`** is path-only and re-validated by `lib/safe-next.ts` on consumption (no open redirect).
- **Two-step sign-in** (ML-2, `lib/two-step.ts` `needsSecondStep`): factors come from `getUser()` (the auth server), the level from the verified access token's `aal` claim. Public paths and `/` are never sent to the second step.
- Every response carries a per-request CSP nonce and `Reporting-Endpoints: csp-endpoint="/api/csp-report"`.

### 0.2 Workspace gate (`app/(app)/[org]/layout.tsx`)

For any `/{org}/*` page: `currentViewer(org)` → **not a member → `notFound()` (404, not 403)**. In demo mode a synthetic `demo` viewer is returned. The layout then renders `OrgShell` + `DataSourceBanner` + `SetupCard` (if onboarding incomplete) + the page.

### 0.3 The destination resolver (`lib/data/destination.ts → resolveDestination`)

Used by the auth callback, `/dev/onboarded`, the landing page CTAs (`continueTarget`), and `/discover`.

| Condition | `kind` | Path |
|---|---|---|
| No DB (demo) | `demo` | `/demo/dashboard` |
| DB but no signed-in user | `anonymous` | `/login` |
| Signed in, zero memberships | `new-user` | `/welcome` |
| One membership (or `preferredSlug` matches) | `workspace` | `/{slug}/dashboard` (+ `setupStep` if unfinished) |
| Several memberships, no preference | `choose` | `/orgs` |

`continueTarget()` converts this to the single CTA a signed-in visitor sees on public pages: `new-user` → "Continue setup" (`/welcome`); `choose` → "Open workspace" (`/orgs`); `workspace` unfinished → "Continue setup" (`stepPath(org, step)`); finished → "Open workspace" (`/{org}/dashboard`); anonymous/demo → none (Sign in + Start free shown instead).

`stepPath(org, step)`: you → `/welcome?org=`, company → `/welcome/company?org=`, goals → `/welcome/goals?org=`, icp → `/welcome/icp?org=`, sources → `/welcome/sources?org=`, building → `/welcome/building?org=`, review → `/welcome/review?org=`, done → `/{org}/dashboard`.

### 0.4 Session-dependent behaviour summary

| Surface | Anonymous | Signed in | Demo mode |
|---|---|---|---|
| Landing nav/hero | Sign in + Start free | Single "Continue setup"/"Open workspace" CTA | Sign in + Start free |
| `/discover` | Renders | Redirects to `destination.path` | Renders |
| `/login`, `/signup` | Form | Form (no redirect for signed-in users) | Supabase env missing: "Supabase is not configured" note with demo link. Env set but schema missing: normal form |
| `/{org}/*` | 307 → `/login?next=` | Membership check → page or 404 | Fixture data, banner |
| Account menu | – | Account & privacy + Sign out | "Sample data · nobody signed in" + Sign in |

### 0.5 Roles & permissions (as enforced in UI)

Roles: **owner › admin › member › viewer** (see §11.1). `currentViewer(org)` yields the role; helpers `canWrite`, `canSpend`, `canAdmin`, `canOwn` (`lib/data/membership.ts`) gate controls. Read-only viewers see controls replaced by badges/labels, disabled with a Note, or rendered with a `pending` explanation (aria-disabled + tooltip). The **security boundary is Postgres RLS**; UI gating is convenience only. Most server actions go through `mutate(org, name, fn, { minRole })` (`lib/data/org.ts`), which returns plain-language failures for: no database ("…nothing to save to…"), not a member, viewer role ("Your role is read-only, so this change was not saved…"), and admin/owner-only actions. AI-spending actions additionally call `limitRefusal` (rate limits).

---

## 1. Global navigation & shared components

### 1.1 Workspace shell (`app/(app)/[org]/OrgShell.tsx`): present on every `/{org}/*` page

Layout: **Top bar** (full width, 48px) · **Sidebar** = 76px **rail** of sections + 240px **panel** of the selected section's pages. Sections, pages and their order come from the route registry (`apps/web/lib/navigation/registry.ts`) · **`<main id="main">`** (only scroller) · hidden sign-out form. **Print:** top bar and sidebar are hidden and the fixed-height scroll container becomes normal flow (`print:` classes), so a page prints in full. Used by the share report (§9.1c).

#### 1.1.1 Skip link
- **Element:** "Skip to content" anchor, first focusable element, visible only on keyboard focus.
- **Action:** Enter/click → `#main`. `<main tabIndex=-1>` receives focus.
- **Endpoint:** focus in page content; next Tab continues inside main.

#### 1.1.2 Top bar (`packages/ui TopBar`)

| Element | Where | Action → Destination | Branches / notes |
|---|---|---|---|
| **Open navigation** (☰) | Top-left, `< lg` only | Opens sidebar drawer (`navOpen=true`) → see 1.1.4 | Hidden ≥ lg |
| **Workspace switcher** (brand mark + org name + plan label + ⇅) | Top-left, over the sidebar; from `lg` the block is the sidebar's width | Opens a **menu**: header (name, plan, your role), up to 7 workspaces (✓ the current one; choosing one keeps the page, a record page goes to its list), **All workspaces** → `/orgs` | List loaded on pointer-enter/focus (`listMyWorkspacesAction`). Demo: only All workspaces. Plan label hidden when unknown and below md. With the panel hidden (≥ lg) it is the mark alone. Hidden below md on child pages, where `‹ Parent` shows |
| **Location trail** | Left of centre | Section (text) › parent pages (links) › this page, which fades in once its `h1` scrolls away | From the route registry. Below md: `‹ Parent` on child and record pages, in place of the switcher |
| **Search or jump to…** (field; icon-only on mobile) | Centred over the content column | Opens **Jump-to palette** (1.1.5) | Shows ⌘K / Ctrl K hint ≥ md |
| **AI Assistant** (animated star + label) | Right, before Create; ≥ sm (below, in More) | Opens or closes the AI Assistant panel; `⌘J` / `Ctrl J` does the same | Solid Huntloop blue with white words in both themes; the star turns through a white–lavender–pink gradient (`hl-ai-flow`, still under reduced motion). Open, it sits a step deeper. Hidden on the Assistant page itself |
| **Notifications** (bell) | Rightmost, at every width (owner, 9 Dec 2026) | ≥ md: popover (newest 30, Unread toggle, Mark all read, category chips, Needs-you strip, View all updates). < md: link → `/{org}/updates` | A count (1–9, 9+) for unread *Needs action*; a dot for other unread; nothing when all read or unreadable. Counts refresh with Needs you (every 60s visible, on focus, on navigation). From `notifications` (0073) and `exchange_notifications` (0064) |
| **Create** (+) | Right, icon strip; tooltip "Create · C"; `c` opens it (single-key shortcuts on) | Menu: the current section's verbs first, then Analyze a URL · Add a company (`/companies?new=1`) · Import a CSV · Add a source (`/sources?new=1`) · Add a competitor (`/competitors?new=1`) · New Exchange request (flag) · Invite a teammate (`/team?invite=1`, admins) · Ask Huntloop | Absent for viewers and in demo. `?new=1` / `?invite=1` open the page's own form once, then leave the address |
| **More** (⋯) | Right, before the bell; below lg only | Menu: Help & docs ↗ (`NEXT_PUBLIC_HELP_URL`) · Keyboard shortcuts `?` and Turn off / on single-key shortcuts (not on touch-only screens) · Send feedback ↗ (`NEXT_PUBLIC_FEEDBACK_URL`) · **What's new** → `/{org}/whats-new` · Huntloop home page (`useHelpMenu`, BarMenus.tsx) | From lg the same items are in the rail's account menu, so the bar holds only the assistant, Create and the bell. The `?` key and the shortcuts dialog are mounted once, in the shell |
| **Avatar** (picture or initials, 28px) | Right, before the bell; sm to lg only | Opens **Account menu** (1.1.6) | From lg the avatar is at the foot of the rail instead (1.1.3). Initials = account name, or org name in demo |

#### 1.1.3 Sidebar (`packages/ui Sidebar`)

**Rail sections** (click = navigate to the section's first page; the rail item is a link):

| Rail | Panel? | Panel items → route |
|---|---|---|
| **Home** | No (single item) | Command Center → `/{org}/dashboard` |
| **Hunt** | Yes: "Find and qualify the accounts worth pursuing." | Opportunities → `/{org}/opportunities` · Companies → `/{org}/companies` · Analyze a URL → `/{org}/analyze` · Imports → `/{org}/imports` |
| **Engage** | Yes: "Reach out, follow up and move deals forward." | **Needs you** (count) → `/{org}/needs-you` · Outreach → `/{org}/outreach` · Outreach log → `/{org}/outreach/log` (§8.1b) · Inbox → `/{org}/inbox` · Pipeline → `/{org}/pipeline` |
| **Learn** | Yes: "What the loop is teaching you." | Performance → `/{org}/performance` · Ask Huntloop [AI] → `/{org}/assistant` · Intelligence [AI] → `/{org}/intelligence` · What we've learned [AI] → `/{org}/learn` · Memory → `/{org}/memory` · Prospect demand → `/{org}/demand` |
| **Exchange** (only with `HUNTLOOP_EXCHANGE=on`) | Yes: "Say what you need, and see who can supply it." | My requests → `/{org}/exchange` · New request → `/exchange/new` · Introductions → `/exchange/intros` · Supplier profile → `/exchange/supplier` · Market demand → `/exchange/market` · Privacy → `/exchange/privacy` · Notifications → `/exchange/notifications` (§11B) |
| **Company** | Yes: "What you sell, and who you sell it to." | Product → `/{org}/settings/product` · ICP [AI] → `/{org}/settings/icp` · Sources → `/{org}/sources` · Competitors → `/{org}/competitors` |
| **Team** | Yes | Members → `/{org}/team` · Assignments → `/{org}/team/assignments` |
| **Operate** | Yes: "Is the engine running, and what is it costing?" | Engine → `/{org}/ops` · AI spend → `/{org}/analytics` |
| **Settings** (rail footer) | Yes: "How this workspace is set up." | General → `/{org}/settings` · **You** → `/{org}/settings/you` (§10.8) · Product · ICP [AI] · Scoring → `/{org}/settings/scoring` · Integrations → `/{org}/settings/integrations` · Activity log → `/{org}/settings/activity` · Data & privacy → `/{org}/settings/privacy` |

- **Active state:** the route's own row, or its nearest ancestor's through the registry's `parent` chain (detail pages light their list page; `/settings/icp` never also lights `/settings`). Product/ICP appear under both Company and Settings; the section you came from stays lit.
- **Panel footer:** `SidebarQuota` meter (`chrome.quota` label, used / limit). Omitted when plan unlimited/unknown. Not interactive.
- **Rail footer, ≥ lg:** the day/night button, then the **avatar** (32px, `AccountMenu place="rail"`), where the panel toggle was (owner, 9 Dec 2026). Its menu opens upward and holds the account menu (1.1.6), then the help items (Help & docs · Keyboard shortcuts · single-key shortcuts · Send feedback · What's new · Huntloop home page), then **Hide / Show side panel** on sections that have a panel, then Sign out / Sign in. Hide/Show is persisted in `localStorage["hl:sidebar-panel"]` (`hidden`/`shown`); storage failure → toggles but not remembered. With the panel hidden, resting on a section still peeks it, with a pin to keep it open.
- **Attention dot** on a rail icon appears when any item has `count > 0` with `countTone: "attention"`. **Needs you** sets it from `chrome.needsYou`. The number of ranked items in this person's default view (`getDefaultNeedsYou`, request-cached and shared with the dashboard rail, so the two always agree). A failure to count costs the badge, never the shell.
- **`unbuilt` flag:** renders an item as non-link "Soon" label. **No item uses it today** (every destination exists; `scripts/audit.mjs NAV-01` fails the build for a nav href without a route, and `NAV-04` for a page without a registry entry).

#### 1.1.4 Mobile drawer (`< lg`)
- **Open:** ☰ in top bar. Sidebar slides in over a scrim; panel is forced open; tapping a rail item with a panel **selects** that section (preview) instead of navigating.
- **Close paths:** tap scrim ("Close navigation" button) · `Esc` · choosing any page (pathname change auto-closes) · navigating via Jump-to.
- **Endpoint:** chosen page rendered, drawer closed.

#### 1.1.5 Jump-to palette (`packages/ui JumpTo`, opened by top-bar search, ⌘K/Ctrl K, or `/` when not typing)
- **Opens** 8px under the bar (`Modal placement="top"`). **Scope chips** All · Pages · Commands · Records; **Tab** / Shift+Tab cycles them. **Prefixes:** `>` commands and actions · `#` companies and opportunities · `@` people.
- **On this page:** commands the current page registered (`usePageCommands` / `<PageCommands>`, `lib/page-commands.tsx`): opportunity. Ask about {company}, Set next step, Add to campaign, Not a fit (each **moves focus** to the page's own control; nothing sends or spends from here); Command Center. Open Needs you, Analyze a URL, Review sources; Needs you. Show my / unassigned / everyone's work; Pipeline. Show the board / table. Shown before typing (after Continue and Recent) and ranked after pages once typing.
- **Before typing (nav step 4):** **Continue** (top 3 Needs-you items, `getContinueAction`, asked on open) · **Recent** (last 5 pages and records opened here, this device: `localStorage hl:recent:{org}`) · **Create** (the Create verbs this role may use; none for viewers or demo) · **Go to** (every page). Empty groups are left out; a page in Recent is not repeated under Go to.
- **Ask Huntloop: "{query}"**: last row when the query has 3+ words or ends in "?", for roles that can spend → `/{org}/assistant?c=new&q={query}` (question filled in, not sent). A query ending in "?" gets no "Opportunities at …" row.
- **Role filtering (B-4):** "Analyze {domain}" is offered only to roles that can spend.
- **States:** "Searching…" only after 300ms; a failed record search says "Record search is unavailable. Pages and commands still work."
- **Element:** modal "Jump to" with a combobox "Search pages and records" and a listbox of every nav destination (deduped by href; group = section label). From two characters, after the matching pages: **actions** (group "Action", `apps/web/lib/palette-actions.ts`, UX-15), then matching opportunities, companies and people (SA `searchRecordsAction`, the reader's own permissions).
- **Actions offered (each a link; none spends):** "Analyze {query}" when the query looks like a domain or URL → `/{org}/analyze?url={query}` (box filled, no run: `?run=1` is never set) · "Opportunities at "{query}"" → `/{org}/opportunities?company={query}` · "Show hot / warm / watch-list opportunities" when the query matches → `/{org}/opportunities?priority=hot|warm|watch`.
- **Actions:** type → ranked filter (prefix > word-prefix > substring > group match) · ↑/↓ move highlight (wraps) · Enter or click → close + `router.push(href)` (also closes mobile drawer) · hover moves highlight · `Esc`/backdrop/✕ closes · ⌘K again toggles closed. Every close (and every jump) clears the query, so the palette always reopens empty.
- **Empty state:** "Nothing matches "{query}"."
- **Endpoint:** target workspace page, or palette closed with no navigation.

#### 1.1.6 Account menu (`app/(app)/[org]/AccountMenu.tsx`)
**Trigger:** avatar button (aria "Account menu for {name}"): at the foot of the rail from lg, opening upward with the help items and the panel toggle before Sign out (1.1.3); in the top bar from sm to lg. Menu header shows name + email + your role (demo: org name + "Sample data · nobody signed in"). Keyboard: ↑/↓, Enter, `Esc` closes and returns focus; click outside closes.

| Item | Shown when | Action → Destination |
|---|---|---|
| Profile & preferences | Signed in | → `/{org}/settings/you` (§10.8) |
| Notifications | Signed in | → `/{org}/settings/you#notifications` |
| Account & privacy | Signed in | → `/{org}/settings/privacy` (§10.7) |
| Workspace settings | Always | → `/{org}/settings` (§10.1) |
| Members | Owners and admins | → `/{org}/team` |
| Integrations | Always | → `/{org}/settings/integrations` (§10.6) |
| Activity log | Owners and admins | → `/{org}/settings/activity` |
| Theme: System / Light / Dark (inline choice row) | Always | Sets `data-theme` on `<html>` + `hl-theme` cookie (1 year); all theme controls stay in sync via MutationObserver. No navigation |
| **Sign out** (danger) | Signed in | `requestSubmit()` on hidden `<form method=post action="/auth/signout">` → `POST /auth/signout` → Supabase signOut → **303 → `/login`** |
| Sign in | Demo mode | → `/login` |

#### 1.1.7 Keyboard shortcuts modal & global hotkeys
- **Single-key shortcuts** (`/`, `?`, `[`, `]`) can be turned off in More (⋯) → "Turn off single-key shortcuts" (WCAG 2.1.4; per browser, `localStorage hl:single-keys`). ⌘K always works.
- **Open:** More menu (⋯) item, or `?` anywhere not typing in an input/textarea/select/contenteditable.
- **Content (read-only list):** ⌘K/Ctrl K, search or jump · `/`, command bar · `?`, show shortcuts · `[` `]`, previous / next record from a list · `c`, open Create · ↑ ↓, move through menus/results · Enter, open highlighted result · Esc, close menu/dialog/drawer.
- **Close:** ✕, Esc, backdrop click. **Endpoint:** modal closed.

#### 1.1.8 Banners injected by the org layout (every `/{org}/*` page)

- **DataSourceBanner** (`role=status`, not interactive): `unconfigured` → "Demo data. Supabase isn't configured…"; `no-schema` → "…migrations haven't been applied yet… run packages/db/migrations". Hidden when live.
- **SetupCard** ("Finish setting up your workspace", shown until onboarding complete and only while something is missing):

| Element | Shown when | Goes to |
|---|---|---|
| "What your company sells" link | No product row | `/welcome/company?org={org}` |
| "Your ideal customer profile" link | No ICP | `/welcome/icp?org={org}` |
| "Sources to watch" link (optional) | ICP exists, 0 sources | `/welcome/sources?org={org}` |
| **Continue setup** button | Always in card | `stepPath(org, onboarding_step)` |

Card disappears once `completedAt` set, step `done`, or nothing is missing.

#### 1.1.9 Workspace error & loading boundaries
- **Loading:** `[org]/loading.tsx` skeleton (title + 6 rows) for every section; `opportunities/loading.tsx` overrides.
- **Error:** `[org]/error.tsx`: shell stays up; `ErrorState` "This screen failed to load. Nothing was changed." + `Reference: {digest}` + **Try again** (`reset()` re-renders the segment) + **Go to the home page** (→ `/`). Error sent to Sentry.

#### 1.1.10 Just-in-time questions (`QuestionCard`, K4, `0044`)
One question at most per screen, picked by `nextQuestion` (`lib/questions/planner.ts`) from the typed catalog (`lib/questions/catalog.ts`), never invented by a model. Loader `getQuestionFor(org, surface)` reads only the caller's `user_questions` and memory keys.

| Surface | Shown when | Questions (in order, first not yet known) |
|---|---|---|
| Dashboard (§6.3) | No LearningNewsCard showing | "In a sentence, what do you sell…?" (only without a product) · "What are you focused on this quarter?" |
| Inbox (§8.2) | Drafts are waiting | "How do you sign your emails?" · "How long should a first email be?" (Short / Medium / Whatever the message needs) |
| Ask Huntloop (§9.5) | The conversation has turns | "How do you like answers laid out?" (Answer first / Bullets / Table for numbers) |
| Analyze (§7.3) | Always | "When you look into a company, what matters most to you?" |

Rules: skipped when the person already stated or Huntloop learned the same key; never asked again once answered or **Don't ask again**; **Not now** snoozes 7 days; at most **3 handled per day** (a card merely shown does not count). Each card says why it asks.

| Element | Action |
|---|---|
| Choice buttons / text + **Save** | SA `answerQuestionAction` (`app/(app)/[org]/questions-actions.ts`): validated against the catalog; becomes a **stated** personal preference in the catalog's words (a "whatever" choice stores nothing); `user_questions` → answered; `question_answered` signal → "Thanks. Huntloop will work that way for you. Change it any time under Settings → You." |
| **Not now** / **Don't ask again** | SA `declineQuestionAction` → snoozed (7 days) / dismissed; the card disappears |

### 1.2 Shared UI primitives (`packages/ui`): behaviour contracts used everywhere

| Primitive | Interaction contract |
|---|---|
| **Button** | `href` → renders a link (via `linkComponent`). `pending="reason"` → `aria-disabled`, `title=reason`, click ignored (explains *why* unavailable). `disabled` → native disabled |
| **ConfirmButton** (all destructive row actions) | Click 1 → **armed** (danger style, label e.g. "Remove it"/"Archive it", live-region "press again to confirm, or press Escape to cancel"). Click 2 within **4 s** → `onConfirm()`. Disarms on timeout, blur, or Esc. 48px hit area |
| **Confirmed** (undo banner) | Success strip with optional **Undo** button ("Undoing…" while pending). Only offered where a restore action exists |
| **Modal** | Native `<dialog>`; focus trapped; Esc and backdrop click close (unless `dismissible=false`); ✕ button |
| **Menu** | Trigger toggles; ↑/↓/Home/End; Enter selects; Esc closes + refocuses trigger; outside pointerdown closes; `choices` rows are inline radio sets |
| **Toast** | Provider mounted in root layout (success/info auto-dismiss 5 s; danger persists until ✕), but **no product screen calls `useToast`** today. Outcomes use inline `FormMessage` instead (only `/kitchen-sink` demos it) |
| **ThemeToggle** | 3-way System/Light/Dark segmented control; writes theme cookie; used on public pages, `/orgs`, onboarding, auth |
| **HoverPanel** (ScorePill / PriorityBadge explanations) | Opens on hover/focus; Esc, outside click, blur close; keyboard reachable |
| **DataTable** | Optional checkbox column (select row / select all); sortable headers toggle desc⇄asc; `empty` slot rendered when no rows |
| **FilterBar** | Scope `<select>` + search input; when `selectionCount > 0` shows "{n} selected" + selection actions; `actions` slot on the right |
| **ErrorState** | Optional **Try again** (`onRetry`) |
| **RateLimited** | States retry time; no retry button |
| **EmptyState** | Icon, title, description, optional `action` slot |
| **`<details>` disclosures** | Native toggle (▸/▾), e.g. "Evidence (n)", "Based on (n)" |

### 1.3 Root-level pages

| Route | Behaviour |
|---|---|
| `app/not-found.tsx` | 404 page for unknown routes and non-member workspaces (see §13) |
| `app/error.tsx` | Root error boundary (replaces the whole document) |
| `app/global-error.tsx` | Layout-level failure fallback |
| `/robots.txt`, `/sitemap.xml`, `/humans.txt`, `/opengraph-image`, `/apple-icon` | Machine-readable; public |
| `/llms.txt` (ML-18) | The public site summarised for AI assistants, built from `USE_CASES` and `APPROACHES` (`lib/machine-readable.ts`); static; outside the guard |
| `/.well-known/security.txt` (ML-8) | RFC 9116: `Contact` from `IDENTITY.contactEmail`, `Expires` 180 days ahead per request, `Canonical`; **404 until the contact is supplied** in `lib/legal.ts`; outside the guard |
| JSON-LD on `/` (ML-17, ML-32) | `<script type="application/ld+json">`: `Organization` and `SoftwareApplication`, the Open Graph description, no price or rating; and a `FAQPage` with every help question and answer word for word, from the same `helpItems(LIVE)` the help section renders (audit SEO-MACHINE). The `/for/*` pages answer no questions, so they carry none |
| `/kitchen-sink` | Dev-only component gallery; 404 in production |

---

## 2. Public / marketing site

All public pages are reachable without a session. Signed-in visitors see the same pages with a "Continue setup"/"Open workspace" CTA instead of Sign in/Start free (via `continueTarget`, §0.3).

### 2.1 Landing page `/` (`app/(marketing)/page.tsx`)

**Reached from:** direct/SEO, every "Huntloop" logo link (including the legal pages' and the invitation page's mark + wordmark), account menu "Huntloop home page", error pages "Go to the home page", 503 page, onboarding header logo.

#### Sticky nav (56px; links centred on the screen: a three-column grid with equal outer columns)
| Element | Action → Destination | Notes |
|---|---|---|
| Logo "Huntloop" | → `#top` (back to the top of this page) | aria-label "Huntloop, back to the top" |
| How it works · What it does · FAQ · Who it's for | `#problem` · `#features` · `#faq` · the `/for` page | From lg; below lg in MobileNav. No Pricing (owner, 30 Nov 2026: onboarding first) |
| ThemeToggle | Theme switch | From lg (footer copy always present). Dark until a visitor picks light |
| Sign in | → `/login` | Anonymous only |
| **Create a workspace** | → `/signup` | Anonymous only |
| **Continue setup / Open workspace** | → `continueTarget` href | Signed-in only; replaces both above |

The page is `_home-v2/HomeV2.tsx` (plan: `design/mockups/landing/PLAN.md`, built 9 Dec 2026). Every section is one screen on one solid ground (dark `#1c1c1c`, light `#f7f7f5`, where cards carry a thin edge), it fits under the header and the scroll snaps from one to the next (`_home-v2/snap.css`, driven by `SnapStage.tsx`, which also marks the section on screen so its motion runs only there). Reduced motion keeps the sizes and drops the snapping and every animation. Every company, person and number shown is invented, and each section that shows numbers says so.

#### 1 · Hero (`#top`, `_home-v2/LoopHero.tsx`)
| Element | Action |
|---|---|
| **Create a workspace** / signed-in CTA | → `/signup` or `continueTarget` href |
| See it work | → `#problem` |
| *Dev: open onboarded workspace* | Dev builds only → `GET /dev/onboarded` |
| The loop (picture, no controls) | Six forward stages (Discover … Track), the learning engine under them (outlined in blue), outcomes down from Reach out and Track, better decisions back up the two blue lines to Discover and Qualify. Each stage glows as the turn reaches it, the engine glows while it learns, and each time a decision lands on Qualify the company card above it shows the next company, reason and score (`LeadCard.tsx`). The picture always spans the frame (`LoopFlow.tsx`): the screen's height under the headline sets the zoom, and the width then sets how wide the diagram is drawn, so on a short screen the stages grow wider rather than the picture shrinking. Every section and the footer share the header's frame (1328px, 44px in from each side, 16px on a phone); below 1024px it becomes a column with no lines |

The self-playing tour and the separate loop section were retired on 9 Dec 2026 (owner: "we can use this and remove the last loop section").

#### 2 · Funnel (`#problem`, `Funnel.tsx`, `FunnelMotion.tsx`)
"From everyone to the few with a reason": 1,000 companies in your market, 80 that fit, 6 with a reason this week, as dots. In motion (10s a turn, on screen only): a scan crosses the market and lights the dots it passes, six hop into the fit grid, which fills in as they land, and those six fly on to the last column, each flaring as it arrives. The second and third columns wait as faint ghosts while the scan runs.

#### 2b · Reasons (`#reasons`, `Reasons.tsx`)
"Six companies, six different reasons": the funnel's six dots, opened. Every example company on the public site comes from one file, `_site/picks.ts`, where each pick has its own kind of event (the signal extractor's `EVENT_TYPES`; `lib/site-picks.test.ts` fails if a kind, company or sentence repeats, or if a fact has no source).

| Element | Action |
|---|---|
| Six company tabs | Show that company's card (`_site/PickCard.tsx`). Arrow keys, Home and End move between them. All cards share one cell, so the page never moves |
| The card (no controls) | Why this company · Why now · Why this person · three facts with their sources · the inference, its confidence and the facts it rests on · the unknown · the next step |

The hero plays four of the six in turn, 14 seconds each (`STORIES`); the loop's company card goes through all six; Proof uses Brightwell Labs and Approval uses Tallis Group. Each `/for/*` page shows one more pick of its own (`USE_CASE_PICKS`, `#example`).

#### 3 · Proof (`#proof`) · 4 · Approval (`#approve`)
A why-now card with its facts, sources and an inference marked as one; then a draft written from two facts, waiting for you. The draft's buttons are a picture: nothing in it takes focus. A pointer shows each card in use (`CursorTour.tsx`, on screen only, never with reduced motion, hidden from assistive tech): on Proof it lifts the first fact, opens its source, reads the second and points at the inference, which shows "A guess, from the two facts below"; on Approval it highlights the line taken from the evidence, then "Written from 2 facts", then presses Approve and send, which turns green and says Sent.

#### 5 · What it does (`#features`)
Six groups: Find, Prove, Reach, Work, Learn, Trust. The Exchange says "soon"; while live services are off, a note says research and sending are not switched on yet.

#### 6 · Who it connects (`#connects`)
B2B, teams, agencies, the Exchange (soon) and B2C (not covered), then who sells with it, from the onboarding business types.

#### 7 · Questions (`#faq`)
| Element | Action |
|---|---|
| Search box | Filters every question by every word typed, in question or answer; matches open |
| Topic buttons | Popular (default) · All · each topic |
| Question rows | Native `<details>`, one answer each (`_home/help-items.ts`) |

#### 8 · Closing
| Element | Action |
|---|---|
| **Create a workspace** / signed-in CTA | → `/signup` or `continueTarget` href |
| See it work | → `#top` |

#### Footer (`_site/SiteChrome.tsx` `SiteFooter`, `_site/footer.css`; the same on every public page)
A brand-blue light along the top edge, no boxes, and a large fading "Huntloop" wordmark behind the bottom.

| Column | Links |
|---|---|
| (left) | Mark · one-line pitch · **See what's new in Huntloop** (round breathing dot, `v{VERSION}` · Changelog) → `/changelog` |
| (bottom bar) | © year · ThemeToggle (always shown; the header drops its toggle on phones) |
| Product | How it works → `#how` · Why Huntloop → `#features` · Who it's for → `#for` · FAQ → `#faq` · Compared to a list tool → `/compare/list-tools` · Compared to an AI SDR → `/compare/ai-sdr` |
| Use cases | Founder-led sales → `/for/founder-led-sales` · Outbound teams → `/for/outbound-teams` · Agencies and consultants → `/for/agencies` · Account-based → `/for/account-based` |
| Company | Contact (`mailto:`, only if contact email set) · Sign in → `/login` · Create an account → `/signup` |
| Legal (only if `legalIsComplete()`) | Privacy → `/privacy` · Terms → `/terms` · Acceptable use → `/acceptable-use` |

`/compare/hiring-an-sdr` and `/compare/doing-it-manually` are **not** linked from the landing page; reachable only from other compare pages' "Also compared to" list and the sitemap.

### 2.2 DomainInput (shared: landing closing CTA, `/for/*`, `/compare/*`, `/discover` error state)

- **Element:** text input "yourcompany.com" + submit **See what Huntloop finds ›**.
- **Validation (client):** button disabled until value looks like `host.tld` (scheme stripped). Enter submits.
- **Action:** `canResearch=true` (anonymous research enabled) → `router.push(/discover?d={value})`; `canResearch=false` → `router.push(/signup?d={value})`. Button shows "Reading…" while navigating.
- Sub-copy: "No card. No account. Just your domain." vs "No card. Create a free account and we'll read your site first."
- Only the **landing page** passes the real `canResearch`; the other three call sites use the default `true`.

### 2.3 `/discover?d=`: anonymous company read (`app/(marketing)/discover`)

```mermaid
flowchart TD
  A["/discover?d=domain"] --> B{"Signed in (not demo)?"}
  B -- yes --> R["redirect to resolveDestination path"]
  B -- no --> C{"d present?"}
  C -- no --> H["redirect to /"]
  C -- yes --> D["SA discoverAction"]
  D --> E{"Outcome"}
  E -- "invalid URL / free-mail domain" --> ERR["Error page"]
  E -- "public research disabled" --> ERR
  E -- "cached reading" --> OK["Result page + 'Someone already looked this up'"]
  E -- "rate limited / over budget" --> ERR
  E -- "no model configured" --> OK2["Result page + 'worked example' warning"]
  E -- "model ran" --> OK
  E -- "model refused / failed" --> ERR
```

- **What is read:** only `https://{domain}/`, built from the domain the reading is cached under, never the visitor's own path, query or fragment, and never a host the key does not name (`www.www.…`). The reading is served to every later visitor and claimed at sign-up by that company, so the key alone decides it.
- **Limits:** each paid lookup is reserved before the model is called (`reserve_public_research`, `0047`): 5 per source per hour, `PUBLIC_RESEARCH_DAILY_LIMIT` (default 200) across all sources per day. A lookup that fails after starting still counts. If the reservation cannot be made at all, the lookup is refused ("We can't read sites without an account just now…") rather than run unmetered. Expired readings are swept daily (pg_cron `purge-expired-research`).

**Header:** logo → `/` · ThemeToggle · **Sign in** → `/login`.

**Result page elements:**
| Element | Action |
|---|---|
| Finding source URLs (facts only) | External link, new tab |
| **Continue with a free account** | → `/signup?d={domain}` (→ §3.2 "Keep going" variant) |

**Error page elements** (titles: "Let's do this with an account" when refused, else "That didn't work"; ErrorState titles: "You've used up the anonymous lookups" / "Not available without an account" / "We couldn't read that site"):
| Element | Action |
|---|---|
| **Create a free account** | → `/signup?d={domain}` (or `/signup`) |
| "Or try another address:" DomainInput (md) | → `/discover?d=` again |

`robots: noindex`.

### 2.4 Use-case pages `/for/{useCase}` and comparison pages `/compare/{approach}`

- **Valid slugs only** (`generateStaticParams`, `dynamicParams=false`): for = founder-led-sales, outbound-teams, agencies, account-based; compare = list-tools, ai-sdr, hiring-an-sdr, doing-it-manually. Any other slug → 404.
- **Header:** logo → `/` · ThemeToggle · `NavActions` (anonymous: Sign in → `/login`, **Start free** → `/signup`; signed in: single `continueTarget` button).
- **Body:** DomainInput (md, near top on `/for`) · DomainInput (lg, "See what it finds for you") · static content.
- **Footer nav:** `/for/*`: "Also for" → the other three `/for/*` pages. `/compare/*`: "Also compared to" → other three `/compare/*`; "Or by what you do" → all four `/for/*`.

### 2.5 Legal pages `/privacy`, `/terms`, `/acceptable-use` (`LegalPage`)
- **Elements:** Huntloop mark + wordmark → `/` · ThemeToggle · `/terms` body links to `/privacy` and `/acceptable-use`.
- **Branch:** until every fact in `lib/legal.ts` is supplied, a "Draft, not in force" warning is shown, the pages are `noindex`, and they are **not linked** from the landing footer, pricing section, or sign-up form.

### 2.5a Legal hub `/legal` and its pages (`app/(marketing)/legal`)
`/legal` lists the legal pages. Under it: `/legal/ai` (how Huntloop uses AI: the model, what it is used for), `/legal/cookies` (cookies and device storage), `/legal/data-requests` (how to stop the emails, and requests from people who are not users), `/legal/dpa` (the Data Processing Agreement), `/legal/security` (how customer data is kept apart, what protects it) and `/legal/subprocessors` (where data is hosted, the list).
- **Branch:** same rule as §2.5. While any fact in `lib/legal.ts` is PENDING (audit LEGAL-01), these pages are `noindex`, disallowed in robots.txt and unlinked.

### 2.5b `/remove`: a company removes itself from the shared record (KN-10, `app/(marketing)/remove`)
No account. Linked from the privacy page.

| Element | Action |
|---|---|
| Your company's domain → **Show me how to prove it** | SA `startRemoval` (public; reads and writes nothing). Shows a DNS TXT record (`_huntloop.{domain}`) and, as an alternative, a file URL and its contents, both carrying a token signed with `HUNTLOOP_REMOVAL_SECRET` (or the service-role key) |
| **Check and remove {domain}** | SA `finishRemoval` → `removeOwnDomain` checks the DNS record or the file, then `kn_remove_domain`: hides the entity, drops it from search, retires its channels, and keeps only a hash so ingest refuses the domain again. Customers' own workspace records are untouched |

Branches: not a domain → "That is not a domain. Type it like acme.com."; proof not found yet → "try again shortly"; no secret on the deployment → "Removal is not available on this deployment", pointing at the privacy contact.

### 2.6 503 "temporarily unavailable" page (production, DB not ready)
Plain HTML from `proxy.ts`; single link **Back to the home page** → `/`. Served for every path except `/` and `SERVED_WHILE_NOT_READY`.

---

## 3. Authentication

Magic-link (email OTP) is the default. Google OAuth exists (`signInWithGoogle`); its button is rendered only when `NEXT_PUBLIC_AUTH_GOOGLE=true` (and Supabase's Google provider is enabled).

### 3.1 `/login`: Sign in
**Reached from:** landing/nav "Sign in", `/discover` header, footer, proxy guard (`/login?next=/path`), sign-out (303), auth callback errors, account menu (demo "Sign in"), `/welcome` when session missing (`/login?next=/welcome`).

| Element | Action → Result |
|---|---|
| Logo (lg) | → `/` |
| ThemeToggle (top-right) | Theme |
| **Work email** input (required, type=email) | – |
| **Email me a sign-in link** | SA `sendMagicLink` (`app/(auth)/actions.ts`) with `mode=login`, `shouldCreateUser: false`, `emailRedirectTo=/auth/callback?next={safeNext}`. Button "Sending…" while pending |
| "No account? **Create one**" | → `/signup` (drops `next`) |

**Branches:**
- **Supabase not configured:** form replaced by warning note ("Supabase is not configured" locally / "Sign-in isn't available here yet" in production) + **open the Command Center** → `/demo/dashboard`.
- **Invalid email** → inline `role=alert` validation message.
- **Supabase error** → "That didn't work. Check the address and try again."
- **Success** → form replaced by "Check your email … If an account can be created or found for {email}, a sign-in link is on its way. It expires in an hour." (enumeration-safe; the state offers **Resend** and **Use a different address**).
- Signed-in users visiting `/login` still see the form (no redirect).

### 3.2 `/signup`: Create account
Same `AuthForm` with `mode=signup` (`shouldCreateUser: true`), button **Create account**.
- **`?d={domain}` variant** (from `/discover` or DomainInput with research off): title "Keep going", copy "We've already read {domain}…"; default `next` becomes `/welcome?d={domain}` so the domain survives the email round-trip.
- **`?next=`** (e.g. invite: proxy sends anonymous `/invite/*` visitors to `/signup?next=/invite/{token}`) takes precedence.
- **Agreement line** (Terms / Acceptable Use / Privacy links) only when `legalIsComplete()`.
- "Already have an account? **Sign in**" → `/login`.
- Branches identical to 3.1.

### 3.3 Magic-link callback `GET /auth/callback?code&next`
```mermaid
flowchart LR
  A["Email link click"] --> B{"code?"}
  B -- no --> E1["/login?error=missing_code"]
  B -- yes --> C["exchangeCodeForSession"]
  C -- error --> E2["/login?error=invalid_link"]
  C -- ok --> D{"safeNext is not '/'"}
  D -- yes --> N["redirect to next path"]
  D -- no --> R["resolveDestination: /demo/dashboard · /welcome · /orgs · /{org}/dashboard"]
```
**First-time user** (no memberships) → `/welcome` (onboarding). **Returning single-workspace** → `/{org}/dashboard` (even if setup unfinished, SetupCard explains). **Multi-workspace** → `/orgs`.

### 3.3b Emailed link `/login/confirm` (pass 23, A1/A2)
What an emailed sign-in link opens. Nothing happens on load, because corporate mail filters open every link and would spend it. The button redeems the link, in whichever browser the email was opened in. Public.

### 3.3c Signed in `/login/signed-in` (SEC-004)
Where a redeemed link lands. It says which account this browser is now signed in to before anything else happens, so a link sent for someone else's account cannot quietly put you in their workspace. Public.

### 3.5 Second step `/login/verify?next=` (ML-2)
**Reached from:** the proxy guard, for a signed-in person with a verified authenticator whose session is still first-step (`aal1`). Public (under `/login`), so it decides for itself: no database → `/login`; signed out → `/login?next=`; nothing to ask (no authenticator, or already `aal2`) → `next`.

| Element | Action |
|---|---|
| **Six-digit code** (`one-time-code`, numeric keypad; a space is allowed) + **Continue** | SA `verifySecondStep` (`app/(auth)/actions.ts`): `totpCodeSchema` → `mfa.challengeAndVerify` against each verified authenticator in turn → session raised to `aal2` → redirect to `safeNextPath(next)`. Wrong code: "That code didn’t match. Codes change every 30 seconds; enter the one showing now." Rate-limited (429): "Too many codes were tried. Wait a minute, then enter the code showing now." |
| **Sign out** (inline button in "Not you, or lost the device?") | `POST /auth/signout` (§3.4). The copy says a spare authenticator's code also works, and that an operator can remove an authenticator after confirming identity (`docs/OPERATIONS.md`) |

### 3.4 Sign out `POST /auth/signout`
Triggered only by account menu "Sign out" (hidden form POST; CSRF-safe). Supabase `signOut()` → **303 → `/login`**. Endpoint: signed-out login page.

---

## 4. Onboarding

**Shell (`app/(onboarding)/welcome/layout.tsx`):** header logo → `/` (landing then offers "Continue setup"), ThemeToggle, **OnboardingProgress**, step content. Loading skeleton while steps render.

**Two screens to the workspace (redesign SPEC §3):** **1 About you** (`/welcome`, §4.1) creates the workspace, then **2 Objectives** (`/welcome/objectives?org=`, §4.1b) opens it. Everything else is asked inside the workspace when it is needed. The old single "first job" fork (`/welcome/start`, K1) was removed; that route now only forwards old links to `/welcome`, keeping `?new`, `?d` and `?job=buy`.

**Company setup (resumable, from the dashboard's `SetupCard` / `PersonalStartCard`):** Your company (`/welcome/company`) → Your goals (`/welcome/goals`) → Ideal customer (`/welcome/icp`) → Sources (`/welcome/sources`), then hidden steps **building** (`/welcome/building`) → **review** (`/welcome/review`) → **done** (`/{org}/dashboard`). The server-side marker is `organizations.onboarding_step`.

```mermaid
flowchart LR
  Y["1 About you"] -->|"saveAboutYou: workspace from the domain, research after() the response"| O["2 Objectives"]
  Y -->|"no website / No company yet: personal workspace"| O
  Y -->|"?job=buy (Exchange on)"| EX["/{org}/exchange/new"]
  O -->|"Open my workspace / Skip for now (saveObjectivesAction)"| D0["/{org}/dashboard"]
  D0 -.->|"Finish setting up (SetupCard)"| C["Company"]
  C -->|"research + save"| G["3 Goals"]
  G -->|"saveGoals"| I["4 ICP"]
  I -->|"saveIcp"| S["5 Sources"]
  S -->|"saveSources"| B["Building"]
  B -->|"auto after run / See what we found / Skip"| RV["Review"]
  RV -->|"Take me to my workspace (finishOnboarding)"| D["/{org}/dashboard"]
  C -.->|"Ask to join"| J["Join request, admin approves on /team"]
  B -.->|"Adjust my profile"| I
  B -.->|"Import my own list"| IMP["/{org}/imports"]
```

### 4.0 OnboardingProgress (every step)
| Element | Action |
|---|---|
| Step dots 1–5 | Link (with `?org=`) when done or ≤ furthest-reached (furthest tracked in `sessionStorage["huntloop.onboarding.furthest.{org}"]`); plain text otherwise; current step has `aria-current=step` |
| ← Back to {previous step} | Link to previous step (on building/review → Sources) |
| Finish later. Open workspace → | Only when `?org=` present → `/{org}/dashboard` (progress already saved) |

Steps 3–7 **require `?org=`**; without it the page redirects to `/welcome/company`.

### 4.1 Screen 1 of 2, "About you" `/welcome[?new][&d][&job=buy]`
**Server branches (before render):**
- No session (DB configured) → `/login?next=/welcome`.
- Profile already has a role **and** no `?new`, `?org` or `?edit` → first membership: buyer (`?job=buy`) → `/{slug}/exchange/new`; done → `/{slug}/dashboard`; unfinished → `/welcome/objectives?org={slug}`. A role but no workspace stays here to finish About you.
- Otherwise render the form, with **Join an existing workspace** above it when workspaces on the same email domain are discoverable (not with `?new`).

| Element | Action |
|---|---|
| Your name (required) | Prefilled from the account |
| Job title (required, `TitleField`) | Free text with search over common titles; any custom title is accepted (`0102`). Department, seniority and the Home layout are read from it in code and shown beneath for correction. They order Home and set the register of drafted emails (`senderGuidance`); they never limit access |
| Company name · Website (optional) | Prefilled from `?d` (from `/discover`) or the email's domain; free-mail domains prefill nothing |
| **Read my website to fill in my profile (one AI run)** (checkbox, shown once a website is typed; on by default) | Off: the website is kept and nothing is read until asked. The note under the field says which |
| No company yet, or I'm exploring on my own | Turns both fields off: a personal workspace |
| **Continue** (disabled until ready) | SA `saveAboutYou` (`welcome/actions.ts`). Saves the person; an existing membership is sent on as above. Otherwise `provision` a workspace: from the website's domain (research of the site runs in `after()`, never awaited on screen; Home shows it running) or a personal one ("{First name}'s workspace", `makePersonalWorkspace`). Sets the last-workspace cookie → `/welcome/objectives?org={slug}`; a buyer skips objectives → `/{slug}/exchange/new` |

Branches: an address that is not a website → "That doesn't look like a website address." under the field; field errors under each field; general error `role=alert`; "Saving…".

### 4.1b Screen 2 of 2, "What do you want Huntloop to help with?" `/welcome/objectives?org=`
| Element | Action |
|---|---|
| Objective cards (multi-select, `OBJECTIVE_OPTIONS` in `lib/onboarding/steps.ts`; buy and sell only with the Exchange on) | Selects objectives; they rank the dashboard |
| **Open my workspace** | SA `saveObjectivesAction` → `/{org}/dashboard` |
| Skip for now | Same action with none picked → `/{org}/dashboard` |

### 4.2 Step 2: "What does your company sell?" `/welcome/company[?org][&d]`
Phases: **input → researching → review → saving**.

**Input phase**
| Element | Shown when | Action |
|---|---|---|
| "Who is this workspace for?" toggle: **A client** / **My own agency** | Role = agency | Switches copy ("What does your client sell?", "Research this client") |
| **JoinExisting** panel "Your company already has a workspace(s)" | No `?org` and the `discoverable_workspaces` RPC returns matches (workspaces sharing the user's company domain) | Per workspace: **Ask to join** → SA `requestJoinAction(orgId)` → button becomes "✓ Asked" + note "An admin will see the request…". Error → inline. **Endpoint:** pending join request visible to that workspace's admins on `/team` (§11.1) |
| Website input (required, autofocus; prefilled from `?d`) | Always | – |
| **Research my company / Research this client** | Always | SA `researchCompanyAction(url, org)`: if no `org` → `createWorkspace(url)` (`create_organization` RPC; slug from domain; idempotent for same base slug) → reuse anonymous `/discover` reading if same domain (`claimResearch`) else run `research()` |
| "Your workspace will be /{slug}. This can't be changed later." | No `?org` | Live slug preview |

**Branches:** rate-limited → `RateLimited` block; error → ErrorState "That didn't work"; both return to input phase. Researching phase: "Reading {url}…" skeleton (no cancel).

**Review phase ("Here's what we understood")**
| Element | Action |
|---|---|
| Company name (editable input, max 200) | Becomes workspace/product name |
| **Start over** | Back to input phase (keeps URL) |
| Each finding: **Edit** | Opens textarea (autofocus); on change the finding becomes a user-asserted `fact`; blur closes |
| Fact source URL | External link, new tab |
| Worked-example warning | Shown when no model configured |
| **Looks right: continue** | SA `saveCompanyAction(slug, understanding, liveSeal)` (live flag verified by HMAC seal) → `router.push(/welcome/goals?org={slug})`. Error → message, stays on review |

### 4.3 Step 3: "What do you want Huntloop to do?" `/welcome/goals?org=`
| Element | Action |
|---|---|
| 5 goal toggle cards (Discover / Qualify / Enrich / Reach out / Learn), max 2. A third selection drops the oldest | `aria-pressed` toggles; counter "n/2" |
| "How do you want to reach people?" 4 radios: My work email / LinkedIn, or by hand / Export to my CRM or sequencer / Not sure yet | Selects channel |
| **Continue** (disabled until ≥1 goal and a channel) | SA `saveGoals` → `router.push(/welcome/icp?org=)`; error inline |

Goals and channel drive dashboard section order, lead sentence and first-action suggestion (§6), and the Review screen's secondary CTA (§4.7).

### 4.4 Step 4: "Who should we hunt for?" `/welcome/icp?org=`
On mount runs SA `draftIcpAction(org)` once (from stored research).

| Phase | Elements & actions |
|---|---|
| **loading** | "Working out who you should be selling to…" skeleton |
| **error** | RateLimited *or* ErrorState "We couldn't draft your profile" + **Try again** (re-run draft) · **Build it myself** → ready phase with empty fields. If no stored research: error "We don't have a reading of your website…" |
| **ready** | Chip fields below; reach bar; save controls |

**Chip fields** (free-text: type + Enter or **Add**, commit on blur, ✕ "Remove {v}"; option fields: toggle buttons). Each drafted field shows an *inference* badge and "Because your site says: …".
- Card "Who they are": **Segments**\*, Industries, **Company size** (options 1–10 … 5000+)\*, **Regions** (options)\*.
- Card "What makes them ready to buy": **Buying triggers**\*.
- Card "Who to reach": **Job titles**\*, Titles that look right but aren't.
- Card "Who is never a fit": Exclusions.
- Card "Sharpen it further" **Show/Hide**: Technologies, Business model, Pain points, Use cases, **Companies that are obviously right** (domains) + **Preview what these add** (SA `previewLookAlikesAction`, reads ≤5 domains, "Reading them…", result via `LookAlikeResult`, nothing saved; editing the list clears the preview), Seniority, Departments.

(\* = required: segment **or** industry, size, region, trigger, title.)

**Reach bar** (auto, 900 ms debounce after any criteria change): "Counting matching companies…" → "About N companies match · per {provider}" / "No company-search provider is connected…" / error; unmapped criteria listed; > 50,000 → "very broad" warning; < 50 → "small, precise market" note.

**Save controls:**
| Element | Action |
|---|---|
| **Continue to sources** (disabled until required fields filled) | SA `saveIcp` → `router.push(/welcome/sources?org=)` |
| "Still needed: a segment or industry, a size band, …" links | Scroll to and focus the missing field |
| *Continue anyway (dev)* | Dev builds only; same save, bypasses client gate |
| Badge "Editable later in Settings → ICP" | Static |

### 4.5 Step 5: "Where should we look?" `/welcome/sources?org=`
On mount runs SA `recommendSourcesAction(org)` once.

| Phase | Elements |
|---|---|
| **no-icp** | EmptyState "We don't know who you're hunting for yet" + **Build my ideal customer** → `/welcome/icp?org=` |
| **loading** | Skeleton |
| **error** | RateLimited or ErrorState + **Try again**; **Carry on without sources** → saves custom list only |
| **ready** | Recommended list: each source shows kind badge, why, "Because you said:", external link, toggle **On ✓ / Add +** (`n/m on` counter). "Your own": URL input + **Add**, chips with ✕ remove. |

**Start hunting** → SA `saveSources` (accepted system + user sources) → `router.push(/welcome/building?org=)`. Copy under the button states either "No sources. We'll still find companies…" or "{n} sources will be monitored."

### 4.6 Building `/welcome/building?org=`
Client runs SA `runStageAction(org, stage)` sequentially for **discover → enrich → score → contacts → explain → rules**; each row shows waiting / running (spinner) / done ✓ / skipped ⊖ / failed ⚠ + detail. A failed stage does not stop the next. After the loop: SA `advanceStep(org, "review")`.

| Element | Action |
|---|---|
| **Skip: I'll wait in the workspace** (while running) | → `/welcome/review?org=` |
| **See what we found** (after finish) | → `/welcome/review?org=` |
| Auto-advance | If anything was discovered/scored → `/welcome/review` after 900 ms |
| Nothing-found panel: **Adjust my profile** | → `/welcome/icp?org=` |
| Nothing-found panel: **Import my own list** | → `/{org}/imports` (§7.4) |

### 4.7 Review `/welcome/review?org=`
| Element | Shown when | Action |
|---|---|---|
| Top 3 opportunity cards: Priority badge + ScorePill (hover explanations), Why now, Why a fit, fact/inference counts, **See the working** | ≥1 opportunity | → `/{org}/opportunities/{id}` (§7.1.2) |
| EmptyState "Nothing has cleared the bar yet" + **Review my profile** / **Import my own list** | 0 opportunities | → `/{org}/settings/icp` / `/{org}/imports` |
| "We also drafted N scoring rules…" + **Read the proposed rules** | Proposed rules exist | → `/{org}/settings/scoring` (§10.4) |
| **Take me to my workspace** | Always | SA `finishOnboarding` → sets `completed_at`, writes `huntloop.org` cookie → `router.push(/{org}/dashboard)`, **onboarding endpoint** |
| **Connect a mailbox** | goals include reach_out | → `/{org}/settings` |
| **Import my accounts** | goals include qualify (not reach_out) | → `/{org}/imports` |
| **Invite a teammate** | neither | → `/{org}/team` |

---

## 5. Workspace picker `/orgs`

**Reached from:** top-bar workspace switcher, account menu "Switch workspace", `resolveDestination` (`choose`).

**Server branches:** demo → redirect `/demo/dashboard`; 0 memberships → `/welcome`; **1 membership → `/{slug}/dashboard`** (so for single-workspace users "Switch workspace" just reloads their dashboard); ≥2 → render.

| Element | Action |
|---|---|
| Logo (not a link here) · ThemeToggle | – |
| Per workspace card: initial, name, role badge, "Last used" (cookie match), "Setup unfinished", `/slug`, this-month usage ("N opportunities · N AI runs · …" or "Nothing used this month") | Static |
| **Finish setup** (unfinished only) | → `stepPath(slug, step)` |
| **Open** | → `/{slug}/dashboard` |
| **Create another workspace** | → `/welcome?new=1` (see M-02) |

---

### 1.4 Updates `/{org}/updates`

The bell's full page (design/navigation/PLAN.md §5.6). Category chips (All, For you, Replies & messages, Opportunities & signals, Exchange (flag), Team, System) and Everything / Unread / Archived, all links (`?category=`, `?view=`). Rows grouped Today / Yesterday / Earlier this week / Older, and rows sharing a `group_key` on one day collapse under the newest ("+ N more like this"). **Inline actions:** join request → **Approve** / **Decline** (owners and admins; `approveJoinAction` / `declineJoinAction`); Exchange introduction request → **Accept** (arms, then "Accept and name both sides") / **Decline** (`decideIntroAction`). Both also in the bell's popover; opening a row marks it read; ✓ marks read; archive moves it to Archived for 90 days; **Mark all read**. SAs `markNotificationsReadAction` (named rows: `notifications_mark_read` 0073 and `exchange_mark_notification_read` 0074; Mark all read: both feeds whole), `archiveNotificationsAction` (any role, own rows only). Demo: five labelled examples.

Writers (triggers, 0073): join request → owners/admins (needs action; read when decided) · inbound reply → thread assignee, else opportunity owner, else owners/admins (needs action on Hot) · opportunity turns Hot → owner, else owners/admins · assigned to you by someone else · member joined → owners/admins (FYI) · usage at 80% / 100% → owners/admins. Settings → You → **Notifications** mutes a category (`notifications_set_muted`); a muted category is not written.

### 1.5 What's new `/{org}/whats-new`

The product changelog, newest first, from `CHANGELOG.md` through `apps/web/lib/changelog.generated.ts` (`node scripts/changelog-data.mjs`; `audit:site` DOC-CHANGELOG fails when stale). Engineering, documentation and database sections are left out. Reached from More (⋯) → What's new. Any member.

## 6. Home: Command Center `/{org}/dashboard`

**Reached from:** Home rail, auth callback, `/orgs` Open, onboarding finish, "Finish later. Open workspace", `continueTarget`, jump-to.

Section **order and lead sentence are personalised** (`lib/data/personalization.ts`):

| Role (onboarding step 1) | Default order | Lead |
|---|---|---|
| Founder or CEO | whyNow, counts, loop, signals, capacity | "What changed in your market, and who is worth your next hour." |
| Founder-led sales / GTM (also the fallback when no role) | whyNow, counts, loop, capacity, signals | "The whole loop, with whatever needs a person first." |
| Sales / AE | counts, whyNow, loop, capacity, signals | "Your accounts, and what has moved on them." |
| SDR / BDR | capacity, counts, whyNow, loop, signals | "Today's queue: who to reach, and what to say." |
| RevOps / Growth | loop, signals, counts, capacity, whyNow | "How the engine is performing, and where it is losing." |
| Marketing | whyNow, signals, loop, counts, capacity | "Signals in your market, and what they are telling you." |
| Agency | counts, whyNow, loop, capacity, signals | "This client's pipeline, and what needs you." |

The **first chosen goal** then moves its section to the top and replaces the lead: discover → whyNow · qualify/enrich → counts · reach_out → capacity · learn → loop. Each role also defines a `defaultFilter` (hot-warm, assigned, ready…) that **no screen consumes** (see §14.2).

### 6.1 Header
| Element | Shown when | Action |
|---|---|---|
| Refresh (icon) | Always | `router.refresh()` (keeps client state); disabled while refreshing |
| **Sources** | Always | → `/{org}/sources` |
| **Hunt now** | `canSpend` | SA `huntNowAction` (rate-limited `first_run_stage`) → `followActiveIcp(runNow)` → success message "Hunting. New companies arrive on the engine's next run…" / error "There is no search to run yet. Define a customer profile first." (or rate-limit text). Revalidates dashboard. "Starting…" while pending |
| **Analyze a URL** | `canSpend` | → `/{org}/analyze` |

### 6.2 Alert chips
| Chip | Shown when | Action |
|---|---|---|
| "N new triggers in the last 24h" | > 0 | Static |
| "N opportunities awaiting your review →" | > 0 | → `/{org}/opportunities` |
| "Analyze a company URL →" | Always | → `/{org}/analyze` |

### 6.3 Personalised sections
Section order and the lead sentence follow the person's role and **goals. The person's own (`profiles.goals`, `0044`) when set, the workspace's otherwise** (`getOnboardingState`).

**QuestionCard** (§1.1.10, surface `dashboard`), when the LearningNewsCard is not showing.

**LearningNewsCard** "Huntloop noticed how you work", when learned preferences were created since the person last pressed **Got it** (`preference_state.reviewed_at`), or proposals are waiting: lists up to three, **Review or undo** → `/{org}/settings/you`, **Got it** → SA `acknowledgeLearningAction` (hides it until something new is learned; proposals keep it visible).

**PersonalStartCard** "Your workspace is ready", only for a personal workspace (`workspace_kind = 'personal'`) with no active ICP, above the sections: **Research a company** → `/{org}/analyze` · **Import a list** → `/{org}/imports` · **Find customers for me** → `/welcome/company?org={org}` (the company steps of §4.2–§4.7 on the existing workspace; saving the company step renames it and sets `workspace_kind = 'company'`).

| Section | Elements → Destination |
|---|---|
| **counts** (Priority) | StatCards Hot / Warm / Watch / Ignore, each ending **Open the list →** → `/{org}/opportunities?priority=hot\|warm\|watch\|ignore` (pre-filters the table, §7.1) |
| **whyNow** | Per untriaged opportunity: **company name** → `/{org}/opportunities/{id}`; PriorityBadge & ScorePill (hover panels); **Evidence (n)** disclosure → EvidenceList (source links) or "Nothing is attributed…". **Empty:** "Nothing is waiting for a verdict" + first-action button (below) |
| **loop** (Loop this week / Outcomes) | Whole card is the link; its last line names where it goes ("Open opportunities →", "Open inbox →", …): Discovered → `/opportunities` · Researched → `/companies` · Contacted → `/outreach` · Replied → `/inbox` · Meetings → `/pipeline` · Won → `/pipeline` · Companies known → `/companies` |
| **capacity** | QuotaBars (mailbox sending capacity), only when mailboxes exist; static |
| **signals** | "Signals by type", "Source performance" breakdowns. Static; empty copy when none |

**First action** (whyNow empty state), first matching rule wins: goal reach_out → **Connect a mailbox** (`/{org}/settings`, see M-04) · goal qualify → **Import your accounts** (`/{org}/imports`) · goal learn or role RevOps → **Tune your scoring rules** (`/{org}/settings/scoring`) · role agency → **Set up another client** (`/welcome?new=1`, see M-02) · otherwise → **Add a source to watch** (`/{org}/sources`).

### 6.4 Nudges (one at most, below sections)
- **LearningNudge** (wins when present; `lib/data/nudges.ts`): kinds `rejection-streak` ("You've overruled N of our verdicts" → **Review what we got wrong**), `first-reply` ("Something worked" → **See what worked**), `tighten-icp` ("You've taken on N companies" → **Tighten my profile**), all → `/{org}/learn`. ✕ **Dismiss** → hidden, `localStorage["huntloop.nudge.{org}.{kind}"]=dismissed`.
- **IcpQualityCard** ("Your customer profile is N% complete" + suggestions): **Sharpen my profile** → `/{org}/settings/icp`; ✕ dismiss → `localStorage["huntloop.icp-nudge.{org}.{score}"]` (re-appears if the score changes).

### 6.5 "Needs you" rail (only when items exist; first on narrow screens, right column ≥1440px)

The top 5 items of the ranked queue (§6.6), in this person's **default ownership filter** (role `defaultFilter = "assigned"` → Mine; every other role → Everyone). Header "Needs you · N" + **Open the queue →** / **See all N →** → `/{org}/needs-you`. Each item is a `NeedsYouList` card (`needs-you/NeedsYouList.tsx`):

| Element | Action |
|---|---|
| Badge (Positive reply / Reply / Wrong person / Approve / Due today / Overdue / Gone quiet / Hot / No next step / Learning / Discovery paused / Sources / Freshness) + priority | Static |
| Title (company, or thread subject / workspace subject) | Static |
| "Why" sentence written by the ranker from the facts (ages, channel, classification, next-step text) | Static |
| **Why now** · **Reach** lines, only on items about reaching someone (Follow-ups and New opportunities groups with an opportunity) | Why now = the opportunity's `why_now`, one line (full text on hover). Reach = a decision maker at the company, else anyone named there (`lib/needs-you/context.ts pickBuyer`); none → **No contact yet. Find one** → `/{org}/opportunities/{id}#decision-makers`. Read after ranking, one bounded query for up to 150 items; a failed read renders the item without the lines |
| Primary button (Reply / Log your reply / Find the right person / Review draft / Open / Follow up / Set next step / Review / Triage / Open sources) | Link → the item's `href` (email reply → `/{org}/inbox#thread-{id}`; draft → `/{org}/inbox#thread-{id}` or `#draft-{id}`; opportunity items → `/{org}/opportunities/{id}`; learning → `/learn`; sources → `/sources`; discovery paused / stale → `/opportunities`) |
| **Log touch** (`canWrite`, items with the Why now/Reach lines) | Inline form: Channel (LinkedIn / Email / Phone / Other) · What happened (I reached out / They replied) · Note (optional) → **Log it** → SA `logActivityAction` (§7.1.2, kind `call` for phone, `message` otherwise). Same forward-only stage moves and reply outcome as the opportunity page; revalidates Needs you, the dashboard and the outreach log, so a resolved item leaves the queue. Message "{company}: Logged. Moved to contacted." · **Cancel** |
| **Draft** (`canWrite`, same items) | → `/{org}/opportunities/{id}?ask=write#ask`: the opportunity's AgentPanel with "What should I write?" in the box, **not sent** (no spend on navigation) |
| ⏰ **Snooze** menu: Later today (+4h) / Tomorrow morning (09:00 local) / Next week (Monday 09:00) | SA `snoozeAttentionAction` (`needs-you/actions.ts`) → upserts `attention_snoozes` (per user, max 30 days) → item hidden; message "Snoozed. It comes back on its own." Demo → "no database connected". Viewers may snooze (personal preference; not via `mutate`) |

### 6.6 Needs you `/{org}/needs-you[?filter=mine|unassigned|everyone]`
**Reached from:** Engage rail "Needs you", dashboard rail header link, jump-to.

Ranked by `lib/needs-you/rank.ts` (pure, unit-tested): base weight per kind × priority weight (hot 1.3 … ignore 0.6) × stage weight (meeting 1.25, proposal 1.3), plus age; ties by title. One item per opportunity (its strongest) **except drafts**, which are never folded. Candidates gathered by `lib/data/needs-you.ts` (bounded queries):

| Kind | Produced when |
|---|---|
| Reply (email) | Open thread whose last message is inbound; classifications `out_of_office`/`bounce`/`unsubscribe` never surface; `positive` ranks highest; `wrong_person` → "Find the right person" |
| Reply (other channel) | Latest logged touch is inbound on LinkedIn/phone/chat/other and no future next step |
| Approve | Outbound message, unsent, unapproved, not deleted (threaded or not) |
| Next step due | `opportunities.next_step_due_at` ≤ end of today |
| Gone quiet | Latest touch outbound, stage in assigned/contacted/replied/meeting/proposal, **no active enrollment**, no future next step, ≥ N business days (workspace setting, default 4) |
| Hot, untouched | HOT, stage before contact, no touch, no enrollment, trigger < 30 days or found < 14 days |
| No next step | Stage meeting/proposal and no next step |
| Meeting | A logged meeting, or one booked at least three days ago (or past the date given for it), with no answer yet to "was it worth it?". Not after 30 days. Opens `#meeting-review` on the opportunity → SA `reviewMeetingAction` |
| Learning | Pending `learning_findings` |
| Discovery paused | `backlog_state_for_org` saturated (open opportunities ≥ backlog cap) |
| Sources failing / Old scores | As before (`last_error` set; `last_scored_at` > 90 days) |

| Element | Action |
|---|---|
| **Reached out today** strip (above the groups) | Outbound touches this person made today (UTC day) and this week (Monday-first UTC), from `activities` with `actor_id` = viewer. The same count Performance → Your pace uses (`getReachOutProgress`). With a weekly goal (Performance → Set goals, `settings.goals.touchesPerWeek`): "{n} of {ceil(weekly/5)}" + meter, "Today's goal met" when reached, "{n} of {weekly} this week". No goal: counts only; owner/admin also see **Set a goal** → `/{org}/performance#goals`. Demo: 0, no goal |
| Filter links **Mine / Unassigned / Everyone** | `?filter=` (link, shareable); default from role. Workspace items always shown |
| Keyboard triage (ML-24; this page only, not the rail). Hint "Keyboard: Tab to the list, then j and k move between items, Enter opens one, s snoozes it." when more than one item | Roving tabindex: one card is in the tab order (the first, or the last focused). With a card focused (not its buttons or forms, so typing is safe; WCAG 2.1.4 "active only on focus"): **j**/**↓** next, **k**/**↑** previous, **Home**/**End**, **Enter** follows the card's action link (`[data-primary] a[href]`), **s** opens its Snooze menu. Cards carry `aria-keyshortcuts` |
| Groups: Conversations · Follow-ups · New opportunities · Workspace health (count each) | Item cards as §6.5 |
| Empty | "Nothing needs you right now" (Mine: suggests switching to Everyone) |
| "{n} items are snoozed…" + **Bring them back now** | SA `clearSnoozesAction` → deletes this person's snoozes |
| Demo | `DemoFigures`; items from fixtures, ranked at the fixtures' own "now" |

---|---|
| "N conversations are waiting on a reply" | `/{org}/inbox` |
| "N messages need approval" | `/{org}/inbox` |
| "N sources are failing" | `/{org}/sources` |
| "N opportunities were last scored over 90 days ago" | `/{org}/opportunities` |

No dismiss control is wired (`onDismiss` not passed).

---

## 7. Hunt

### 7.1 Opportunities

#### 7.1.1 List `/{org}/opportunities[?priority=hot|warm|watch|ignore][&company=Name][&product={id}|none]`
**Reached from:** Hunt rail, dashboard priority cards (pre-filtered), "awaiting your review" chip, "Discovered" loop card, Companies "{n} open" link (`?company=`), detail page "← All opportunities", action rail (stale scores), jump-to.

Server: `listOpportunities` (capped at `LIST_LIMIT`; notice "Showing the N highest-priority opportunities…" when hit; each row carries its profile and, through `icps.product_id`, its product. A removed product counts as none; `withAlsoFits` cross-references rows of the same company) + `listCampaignTargets`; `canWrite` from viewer.

| Element | Action → Result |
|---|---|
| **Analyze a URL** (header, `canWrite`) | → `/{org}/analyze` |
| **Product** select ("All products (n)" · each product (n) · "No product (n)"), only when the rows carry ≥ 2 products, or 1 product plus unbound rows | Client filter; URL `?product=` via `history.replaceState`; an id no row carries is ignored. Priority chip counts follow it. Each company cell then also reads "For {product}" |
| Search / selection bar | Sticky (`PageToolbar`); with rows ticked it shows "{n} selected" with **Add to campaign** and **Clear** |
| Filters row (product select, priority chips, Stale). Below md behind one **Filters (n)** button (`FilterFold`), n = filters set | Opens the row in place |
| Priority chips All / Hot / Warm / Watch / Ignore (with counts) | Client filter; URL `?priority=` updated via `history.replaceState` (no navigation) |
| FilterBar scope (Company / Domain / Industry) + search | Client filter. `?company=` pre-fills search |
| Refresh (FilterBar right) | `router.refresh()` |
| Row checkbox / select-all | Selection → FilterBar shows "{n} selected" + actions |
| **Stale (n)** toggle (after the priority chips; only when n > 0) | Client filter to opportunities found ≥ 60 days ago, never past `assigned`, with no trigger in 90 days (`lib/opportunities/stale.ts isStale`, tested). Clears the selection; shows an explainer line. Combines with product/priority/search |
| **Archive** (selection action, `canWrite`; ConfirmButton "Archive {n}?") | SA `archiveOpportunitiesAction` (`opportunities/actions.ts`, ≤ 200): status → `archived` and next step cleared **only for rows still before contact** (discovered/researching/qualified/assigned); others are left and counted in the message ("Archived {n} opportunities. {m} already contacted or closed were left as they were."). No reason, no outcome, nothing taught to learning; the ledger records each stage change; sequences stop on their next run; the backlog cap counts fewer open rows, so paused discovery resumes. Errors in the shared FormMessage |
| **Add to campaign** (selection action, `canWrite`) | Toggles inline **EnrollPanel**. If no campaigns: aria-disabled with tooltip "There are no campaigns to add these to yet. Create one under Outreach." |
| **Clear** (selection action) | Clears selection |
| Sortable headers Company / Priority / Score / Why now | Toggle desc⇄asc |
| **Company** cell (name + domain) | → `/{org}/opportunities/{id}` |
| **Also fits** chips under the company (one per other opportunity on the list for the same company: product name, else profile name, + priority) | → that sibling's `/{org}/opportunities/{id}` |
| PriorityBadge / ScorePill | Hover/focus panels with reason, dimensions, confidence |

**EnrollPanel** (inline, not modal):
Campaign `<select>` (non-sendable campaigns disabled ". No email step yet") → autonomy/status explainer → **Add {n} to campaign** (SA `enrollOpportunitiesAction`, max per call enforced, skips already-enrolled; revalidates `/opportunities` and `/outreach`) · **Cancel**.
Branches: none selected / no campaign → tooltip reasons; errors ("That campaign no longer exists.", "…has no email step yet…", batch too large) shown in panel; success → panel closes and selection clears.

On success the panel closes and the "{n} enrolled" confirmation shows under the filters (M-07 fixed).

**Empty states:** filtered (search, priority, product or Stale) → "No opportunities match this filter" + **Clear filters** (resets all four); none at all → "No opportunities discovered yet" + **Analyze a company URL** (→ `/analyze`) + **Review sources** (→ `/sources`).

#### 7.1.2 Detail `/{org}/opportunities/{id}`
**Reached from:** list row, list "Also fits" chips, dashboard why-now card, pipeline card, onboarding review "See the working", Analyze "Open it", Needs you (**Draft** → `?ask=write#ask`; "No contact yet" → `#decision-makers`), outreach log rows. Unknown id → `notFound()`. Anchors: `#decision-makers` (Decision makers card), `#evidence` (Evidence card), `#ask` (AgentPanel).

| Element | Action → Result |
|---|---|
| ← All opportunities | → `/{org}/opportunities` |
| **Stated need** badge (also on list rows) | `origin = 'exchange'`: created from an accepted introduction (§11B.4). Not interactive |
| Company domain link | External `https://{domain}` (new tab) |
| PriorityBadge / ScorePill / status badge | Hover explanations |
| **How the score moved** (ML-35) | Two or more scorings in `opportunity_scores`: newest eight, newest first. Score, change against the previous (+/−, none when equal), "Scored {age}", and the dimensions that changed ("Trigger strength unknown → 80"; unmeasured reads unknown, never 0). The oldest reads "First scored". `scoreHistory` in `lib/data/opportunity-map.ts`. Demo fixtures have one score, so no card |
| **Assign / Owned by {name}** (`canWrite`) | Toggles Assign panel: Owner `<select>` (Unassigned + members; "You") → on change SA `assignOpportunityAction` (`team/actions.ts`; emails the new owner, unless it is you, when email is configured) → message, panel closes |
| **Add to campaign** (`canWrite`) | Toggles Enrol panel: campaign select + **Add** (SA `enrollOpportunitiesAction(org, id, [id])`) + **Cancel**. No campaigns → tooltip explainer. **Off when the company was met through the Exchange**, on this opportunity or another of its opportunities (0066), with a tooltip. A list selection holding one is refused, naming the company; running sequences at it stop when the introduction is accepted |
| **Disagree** (`canWrite`) | Toggles panel: Priority select (Hot/Warm/Watch/Ignore) + "Why (optional)" + **Record my correction** (disabled until band changes; SA `overridePriorityAction`. Updates priority and stores the correction for learning; with a reason it is also the person's `score_override` signal (K3. Raw material for a *proposed* targeting preference); "already {band}" no-op message) + **Cancel** |
| **Not a fit** (`canWrite`, not won/lost/archived) | Toggles panel: **Why** select (Not our customer profile / No need / No budget / Already uses a competitor / Needs something we do not offer / Wrong time / Something else) + detail ("What do they need?" for missing capability) + **Mark not a fit** (danger) / **Cancel** → SA `disqualifyAction` (`activity-actions.ts`): `outcomes` kind `disqualified` with reason + recorded_by; band → Ignore via `record_override`; status → `archived`; next step cleared. Active sequences stop on their next run ("closed as not a fit") |
| **Push to HubSpot** (`canWrite` and HubSpot connected) | SA `requestCrmPushAction` → queues a push job ("Queuing…"); error "HubSpot isn't connected. An admin can connect it under Settings → Integrations." |
| Read-only viewers | See a badge "Owned by X / Unassigned" instead of all controls |
| LearningNudge (rejection-streak only) | Same as dashboard §6.4 (shared dismissal key) |
| **Research this** ("What would raise confidence" card, `canSpend`) | SA `askResearchAction` → research requested on the engine's next run. Hidden, and refused by the SA and the database, when the company was met through the Exchange (0066) |
| Evidence list items | Source links (external) |
| Decision makers: email chip | `mailto:` (only verified addresses shown); LinkedIn icon → external profile |
| Decision makers: **Named in {source}** | When a live fact or inference about the opportunity or its company gives the person's full name: the claim with its Fact/Inference badge, its age and a link to its source (an inference with no link points to `#evidence`). "Named in the source of" when only the quoted excerpt names them. Full names only: no surname-only match, no nickname, and neither of two people with the same full name. Unknown and contradicted claims are never cited. The line under it is the profile match (`contact_fit_scores.reason`). Nothing names them → the match alone. Rule: `evidenceNaming` in `packages/db/src/person-evidence.ts`, also used by `rank_contacts` for `opportunities.why_this_person`; it changes the reason, never the score |
| Decision makers: **Buying group** (ML-36; the opportunity's profile has personas) | "Buying group: {n} of {m} with a verified address", then each persona: verified address / unverified address / found, no usable address (with the people matched, `people.persona_id` from rank_contacts) / nobody found yet. A suppressed address does not count. `personaCoverage` in `lib/data/opportunity-map.ts` |
| Decision makers: address not sent to (ML-15) | When no usable address exists: the address struck through, "· not sent to", and the reason below. Bounced, asked not to be emailed, on the do-not-contact list (address or domain, from `suppressions`), undeliverable, risky (catch-all or known complainer; the verifier's own word is not stored), or "Address withheld" for a provider placeholder. A suppressed address is never shown as a `mailto:` whatever its status. Rule: `unsendableReason` in `packages/db/src/contact.ts` |
| Decision makers empty | "Buyer identification incomplete" |
| **AgentPanel "Ask about {company}"** | See below |

Assign / Enrol / Disagree / Not a fit are one exclusive panel state (opening one closes the others). All outcomes surface in one shared `FormMessage`.

**What next bar** (`NextStepBar.tsx`, directly under the header; replaces the old static "Recommended" strip):
| Element | Shown when | Action |
|---|---|---|
| Label "Next step" or "Recommended" + sentence + **Based on:** inputs | Always | Sentence from `lib/needs-you/next-action.ts`: own next step (or "Overdue: …") → inbound reply (positive / wrong person / plain) → meeting/proposal without a next step → active sequence → outbound touch quiet (≥ N business days) or waiting → the legacy four-case verdict rule. Tone: info / warning / success / neutral |
| **Set next step** | `canWrite`, none set | Inline form: Next step (≤280) + Due (date, default +2 days, stored as 09:00 local) → **Save** (SA `setNextStepAction`: "Next step saved. It shows in Needs you when it is due.") / **Cancel** |
| **Done** / **Edit** / **Clear** | `canWrite`, step set | Done → SA `clearNextStepAction(done=true)` (also logs a note "Done: …"); Clear → same with done=false; Edit → inline form |
| "Trigger {age}" | Trigger on file | Static freshness |

**Activity card** (`ActivityPanel.tsx`; first in the main column once the stage is past qualified, otherwise after Outreach angle). Timeline from `lib/data/activity.ts getTimeline` (50 newest; 0037 ledger): icon per kind/channel, summary, actor (You / name / "They" / Huntloop), freshness, detail (email subject linking to `/inbox#thread-{id}`; loss reason and competitor; override reason; "Reconstructed from a recorded outcome"), body for manual rows; system rows rendered quieter. Footer notes: "Showing the 50 most recent", "Stage changes are recorded from {date}…".
| Element | Action |
|---|---|
| **Log activity** (`canWrite`) | Inline form: What (Message / Call / Meeting / Connection request / Note) · Channel (LinkedIn / Email outside Huntloop / Chat / Other, messages) · Who started it (We reached out / They replied or reached out, messages & calls) · With (optional person at the company) · When (datetime, ≤ now, ≤ 2 years back) · Summary (optional, auto-written) · Notes · Then (optional next step + due) → **Log it** → SA `logActivityAction`: inserts a manual `activities` row; **moves stage forward only**. Meeting → `meeting` (+ outcome meeting once), inbound → `replied` (+ outcome reply once; stops sequences), outbound → `contacted`; sets the next step if given. Message "Logged. Moved to {stage}. Next step set." |
| **Remove** (own manual rows) | SA `deleteActivityAction` → soft delete |

**AgentPanel** (per-user conversation, persisted):
- `?ask=write` (from Needs you **Draft**) puts "What should I write?" in the textarea on arrival, not sent.
- Suggested prompt chips (What should I write? · What should I not claim? · What do we actually know? · Prepare me for a meeting · Give me a different angle · Is this still a good opportunity?) → **fill the textarea only** (do not send).
- Textarea + **Send** (icon) → SA `askAgentAction` → appends user + Huntloop turns; "Not established" box lists unresolved items; each answer has **Based on (n)** disclosure listing cited claims. Read-only role → Send aria-disabled "Your role is read-only…". Errors → FormMessage, draft kept.
- Endpoint: answer rendered and saved to the conversation (reloads show history).

### 7.1b Matches `/{org}/matches`
**Reached from:** Discover rail. At most ten uncontacted opportunities of the current project (`getMatches`, ranked by `lib/matches/rank.ts`), each with Fit, Now, Person, Your plans, Your meetings (only those that apply) and What they get. **See the evidence** → the opportunity. **Not a match** (`canWrite`, two clicks) → SA `disqualifyAction` with `not_a_fit`. **Complete / Edit the brief** → Business knowledge. Empty: **Check your searches**, or **Connect your website** while the brief lacks its required parts. **More companies that fit** (`WaitingList`, loader `getWaiting`, rule `@huntloop/db/fit`): companies with no opportunity for this profile, sorted with no AI, first 100 shown. Select → **Add {n}** (SA `addCompaniesAction`: Watch opportunities, plan limit checked, optional campaign) or **Have AI read {n}** (SA `readCompaniesAction`, at most 25, cost shown first). **Download all** → GET `/{org}/matches/export` (CSV, company facts only, `canWrite`, recorded as `data.exported`). Links to Exchange introductions only when `HUNTLOOP_EXCHANGE=on`. Design: `docs/product/project-brief-and-matching.md`.

### 7.2 Companies `/{org}/companies`
**Reached from:** Hunt rail, dashboard "Researched"/"Companies known", jump-to. Demo → DemoFigures banner.

| Element | Action → Result |
|---|---|
| **Add a company** (`canWrite`) | Toggles inline CompanyForm (new) |
| FilterBar scope Name / Domain / Industry + search | Client filter |
| "{n} open" (Opportunities column) | → `/{org}/opportunities?company={name}` |
| Top PriorityBadge | Hover reason |
| ✏ Edit {name} (`canWrite`) | Toggles CompanyForm for that row |

**CompanyForm:** Name\*, Domain\* (URL reduced to host), Website, Industry, Country, Region, People (blank = unknown), Business model, What they do → **Add company / Save changes** (SA `saveCompanyAction`; duplicate-domain and field errors inline; revalidates) · **Cancel** · **Remove {name}** ConfirmButton ("Remove it", soft delete via `deleteCompanyAction`).
Success closes the form and the message shows above the list (M-07 fixed); the row appears/updates. Hand-added companies with no research are researched and scored by the engine (≤5 per tick, once a day, migration 0036).
**Empty:** "No companies yet" / "No company matches that" (no action button). Rows are not clickable (no company detail page exists).

### 7.2.1 Company detail `/{org}/companies/{id}`
**Reached from:** company names on Companies (§7.2). One company across every profile it fits: **Opportunities** (each a company × profile pair → opportunity detail) and **Not qualified yet**; **History**. One timeline across all its opportunities; the opportunity brief sections computed for the company; **People on file** (LinkedIn links); **Funding and leadership**.

### 7.3 Analyze a URL `/{org}/analyze[?url=][&run=1]`
**QuestionCard** under the heading (§1.1.10, surface `analyze`). **`?url=`** prefills the input; **`&run=1`** (from the first-job screen, §4.1b) starts the analysis once on load and then `router.replace`s the address without `run`, so a refresh does not spend a second run.

**Reached from:** first-job screen (Research), Hunt rail, dashboard header + chip, opportunities header/empty state, jump-to. **Viewer without spend rights → `PermissionDenied` (required role: member)**.

```mermaid
flowchart LR
  I["URL input"] -->|"Analyze"| RUN["Researching… skeleton"]
  RUN -->|"ok"| RES["Verdict card"]
  RUN -->|"error / rate limit"| I
  RES -->|"Check timing"| WN["Why now result"]
  RES -->|"Save as an opportunity"| SAV["Saved, shows Open it"]
  SAV -->|"Open it"| DET["/{org}/opportunities/{id}"]
  RES -->|"Analyze another"| I
```

| Element | Shown when | Action |
|---|---|---|
| Company website input + **Analyze** | Always | SA `analyzeUrlAction` → qualification vs org ICP ("Researching…") |
| RateLimited / ErrorState "That didn't work" | On failure | Informational |
| Verdict card: domain, PriorityBadge, ScorePill, summary, Recommendation | Done | Hover panels |
| **Check timing** | Priority ≠ ignore, not yet checked | SA `whyNowAction` → urgency badge (This week/month/quarter) or "No reason today", reason, "Rests on" claims; error inline |
| Evidence list | Done | Source links external |
| "No model is connected" warning | Worked example | Save hidden (no seal) |
| **Analyze another** | Done | Reset to empty input |
| **Save as an opportunity** | Priority ≠ ignore **and** live seal | SA `saveQualificationAction` (upserts company + opportunity, inserts score & evidence) → message |
| **Open it** | After successful save | → `/{org}/opportunities/{id}` |

### 7.4 Imports `/{org}/imports`
**Reached from:** Hunt rail, onboarding building/review "Import my own list/accounts", dashboard first action (qualify goal), jump-to.

| Element | Action |
|---|---|
| CSV textarea (read-only role: disabled + Note "Your role is read-only…") | Live client preview as you type |
| Hidden file input + **Choose a file** | Reads `.csv` into textarea |
| **Clear** (when text present) | Empties textarea |
| Preview card | Rows read / usable / skipped, warnings (no domain, column-count mismatch, >1,000 truncated), "Columns recognised" badges, "Not recognised, and not imported", first 8 rows table (scroll region) |
| **Import {n} companies** | SA `importCsvAction` → "What happened" card (Companies added / Already on your list / People added / Email addresses / Skipped) + message. `usable = 0` → aria-disabled with reason |

Server-side refusals: no rows, no company column, company without domain column. Existing companies are not overwritten. An email cell that is not one valid address is not stored as an address (the person is still imported, and counted under People but not Email addresses): it would become a recipient later, and a quoted cell can carry a line break into a mail header. **Endpoint:** companies on `/companies`; the engine researches/scores them on following ticks.

---

### 7.5 Contacts
**People `/{org}/contacts[?q=][&dm=1]`** (screen 58): everyone found at the companies you're working, with whether Huntloop can reach them. Search and the decision-maker filter are a plain GET form, so a filtered list is a shareable link. A name → the person's page; the company → the company.

**Person `/{org}/contacts/{id}`** (UX-102): read-only. How to reach them (each address, whether it was checked, whether outreach will use it), the **Lists** card and their details. Not a UUID or not this workspace's → 404.

| Element (Lists card) | Action |
|---|---|
| A list's name | → `/{org}/contacts/lists/{id}` |
| **Take off** (`canWrite`) | SA `removeFromListAction` |
| Add to list (select) → **Add** (`canWrite`) | SA `addToListAction`; already on it counts as done |

**Saved lists `/{org}/contacts/lists`** (screen 59): hand-picked lists of people (0086, `lib/data/lists.ts`), shared with the workspace, then the saved filters from Opportunities and Companies (each opens its page).

| Element | Action |
|---|---|
| New list → **Create list** (`canWrite`) | SA `createListAction` → the new list's page. Same name (ignoring case) → "A list with that name already exists." |
| A list's name | → `/{org}/contacts/lists/{id}` |

**List `/{org}/contacts/lists/{id}`**: everyone on it, newest first (up to 500). **Take off** per person (`canWrite`). **Delete list** (ConfirmButton; owner or admin, RLS `lists_owner_update`) → back to Saved lists; the people are untouched. Empty: "Nobody on this list yet", linking to People.

## 8. Engage

### 8.1 Outreach `/{org}/outreach[?mailbox_connected=|?mailbox_error=]`
**Reached from:** Engage rail, dashboard "Contacted", mailbox OAuth return, opportunity tooltips ("Create one under Outreach"). Demo → DemoFigures.

Tabs under the header: **Campaigns and mailboxes** (this page) · **Outreach log** → `/{org}/outreach/log` (§8.1b). Both keep their sidebar rows.

**Summary figures** (static): Campaigns · Active · Sending without approval (active & autonomy ≥ 3). Shared `FormMessage` shows every outcome on the page, seeded by the OAuth query-string notice ("{email} is connected and can send." / error text).

#### Campaigns
| Element | Action |
|---|---|
| **New campaign** (`canWrite`) | Inline CampaignForm (name only; created as draft, autonomy 0) → **Create campaign** (SA `saveCampaignAction`) / **Cancel** |
| Empty | "No campaigns yet" explainer |
| Campaign card **Edit** | Swaps card for CampaignForm: Name\*, **Autonomy** 0 Draft only … 5 Autonomous (hint explains each), **Status** draft/active/paused/archived → **Save campaign** / **Cancel** / **Archive {name}** ConfirmButton ("Archive it" → `deleteCampaignAction`: "Campaign archived and removed from the list.") |
| Card badges | status, autonomy, "Nobody enrolled"/"{n} enrolled", not links |
| **Add a sequence** name + **Add** | SA `createSequenceAction` (aria-disabled until named) |
| Sequence **Add step** | Opens new StepEditor |
| Step row **Edit** | Opens StepEditor for that step |
| Step results (email steps that were sent, ML-16) | Static line: "{n} sent · {n} replied · {n} positive · {n} meeting(s)[ · {n} opted out]" then "reply rate {p}% (95%: {lo}–{hi}%)" from ten sends, else "too few sends for a rate". A reply, opt-out or meeting is credited to the last step sent before it; out-of-office and bounces are not replies (`lib/outreach/step-results.ts`) |

**StepEditor:** Step type Email/Wait/Condition · Position (read-only) · Delay (hours) · **Who writes it** (email only): AI a message for each company, or the person one message for everyone with `{{first_name}}`, `{{company}}`, `{{title}}`, `{{industry}}`, `{{region}}`, `{{country}}` and fallbacks (`{{industry|your market}}`), plus up to ten versions by industry; an unknown variable is refused on save · Subject + Body → **Save step** (SA `saveStepAction`) · **Remove this step** ConfirmButton · **Cancel**.

Enrolment happens from Opportunities (§7.1), not here. There is no enrolled-contacts list, draft queue, or send button on this page. Drafts appear in the **Inbox** for approval (§8.2).

#### Mailboxes
| Element | Shown when | Action |
|---|---|---|
| **Connect Gmail** / **Connect Outlook** | `canWrite`, live DB, provider credentials, encryption key | Link → `GET /api/mailboxes/{provider}/start?org=` (see flow below) |
| **Connect a mailbox** (aria-disabled + reason) | Any prerequisite missing | Tooltip: no DB / no OAuth credentials / `MAILBOX_ENCRYPTION_KEY` unset |
| Mailbox rows | Connected mailboxes | Email, provider, status, warm-up stage, "Sent today" quota bar, **no disconnect control** |
| Mailbox health (ML-11) | Under each mailbox | Last 30 days: sent, bounced %, opted out %, negative replies %, reported spam % only when a complaint was ever recorded; badge **Within limits** / **Bounces at 2% or more** / **Over the 0.3% spam line** / **Too few sends to judge** (under 10 sends: counts only). "Nothing sent in the last 30 days." when idle. Rules: `lib/outreach/mailbox-health.ts`; sending itself pauses above 5% bounces in 14 days (`bounceHealth`) |

```mermaid
sequenceDiagram
  participant U as User
  participant S as /api/mailboxes/{p}/start
  participant P as Google / Microsoft consent
  participant C as /api/mailboxes/{p}/callback
  U->>S: Connect Gmail/Outlook
  S-->>U: refuse → /{org}/outreach?mailbox_error=… (not member → '/', demo, read-only, provider not configured, no encryption key)
  S->>U: set 10-min httpOnly flow cookie (nonce, org, provider) → 302 consent
  U->>P: grant or decline
  P->>C: code + state
  C-->>U: refuse → ?mailbox_error=… (no/expired cookie, provider mismatch, bad state, declined, no code, lost membership, token exchange/encrypt/save failure)
  C->>U: upsert mailbox (unique org+email) → /{org}/outreach?mailbox_connected={email}
```

### 8.1b Outreach log `/{org}/outreach/log[?days=7|30|90][&channel=email|linkedin|phone|chat|other][&person=me|{userId}][&outcome=replied|waiting|no-response]`
**Reached from:** Engage rail "Outreach log", the Outreach tabs, jump-to. A view over the activity ledger (`lib/data/outreach-log.ts`), not a separate store. Demo → DemoFigures and the empty state (fixtures have no touches).

Rows: outbound touches with an opportunity (`email_sent`, `message`, `call`, `connection_request`) in the window, newest first, at most 500 ("Showing the newest 500…" when hit). **Outcome** per touch (`lib/outreach-log/outcome.ts`, pure, tested): **Replied** = any inbound touch on that opportunity after it, any channel · **No response** = none, and the workspace's quiet period (Settings → follow-up, default 4 business days) has passed · **Waiting** = otherwise. Outcomes are derived, never typed in.

| Element | Action |
|---|---|
| Header link **Campaigns and mailboxes →** | → `/{org}/outreach` |
| Summary "{n} reach-outs in the last {days} days · {r} replied ({%}) · {w} waiting · {q} no response" | Static; counts before the outcome filter |
| Filters Period / Channel / Person (Everyone, Me, each member) / Outcome | `router.replace` to the URL (shareable; Back leaves the page). Unknown values fall back to defaults (`parseLogFilters`) |
| Account cell (company + contact when the touch names one) | → `/{org}/opportunities/{id}` |
| What cell (activity summary) | Emails: → `/{org}/inbox#thread-{id}`; others static |
| By | You / member name / "Huntloop" (no actor: sent by a sequence) |
| **Got a reply** (`canWrite`, outcome not Replied) | SA `logActivityAction` inbound on the touch's channel (phone → call). Stage → replied, reply outcome, sequences stop; the log revalidates and the row reads Replied. Message "{company}: Logged. Moved to replied." |
| Empty | "No reach-outs in this period" / "No reach-outs match these filters" + **Open Needs you** → `/{org}/needs-you` |

### 8.2 Inbox `/{org}/inbox`
**Reached from:** Engage rail, dashboard "Replied" card, action-rail "waiting on a reply" / "need approval". Demo → DemoFigures.

| Element | Action |
|---|---|
| Summary figures | Conversations · Waiting on you · With a delivery failure (static) |
| Delivery-failure banner | Informational |
| Thread **Status** select open/snoozed/closed (`canWrite`) | SA `setThreadStatusAction` → "Moved to {status}." |
| **Reply** (`canWrite`) | Toggles ReplyBox; aria-disabled "Nothing has arrived in this conversation yet…" when no inbound message |
| ReplyBox textarea + **Queue reply** / **Cancel** | SA `replyToThreadAction` ("Queueing…"; aria-disabled until text) → queued for the next engine run |
| Message **Approve** (outbound, unsent, unscheduled, `canWrite`) | SA `approveMessageAction` → "Approved. It is sent on the next run." → badge becomes "Queued to send" |
| Badges | Received/Sent, "Drafted by Huntloop", evidence count / "No evidence cited", latest event (delivered…complained), "Awaiting approval"/"Queued to send" |

**Approval queue** "Waiting for your approval · N" (every outbound draft, unsent and unapproved, threaded or not. `listDrafts`; first emails have no thread until sent, so before 0037 they appeared nowhere). Per `DraftCard` (anchor `#draft-{id}`): Drafted by Huntloop · evidence badge · "Edited by a person" · "Awaiting approval" · To {address} at {company → opportunity} · campaign. **Check before you approve** (warning Note, ML-4) when `Draft.checks` is not empty: `approverWarnings` (`lib/inbox/draft-checks.ts`) runs the send gate (`checkContent` from `packages/jobs/src/gate.ts`: empty subject or body, over 5,000 characters, unfilled placeholder, HTML, a link or address outside the organisation's product sites, its connected mailboxes and the recipient's domain) and the banned-phrase list on the draft as it stands; advice only, Approve stays enabled; recomputed after **Save** (the inbox revalidates).
| Element | Action |
|---|---|
| **Approve** | SA `approveMessageAction` (as before); disabled with reason when no recipient |
| **Edit** → Subject / Body → **Save changes** / **Cancel** (on a phone: a full-screen editor, `PhoneDraftEditor`, with **Save** and **Save and approve** on a bar above the keyboard; Cancel or Escape returns to the draft) | SA `editDraftAction` (Save and approve then runs `approveMessageAction`) (subject one line, "A subject is one line.", and ≤ 200 characters): keeps recipient/step/evidence; stores the AI original once (`original_subject`/`original_body_text`), `edited_by/at`; stays unapproved, "Saved. It still waits for your approval." An AI draft's edit is also measured (`editFeatures`: words, greeting, sign-off, bullets, exclamation marks, deleted phrases) into a `draft_edited` signal (K3) |
| **QuestionCard** above the queue (§1.1.10, surface `inbox`) | Only while drafts are waiting |
| **Redraft with a note** (AI drafts in a campaign) → What should change? → **Redraft** / **Cancel** | SA `redraftAction`: puts the enrollment back on the draft's step with `enrollments.redraft_note`, withdraws the draft, records a `draft_regenerated` signal → "Redrafting with your note. The new draft appears here within a few minutes." The engine's next tick writes the step again with the note as a **task-only instruction** (highest precedence, never a memory) and clears it. Without `0044`: refused with a sentence, nothing withdrawn |
| **Written with N preferences** (disclosure; shown when the draft recorded `applied_memory_ids`, `0044`) | Lists each preference the writer was given: the viewer's own ("Yours" / "Learned about you") with **Not here** (SA `dismissAppliedAction`. One contradiction + an `applied_dismissed` signal) and **Stop using it** (SA `setPreferenceStatusAction` → paused); workspace ones labelled "Workspace"; the sender's private ones counted only ("N of the sender's personal preferences. Private to them"); **Manage your preferences** → `/{org}/settings/you`. Drafts are written with the sender's preferences: the opportunity owner, or a one-person workspace's member (`loadGuidance`) |
| **Reject** → Why (optional) → **Reject draft** / **Cancel** | SA `rejectDraftAction` (an AI draft's rejection is also a `draft_rejected` signal, with the reason): soft-deletes with `rejected_by/at/reason` (timeline: "Draft rejected"); parks its enrollment, "Rejected. Its sequence is paused so nothing follows up on it." |

Threads: card anchor `#thread-{id}`; **{company} ↗** link → `/{org}/opportunities/{id}` when attached; **Who handles** select (Nobody + members; shown when > 1 member) → SA `assignThreadAction`; an unapproved draft inside a thread shows **Review in the approval queue** (→ `#draft-{id}`) instead of its own Approve. Figures now include "Waiting for approval". Replies a person queues record them as `approved_by` (attribution on the timeline).

**Empty:** "Nothing here yet. Replies to your outreach arrive here…" (only when there are no threads **and** no drafts).

### 8.3 Pipeline `/{org}/pipeline`
**Reached from:** Engage rail, dashboard Meetings/Won cards. Horizontal board scrolls within its own region. **View:** Board · Table tabs (`?view=table`). The table (`PipelineTable.tsx`) lists Company (link) · Priority · Stage · Owner · Value · Next step, sortable by company, stage, owner, value and next step; its order feeds the opportunity's previous / next.

Columns: Discovered · Researching · Qualified · Assigned · Contacted · Replied · Meeting · Proposal · Won · Closed (lost + archived). Empty column: "Nothing here".

| Element | Action |
|---|---|
| Card company name | → `/{org}/opportunities/{id}` |
| PriorityBadge | Hover reason |
| Owner badge | "Yours" / "Assigned" / "Unassigned" (static) |
| Deal value (when entered, `0040`) | Static "$25,000" beside the badges |
| **Last touch** line | "Reached out / They replied · {channel} · {n} days ago", or "None yet" (newest touch in the last 365 days; `lib/data/pipeline.ts getPipelineExtras`) |
| **Next** line (when a next step is set) | Step text + "due in {n} days" / "due today" / "overdue {n} days" (warning colour) |
| **Sequence** line (active enrollment with email steps) | "{sent}/{total} emails sent". Sent outbound messages of the enrollment against the email steps of the campaign's newest sequence |
| **Stage** select (`canWrite`), all 11 statuses | SA `setOpportunityStatusAction` → "Moved to {stage}." and card moves column after revalidation. Lost / not a fit **with a reason** also records a `disqualified` signal for the person (K3) |
| Choosing **lost** | Does not move yet: inline "Why was {company} lost?". Reason (They stopped responding / Chose a competitor / No budget / Wrong time / No real need / Needed something we do not offer / Not a fit after all / Never reached the right person / Something else) · To whom (competitor picker, when "Chose a competitor" and competitors exist) · Detail → **Mark lost** (reason saved on the `outcomes` row; timeline "Lost · {reason}") / **Skip** (moves without a reason) / **Cancel** (stays put) |

Column headers show the count and, when any card in the column has a value, the column's value total. The page subtitle adds "{$} open pipeline from {n} of {m} open deals with a value" when any open deal has one: values are typed by people, never estimated. Demo: no extras (fixtures have no touches, steps or values).

No drag-and-drop.

---

## 9. Learn

### 9.1 Performance `/{org}/performance[?period=7d|30d|90d|month|last-month][&scope=mine|everyone]`
**Reached from:** Learn rail "Performance", jump-to. Definitions and statistics live in `lib/performance/compute.ts` (pure, unit-tested); rows from `lib/data/performance.ts` (paginated, ceilings stated on screen when hit).

| Element | Action |
|---|---|
| **Me / Everyone** | `?scope=`; default **Me** for roles whose personalisation `defaultFilter` is `assigned` (SDR, AE. The same rule as Needs you's Mine), Everyone otherwise. Me = only opportunities the viewer owns, and only the touches and outcomes on them; a line says so with **See everyone**. Model spend and Your pace are unaffected. The narrative and CSV use the same scope |
| Period links (Last 7 / 30 / 90 days, This month, Last month) | `?period=` (scope kept); the previous window is the same length, immediately before |
| **Share report →** | → `/{org}/performance/report?period=&scope=` (§9.1c) |
| **Is the loop working?** (activation card, `org_activation` 0054) | Five steps with their first date and day; from ML-19 also "First opportunity {N minutes / hours / days} after the workspace was created.". The earliest opportunity row of any priority, removed ones included, read beside the view (`describeDuration` in `lib/data/activation.ts`); absent before the first one. Demo: 18 minutes |
| **What the data says** | Insight cards: a segment called better/worse only when its 95% Wilson interval does not overlap the rest (≥ 10 each side); reply-rate change only when a two-proportion test clears 1.96 (≥ 30 each side); volume change ≥ 50%; dominant loss reason (≥ 5 closed, ≥ 40% share; missing capability called out); stalled deals. Each shows its basis; segment insights link to the breakdown. Small samples → "Not enough outreach in this period to compare…" |
| **Summary** → **Summarise this period** / **Write it again** (`canSpend`) | SA `explainPerformanceAction` → recomputes the figures server-side, builds the closed fact list (`lib/performance/facts.ts`) and runs `explain_performance` (Sonnet; every sentence cites fact ids; any number not in its cited facts is rejected). Rendered with an INFERENCE badge; each sentence expands to its sources; suggestions listed separately. No key → worked example quoting the top two facts. Rate-limited, spend-guarded, not persisted |
| Funnel stat cards (Found, Qualified, First contacted, First replied, Positive replies, Meetings, Won) with change vs previous; **CSV** | CSV → `GET /{org}/performance/export?period=&table=funnel` |
| Reply rate / Meeting rate / Time to an answer cards | Cohort = companies whose first outbound touch (any channel) fell in the period; replies and meetings counted after that touch, up to now; medians in days |
| **Pipeline value** card | Open pipeline (sum of entered deal values on opportunities not won/lost/archived, "{n} of {m} open deals have a value") and Won in this period (by won-outcome date, "{n} won · {k} with a value"); empty hint points to Deal value on the opportunity. `pipelineValue` in `compute.ts`, tested |
| **Where replies come from**: tabs First channel / Source / Trigger / Priority / Owner / **Product** (only when a product exists among the cohort; product through the opportunity's profile, else "No product"); **CSV** (`table=segments`, includes the product split) | Table: contacted, replied, reply rate with 95% range, meetings, **won** (ML-22: a `won` outcome after the first outbound touch, as for meetings; a win recorded before first contact is not counted); a row expands to up to 25 company links → opportunity detail. The CSV `segments` table carries `won` too |
| **Results by score dimension** (ML-22b; shown once a contacted company has a measured dimension) | Rows: the eight dimensions; columns: the latest score's band. 67–100 / 34–66 / 0–33 / Unknown (thirds: the dimensions have no cut points of their own). Cell: the period's cohort in that band. Reply rate (from 10 companies), "{replied} of {contacted} replied · {won} won". No verdict drawn. `dimensionBand` and `dimensions` in `lib/performance/compute.ts`; scores read newest first, 20,000 at most |
| **Why deals ended** (+ CSV `table=reasons`) | Lost / Not a fit / Lost to (competitor) tallies for the period |
| **Your pace** | Outbound touches you made this week and meetings on accounts you own this month, against workspace goals with an even-pace marker. Owner/admin: **Set goals / Edit goals** → Touches per week, Meetings per month → SA `saveGoalsAction` (`settings.goals`) |
| **Stalled deals** | Meeting/proposal with no activity ≥ 14 days → opportunity links |
| **What it cost** | Model spend, provider credits (never converted to money), spend per qualified opportunity and per meeting; **Full AI spend →** `/{org}/analytics` |
| Demo | `DemoFigures`; fixtures have no outreach, so the "not enough data" state is the real one |

CSV export (`performance/export/route.ts`): member check (404 otherwise); `&scope=mine` honoured; tables funnel / segments / reasons / stalled; cells starting `= + - @` are neutralised (`lib/csv-write.ts`).

### 9.1c Share report `/{org}/performance/report[?period=][&scope=]`
**Reached from:** Performance **Share report →**. Read-only, the same figures Performance computes for that period and scope, laid out for paper (always the light theme via `data-theme="light"`, also in dark mode).

| Element | Action |
|---|---|
| **← Back to Performance** | → `/{org}/performance?period=&scope=` (hidden when printed) |
| **Print or save as PDF** | `window.print()`: the browser's dialog, where Save as PDF is a destination (hidden when printed) |
| Sections | Header (workspace, period and dates, scope, generated date, demo/partial warnings) · What the data says · Funnel (this vs previous period, rates, median time to reply) · Pipeline value · Where replies come from (first channel; product when any) · Why deals ended · Stalled deals · Competitors (accepted ones: tier, prospects using / evaluating with evidence, deals lost to them, our advantage) · What it cost |

### 9.1b AI spend `/{org}/analytics` (Operate rail)
**Reached from:** Operate rail "AI spend", Performance "Full AI spend →", jump-to. **Read-only page.**
Content: Last 30 days stat cards (Total spend, Cache hit rate, Failed, **Escalated to Opus** (only when economy routes have run: the share of economy runs re-run on Opus, warning above 5%), No outcome = stranded runs), **Spend by feature** (model spend grouped by the part of Huntloop that asked), **Data providers (estimated)** (provider credits at list-price estimates, labelled as estimates), "Spend by task" and "Spend by model" breakdowns, **Runs** DataTable (status badges Succeeded/Failed/No outcome). Empty: "No model calls yet". No links, filters or exports.

### 9.2 Intelligence `/{org}/intelligence`
**Read-only.** Figures (Facts · Inferences · Open questions · Triggers); **Evidence** (EvidenceList with source links; empty "No evidence yet. Evidence arrives from a hunt or from Analyze a URL…"); **Triggers** (with "Happened" freshness); **Decisions and overrides** (with "Overruled by a human" badge). Demo → DemoFigures. No actions.

### 9.3 What we’ve learned `/{org}/learn`
**Reached from:** Learn rail, all three dashboard LearningNudges, opportunity-detail rejection-streak nudge.

| Element | Shown when | Action |
|---|---|---|
| Engine warning | Engine not **driven** (`engineReadiness`, the same check Sources uses) | Not configured → "Nothing is running the engine… Set CRON_SECRET and schedule /api/jobs/tick"; configured but never called → "/api/jobs/tick would accept a caller, but nothing has called it…" |
| **Run an analysis** (`canWrite`) | Always for writers | SA `requestAnalysisAction(org, 90)` → queued run. Disabled while a run is requested/running or the engine is not driven; the action refuses in that state too. Caption: "Looks at the last 90 days." / "One is already running…" |
| Run section header | Per run | Date, outcomes/overrides/ratings considered, "scheduled" |
| Run states | requested / running / insufficient / failed / ready-with-no-findings | Status copy ("Queued. It starts on the next engine tick." etc.) |
| Finding card: kind badge (Sources/Scoring/Outreach/Profile/Competitors/Demand), inference badge, headline, detail, recommendation, support counts | Per finding | – |
| "Based on" citation links | Citation has href | → `/{org}/opportunities/{id}`, `/{org}/companies/{id}`, `/{org}/sources`, `/{org}/competitors/{id}` or `/{org}/demand` |
| What an analysis reads | – | Outcomes, overrides and ratings in the window; sources; accepted competitors (losses in the window, prospects using / evaluating / leaving them, whether positioning is written); accepted demand themes (statements, deals that asked, how many were lost), `0043`. Competitor and demand findings cite those records by id |
| Proposal box | Finding has a proposal | "Accepting adds this to Memory" or "Accepting creates this rule, inactive" |
| **Accept** (`canWrite`, pending finding) | – | SA `approveFindingAction` → creates inactive scoring rule **or** memory note (or just records agreement) → card shows "Approved" + link |
| **Decline** | – | SA `rejectFindingAction` → "Rejected. Nothing was applied." |
| "waiting under Settings → Scoring" link | Approved rule | → `/{org}/settings/scoring` (rule must still be activated there) |
| "Memory" link | Approved memory | → `/{org}/memory` |

**Empty:** "Nothing analysed yet". Endpoint of the learning loop: inactive rule on Scoring (§10.4) → activated by a human; or a Memory entry (§9.4).

**Experiments** (`#experiments`, 0081). Undecided findings are ordered by `findingPriority`. Accepting a finding with a proposal also creates a `learning_experiments` row (refused with a reason when `maxConcurrent` tests are already open); a rule's experiment is **pending** until the rule is activated on Scoring, a note's starts at once. The success message adds "It is tested against a held-out N% of companies…".

| Element | Shown when | Action |
|---|---|---|
| Summary: Need a decision / Collecting / Kept / Reverted | Always | – |
| "Nothing is being tested yet" | No experiments | – |
| Experiment card: name, kind, predicted metric and direction, holdout %, status badge, hypothesis | Per experiment | – |
| Results table: With the change / Held back / Everyone else. Measured, converted, rate, still maturing; the verdict sentence, difference and 95% interval, day N of at most M | Once evaluated | – |
| **Keep for everyone** (`canAdmin`, live data) | running, supported, inconclusive, harmful | SA `decideExperimentAction({decision:"keep"})` → status kept; the holdout ends |
| **Revert** (`canAdmin`, live data) | the above, and kept | SA `decideExperimentAction({decision:"revert"})` → status reverted; rule deactivated or note paused |
| Guardrail line: bounces, unsubscribes and complaints with the change against held back (0082) | Once evaluated | – |
| Origin in the card's kind line: from an analysis / a person started this test / learned from edits (0082) | Per experiment | – |
| **How changes are tested** (`canAdmin`, live data) | Always | Held back %, minimum per group, observation window, deadline, tests at once, automatic revert, guardrails, habit tests, weekly drift check → SA `saveLearningSettingsAction` ("Saved. New experiments use these terms; running ones keep theirs.") |
| **Do scores still predict replies?** (`#score-health`, 0082) | Always | Latest check's status badge, ranking quality recent and before, the sentence; read-only |

Daily, `evaluate_experiments` writes each live experiment's result, moves it to supported / inconclusive / harmful, or (with automatic revert on) reverts a harmful one and switches its rule off or pauses its note. Since 0082 it also reads the guardrail counts and treats a clear rise in bounces, unsubscribes or spam complaints as harmful; decides habit tests itself (kept, or reverted and paused for everyone who has the habit, who are told at Memory); closes a habit test nobody still has; and, for a habit it keeps, pauses the copy of anyone it clearly hurts and tells them (`experiment_habit_exception`). The drift check also reports `miscalibrated` when scores shift as a whole without replies following, and prunes old "not enough data" checks. `check_score_drift` (daily key, each workspace at most weekly) writes `score_health`; a change into drifted or inverted notifies owners and admins (`score_drift`, linking to `#score-health`). Each verdict notifies owners and admins (`experiment_verdict`, linking here). Procedure and statistics: [docs/architecture/learning-loop.md](docs/architecture/learning-loop.md).

The "tighten-icp" nudge's promise is kept on ICP settings (§10.3): **Suggested from your decisions** proposes additions drawn from the companies this workspace took on, each naming the companies behind it (M-12, fixed).

### 9.3b Experiments `/{org}/learn/experiments`
The experiments panel that sat at the foot of What we've learned, on its own page: changes being tested against what you do now, and what they showed.

### 9.4 Memory `/{org}/memory`
**Reached from:** Learn rail, Learn "Memory" link after accepting a finding.

| Element | Action |
|---|---|
| Figures You wrote / Huntloop concluded | Static |
| **Add a document** (`canWrite`) | IngestForm: toggle **From a link** / **From a file** · Address (URL) *or* File: PDF, Word (.docx), .txt/.md/.csv, ≤ 4 MB. Text files are read in the browser; PDF/DOCX are posted to `POST /api/memory/extract` (writers only; type judged by magic bytes, not the declared type; zip-bomb bounded; stores nothing), which returns their text. A scanned PDF with no text layer is refused with "Paste the text instead". A PDF is measured before it is read and refused, with a sentence saying what to do, when its compressed streams expand past 64 MB, when it is password-protected or uses LZW compression (neither can be measured), when it has more than 500 pages, or when reading it passes 20 s (the route's `maxDuration` is 30 s). What is stored from a link or a file reaches the message writer as **reference material**, what the sender's pages say, never as house style, which the writer ranks above its own rules. The text appears in an editable **What will be stored** box ("Reading {file}…" while extracting) · Label · Tags (comma) → **Store it** (SA `ingestMemoryAction`, "Reading…"; disabled until URL/text) · **Cancel** |
| **Add a memory** (`canWrite`) | MemoryForm: **Who this applies to** (organization / team / user / account / opportunity, with help text) · **Subject** (filterable picker of companies / opportunities, required for non-org scopes; for **user** the only choice is yourself. A personal memory is private to its person, admins included (`0044`), and `saveMemoryAction` refuses one written for a colleague with "A personal memory can only be about you."; `team` is offered only on a memory that already has it) · Label · **What to remember**\* → **Add memory** (SA `saveMemoryAction`) · **Cancel** |
| Memory card **Edit** (user-written only) | Swaps to MemoryForm → **Save memory** |
| **Remove this memory** ConfirmButton | SA `deleteMemoryAction` → "Memory removed. The agent will stop using it." |
| Source link on card | External, new tab |

Personal memories are not listed here at all. They live on Settings → You (§10.8), linked from the line under the figures; the scope picker offers **user** only on an existing user-scoped memory. Memories in status proposed / paused / rejected, and learned ones that have faded, are not applied to any prompt (`resolvePreferences`). "What Huntloop worked out" (derived memories): removable, **not editable**. Empty: "Nothing remembered yet". Scoped memory cards show their subject by name ("Removed or not loaded" when it is gone).

### 9.4b Memory settings `/{org}/memory/settings` (0089)
How much each AI feature may remember: the workspace's limit (admins) and each person's own choice under it. `resolveAiContext` applies both on every run; this page only stores them.

### 9.5 Ask Huntloop `/{org}/assistant[?c={conversationId}|new]`
**Reached from:** Learn rail "Ask Huntloop" [AI], jump-to. The workspace co-pilot (§16.3-G). **Several saved conversations per person** (`0045`); `?c=` opens one, `?c=new` starts one, neither opens the most recent; an id that is not yours opens an empty new conversation. Layout ≥ lg: Conversations list and What it can see on the left, the conversation on the right; phones: list, conversation, then What it can see.

| Element | Action |
|---|---|
| **Conversations** list (newest first, ≤ 50; title = first question, product focus and last-answer date) · **New** | → `?c={id}` / `?c=new` |
| **Focus** select (new conversation only, when the workspace has ≥ 2 products) | "The whole workspace" or one product → stored on the conversation (`conversations.product_id`). A focused conversation's pipeline, queue and opportunity records are only those found through the product's profiles; a first record tells the model performance, competitors, rules and sources stay workspace-wide. Badge "Focus: {product}" on the conversation |
| **What it can see** panel | Plain list of what `workspace-context.ts` reads (queue and pipeline, hot/warm and named opportunities, last 30 days, competitors/rules/sources), **{n} notes the team taught it** → `/{org}/memory`, **{n} of your preferences** → `/{org}/settings/you` (counted with `applicableMemories`, the same selector the assistant uses), the focus when set, and that it learns from corrections |
| **Your question** ("Ask about your pipeline…") → send | SA `askAssistantAction(org, question, { conversationId, productId })`. Continues the open conversation, or creates one (title from the question, optional focus; before `0045` the one-per-person index makes it join the existing conversation, and a missing `product_id` column drops the focus) → first stored answer of a new conversation replaces the URL with `?c={id}` → `workspace_assistant` answers from this workspace's own records only (`lib/ai/workspace-context.ts`); the conversation is personal (RLS, `0041`). A follow-up that corrects the last answer ("shorter", "as bullets", "from now on…". `isCorrection`) is recorded as an `assistant_correction` signal (K3). The asker's own preferences (§10.8) are passed as *how this person likes answers*. Style only, never citable; workspace memories stay citable records (K2) |
| Answer: **Based on** citations | Each cited record links to its page; with nothing on file the answer says **Not in your records** |
| Proposed actions (set a next step, remember something) | Nothing happens until pressed → SA `setNextStepAction` / `savePreferenceAction` (remember → your own private preference, category "About you", listed under Settings → You) |
| **QuestionCard** above the conversation (§1.1.10, surface `assistant`) | Once the conversation has turns |
| **Your usual questions** (chips above the input) | Questions this person asked on ≥ 2 different days in the last 60 days, latest wording, at most 3 (`getUsualQuestions` → `recurringQuestions`; computed from their own turns across all their conversations, nothing stored; deleting conversations removes their turns from it). Click → asks it |
| **Written with N preferences** under a stored answer | Same disclosure as Inbox drafts (§8.2); ids stored in `conversation_messages.applied_memory_ids` |
| **Delete conversation** (ConfirmButton "Delete it") | SA `deleteConversationAction` deletes its turns and soft-deletes it → `?c=new` |
| No model key / demo | **Worked example** |

### 9.5b Assistant pages `/{org}/assistant/{context|knowledge|preferences|settings}` (screens 60–63)
- **AI context** `/assistant/context`: what the assistant reads before it answers (the same `WhatItCanSee` shown beside the chat), and what it does not read.
- **Business knowledge** `/assistant/knowledge`: the current project's brief. **Connect and read** / **Read it again** → SA `connectWebsiteAction` (one research run). **Answer a few questions** → SA `briefTurnAction` (at most ten; short answers use no model). **Use a draft from my AI assistant** → copy a request, paste the answer, read by its headings in the browser. **Save the brief** → SA `saveBriefAction` (the project's first product, and project notes `brief.*`). **Draft who buys it** (no profile yet) → SA `draftProfileAction`, then **Create this profile** → `createDraftedProfileAction`. "Worth checking" questions from `challengeIcp` also show on Who buys it.
- **Preferences & instructions** `/assistant/preferences`: what Huntloop has learned about how you work, plus written standing instructions (`assistant_instructions`, 0087): **Your instructions** (anyone, private to you) and **Workspace instructions** (admins) → **Save** (SA `saveInstructionsAction`; an empty box deletes the instruction). The assistant reads yours first, then the workspace's, then learned preferences.
- **Assistant settings** `/assistant/settings`: states that the assistant only answers questions today, and the phased policy for write abilities (owner decision O-6). `organizations.assistant_permissions` is not read until the first write ability ships.

### 9.6 Prospect demand `/{org}/demand`
**Reached from:** Learn rail "Prospect demand", jump-to. Data: `demand_signals`, `demand_themes` (`0042`).

Statements come from three producers: `classify_reply` (objections and requests a prospect stated, citing the message), deals closed lost / not a fit with a reason (trigger on `outcomes`), and activities marked as product feedback (trigger on `activities`). Erasing a contact deletes the statements drawn from them.

| Element | Action |
|---|---|
| **Group new statements** / "Grouping requested" (`canWrite`) | SA `requestGroupingAction` → `schedule_demand` (hourly) enqueues `cluster_demand`, which proposes themes citing statements |
| **Themes**: status (Proposed · Open · Planned · Shipped · Won't do · Dismissed · Merged), kind (Request / Objection / Blocker), statements with source ("from a reply / a closed deal / a note") | – |
| Proposed theme: **Accept** / dismiss; status changes (Open → Planned → Shipped / Won't do) | SA `setThemeStatusAction`. **Shipped** puts the lost and stalled deals that asked for it into Needs you ("Now shipped", 30 days) |
| Rename · **Merge into…** | SA `renameThemeAction` · `mergeThemeAction` |
| New theme (Theme name, Kind) | SA `createThemeAction` (origin `user`) |
| **Not grouped yet**: statement **Add to theme…** | SA `assignStatementAction` |
| Empty | "No themes yet" |

---

## 10. Company & Settings

All `/{org}/settings/*` pages share `settings/layout.tsx`: eyebrow "Settings" + H1/description chosen from the path (General · Product · ICP · Scoring · Integrations · Data & privacy). Sub-navigation is the sidebar's **Settings** panel (and **Company** panel for Product/ICP). Demo mode → DemoFigures on each page.

### 10.1 General `/{org}/settings`
**Reached from:** Settings rail, account menu "Workspace settings", Privacy "Organisation" links, onboarding review / dashboard "Connect a mailbox" (M-04).

**Card "Plan and usage"** (`#usage`, ML-30; first on the page; every member, read-only): "{Plan} plan. Monthly counts start again on the 1st. To change the plan, contact support." Rows from `listUsage` (`lib/data/usage.ts`, the same `check_quota` / `org_seats` functions enforcement reads): Model runs · Emails sent · Contact enrichments · Qualified opportunities ("{used} of {limit} this month", or "of unlimited") · Seats (members and pending invitations). From 80% (`usageLevel`, `lib/usage-level.ts`) a **Close to the limit** badge and a sentence saying what happens at the limit; at it, **At the limit**; a counter that cannot be read shows "Could not be read" and **Unknown**, never "unlimited". Demo → example figures.

**Card "Organisation"** (editable by owner/admin only; others see Note "Only an owner or an admin can rename the organisation…" and disabled fields, no Save):
| Element | Action |
|---|---|
| Name\* | – |
| Address `/{slug}` | Read-only ("Fixed…") |
| Postal address | Required before sending (added to every email footer) |
| Contact retention (days, 30–3650, blank = keep everything) | Warning note appears when a value is entered |
| **Save changes** | SA `saveOrgSettingsAction` → "Organisation settings saved." / field errors |

**Card "Voice and limits"** (owner/admin):
| Element | Action |
|---|---|
| Tone select (No preference / Direct / Warm / Formal / Technical / Plain) | – |
| Competitors (one per line) · Where you sell (one per line) | – |
| Backlog limit (blank = 250, 0 = no limit) | – |
| Follow-up reminder (business days, 1–20, blank = 4) | When an unanswered touch shows as "Gone quiet" in Needs you (`settings.followup.quietAfterBusinessDays`) |
| **Save** | SA `saveOrgProfileAction` |

No mailbox, billing or member controls live here. The personal email settings (daily digest, digest hour and time zone, assignment email) moved to Settings → You (§10.8).

### 10.2 Product `/{org}/settings/product`
**Reached from:** Company rail "Product", Settings panel, opportunity list (indirectly, via `?product=`). **Every product as a card** (`ProductList.tsx`): name, website, what it does (2 lines), **For** = the customer profiles bound to it (or "No customer profile bound yet" + **Bind a profile** → `/{org}/settings/icp`), **{n} open opportunities →** → `/{org}/opportunities?product={id}` (counted through `icps.product_id`, `getProductStats`). Clicking a card (`aria-pressed`) selects it for the form below; **Add a product** (`canWrite`) opens an empty form (**Cancel** returns). No products → the empty form.
**Draft from a website** (empty form, `canWrite`): URL + **Draft it** → SA `draftProductFromWebsiteAction` = onboarding's `research_company` (`lib/ai/research.ts`; metered, rate-limited, budget-checked) → fills Name, Website, What it does (what they sell + "For {buyers}") and a value proposition (the problem) from non-unknown findings; nothing saved until **Create product**. No model key → labelled worked example. Read-only role refused.
Fields: Name\*, Website, What it does, Value propositions (one per line), Proof points (one per line) → **Save changes** / **Create product** (SA `saveProductAction`: "Product saved." / "Product created."; a created product becomes selected) · **Remove this product** ConfirmButton (when a product exists; `deleteProductAction` → "Product removed."; selection moves to another product). Read-only role: disabled fields, no buttons. Title "Your product", or "Describe your product" when creating.

### 10.3 ICP `/{org}/settings/icp`
**Reached from:** Company rail "ICP", Settings panel, IcpQualityCard "Sharpen my profile", onboarding review "Review my profile".

| Element | Shown when | Action |
|---|---|---|
| "Your ICPs" list: row button (name, Active badge, vN) | > 1 ICP | Selects that ICP into the form |
| **Make active** | Row not active, `canWrite` | SA `activateIcpAction` → "This is now the active ICP…" → rebuilds discovery search (`followActiveIcp runNow`) and requests rescore; inline error on row |
| **Remove {name}** ConfirmButton | Row not active | SA `deleteIcpAction` (soft) |
| ICP form: Name\*, Product select (or "Not tied to a product"), Segments, Company sizes, Regions, Buying triggers, Companies that are obviously right, Not a fit (all one-per-line text) | Always | – |
| **Preview what these add** | `canWrite`, ≥1 example domain | SA `previewLookAlikesAction` → LookAlikeResult; editing examples clears it |
| "Also on this profile" | ICP has onboarding-only fields (industries, technologies, personas' titles…) | Read-only list; preserved on save |
| **Save changes** / **Create ICP** | `canWrite` | SA `saveIcpAction`. Saving the **active** ICP rebuilds its discovery search and requests a rescore. First ICP in an org is created active |
| Cancel | Creating while others exist | Back to selected ICP |
| **Add another ICP** | `canWrite`, not creating | Blank form (new ICPs are created inactive) |
| **SearchPreview** "What this searches for" | A saved discovery search exists | Read-only: provider filters vs. qualification-only criteria, "Paused" badge |
| **How closed deals went, by criterion** (ML-20, ML-44) | Live, an active ICP with industries, regions or a size, and at least one won/lost opportunity found for it or added without a profile | Read-only table: each industry and region (name substring, as exclusions match) and the size range (employee count), won · lost · win rate from 10 deals; last row **Outside the profile**: closed deals matching none. When any win matched none, a quiet note above the table says how many ("2 of 3 wins matched none of this profile's criteria…"), as counts, never a rate. Free-text segments are not compared, and the description says so. This ICP's opportunities and those with no ICP (added by hand or imported); a deal found for another ICP is left out. 2,000 newest. `lib/icp/outcomes.ts` (`criterionOutcomes`, `offProfileWins`), `lib/data/icp-outcomes.ts` |

**Personas** (only for a saved, selected ICP): **Add persona** → PersonaForm (Persona\*, Title patterns, Seniority, Pain points) → **Add persona / Save persona** (SA `savePersonaAction`) · **Remove this persona** ConfirmButton · Cancel. Empty: "No personas yet…".

Note the free-text Company sizes / Regions here vs. fixed option chips in onboarding (§4.4). Values typed here may not match the provider's size bands.

### 10.4 Scoring `/{org}/settings/scoring`
**Reached from:** Settings panel, onboarding review "Read the proposed rules", Learn (approved rule link), dashboard first action (learn goal).

| Element | Action |
|---|---|
| **Write a rule** (`canWrite`) | Opens RuleForm (new) |
| **Draft from my ICP** | SA `draftRulesAction` → proposed (inactive) rules appear under "Waiting for you" ("Drafting…") |
| **Suggested by your corrections** (ML-23; live, when a pattern exists) | Three or more priority corrections (`human_overrides`, last 180 days, 500 newest) on companies of one industry, all down or all up, and no rule already naming it: card with the rule it implies, down: adjust −15 ("Lower {industry} companies"), up: floor at the most-chosen priority, and why. **Propose this rule** (`canWrite`) → SA `proposeRuleFromCorrectionsAction`: recomputes the suggestion server-side, saves it inactive (`origin` learned) into Waiting for you → "Proposed, not active…"; refused if it no longer holds. `lib/scoring/override-patterns.ts`, `lib/data/rule-suggestions.ts` |
| **Rescore all opportunities** | SA `recomputeScoresAction` ("Starting…"); refuses a second concurrent rescore ("A rescore is already running…") |
| Section **Waiting for you** (proposed) / **Running** (active) | Rule cards; empty states "Nothing waiting" / "No rules are running" |
| Rule card **Turn on / Turn off** | SA `setRuleActiveAction` (disabled for malformed rules, which show a "not running" badge + warning) |
| Rule card **Edit** | Swaps card for RuleForm |
| **Remove {name}** ConfirmButton | SA `deleteRuleAction` → "Rule removed." |

**RuleForm:** Name\* · **When** (Headcount, Industry, Country, Region, Business model, What they say they do, Technology, Company name, Domain, Something Huntloop observed, Kind of signal seen, The qualifier's score/priority) · **Test** (is exactly / mentions / is at least / is at most / is known / is not known) · Value (hidden for known/not known), or, for multi-condition rules, a read-only condition summary · **Then** (Adjust the score / Treat it as at least… / Never consider it) · Points (−40…40) or At least (Hot/Warm/Watch) · Group under (screen label only) · Why → **Save** (SA `saveRuleAction`) · **Test it** (SA `previewRuleAction` against the 50 most recently scored opportunities; company facts only) · **Cancel**.

### 10.5 Sources `/{org}/sources` (Company section of the nav)
**Reached from:** Company rail "Sources", dashboard header "Sources", dashboard first action (default), action rail "sources are failing", opportunities empty state "Review sources", Learn citations, jump-to.

**Header:**
| Element | Shown when | Action |
|---|---|---|
| **Scan now** | `canWrite` and the engine is actually driven (Inngest configured **or** a tick has run) | SA `scanSourceNowAction` for **every** monitored source → "{n} sources queued. They are read on the next tick…" / "Everything was already queued…" / first error. Disabled with 0 sources |
| **Scan now** (aria-disabled) | Engine not driven | Tooltip explains `CRON_SECRET` unset vs. set-but-never-called |
| **Add a source** (`canWrite`) | Always | Toggles SourceForm: Name\*, Kind (News/Blog/Jobs/Social/Code/Funding/Regulatory/Community/Podcast/Custom), URL → **Add source** (SA `saveSourceAction`, enabled immediately: "Source added. It will be read on the next hunt.") · **Cancel** |

**Banners:** "Nothing is reading these sources on a timer." (engine not driven) · "{n} of {m} sources are not returning full results." (degraded/unavailable) · "Discovery is paused: {n} opportunities are waiting for review, which is at your backlog limit of {cap}…" with **triage them** (→ `/opportunities`) and **Settings** links (when `backlog_state_for_org` is saturated; since 0038 the cap pauses paid discovery as well as scans, without costing a query its turn).

**Review backlog by profile** (when ≥ 2 profiles have opportunities waiting): "Review backlog {open} of {cap}: {profile} {n} · … The limit is shared by every profile.". The rows `open_opportunity_count` counts (before review, not Ignore), grouped by profile (`backlogByProfile`).

**Monitored list** (empty: "Nothing is being monitored…"): name, kind, "Scanned {age}"/"Never scanned", documents/evidence counts, last error, status dot (Healthy/Degraded/Unavailable).
| Row control (`canWrite`) | Action |
|---|---|
| Scan interval select (15 min / Hourly / 6 h / Daily / Weekly) | SA `setScanIntervalAction` → "Saved. It takes effect after the next scan." |
| ⏸ Pause {name} | SA `setSourceEnabledAction(false)` → source moves to "Recommended" with badge "Paused by you" |
| 🗑 Remove {name} (single click) | SA `deleteSourceAction` → **Confirmed** banner "{name} removed." + **Undo** (SA `restoreSourceAction`). The only undo in the app |

**Led to (ML-21):** under each monitored source with any, "Led to {n} companies · {n} qualified · {n} meetings · {n} won". The companies its evidence was about in the last 90 days, their live opportunities, hot/warm as qualified, and `outcomes` meeting/won; a company two sources wrote about counts for both, which a note under the list says (`lib/sources/yield.ts`, `yieldsFor` in `lib/data/hunt-source.ts`). **Saved searches** (when any): name, companies · qualified · meetings · last run, from `discovery_performance` (0018), all time, most qualified first, 50 at most.

**A page that changes (ML-12):** a source that is one web page (not a feed) keeps a fingerprint of its sentences in `sources.config.page_print` (hashes, never the text). On the next scan a material change (at least 3 sentences added or removed, or any added sentence that reads like a price) on the domain of a live company becomes dated evidence on that company (kind fact, the page as source, the first new sentence as excerpt: "The pricing page changed between {date} and {date}: …"), and the company is rescored. Not a trigger: whether it counts toward why now is a scoring decision. The first scan only stores the fingerprint. `packages/jobs/src/page-change.ts`.

**Recommended for your ICP** ("Suggested, not enabled"):
| Element | Action |
|---|---|
| **Suggest sources** (`canWrite`) | SA `suggestSourcesAction` ("Asking…") → recommendations added |
| Per recommendation **Accept** | SA `setSourceEnabledAction(true)` → moves to Monitored |
| Per recommendation **Dismiss** | SA `deleteSourceAction` (no undo here) |
Empty: "No suggestions waiting…".

### 10.5b Competitors `/{org}/competitors` and `/{org}/competitors/{id}` (Company section of the nav)
**Reached from:** Company rail "Competitors", jump-to.

| Element | Action |
|---|---|
| **Add a competitor** (Name, Website, How directly) | SA `addCompetitorAction` (origin `user`) |
| **Proposed**: "Named in what your sources said about prospects. Nothing counts until you accept it." | Accept / dismiss → SA `setCompetitorStatusAction` |
| **Your competitors** rows (Not researched · Research queued · Prospecting their customers · Not sure yet) | → detail page |
| Detail: Name, Website, How directly they compete; **Your positioning**, Where we win / Where they win (person-owned; research never writes them) | SA `updateCompetitorAction` |
| Detail: **Research** | SA `requestCompetitorResearchAction` → request column (`0039`) → `research_competitor`; refused when nothing drives the engine |
| Detail: delete | SA `deleteCompetitorAction` |
| Detail: **Deals won where they were present** (ML-27b) | Won opportunities at companies with an evidence-backed signal about this competitor (uses, evaluating, left, mentioned), each once, from up to 2,000 evidenced signals; links to the opportunity; "None yet." The list row adds "{n} won where they were present" before "{n} deals lost to them". "Present", not "beat": `lib/competitors/wins.ts` |

### 10.6 Integrations `/{org}/settings/integrations`
**Reached from:** Settings panel, account menu "Integrations", HubSpot error copy.
**HubSpot card** (only integration):
| State | Elements |
|---|---|
| Not connected, owner/admin | Private app token (password field) → **Connect HubSpot** (SA `connectHubspotAction`, disabled until token) → "HubSpot connected." |
| Connected | "Connected (portal {id}", "Last synced …" / "Not synced yet) use Push to HubSpot on any opportunity.", last error; **Disconnect HubSpot** ConfirmButton ("Disconnect it" → `disconnectHubspotAction`) |
| Non-admin | Note "Only an owner or an admin can connect or disconnect HubSpot…" |

Endpoint: connected → "Push to HubSpot" appears on every opportunity detail (§7.1.2). Mailboxes are **not** here (they are on Outreach §8.1).

### 10.6b Connected assistants `/{org}/settings/assistants` (`0106`)
**Reached from:** Settings panel; `/connect` when assistants are off. Loader `getAssistantAccess` (`lib/data/agents.ts`). How it works: `docs/developer/mcp-server.md`.

| Element | Action |
|---|---|
| **Turn on** / **Turn off** (ConfirmButton; disconnects everyone) (owner/admin) | SA `setAssistantAccessAction` → RPC `agent_set_access` |
| **Let assistants save drafts, notes and next steps** (checkbox, owner/admin) | Same action |
| **Connect yours**: the address + **Copy** | Clipboard; shown while on |
| **Connected now** (your own; everyone's for an admin) → **Disconnect** | SA `disconnectAssistantAction` → RPC `agent_disconnect` |
| **What they asked for**: the latest 30 calls | – |

**Consent page `/connect`** (opened by the assistant; signs in first): workspace, what it can and cannot do, **Let it also save drafts, notes and next steps** → **Connect** (SA `approveAssistantAction` → back to the assistant) / **Cancel** (back with `access_denied`).

### 10.7 Data & privacy `/{org}/settings/privacy`
**Reached from:** Settings panel, account menu "Account & privacy". Controls disabled in demo mode (`live=false`) and for non-admins (Note shown).

| Card / element | Action → Endpoint |
|---|---|
| **Requests from people in your database**: Email address → **Export everything held** | SA `exportContactAction` → browser downloads JSON (`Downloaded {file}.`) |
| Retype the address → **Erase permanently** (danger, enabled only when both addresses match) | SA `eraseContactAction` → contact points/person deleted, bodies redacted (mail **to and from** the person, and any AI original kept beside an edited draft), hand-written activities about the person lose their text, suppression hash kept; fields cleared |
| Retention sentence "Organisation" link | → `/{org}/settings` |
| **Your own data** → **Export this workspace** | SA `exportOrganizationAction` → JSON download (includes the activity ledger in full since 0037; colleagues' personal preferences are private and excluded since 0044. Each person exports their own from §10.8) |
| **Delete this workspace** (owner only): type `{org}` → **Delete workspace** | SA `deleteOrganizationAction` → full reload to `/orgs` (→ `/welcome` if no workspaces left, dashboard if one) |
| **Delete your account**: type "delete my account" → **Delete my account** | SA `deleteOwnAccountAction` (refused if sole owner of a live workspace, naming it) → full reload to `/login` |

### 10.8 You `/{org}/settings/you` (K2, `0044`)
**Notifications** on this page: **Notifications** (`#notifications`, mute a category: For you · Replies & messages · Opportunities & signals · Team · System; SA `setMutedCategoriesAction`) · **Your email** (`#email-notifications`: daily digest, hour, time zone, assignment email; moved from General) · **Exchange alerts** (`#exchange-alerts`, with the flag; moved from Exchange → Notifications).

**Reached from:** Settings panel "You", account menu "Profile & preferences" and "Notifications", the bell's settings icon, Memory's "Settings → You" link, every **Written with** disclosure ("Manage your preferences"). Loader `getMyLearning` (`lib/data/personal-learning.ts`). Every write is the caller's own and admits viewers (`minRole: "viewer"`), except **Make it workspace policy** (admin). Demo → example preferences, controls disabled. Database without `0044` → Note naming the migration.

| Element | Action |
|---|---|
| **Choose a picture** (file input, JPEG/PNG/WebP up to 15 MB) → preview → **Save picture** / **Cancel**; **Remove picture** when one is stored | The browser crops to a square and re-encodes a 256px JPEG (`lib/avatar-resize.ts`, drops EXIF) → SA `savePictureAction` checks it and strips metadata again (`lib/avatar.ts`) → `profiles.avatar_url` as a data URL, bounded by `0072` → "Picture saved." / "Picture removed."; shown in the account menu (`Avatar src`, initials when absent or unsafe) |
| **Two-step sign-in** card (`#two-step`, ML-2). Off: **Name this authenticator** (default "Phone") + **Set up an authenticator app**. Setting up: QR code, the key as text for typing in, **Code from the app** + **Turn on two-step sign-in** / **Cancel** ("Nothing changes until the code matches."). On: each authenticator with its date and **Remove…** → **Current code** + **Remove** / **Keep**; **Name for the spare** + **Add a spare** while fewer than two | SAs in `two-step-actions.ts`, all `minRole: "viewer"`, nothing stored in Huntloop's tables: `startAuthenticatorAction` (clears an unconfirmed set-up, refuses a third or a duplicate name, `mfa.enroll` totp with issuer "Huntloop") → `confirmAuthenticatorAction` (`mfa.challengeAndVerify`; also raises this session to `aal2`) → "Two-step sign-in is on. Next time you sign in, Huntloop asks for a code after the email link." · `removeAuthenticatorAction` (a current code from any of yours, then `mfa.unenroll`) → "Authenticator removed." / "Two-step sign-in is off. Signing in needs only the email link again." Loader `getMyAuthenticators` (`lib/data/profile.ts`). Demo: controls disabled |
| **Pause learning** / **Resume learning** | SA `setLearningPausedAction` → `profiles.learning_paused`; while paused `recordSignal` writes nothing; what exists still applies |
| **Export** | SA `exportMyLearningAction` → RPC `export_my_learning` → JSON download (your memories, signals, questions) |
| **Reset what it learned** (ConfirmButton "Reset. Keep what I told it") | SA `resetLearnedAction` → soft-deletes your learned memories, deletes your signals |
| **Waiting for you** (proposed, high-risk, e.g. targeting; a targeting item says yes changes the agent and Ask Huntloop only, with a link to **add it to the ideal customer profile** → `/{org}/settings/icp` for discovery and scoring) → **Yes, do this** / **No** | SA `setPreferenceStatusAction` → active (counts as reinforcement) / rejected (never proposed again) |
| **You told us**: stated and adopted items; **Add a preference** → form: What should Huntloop do?* · What it's about (category) · Use it for (Emails Huntloop drafts / Ask Huntloop / The opportunity agent; none = everything) → **Save** | SA `savePreferenceAction` (user scope, `origin='stated'`, `risk` from category) |
| **Learned from how you work**: each with "Learned · N examples", category, tasks, Paused / Fading / Shared badges, and **Why Huntloop thinks this** (the cited signals, newest first) | – |
| Per item: **Edit** / **Correct** | Opens the form; saving a learned item turns it into a stated one (Note says so) |
| Per item: **Pause** / **Turn back on** | SA `setPreferenceStatusAction` |
| Per item: **Share with workspace** / **Stop sharing** | SA `sharePreferenceAction` → `shared_at`; makes it readable to admins only |
| Per item (admins): **Make it workspace policy** | SA `promotePreferenceAction` → organisation-scope copy, `origin='promoted'`, `promoted_from`; appears in Memory |
| Per item: **Forget** (ConfirmButton) | SA `forgetPreferenceAction`: stated → soft-deleted; learned → kept as rejected so it is not learned again; evidence links deleted |
| **Shared by teammates** (admins; hides anything already adopted) → **Make it workspace policy** | SA `promotePreferenceAction` |
| **Is it working?** (K6), StatCards | **Changed per draft, last 30 days** (average `changeRatio` between the AI original and what you approved; 0% for drafts approved unedited) vs the 30 days before · **Drafts you approved** (n edited first) · **Learned and in use** · **Questions answered** (+ "Not here" count). Loader `getLearningTrend` |
| **Workspace policy** (read-only) | Active organisation memories; "Adopted from a teammate" / "Learned" badges. "Where one of yours says otherwise, yours wins for you" |

Empty states: "Nothing yet" (with examples) for You told us; "Nothing learned yet" for Learned.

### 10.8b Other settings pages
- **Overview** `/{org}/settings/overview` (screen 54): where the Settings rail opens. What needs attention now, read from the same data the pages below show, and a searchable map of every settings page.
- **Mailboxes & domains** `/{org}/settings/mailboxes` (screen 56): the daily `check_mailbox_domain` result per sending domain (MX, SPF, DKIM, DMARC), each in plain words. Connecting and pausing mailboxes stays in Outreach, linked from here.
- **Sending rules** `/{org}/settings/sending` (SPEC §7.2): every rule that decides whether and when Huntloop sends, as enforced. Each adjustable rule links to the one form that changes it; the fixed rules are the ones the send path enforces in code.
- **Usage & activity** `/{org}/settings/usage` (screens 53, 57): what the top bar's usage chip opens. The same `listUsage` counters enforcement reads, so a limit shown is the limit that stops an action. Links to the activity log (§10.9) rather than copying it.
- **Projects** `/{org}/settings/projects` (0090): projects are layers inside the workspace, each with its own products, ICPs, opportunities, campaigns, lists and AI memory; the team, mailboxes and do-not-contact list stay shared. Make them, choose who sees each, archive, export and delete.

### 10.9 Activity log `/{org}/settings/activity`
**Reached from:** Settings panel. Owners and admins only; anyone else reads "Only owners and admins can see the activity log…" (the `audit_read` policy would return no rows, and an empty log would read as "nothing happened"). Loader `listAudit` (`lib/data/audit.ts`), newest 200: when (UTC), who ("A former member" / "Huntloop" when there is no actor), what (`describeAuditAction`), target type. Demo → DemoFigures; live and empty → "Nothing recorded yet…".

| Element | Action |
|---|---|
| **Download CSV** (live, at least one entry) | `GET /{org}/settings/activity/export` (ML-9): admin-only (member or viewer → 403, non-member → 404, no database → 409); `listAuditForExport` reads the whole trail oldest first in pages of 1,000 (the hosted row cap), up to 50,000 rows (`x-huntloop-truncated: true` past that); columns: when (UTC), who, who (user id), what, action code, target type, target id, details (JSON); `toCsv` neutralises formula cells; file `huntloop-{org}-activity-{YYYY-MM-DD}.csv`. The download is recorded as `data.exported` (target `activity_log`) |
| Two-step entries (ML-33) | **Turned on two-step sign-in** / **Removed a two-step authenticator** (`security.two_step_enabled`, `security.two_step_removed`), recorded by any member for themself in the workspace where they made the change (`two-step-actions.ts`); `meta` carries the factor id and, on removal, how many remain. Sign-ins themselves are not recorded: they belong to no workspace |

---

## 11. Team & Operate

### 11.1 Members `/{org}/team`
**Reached from:** Team rail "Members", onboarding review "Invite a teammate", Imports read-only note ("An admin can change your role under Members").

| Element | Shown when | Action |
|---|---|---|
| **Asking to join** card: email, "Asked {age}", **Decline** / **Approve** | Admin and pending join requests exist (from §4.2 JoinExisting) | SA `declineJoinAction` / `approveJoinAction` (`approve_join_request` RPC → membership as **member**. Also for a removed owner or admin coming back, `0047`; un-deleting an owner row directly needs an owner); row disappears; inline error on failure |
| **Invite** (header) | Admin | Toggles InviteForm |
| InviteForm: Email address\* · Role (admin / member / viewer) → **Create invitation** / **Cancel** | – | SA `inviteMemberAction` → success panel with the invite URL + **Copy** ("Copied"). The invitation is **emailed through Resend when `RESEND_API_KEY` and `EMAIL_FROM` are set** (`emailInvitation` in `team/actions.ts`); the link is always shown for copying either way (expires 14 days, bound to that address) |
| Member row role select (owner/admin/member/viewer) | Admin | SA `setMemberRoleAction`. Refusals: "Only an owner can grant, change or remove the owner role." · "This is the last owner. Promote somebody else to owner first…" (row shows a "Last owner" badge) |
| Member role badge | Non-admin | Static |
| **Remove {name}** ConfirmButton (armed label "Remove {name}?") | Admin | SA `removeMemberAction` → "Member removed." |
| **Pending invitations** rows: email, role, Expired, "Invited {age} by {name}", **Revoke** ConfirmButton ("Revoke it") | Admin (list is admin-scoped) | SA `revokeInvitationAction` → "Invitation revoked. That link no longer works." |
| "What each role may do" | Always | Static reference |

A pending invitation's link cannot be re-displayed after the success panel is dismissed, only revoked and re-issued (usability gap, §14 notes).

### 11.2 Assignments `/{org}/team/assignments`
Figures Unassigned · Assigned · Yours. Two lists: **Nobody is working on these** and **Assigned** (empty: "Nothing is assigned yet").
| Element | Action |
|---|---|
| Company name | → `/{org}/opportunities/{id}` |
| Owner select (Unassigned + members) (`canWrite`) | SA `assignOpportunityAction` → row moves between lists; status becomes `assigned` |

### 11.3 Engine `/{org}/ops`
**Reached from:** Operate rail "Engine", jump-to.
| State / element | Action |
|---|---|
| Demo / no member org | EmptyState "No engine to report on" |
| "Nothing is running the queue" warning | `CRON_SECRET` unset or never called (last tick shown) |
| **Given up on** dead jobs: name, attempts, age, verbatim error, payload | Informational; empty "Nothing has failed" |
| **Retry once** (admin) | SA `retryJobAction` → "Queued for one more attempt. It runs on the next tick." / "…no longer failed, so nothing was retried." |
| **Cancel** (admin) | SA `cancelJobAction` → "Cancelled. It will not run." |
| **By job** table | Per job: state, count, backlog (static) |
| **Data providers · last 24 hours** | Per provider and capability (`provider_health`, 0019): calls, cached, credits, p95 latency, rate-limited badge, failure-rate badge (over calls actually made). Empty: "No provider was called in the last 24 hours." |
| **Provider scorecard · last 30 days** (ML-14) | Per provider (`provider_calls`, email `contact_points.provider`, bounce `suppressions`): calls, answered % (over live calls; cache hits and refusals left out), credits, addresses supplied, confirmed % (`provider_verified`/`deliverable` as it stands now), bounced % badge (danger from 2%). Rates from 10 calls / 10 addresses, counts below. Hidden when unreadable (named in the unread banner). Empty: "No provider was used in the last 30 days." Rules: `lib/ops/provider-scorecard.ts` |
| "This organisation is most of the queue" | > 80% of queue and > 50 queued |

---

## 11B. Exchange

Behind `HUNTLOOP_EXCHANGE=on`. **Off (the default, and production today):** every `/{org}/exchange*` page is a 404, every Exchange SA answers "The Exchange is not switched on for this deployment.", and the rail section is absent. All server actions are in `app/(app)/[org]/exchange/actions.ts`; they write through the session client or a database function, and none enqueues a job. Matching, alerts and introduction opportunities run when the engine does, so no copy promises a time.

**Every Exchange page:** a suspended workspace (0065) sees a red note with the reason; its data stays readable and the database refuses new introductions and messages. Viewers see controls removed.

**ReportButton** (`ReportButton.tsx`; on matched offerings, supplier cards, introductions and messages, `canWrite`): **Report** → inline form: reason select + detail (≤ 1,000) → **Send report** / **Cancel** → SA `reportAction`. The answer is the same for something that does not exist and something never shown. 10 a day per person; the reporter is not told the outcome. Worked by the operator in SQL ([runbook](docs/operations/exchange-moderation.md)).

### 11B.1 My requests `/{org}/exchange`
**Reached from:** Exchange rail, Remove on a request. **New request** → `/exchange/new`. Request title → `/exchange/requests/{id}`. Badges: "Matching not open yet", intent ("Ready to buy" / "Actively looking" / "Early stage"; absent when unknown; computed by the database, not written by the app).

### 11B.2 New request `/{org}/exchange/new`
| Element | Action → Result |
|---|---|
| Description + **Continue** | SA `startIntakeAction` (≥ 3 characters). A buying need → questionnaire; "sell" → card with **Go to supplier profile** and a plain-form escape; no model, refusal, budget or outage → the form below with a note saying why |
| **Use a plain form instead** | Straight to the summary card |
| Category choice + **Continue** | SA `answerIntakeAction` with the category |
| Answer + **Send**, quick replies, skip, **Review now** | SA `answerIntakeAction`; "Review now" opens the summary card with what is known |
| Summary card "Check your request" | Each field marked You said / suggested / Unknown; "Who may see this request" (levels 0–3); "What a matched supplier sees" preview; **Save request** → SA `submitNeedAction` → `/exchange/requests/{id}` |

Refusals shown as messages: unconfirmed email, 10 requests a day per workspace, a budget without a currency.

### 11B.3 Request `/{org}/exchange/requests/{id}`
**Reached from:** My requests, saving a request, re-confirm reminders. Unknown id → 404.
| Element | Action → Result |
|---|---|
| ← My requests | → `/exchange` |
| **Suppliers asking to talk** (pending requests) | **Accept** / **Decline** → SA `decideIntroAction` |
| **Compare shortlisted** (when any) | → `/exchange/requests/{id}/compare` |
| Match card | Score, each named dimension (Unknown shown as Unknown), cited evidence links. **Shortlist** / **Dismiss** / restore → SA `setMatchStateAction`; show/hide dismissed (client); **Introduce me** → optional message → SA `requestIntroAction` → accepted at once → `/exchange/intros/{id}`; a live introduction shows **Open** instead; Report |
| No matches | "Matching is not open for this category yet…" / "This request is not open…" / "No supplier matches yet. Open requests are checked again each time matching runs…" |
| Visibility select | SA `updateNeedAction` |
| **Pause** / **Reopen** / **Mark fulfilled** | SA `updateNeedAction`. Reopening counts as a confirmation (dated by a database trigger) |
| **Still needed** | SA `reconfirmNeedAction` → `exchange_confirm_need` |
| Remove (ConfirmButton) | SA `deleteNeedAction` → `/exchange` |

A match whose offering is paused, removed or no longer fits is deleted the next time the request is matched.

**Compare** `/{org}/exchange/requests/{id}/compare`: read-only table, one column per shortlisted supplier. ← back to the request.

### 11B.4 Introductions `/{org}/exchange/intros` and `/intros/{id}`
**Reached from:** Exchange rail, match and supplier cards, Updates, introduction emails, the evidence on a Stated need opportunity. List rows → thread. Not a party → 404.
| Element (thread) | Action → Result |
|---|---|
| **Accept** / **Decline** (buyer, requested) | SA `decideIntroAction` |
| **Withdraw request** (the side that asked, requested) | SA `withdrawIntroAction` |
| Message + **Send** (accepted) | SA `sendIntroMessageAction`; opening the thread runs SA `markIntroReadAction` |
| **Share my contact details** (buyer, accepted; confirm step) | SA `shareContactAction` → the supplier sees name and email (`mailto:`) |
| Outcome select (We did business / It went elsewhere / Not a fit / No decision) + reason | SA `reportOutcomeAction` → closes the thread; both sides report separately |
| **Open the opportunity** (supplier) | → `/{org}/opportunities/{id}` |
| Report | On the introduction and on each message from the other side |

**What the supplier sees:** bands only, until the buyer accepts. Buyer name, request id, exact values and decider are withheld by `exchange_intro_list` / `exchange_intro_detail`; a supplier cannot read `exchange_intros` at all (0066). A request that lapses or is closed unanswered reveals nothing.

### 11B.5 Supplier profile `/{org}/exchange/supplier`
| Element | Action → Result |
|---|---|
| Profile form (admins) | SA `saveProviderProfileAction` |
| **Add offering** / **Edit** → form → Save / **Cancel** (members) | SA `saveOfferingAction`; status Draft / Active / Paused; availability needs a date. A paused offering shows no cards and cannot be introduced |
| Remove offering (ConfirmButton) | SA `deleteOfferingAction` |
| **Add evidence** → **Save evidence** / remove | SA `addEvidenceAction` ("Published on a page" needs a URL) / `deleteEvidenceAction` |
| Matched requests card | Anonymous: bands, place, timeline; the buyer's words only at level 3. Every view is logged for the buyer. **Ask for an introduction** → SA `requestIntroAction` (20 a week; paused when most are declined) or **Open**; **Report this request** |

### 11B.6 Other pages
| Page | Elements |
|---|---|
| Updates `/{org}/exchange/updates` | 308 → `/{org}/updates?category=exchange` (nav step 8). No longer in the Exchange panel; digest emails that link here still land |
| Market demand `/{org}/exchange/market` | Counts by category and region, k ≥ 10. No supplier profile → **Create a supplier profile** → supplier |
| Privacy `/{org}/exchange/privacy` | Visibility select per request (SA `updateNeedAction`); who has seen each request; export (SA `exportExchangeDataAction`, JSON download); delete questionnaire transcripts (ConfirmButton, SA `deleteMyIntakeSessionsAction`); link → Data & privacy |
| Notifications `/{org}/exchange/notifications` | 308 → `/{org}/settings/you#exchange-alerts`, where the alert settings (off / digest / instant, categories, emails, quiet hours, **Save**, SA `saveExchangeNotificationsAction`) now live. No longer in the Exchange panel; Exchange emails link to the new place |

---

## 12. Public token pages & external integrations

### 12.1 Invitation `/invite/{token}`
```mermaid
flowchart TD
  L["Invite link (copied by an admin, §11.1)"] --> P{"Signed in?"}
  P -- "no (proxy)" --> SU["/signup?next=/invite/token"]
  SU --> ML["Magic link → /auth/callback → back to /invite/token"]
  P -- yes --> PG["'You have been invited': signed in as {email}"]
  PG --> A["Accept invitation → SA acceptInvitationAction (accept_invitation RPC)"]
  A -- error --> E["Inline RPC message: expired / not valid / different address / address not confirmed"]
  A -- "ok, profile has role" --> D["/{slug}/dashboard"]
  A -- "ok, new user" --> W["/welcome (onboarding forwards into the joined workspace)"]
  PG --> SO["'sign out' link"]
```
- No DB → "No database connected" panel.
- The account's email address must be confirmed (`0047`): otherwise "confirm your email address before accepting this invitation". The app's own sign-in (magic link, Google) always confirms it, so this only refuses an account created some other way.
- `noindex`, `referrer: no-referrer`.

### 12.2 Unsubscribe `/unsubscribe/{token}` and `/api/unsubscribe/{token}`
- **Page:** "Unsubscribe" + **Unsubscribe me** → SA `unsubscribeAction` (`record_unsubscribe` RPC) → "You have been unsubscribed…" (endpoint) / "That unsubscribe link is not valid." / no-DB message ("Reply to the message and ask to be removed."). No account needed. `noindex`.
- **RFC 8058 one-click:** `POST /api/unsubscribe/{token}` from the mail client → 200 text / 400 invalid / 404 unknown token / 503 no DB. `GET` on the API path → 303 to the page (so a link click confirms rather than unsubscribes).
- Suppression also stops already-scheduled follow-ups.

### 12.3 Machine endpoints (no UI)
| Route | Caller | Behaviour |
|---|---|---|
| `GET /api/health` | Monitors | JSON booleans about configuration (never values) |
| `GET\|POST /api/jobs/tick` | Scheduler with `Authorization: Bearer $CRON_SECRET` | 503 when secret unset; 404 on wrong secret; runs the job engine and returns a report |
| `POST /api/inngest` | Inngest (HMAC signed) | 404 when not configured; 401 bad signature; drives the engine. `GET` → 404 or status JSON |
| `GET\|POST /api/notifications/exchange-unsubscribe?token=` | Link and one-click header in Exchange emails | GET shows **Stop Exchange emails**; POST turns them off for that person and workspace. Own token: it cannot switch off the digest, nor the digest link this |
| `POST /api/csp-report` | Browsers | Always 204 |
| `GET /api/mailboxes/{provider}/start` · `/callback` | Outreach Connect buttons | OAuth dance, §8.1 |

### 12.4 External integrations & destinations
| Integration | Where it surfaces | Configured by |
|---|---|---|
| Supabase Auth (magic link email) | §3 | `NEXT_PUBLIC_SUPABASE_URL`, `…PUBLISHABLE_KEY` |
| Anthropic model (research, ICP draft, sources, qualification, why-now, agent, learning) | Onboarding, Analyze, `/discover`, AgentPanel, Learn | `ANTHROPIC_API_KEY`: absent ⇒ labelled "worked example" everywhere, never saved as live |
| Company search / enrichment / email verification (Apollo etc.) | Reach bar, discovery, contacts | `APOLLO_API_KEY`, `ENRICHMENT_API_KEY`, `EMAIL_VERIFICATION_API_KEY` |
| Google / Microsoft OAuth mail | Outreach mailboxes | `GOOGLE_*`, `MICROSOFT_*`, `MAILBOX_ENCRYPTION_KEY` |
| HubSpot (private app token) | Integrations, "Push to HubSpot" | Admin-entered token |
| Inngest / cron | Engine, Sources "Scan now", Learn "Run an analysis" | `INNGEST_*`, `CRON_SECRET` |
| PostHog (server-side events `onboarding_step_*`) | Invisible | `NEXT_PUBLIC_POSTHOG_KEY` |
| Sentry | Error boundaries | `NEXT_PUBLIC_SENTRY_DSN` |
| Feedback / Help links | Top bar, account menu | `NEXT_PUBLIC_FEEDBACK_URL`, `NEXT_PUBLIC_HELP_URL` |
| `mailto:` contact | Landing pricing/footer | `IDENTITY.contactEmail` |
| Outbound links | Company domains, evidence/source URLs, LinkedIn, `mailto:` buyers | Open in new tab where external |

---

## 13. Errors, empty states & edge cases

| Situation | What the user sees | Where it ends |
|---|---|---|
| Unknown URL (any user) | `app/not-found.tsx`: "Not found. There is nothing at this address." + **Go to the home page** | `/` |
| Anonymous on unknown non-protected path | Same 404 (never a login wall) | `/` |
| Anonymous on protected path | 307 → `/login?next=path` (invites → `/signup?next=`) | After sign-in → `next` |
| Signed-in non-member on `/{org}/*` | 404 (no org-existence leak) | `/` |
| Workspace page throws | `[org]/error.tsx` inside the shell: Try again / Go to the home page | Retry or `/` |
| Root/layout throws | `app/error.tsx` / `global-error.tsx`: reference digest + retry button | Retry |
| Production DB not ready | Plain 503 page, "Back to the home page" | `/` |
| Demo mode (no Supabase / no schema) | Yellow DataSourceBanner on every workspace page; DemoFigures on list pages; destructive/privacy controls disabled; mailbox connect refused; `/orgs` → `/demo/dashboard` | Fixtures only |
| Model not configured | "No model is connected / worked example" notices in onboarding, Analyze, `/discover`; results not storable as live | – |
| Rate limited (AI) | `RateLimited` block with absolute retry time (no retry button) | Wait |
| Read-only role (viewer) | Controls hidden, disabled with Note, or aria-disabled with tooltip explaining why; Analyze shows PermissionDenied | – |
| Engine not scheduled | Warnings on Sources, Learn, Engine; "Scan now"/"Run an analysis" disabled with reasons | – |
| Session expired mid-action | Server actions return "Your session expired. Sign in again." / "You are no longer signed in." | Manual navigation to `/login` |
| Magic link expired/used | Silent redirect to `/login?error=…` (M-01) | Login form |
| Long lists | Opportunities capped at `LIST_LIMIT` with a status notice; Imports capped at 1,000 rows | – |
| Destructive actions | ConfirmButton double-click (4 s window) everywhere except: Sources remove (single click + Undo), Privacy erase/delete (type-to-confirm), Recommended source "Dismiss" (single click, no undo) | – |

---

## 14. Unresolved or broken flows

### 14.1 ⚠️ FLOW MISMATCH register

| ID | Where | Current behaviour | Expected behaviour | Fix needed |
|---|---|---|---|---|
| – | – | **No open mismatches.** | – | – |

Fixed and removed from the register: **M-01** (login explains each `?error=` code), **M-02** (`/welcome?new=1` creates a new workspace), **M-03** (the workspace last opened is remembered), **M-04** ("Connect a mailbox" → Outreach), **M-05** (Skip marks the saved search due and opens the workspace, saying when nothing runs the engine), **M-06** (a finish failure is shown, not lost to navigation), **M-08** (re-research reuses the session's workspace), **M-09** (Goals and ICP steps reload saved answers), **M-10** (every DomainInput honours `publicResearchEnabled()`), **M-12** (ICP proposal from decisions), **M-13** (a created ICP is selected for editing), **M-14** (an active ICP created in Settings builds its search), **M-15** (editing a live rule says it stays live), **M-16** (invite sign-out is a POST form). **M-17**, on opportunity detail, opening Assign or Add to campaign left an open Disagree panel open (`OpportunityActions.tsx`); the panels are now one exclusive state. **M-07**. Success messages lived inside panels that unmount on success (Opportunities EnrollPanel, Companies CompanyForm, Sources SourceForm); each now hands its message to the parent, which shows it after the panel closes. **M-11**. "Analytics" opened a model-spend page; Learn now has **Performance** (outcome analytics) and spend moved to Operate as **AI spend**.

### 14.2 Gaps & dead ends (not mismatches, but undefined or incomplete flows)

- **Inbox:** an edited draft's added sentences are not re-checked against evidence; the **Edited by a person** badge says so.
- **Needs you:** snoozes are personal and time-boxed (≤ 30 days); there is deliberately no permanent dismiss. An item that is still true comes back.
- **Billing:** no checkout anywhere (stated explicitly on the pricing section).
- **Google OAuth sign-in** is implemented and shown only when `NEXT_PUBLIC_AUTH_GOOGLE=true`.

Closed since the last sync (verified in code): "Check your email" has **Resend** and **Use a different address**; Outreach has mailbox **Disconnect**, a per-campaign **Show who's enrolled** list (parked enrollments say why, with resume/stop), and strips `?mailbox_connected=` after showing it; Team pending invites keep a **Copy link** and approved join requesters are emailed (`join_approved`); the Opportunities list opens on the role's default filter; ICP settings use the onboarding size and region options; Analyze no longer re-inserts identical evidence; Memory has a subject picker; Companies has a detail page; Product settings lists every product; the landing page has a mobile menu; Learn and Sources judge engine readiness the same way.

---

## 15. Cross-page flow reference

### 15.1 Page reachability matrix

| Page | Reached from | Leads to |
|---|---|---|
| `/` | Direct, logos, account menu, error/404/503 pages, legal back links | `/login`, `/signup`, `/discover`, `/for/*`, `/compare/*`, legal, `continueTarget` |
| `/discover` | DomainInput | `/signup?d=`, `/login`, `/` |
| `/login` | Many (see §3.1) | Email → `/auth/callback` → destination |
| `/signup` | Start free, discover, DomainInput (research off), invite gate | Same as login |
| `/welcome/*` | Callback (new user), SetupCard, `/orgs` Finish setup, `continueTarget`, invite (new user), dashboard PersonalStartCard (→ `/welcome/company?org=`) | Next step, `/welcome/start` (§4.1b), `/{org}/dashboard`, `/{org}/analyze?url=&run=1`, `/{org}/imports`, `/{org}/settings/*`, `/{org}/team` |
| `/orgs` | Switcher, account menu, callback (multi) | `/{slug}/dashboard`, `stepPath`, `/welcome?new=1` |
| `/{org}/dashboard` | Home rail, callback, onboarding finish, `/orgs` | Opportunities (filtered), detail, companies, analyze, sources, outreach, inbox, pipeline, learn, settings/icp, settings/scoring, imports |
| `/{org}/opportunities` | Hunt rail, dashboard, companies `?company=`, detail back | Detail (row and "Also fits" chips), analyze, sources |
| `/{org}/opportunities/{id}` | List (row, Also fits), dashboard why-now, pipeline, assignments, review, analyze "Open it", learn citations, Needs you (Draft `?ask=write#ask`, find a contact `#decision-makers`), outreach log | List, external domain/LinkedIn/mailto, learn (nudge) |
| `/{org}/companies` | Hunt rail, dashboard | `/companies/{id}`, `/opportunities?company=` |
| `/{org}/companies/{id}` | Companies (name link) | Opportunity detail, external LinkedIn |
| `/{org}/analyze` | Hunt rail, dashboard, opportunities | Detail ("Open it") |
| `/{org}/imports` | Hunt rail, onboarding building/review, dashboard first action | – (companies appear on `/companies`) |
| `/{org}/outreach` | Engage rail, dashboard, OAuth return, outreach log | Google/Microsoft consent (external), outreach log |
| `/{org}/outreach/log` | Engage rail, Outreach header | Opportunity detail, inbox threads, outreach, needs you (empty state) |
| `/{org}/needs-you` | Engage rail (count), dashboard rail header, outreach log (empty) | Inbox threads/drafts, opportunity detail (incl. `?ask=write#ask`, `#decision-makers`), learn, sources, opportunities, performance (`#goals`, Set a goal) |
| `/{org}/inbox` | Engage rail, dashboard, Needs you items, opportunity timeline (email subjects) | Opportunity detail (thread company link) |
| `/{org}/pipeline` | Engage rail, dashboard | Detail |
| `/{org}/performance` | Learn rail, Needs you (Set a goal) | Opportunity detail (segment drill-down, stalled), `/analytics`, CSV export, share report |
| `/{org}/performance/report` | Performance Share report | Performance; browser print |
| `/{org}/analytics` | Operate rail, Performance | – |
| `/{org}/intelligence` | Learn rail | – |
| `/{org}/learn` | Learn rail, nudges | Detail, sources, settings/scoring, memory |
| `/{org}/memory` | Learn rail, learn, Ask Huntloop (proposed memory) | External source URLs |
| `/{org}/assistant` | Learn rail | Cited records (opportunity, company and other detail pages), its own conversations (`?c=`), memory, settings/you |
| `/{org}/demand` | Learn rail | – (shipped themes surface in Needs you) |
| `/{org}/settings` | Settings rail, account menu, privacy links, "Connect a mailbox" (M-04) | – |
| `/{org}/settings/product` → `/opportunities?product=`, `/settings/icp` · `/icp` · `/scoring` · `/integrations` · `/privacy` | Settings/Company rails, account menu (integrations, privacy), nudges, review | `/orgs` (workspace deleted), `/login` (account deleted), `/settings` |
| `/{org}/sources` | Company rail, dashboard, action rail, learn | – |
| `/{org}/competitors` · `/competitors/{id}` | Company rail | Detail, back to list |
| `/{org}/team` · `/team/assignments` | Team rail, review "Invite a teammate" | Detail (assignments) |
| `/{org}/ops` | Operate rail | – |
| `/{org}/exchange` and `/exchange/*` (§11B, flag) | Exchange rail, Exchange emails, Stated need evidence | Requests, introductions, supplier profile, opportunity detail |
| `/invite/{token}` | Out-of-band link | `/signup?next=`, `/{slug}/dashboard`, `/welcome` |
| `/unsubscribe/{token}` | Email footer / one-click API GET | Terminal confirmation |

### 15.2 Global actions available on every workspace page
Jump-to (⌘K/Ctrl K or top-bar search) · Keyboard shortcuts (`?`) · Account menu (theme, settings, integrations, switch workspace, home, sign out) · Workspace switcher (`/orgs`) · Sidebar rails/panels · Skip link · Mobile drawer (☰) · SetupCard (while onboarding incomplete) · Feedback link (if configured).

### 15.3 Core loop (end-to-end)

```mermaid
flowchart LR
  subgraph Acquire
    L["/ landing"] --> DI["DomainInput"] --> DC["/discover"] --> SU["/signup?d="]
    L --> SU2["/signup"]
  end
  SU --> CB["/auth/callback"]
  SU2 --> CB
  CB --> ON["/welcome → company → goals → icp → sources → building → review"]
  ON --> DB["/{org}/dashboard"]
  DB --> OP["Opportunities → detail"]
  OP -->|"Add to campaign"| OUT["Outreach campaign (sequence, autonomy)"]
  OUT --> ENG["Engine tick drafts/sends"]
  ENG --> IN["Inbox: Approve / Reply"]
  IN --> PL["Pipeline stage changes"]
  OP -->|"Disagree"| LEARN["Learn: Run an analysis → Accept finding"]
  PL --> LEARN
  LEARN -->|"inactive rule"| SC["Settings → Scoring: Turn on"]
  LEARN -->|"memory"| MEM["Memory"]
  SC -->|"Rescore"| OP
  MEM --> ENG
```

### 15.4 Modals, drawers and panels triggered from multiple places
| Surface | Triggers |
|---|---|
| Jump-to palette | Top-bar search button, ⌘K/Ctrl K |
| Keyboard shortcuts modal | Account menu item, `?` key |
| Mobile nav drawer | ☰ button; closed by scrim, Esc, navigation, jump |
| Enroll-in-campaign panel | Opportunities list (bulk) and opportunity detail (single), same server action |
| Look-alike preview (`LookAlikeResult`) | Onboarding ICP step and Settings → ICP |
| LearningNudge | Dashboard (all kinds) and opportunity detail (rejection-streak only), shared dismissal key |
| Assign owner | Opportunity detail and Team → Assignments, same `assignOpportunityAction` |


---

## 16. Product roadmap

> **Status of this section:** a plan, not current behaviour. Nothing in §16 exists in the code yet unless its status column says so. Sections §0–§15 remain the record of what the app does **today**; when a roadmap item ships, its behaviour is documented in the relevant §0–§15 entry in the same commit, and its row here moves to **Shipped** with the commit hash.
>
> **Origin:** produced 2026-10-06 from (a) a benchmark of Kima BD OS (`kimacrm.xyz`, a single-company internal BD tool) and (b) an inspection of this repository at `main` @ `2bc4196`. Schema `0001`–`0036`, `packages/{ai,jobs,db,crm,providers,ui}`, `apps/web`, the master context, `audit/ROADMAP.md` and `audit/BACKLOG.md`. The request that commissioned it called the product "TruChat"; every capability it listed (Gmail/Outlook, warm-up, autonomy levels, HubSpot, scoring rules, failed-job retry) is Huntloop's, so this plan is for Huntloop.
>
> **Relationship to other plans:** `audit/ROADMAP.md` (R0–R6) is the engineering-hardening roadmap and is complete except provisioning items. The master context §68 phases describe the original product vision. This section is the next product roadmap and is consistent with both: it mostly finishes what master context §26–§30, §46–§47 and §64–§65 already asked for, using data the schema already collects.
>
> **Kima is a benchmark, not a spec.** Nothing here copies Kima's UI, layout, navigation, branding or workflows. Kima was used only to find the *user problems* a BD tool must solve after discovery.

### 16.0 Status legend

`Planned` · `In progress` · `Shipped (<hash>)` · `Deferred` · `Rejected`.

**Current status (2026-10-08):** everything below, §16.3-K and §16.3-L is on `main` as release **0.1.0**, and migrations `0040`–`0045` are applied to production. *(History as of 2026-10-06:)* P0-1, P0-2, P0-3 and all of P1 are **Shipped** on branch `feat/daily-loop-roadmap` (migration `0037_daily_loop.sql`; behaviour documented in §1.1.3, §6.5–6.6, §7.1.2, §8.2, §8.3, §10.1, §10.7, §14). P0-4 (M-11), **P2** and **P2B** are **Shipped** too (migration `0038_discovery_backpressure.sql`; §9.1, §9.1b, §10.5, §11.3). **P3** (competitors, brief sections, deal value, notifications, Memory scope picker. `0039`, `0040`; §7.1.2, §9.4, §10.5b), **P4** (Ask Huntloop. `0041`; §9.5), **P5** (product list, company page; §10.2, §7.2.1) and **P6** (prospect demand. `0042`; §9.6. PDF/DOCX Memory ingest; §9.4, and learning over competitors and demand, `0043`; §9.3) are **implemented on branch `feat/p3-p6-roadmap` (PR #2, commit `7c16a64`), not yet merged or deployed; migrations `0040`–`0043` are not yet applied to production**. Defects found on the way are recorded in §16.8.

### 16.1 Diagnosis: what the audit actually found

The most important finding is not a missing feature. **Huntloop already collects most of the data a better product needs, and shows almost none of it.** The engine and schema run several releases ahead of the UI.

| # | Finding | Evidence in the code | Consequence for the user |
|---|---|---|---|
| D1 | Performance views exist and nothing reads them | `angle_performance`, `discovery_performance`, `persona_performance` (`0018`); `pipeline_throughput`, `spend_by_period`, `provider_health` (`0019`). Zero references in `apps/web` | "Analytics" shows AI spend only (M-11). The user cannot tell which sources, searches, personas or angles produce meetings |
| D2 | Competitor intelligence is fully modelled, partly computed, and completely invisible | `competitors`, `competitor_profiles`, `competitor_evidence`, `company_competitor_signals` (`0015`, `0021`); `resolve_competitor_mentions` is enqueued whenever a scan adds evidence about a company (`scan-source.ts:382`); **nothing enqueues `research_competitor`** (an orphaned handler, the same class of defect as MAP-001); no screen, prompt or scoring rule reads competitor signals | Huntloop may already know a prospect uses a competitor and never tells the salesperson, the message writer or the agent |
| D3 | No relationship history | Activity exists only in fragments: `messages` (email), `message_events`, `outcomes` (one row per kind), `human_overrides`, `opportunities.status` (no history), `conversations` (agent). No table records a stage change, a LinkedIn message, a call or a note | The opportunity page has no "what has happened" section (master context §47 asks for Outreach, Conversation History, Activities). Time-in-stage and channel reporting are impossible |
| D4 | Email is the only channel Huntloop can see | `contact_points.kind` allows `linkedin`, but there is no activity model; Inbox is email-only | Founder-led sales happens largely on LinkedIn and calls. That work is invisible to the pipeline, the learning loop and "Needs you" |
| D5 | "Needs you" is four counts, not a queue | `dashboard.ts attentionItems` → replies waiting, approvals, failing sources, stale scores. No follow-ups, no next steps, no snooze (`onDismiss` unwired); sidebar attention counts supported but never populated (§14.2) | The product does not say what to do next beyond "go look at the inbox" |
| D6 | Recommended action is a fixed four-case rule | `opportunity-map.ts recommendedAction(priority, hasBuyer, hasTrigger)` ignores replies, outreach, stage and age | An opportunity at meeting stage, with a reply, can still say "Reach out now, while the trigger is fresh" |
| D7 | Loss and disqualification reasons are modelled but never captured | `outcomes.reason` and `outcomes.kind = 'disqualified'` exist (`0018`); `setOpportunityStatusAction` writes `lost` with no reason; nothing writes `disqualified` | The learning loop's most informative negative labels are thrown away; product-demand intelligence has no raw material |
| D8 | Research the page never shows | `company_problems` and `company_gaps` (`0003`) are not read by `getOpportunity`; `companies.tech_stack`, `funding`, `leadership` are not rendered | "What they use" and "what's wrong" are thinner on screen than in the database |
| D9 | The agent sees less than the page | `sales_agent` input is narrative + evidence only (`sales-agent.ts AgentInput`): no memories, outreach history, reply classifications, competitor signals or stage | "Prepare me for a meeting" cannot use the conversation that produced the meeting |
| D10 | Multi-product is a schema capability blocked by app conventions | `products` is multi-row; `icps.product_id`, `campaigns.product_id`; opportunity uniqueness is already `(org, company, icp)`. But `activateIcpAction` deactivates every other ICP, `score-opportunity.ts` reads the newest active ICP, and Product settings edits `products[0]` only | A company with two products must pick one; "also fits product B" cannot be expressed |
| D11 | Inbox approval is approve-only | §8.2 / §14.2: no edit and no reject for drafts; threads do not link to their opportunity; `assignThreadAction` is unused | The approval workflow, a core safety feature, forces approving copy you would change or leaving it to rot |
| D12 | No review backpressure on discovery | Credit budgets per query and per org (`0014`, providers budget), `MAX_AUTO_RESEARCH = 25`; nothing pauses discovery when the untriaged queue is already full | Spend keeps producing opportunities nobody will read |

**Through the user's goal.** Where Huntloop currently costs the user effort:

- **Unnecessary steps:** Needs you → Inbox → find the thread → no link to the opportunity → back to Opportunities for context. Approve-only drafts force workarounds in the mail client.
- **Missing context:** no timeline on the opportunity, no competitor context, and an agent that cannot see outreach or memory.
- **Manual work with no payoff:** LinkedIn and calls are tracked outside Huntloop, so the pipeline is wrong and learning ignores them.
- **Information lost:** loss reasons, disqualification reasons, stage timing, objections raised in replies.
- **No next step:** the recommendation ignores state, there are no follow-up due dates, and nothing says "this went quiet".

### 16.2 Non-negotiables for every phase

**Preserve, and regression-test, everything below.** A phase that weakens one of these does not ship.

| Area | Where it lives | Guard |
|---|---|---|
| Auth, sessions, magic link | `proxy.ts`, `app/auth/*`, §0, §3 | e2e `routing.spec.ts`, `smoke.spec.ts` |
| Roles (owner / admin / member / viewer) | `lib/data/membership.ts`, RLS `has_org_role` | New tables use the standard `tenant_read` / `tenant_write` pair; viewers get read only; `mutate(minRole)` |
| Multi-tenancy | RLS on every table, `OrgScope`, `requireOrgId` | `verify-migrations.ts` RLS assertions per new table; cross-tenant id tests for every new citation enum |
| Onboarding and ICP | `(onboarding)`, `settings/icp`, `followActiveIcp` | Unchanged until Phase 5; Phase 5 extends, never replaces |
| Gmail / Outlook, warm-up, sending quotas | `jobs/mailbox/*`, `send-message.ts`, `0017`, `0033` | Activity projection is trigger-based and **cannot fail a send** (§16.5.2) |
| Autonomy levels and approval | `campaigns.autonomy_level`, `advance-enrollments.ts:181`, Inbox approve | Nothing new sends. AI output that can become outbound goes through the existing draft → approve path |
| Unsubscribe and suppression | `/unsubscribe`, `record_unsubscribe`, `is_suppressed` | Manual logging never bypasses suppression; Needs you never suggests contacting a suppressed address |
| GDPR export / erase | `settings/privacy`, `erase_contact` RPC, `purge_contact_data` | Every new table holding person data joins export, erase and retention in the same migration |
| Evidence-backed claims, FACT / INFERENCE / UNKNOWN | `evidence` constraints (`0002`), `ClaimBadge`, closed citation enums in AI tasks | New AI tasks cite from closed sets; inferences render as inferences; recommendations are labelled as recommendations |
| Scoring rules | `packages/db/src/rules.ts`, `settings/scoring` | New rule fields extend `RULE_FIELDS`; proposed rules are still saved inactive |
| HubSpot | `packages/crm`, `sync-hubspot.ts` | Untouched until an explicit integration phase |
| Failed-job retry | `ops`, `job_dead_letters`, `retryJobAction` | New jobs register in `registry.ts` and inherit retry and dead-lettering |
| Memory and learning | `memories`, `learning_runs`, `learning_findings`, `learn/actions.ts` | **No AI output becomes durable memory or an active rule without a human accept.** AI-derived generalisations become `learning_findings` proposals |
| Spend and rate limits | `lib/ai/budget.ts`, `lib/rate-limit.ts`, audit `SEC-SPEND` / `SEC-RATELIMIT` / `SEC-QUOTA` | Every new model call goes through the `lib/ai/*` wrapper pattern |
| Demo-mode honesty | `load()` live and demo branches, audit `FEAT-FIXTURE` / `FEAT-DEMO` | Every new loader has a demo branch derived from fixtures; no invented figures |

**AI rules applied throughout** (master context §7, §62, §77):

1. Four labels, never blurred: **Fact** (observed at a source, has `source_url`), **Inference** (derived by a model or rule, shows its basis), **Unknown** (looked, could not establish), **Recommendation** (what to do, with the inputs it was derived from).
2. Citations are ids from a closed per-call set (the `sales_agent` / `analyze_performance` mechanism), so citing an ungathered fact or another tenant's row is unrepresentable.
3. Numbers in any AI narrative come only from computed metrics passed in. The model may connect them, never produce them.
4. A user's chat text is untrusted input and can never become a claim (`wrapUntrusted`).
5. Durable changes (memory, rule, ICP, discovery query, competitor, demand-theme status) always require an explicit human accept.

### 16.3 Master roadmap

Each area: current state → Kima insight (the underlying problem only) → Huntloop solution → why it is better → what it needs. Complexity: **S** ≤ 3 days · **M** ≤ 2 weeks · **L** ≤ 4 weeks · **XL** > 4 weeks. These assume one engineer and exclude review; treat them as a floor.

#### A. Relationship activity ledger (foundation): Phase 1 · **L** · worth building: **yes, it enables everything else**

- **Current:** fragments (D3). Stage changes leave no history; non-email touches cannot be recorded.
- **Kima insight:** a BD person needs every touch on every channel in one place, marked replied or no response, to know what to do next and what works. Kima does this with free-text "reachout" records disconnected from its pipeline.
- **Huntloop solution:** one append-only `activities` ledger per opportunity, company and person. System activity (emails sent and received, bounces, stage changes, priority band changes, assignment, overrides) is **projected by database triggers** from the tables that already hold it, so no sending or syncing code changes. Human activity (LinkedIn message, call, meeting, note, other channel) is logged in two clicks from the opportunity page or a Needs you item, with an optional next step.
- **Why better:** one timeline that is complete by construction rather than by discipline; email activity cannot be forgotten; manual touches feed the same reporting, queue and learning loop as email; idempotent projection means re-running a backfill cannot duplicate rows.
- **Dependencies:** none. **Data:** existing `messages`, `message_events`, `outcomes`, `human_overrides`, `opportunities`; new `activities`. **Events:** `email_sent`, `email_received`, `email_bounced`, `email_unsubscribed`, `stage_changed`, `priority_changed` (band changes only), `owner_changed`, `override_recorded`, `outcome_recorded`, `note`, `call`, `meeting`, `linkedin_message`, `linkedin_connect`, `other_touch`.
- **Architecture:** a read-model ledger, not a second source of truth. `messages` stays authoritative for email and `activities.ref_type` / `ref_id` points at it. Trigger functions are `security definer`, exception-isolated, and idempotent on `(org_id, ref_type, ref_id, kind)`.
- **Outcome:** "what has happened with this account" is answered on one screen, for every channel.

#### B. "Needs you" → an intelligent daily action queue: Phase 1 · **M** · worth building: **yes, highest user value**

- **Current:** four derived counts linking to list pages (D5). No follow-ups, next steps, snooze or ownership filter.
- **Kima insight:** BD work is a queue (replies to answer, follow-ups due, hot leads to act on) worked top-down each morning. Kima splits it across "Today's Plan", a floating overdue panel and a dashboard, and the pieces disagree with each other.
- **Huntloop solution:** keep the name and place ("Needs you", the dashboard's right rail, plus a full `/{org}/needs-you` page). Make it **one ranked list of individual items**, each with *what*, *why it is here* (inputs, ages, evidence count), *the suggested action*, an inline primary action where safe, and **Snooze** (persisted per user). Item types, ranked by a deterministic, explained score (urgency × value):
  1. Reply waiting: last message inbound; `positive` and `needsHuman` classifications first; `wrong_person` suggests finding the right contact.
  2. Draft awaiting approval: inline Approve / Edit / Reject (needs P0-1).
  3. Next step due: user-set `next_step_due_at` reached.
  4. Gone quiet: last outbound touch on **any channel** at least N business days ago, nothing inbound since, and not in an active sequence (sequences run their own follow-ups). N is a workspace setting, default 4.
  5. Hot and untouched: HOT, trigger fresher than 14 days, no owner or no touch.
  6. Late stage without a next step: `meeting` or `proposal` with no next step set.
  7. Learning proposals waiting: pending `learning_findings`.
  8. System health: failing sources and stale scores (today's items, ranked last).
  A **Mine / Unassigned / Everyone** filter defaults from the role's personalisation `defaultFilter` (computed today and never used, §14.2). The sidebar attention count is populated from the same builder.
- **Why better than Kima:** one queue instead of three surfaces; every item explains itself; actions complete in place; it is team-aware and respects sequences instead of double-chasing; ranking needs no AI, so it is free and auditable.
- **Dependencies:** A (activity ages), P0-1 (draft edit / reject), P0-2 (thread → opportunity link). **Data:** activities, threads / messages / classification, opportunities (priority, owner, status, next step), `company_triggers`, `learning_findings`; new `attention_snoozes` and `opportunities.next_step*`.
- **Architecture:** a pure ranking module (`needs-you-rank.ts`, unit tested) fed by a bounded loader. It replaces `dashboard.ts attentionItems`. No new jobs.
- **Outcome:** the user opens Huntloop and knows the next five things to do, and why.

#### C. Opportunity page as a decision brief: Phase 1 (timeline, next step) and Phase 3 (intelligence) · **M + M** · worth building: **yes**

- **Current:** strong evidence discipline (§7.1.2), but no history, no competitor context, `company_problems` / `company_gaps` unread, and a recommendation that ignores state (D6, D8).
- **Kima insight:** a salesperson wants one page that answers who they are, what to sell them, why now, what they use today, what could be displaced, and what to do next. Kima's lead page answers most of these in long AI prose with weak provenance.
- **Huntloop solution:** reorganise master context §47's sections into a brief, keeping evidence before the pitch:
  - **Header:** verdict, score, stage, owner, and **Next step** (editable, with a due date), which replaces the static Recommended strip. With no next step set, show a **state-aware recommendation** derived from stage, latest activity, reply classification, buyer and trigger, with its inputs listed ("They replied positively 2 days ago and nobody has answered").
  - **Who they are:** what they do, size, region, and funding / leadership where researched.
  - **Why they fit:** ICP criteria matched, not matched or unknown, computed from the ICP and company facts rather than prose.
  - **Why now:** triggers with freshness (exists).
  - **What they use:** current approach + `company_competitor_signals` (uses / evaluating / former / partner / mentions, each with its evidence excerpt) + `tech_stack`. A displacement angle appears only for `uses` or `former` with evidence; `partner` is labelled as not competitive.
  - **Problems and gaps:** `company_problems` (with severity) and `company_gaps` (with current approach), with evidence.
  - **Strength:** score dimensions explained, confidence, and **what would raise confidence**. Each Unknown becomes a one-click "Research this" request (existing `research_requested_at` seam).
  - **Who to talk to** (exists).
  - **Activity:** timeline + Log activity (Phase 1).
  - **Agent:** upgraded context (Phase 3).
- **Why better:** every section is sourced, computed or labelled unknown; the page is a research to-do list as well as a selling one; history and next step sit beside the evidence.
- **Dependencies:** A, B (next step), D (competitor data). **Data:** existing tables + activities. **Architecture:** `getOpportunity` gains bounded sub-queries; `recommendedAction` moves to a pure, tested module.

#### D. Competitor intelligence that changes discovery and outreach: Phase 3 · **L** · worth building: **yes, distinctive and mostly built**

- **Current:** D2. Schema, a profile research task and a deterministic mention resolver exist; there is no UI, `research_competitor` is never enqueued, and nothing consumes the signals.
- **Kima insight:** per product: who competes, their weakness, our edge, and *their customers as prospects*. Kima's weaknesses and edges are unsourced AI text.
- **Huntloop solution:**
  1. **Settings → Competitors** (Company section): list (name, domain, tier, origin); add and dismiss; accept `proposed` competitors; human-owned `our_advantage` / `their_advantage`; **Research** (a request column + a `schedule_followups` branch → `research_competitor`, the established seam); a profile view showing each field's claim kind and evidence.
  2. **Opportunity "What they use"** card (C) from `company_competitor_signals`.
  3. **Outreach and agent:** `personalize_message` and `sales_agent` receive competitor signals and profile claims as citable evidence ids. Tier decides whether naming is allowed: direct only with `uses` evidence and a human-written `our_advantage`; adjacent, incumbent and DIY never named.
  4. **Scoring:** new rule fields "Uses competitor", "Recently left a competitor" and "Evaluating a competitor" in `RULE_FIELDS`. User-authored and testable with the existing `previewRuleAction`.
  5. **Discovery:** competitor `customer_examples` that carry evidence become *proposed* companies to research (opt-in per competitor, budget-bounded, never auto-contacted).
  6. **Win / loss:** "lost to competitor" (captured in Phase 1) is aggregated per competitor on its profile and in Performance.
- **Why better:** sourced or silent. A competitor weakness Huntloop cannot cite is not shown, and signals change scoring and copy instead of sitting on a reference page.
- **Dependencies:** A (loss reasons), C. **Data:** all existing tables; new `competitors.research_requested_at` and `competitors.prospect_customers`. **Architecture:** no new AI task; two prompt-input extensions with closed citation sets; one sweeper branch.

#### E. Performance intelligence that explains, not just displays: Phase 2 · **L** · worth building: **yes**

- **Current:** D1. Analytics = AI spend (M-11).
- **Kima insight:** BD people report upward monthly and need funnel rates, time to reply, channel mix, goals and exports. Kima shows these as separate dashboards plus an AI summary.
- **Huntloop solution:** `/{org}/performance` replaces "Analytics" in Learn (AI spend moves to Operate):
  - **Funnel** for a period: discovered → qualified → contacted → replied → positive → meeting → proposal → won, with conversion and **median time between stages** (from the Phase 1 ledger; outcomes supply dates from before the ledger).
  - **Breakdowns**, each drilling down to the opportunities behind the number: source and discovery search (`discovery_performance`), ICP / product, trigger type, persona (`persona_performance`), angle (`angle_performance`), and channel and owner (ledger).
  - **Cost per outcome:** `ai_runs` + `provider_calls` spend joined to outcomes, giving cost per qualified opportunity and per meeting, by source. Kima cannot do this; Huntloop already records both halves.
  - **"What changed" insights**, computed deterministically: period-over-period and segment-vs-baseline differences that pass a minimum sample and a confidence-interval test (Wilson), each citing the metric and its opportunities. Below the threshold the page says "not enough data", never a trend.
  - **Optional narrative** (one AI task, `explain_performance`): receives only computed metric ids and values; its schema forbids numbers that are not in the input; labelled inference; generated on demand and spend-guarded.
  - **Goals** (workspace and per user: touches per week, meetings per month) shown as pace, not gamification.
  - **CSV export** of every table (`lib/csv.ts` exists) and "Copy as summary" for a manager update.
  - **Team view** for owners and admins: per-owner funnel and response rates (master context §28).
- **Why better:** explanations are statistically honest and traceable to the rows behind them; spend and outcomes share one view; learning findings link from the metric that motivated them.
- **Dependencies:** A for stage timing and channels. A first slice can ship on existing views before the ledger has accrued history. **Data:** existing views + ledger; new optional `opportunities.estimated_value_cents` for pipeline value. **Architecture:** aggregates as `security_invoker` views or RPCs (PostgREST has no group-by), indexed on `(org_id, kind, occurred_at)`.

#### F. Review capacity and intake quotas: Phase 2B · **S–M** · worth building: **yes, protects spend**

- **Current:** D12. Credit budgets bound cost per run; nothing bounds attention.
- **Kima insight:** "the agent pauses when the queue is full". Discovery should stop when nobody can review its output.
- **Huntloop solution:** a workspace **review capacity** setting (max untriaged HOT + WARM, default 50). When it is exceeded, `schedule_discovery` skips the org and records why, and Sources and Needs you show "Discovery paused: N waiting for review" with Triage / Raise limit. An optional per-ICP daily intake cap. The Sources screen gains **yield** (evidence → opportunities → meetings per source, from `discovery_performance` and evidence attribution), and suggests pausing a source whose yield is still zero after N scans, filed as a `source_performance` learning finding for a person to accept. Ops gains a provider-health card from the existing `provider_health` view.
- **Dependencies:** none. **Architecture:** one guard in `schedule-discovery.ts` and one settings field.

#### G. Workspace co-pilot grounded in Huntloop's own data: Phase 4 · **L–XL** · worth building: **yes, after A–E exist**

- **Current:** `AgentPanel` per opportunity with schema-constrained citations, and no memory or history in its context (D9). `conversations` is unique per `(org, opportunity, user)`.
- **Kima insight:** "Where am I losing deals? What should I focus on today?" Users want to ask the pipeline questions in plain language. Kima's co-pilot "learns from corrections" by writing memories directly.
- **Huntloop solution:**
  - **A Phase 3 step first:** the per-opportunity agent receives a timeline summary, reply classifications, competitor signals, applicable memories (scope-filtered in `packages/db`) and the stage. Cheap and immediately useful.
  - **Workspace assistant** (new task `workspace_assistant`, a panel reachable from the top bar and Jump-to) with read-only tools over typed loaders: search opportunities, get a brief, get a timeline, Needs you, performance metrics, memories, rules, competitors, and source / engine health. **No web fetch.**
  - **Answer schema:** answer · citations as typed refs `{type: opportunity|evidence|metric|activity|memory|rule|competitor, id}`, validated against the ids the tools returned in this turn · unresolved · **proposed actions** (open a page, set a next step, create a draft for approval, propose a memory, propose a rule) that run only on an explicit click and only through the existing actions and approval paths.
  - **Learning from corrections, safely:** "Remember this" stores the user's own sentence as a `source = 'user'` memory after confirmation. Any generalisation the model infers is filed as a `learning_findings` proposal for Learn, never written as memory directly.
  - **Conversations:** add `conversations.scope` (`opportunity` | `workspace`) and make `opportunity_id` nullable with a check constraint; history is replayed as untrusted.
  - **Cost:** per-user rate limit, spend guard, caps on tool-result size, prompt caching, and the mid-tier model by default.
- **Why better:** answers trace to rows; it cannot invent a number, a claim or a memory; it acts only through approval paths. Voice is not needed, because browser dictation covers it.
- **Dependencies:** A, B, C, D, E. It is only as good as the read models it can call. **Architecture:** the first tool-using task in `packages/ai`; closed-set citation validation generalised from `citableClaims`.

#### H. Multi-product without hard-coding: Phase 5 · **L** · worth building: **conditional, build when a customer needs it**

- **Current:** D10.
- **Kima insight:** a company selling several products needs each lead matched to the right product(s), with "also fits" visible. Kima hard-codes its products into navigation.
- **Huntloop solution:** products are data. Product settings becomes a list. **Several ICPs can be active**, each optionally bound to a product; the engine scores a company against every active ICP and produces at most one opportunity per `(company, icp)`, a uniqueness that already exists. Opportunity pages show **Also fits** chips linking sibling opportunities. Opportunities, Pipeline, Needs you and Performance gain a product filter. Sources already carry `icp_id`; campaigns already carry `product_id`.
- **Risks to design for:** contacting one company twice for two products (enforce the existing company-level caps from `0017` across campaigns, with tests); double counting (dashboards must count distinct companies where they mean companies); discovery spend splitting (per-ICP budgets already exist on `discovery_queries`).
- **Why better:** no per-product UI sprawl: one company, several opportunities, one relationship timeline at company level.
- **Dependencies:** A (company-level timeline), E (product breakdowns). **Architecture:** changes to `activateIcpAction`, `followActiveIcp`, ICP loading in `score-opportunity.ts`, `first-run.ts` and Product settings. A company page (a §14.2 gap) becomes the hub for companies with several opportunities.

#### I. Product-demand intelligence: Phase 6 · **M–L** · worth building: **yes, once A has captured reasons for a few months**

- **Current:** no capture (D7). `classify_reply` returns a label and summary only.
- **Kima insight:** what prospects say is missing, clustered and ranked by volume at risk, should drive the product roadmap. Kima's backlog was empty, because capture is the hard part.
- **Huntloop solution:** capture ships in Phase 1: loss and disqualification reasons with a category, "missing capability" text, the competitor lost to, and notes taggable as product feedback. Phase 6 adds: reply classification extended to extract objections and requests as **inferences citing the message**; a clustering job proposing **demand themes** (statement; kind: objection, request or blocker; linked activities, outcomes and messages; opportunities affected; pipeline value at stake); a person accepts, merges or rejects themes and sets their status (open / planned / shipped / won't). **When a theme is marked shipped, Needs you surfaces the lost and stalled opportunities that asked for it.** Kima never closes that loop.
- **Dependencies:** A (reasons, notes), E (value). **Data:** new `demand_themes` and `demand_signals`.

#### J. Learning and memory extensions: spread across Phases 3, 4 and 6 · **M** · worth building: **yes, incrementally**

- **Current:** accept / decline findings with closed citations (strong); Memory ingest of URL, PDF, .docx, .txt, .md and .csv, reviewed before saving; a named subject picker for non-org scopes (§9.4).
- **Kima insight:** teaching the agent should accept whatever the user has (PDFs, decks, screenshots, call notes), and conversations should yield durable knowledge.
- **Huntloop solution:** a scope picker instead of raw UUIDs (Phase 3); server-side PDF / DOCX text extraction with size caps (Phase 6); learning targets extended to competitors and demand (Phase 6, **done**. `0043`); "propose memory" from the co-pilot (Phase 4). Screenshots / vision deferred until users ask.

#### K. Personal mode, adaptive onboarding and the learning layer: phases K0–K6 · **L–XL** · worth building: **yes**

Full plan: [`docs/product/personalization-plan.md`](docs/product/personalization-plan.md). Branch `feat/personal-learning`, migration `0044_personal_learning.sql`.

- **Goal:** an individual can start without "Research my company"; Huntloop asks only what a task needs, when it needs it; it learns how each person works and needs less instruction over time; it keeps **stated**, **learned**, **task-only** and **long-term** knowledge apart; people can see, correct, pause and delete what it learned.
- **Rules:** a learned item always cites ≥ 3 of the person's own actions (never content they read); **low-risk** items (style, format, layout) apply themselves, labelled, with undo; **high-risk** items (targeting, ICP, scoring, sources, cadence) are only ever proposed; precedence is task instruction > stated > learned > opportunity > account > workspace; personal preferences are private and reach the workspace only when their owner shares them and an admin promotes them.

| Phase | Contents | Status |
|---|---|---|
| **K0** Foundations | `0044`: personal memories private to their subject (RLS), `memories.origin / category / risk / status / applies_to / support / contradicts / shared_at / promoted_from`, `preference_signals`, `memory_evidence`, `preference_state`, `user_questions`, `profiles.goals / learning_paused`, `organizations.workspace_kind`, `messages` and `conversation_messages.applied_memory_ids`, workspace export without colleagues' personal memories, `export_my_learning`. `resolvePreferences` (`packages/db/src/preferences.ts`) is the one selector; `applicableMemories` is a view of it. Drafts now read the **sender's** preferences (opportunity owner, or a one-person workspace's member) and record which memories they were written with | **Shipped** (this branch) |
| **K1** Individual entry | "What do you want to get done first?" after You (§4.1b); personal workspace without a website; Analyze `?url=&run=1` (§7.3); dashboard PersonalStartCard and personal goals (§6.3); a personal workspace becomes a company one through the company step. Feature-level prompts for what a feature still needs arrive with K4's question planner | **Shipped** (this branch) |
| **K2** Settings → You | §10.8: You told us / Learned / Waiting for you / Shared by teammates / Workspace policy; correct, pause, forget, share, promote; pause learning; reset; export. "Written with" on drafts (§8.2) and answers (§9.5); the assistant reads the asker's preferences; `recordSignal` (`lib/data/signals.ts`) is the single, pause-aware signal writer | **Shipped** (this branch) |
| **K3** Learn from corrections | Signals: draft edited (measured), rejected, **redraft with a note** (§8.2), assistant corrections (§9.5), score overrides and ruled-out companies with a reason. Hourly sweeper `schedule_preferences` → `learn_preferences` per person: `styleCandidates` (`packages/db/src/style.ts`, counted, ≥ 3 examples on ≥ 2 drafts) + `infer_preferences` (Sonnet, only for new typed notes, ≥ 3 cited); merged by key. Stated and declined items are never overwritten; style applies itself, targeting is proposed; evidence linked; signals kept 180 days. Dashboard LearningNewsCard (§6.3). Decay and contradiction from K0's `confidenceOf` | **Shipped** (this branch) |
| **K4** Just-in-time questions | §1.1.10: six typed questions on Dashboard, Inbox, Ask Huntloop and Analyze; `nextQuestion` (1 per screen, 3 handled per day, snooze 7 days, never repeats, skips what is known); answers become stated preferences in the catalog's words | **Shipped** (this branch) |
| **K5** Broader learning | **Shipped:** recurring questions as "Your usual questions" (§9.5); targeting proposals from overrides and losses (K3) with the ICP link (§10.8); answer format from corrections and the question (K3/K4). **Deferred:** learning research focus from which companies are analysed, and recurring-task digests. Both need usage tracking the product does not do today (§16.6 rejects time tracking); revisit with an explicit opt-in | **Partly shipped** (this branch) |
| **K6** Measurement | "Is it working?" on Settings → You (§10.8): change per approved draft this 30 days vs the previous 30, drafts edited, learned items in use, questions answered, "Not here" count. `changeRatio` in `packages/db/src/style.ts` | **Shipped** (this branch) |

#### L. Follow-ups from the second Kima review (2026-10-07) · **S–M each** · worth building: **yes, the daily loop first**

Screens from the same tool as §16.1 were checked item by item against the code. Most already exist in Huntloop in a stricter form; these are the gaps worth closing. New rejections are in §16.6.

| # | Item | Status |
|---|---|---|
| L1 | Opportunities: product filter and **Also fits** chips (§7.1.1) | **Shipped** (`37ebb22`) |
| L2 | Needs you: "Reached out today" against the daily share of the weekly goal; inline **Log touch** and **Draft** (§6.5–6.6) | **Shipped** (`37ebb22`) |
| L3 | Needs you items: one-line why-now and who to reach, or "No contact yet, find one" (§6.5) | **Shipped** (`37ebb22`) |
| L4 | Outreach log: every touch across channels, filter by channel / person / outcome, derived outcomes, one-click **Got a reply** (§8.1b). A hand-set "No response" was not built: the outcome is derived from the quiet period so it cannot disagree with the ledger | **Shipped** (`37ebb22`) |
| L5 | Products as readable cards (what it does, who it is for, open opportunities each) and "Draft from a website" for a new product, reusing onboarding's research step (§10.2) | **Shipped** (`37ebb22`) |
| L6 | Ask Huntloop: a "What it can see" panel (records, your preferences, workspace notes. No vanity counts) and a line saying it learns from corrections (§9.5) | **Shipped** (`37ebb22`) |
| L7 | Performance: by-product breakdown and a "Me" default by role (§9.1) | **Shipped** (`37ebb22`) |
| L8 | Pipeline cards: last touch, next step due, sequence progress (§8.3) | **Shipped** (`37ebb22`) |
| L9 | One print-friendly "Share report" view of Performance and competitors (browser save-as-PDF), not a reports menu (§9.1c) | **Shipped** (`37ebb22`) |
| L10 | Several saved Ask Huntloop conversations; optional product focus (§9.5, migration `0045`) | **Shipped** (`37ebb22`) |
| L11 | Bulk "archive stale" opportunities (§7.1.1); plus the review backlog by profile on Sources (§10.5) | **Shipped** (`37ebb22`) |
| L12 | Pipeline value from entered deal values: Performance card, share report, Pipeline columns (§9.1, §8.3) | **Shipped** (`37ebb22`) |

### 16.4 Phases

Ordered by user value × business value ÷ (dependency depth + regression risk), not by the order of the Kima audit.

| Phase | Name | Contents | Complexity | Depends on | Regression risk |
|---|---|---|---|---|---|
| **P0** | Prerequisites and quick wins | P0-1 Inbox draft **Edit** and **Reject** · P0-2 thread → opportunity link, wire `assignThreadAction` · P0-3 fix M-07 (success messages lost when a panel closes) · P0-4 fix M-11 (rename to "AI spend", move to Operate) | S–M (≈ 1 week) | – | Low |
| **P1** | The daily loop | A activity ledger · B Needs you queue · C timeline + next step + state-aware recommendation · loss and disqualification reasons · manual multi-channel logging | L (≈ 3 weeks) | P0 | **Medium** (triggers on send / sync tables) |
| **P2** | Performance intelligence | E: funnel, breakdowns, cost per outcome, honest insights, goals, CSV, team view | L (≈ 3 weeks) | P1 for timing and channel; a first slice can start on existing views | Low (read-only) |
| **P2B** | Review capacity | F | S–M | – (runs in parallel with P2) | Low–Medium (discovery scheduler) |
| **P3** | Intelligence depth | D competitors · C brief sections · agent context upgrade · Memory scope picker | L (≈ 3–4 weeks) | P1 | Medium (prompt inputs) |
| **P4** | Workspace co-pilot | G | L–XL | P1–P3 | Medium (new AI surface, cost) |
| **P5** | Multi-product | H + company page | L | P1, P2 | **High** (the engine's ICP model) |
| **P6** | Demand intelligence and learning extensions | I, J | M–L | P1 (data accrued), P2 | Low–Medium |

**Why this order.** P1 builds the event spine that P2, P3's win/loss, P4's grounding and P6's raw material all read, and it delivers the biggest immediate user value (knowing what to do next) with no AI cost or AI risk. P2 is next because it is read-only and fixes the product's most visible broken promise (M-11). Competitors (P3) come before the co-pilot because they are mostly built and because the co-pilot is only as good as the read models it can call. Multi-product (P5) is the riskiest engine change with the narrowest audience, so it waits for a customer who needs it. Demand intelligence (P6) needs months of captured reasons, so its capture ships in P1 and its analysis later.

### 16.5 Phase 1: deep technical mapping (with its P0 prerequisites)

#### 16.5.1 Scope

**In:** P0-1 to P0-4; the `activities` ledger with trigger projection and backfill; manual activity logging (LinkedIn message, LinkedIn connect, call, meeting, note, other channel); one next step per opportunity with a due date; loss and disqualification reasons; the ranked Needs you queue with snooze and an ownership filter; the opportunity Activity timeline; the state-aware recommendation; GDPR coverage; COMMAND.md updates.

**Out (later phases):** reporting screens, competitor UI, AI changes, multi-product, demand clustering, HubSpot activity sync, a task system beyond one next step per opportunity, and LinkedIn automation of any kind (manual logging only, see §16.6).

#### 16.5.2 Schema: migration `0037_activity_ledger.sql`

```sql
-- Sketch. The final SQL follows the house style of 0015 / 0034 (comments state the why).
create table activities (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references organizations(id) on delete cascade,
  opportunity_id uuid references opportunities(id) on delete cascade,
  company_id     uuid references companies(id) on delete cascade,
  person_id      uuid references people(id) on delete set null,
  kind           text not null check (kind in (
                   'email_sent','email_received','email_bounced','email_unsubscribed',
                   'stage_changed','priority_changed','owner_changed','override_recorded',
                   'outcome_recorded','note','call','meeting','linkedin_message',
                   'linkedin_connect','other_touch')),
  channel        text not null check (channel in
                   ('email','linkedin','phone','meeting','chat','other','system')),
  direction      text not null check (direction in ('outbound','inbound','internal')),
  actor_type     text not null check (actor_type in ('user','system','contact')),
  actor_id       uuid references auth.users(id) on delete set null,
  occurred_at    timestamptz not null,
  summary        text not null check (length(summary) <= 500),
  body           text check (body is null or length(body) <= 10000),  -- manual notes only
  ref_type       text check (ref_type is null or ref_type in
                   ('message','message_event','outcome','human_override')),
  ref_id         uuid,
  payload        jsonb not null default '{}'::jsonb,   -- e.g. {"from":"contacted","to":"replied"}
  origin         text not null check (origin in ('trigger','manual','backfill')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz,
  constraint activities_subject check (opportunity_id is not null or company_id is not null),
  constraint activities_manual_has_actor check (origin <> 'manual' or actor_id is not null)
);
create unique index activities_projection_key on activities (org_id, ref_type, ref_id, kind)
  where ref_id is not null;                       -- idempotent projection and backfill
create index activities_opportunity_idx on activities (org_id, opportunity_id, occurred_at desc)
  where deleted_at is null;
create index activities_company_idx on activities (org_id, company_id, occurred_at desc)
  where deleted_at is null;
create index activities_kind_idx on activities (org_id, kind, occurred_at desc)
  where deleted_at is null;                       -- Needs you and P2 reporting

create table attention_snoozes (
  org_id        uuid not null references organizations(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  item_key      text not null check (length(item_key) <= 200), -- e.g. 'quiet:<opportunity id>'
  snoozed_until timestamptz not null,
  created_at    timestamptz not null default now(),
  primary key (org_id, user_id, item_key)
);   -- RLS: a user reads and writes only their own rows

alter table opportunities
  add column next_step         text check (next_step is null or length(next_step) <= 280),
  add column next_step_due_at  timestamptz,
  add column next_step_set_by  uuid references auth.users(id) on delete set null,
  add column next_step_set_at  timestamptz;
create index opportunities_next_step_due_idx on opportunities (org_id, next_step_due_at)
  where next_step_due_at is not null and deleted_at is null;

alter table outcomes
  add column reason_category text check (reason_category is null or reason_category in (
    'no_need','no_budget','timing','chose_competitor','missing_capability',
    'no_response','not_a_fit','wrong_contact','other')),
  add column competitor_id uuid references competitors(id) on delete set null,
  add column recorded_by   uuid references auth.users(id) on delete set null;

alter table messages                            -- P0-1: human edits to AI drafts
  add column edited_by          uuid references auth.users(id) on delete set null,
  add column edited_at          timestamptz,
  add column original_body_text text;            -- the AI's text, kept only when edited

-- organizations.settings gains 'followup' -> {"quietAfterBusinessDays": 4} (validated in the app).
```

**Trigger projection.** Each function is `security definer` with `set search_path = public, pg_catalog`, and each body is wrapped in `begin … exception when others then raise warning …; return new; end`, so a projection failure can **never** abort the write that fired it.

| Trigger | Fires on | Writes |
|---|---|---|
| `messages_project_activity` | `after insert or update of sent_at on messages` | Outbound, when `sent_at` goes from null to a value: `email_sent`. Inbound, on insert: `email_received`. Opportunity from `messages.opportunity_id`, else `threads.opportunity_id`; person from `to_email` / `from_email` matched on `contact_points` when unambiguous |
| `message_events_project_activity` | `after insert on message_events` | `bounced` → `email_bounced`, `unsubscribed` → `email_unsubscribed`. Opens and clicks are deliberately not projected |
| `opportunities_project_activity` | `after update of status, priority, owner_id on opportunities` | `stage_changed` when the status differs; `priority_changed` **only when the band changes**, so rescoring within a band writes nothing and `recompute_scores` cannot flood timelines; `owner_changed`. `actor_type = 'user'` when `auth.uid()` is not null, otherwise `'system'` |
| `human_overrides_project_activity` | `after insert on human_overrides` | `override_recorded`, with the reason |
| `outcomes_project_activity` | `after insert on outcomes` | `outcome_recorded` for `disqualified` and `lost` (with the reason). Other kinds already show as stage changes |

**Backfill:** `public.backfill_activities(p_org uuid default null)` inserts from `messages` (sent and inbound), `message_events` (bounced, unsubscribed), `outcomes` and `human_overrides` with `origin = 'backfill'`, using `on conflict do nothing` on the projection key. The migration calls it once for all orgs, and it is safe to re-run. **Stage history from before the migration cannot be reconstructed.** The timeline shows a marker ("History before 6 Oct 2026 shows email and recorded outcomes only"), and P2 timing metrics use outcomes for earlier dates.

**RLS:** `activities` uses the standard `tenant_read` / `tenant_write` (member) pair. Updating or deleting a manual row is limited to its author or an admin through the server action, and deletes are soft. `attention_snoozes` is per user (`user_id = auth.uid()`).

**Privacy and retention, in the same migration:** `erase_contact` already redacts message bodies and must now also redact `messages.original_body_text`; it redacts `activities.body` and nulls `person_id` on the erased person's rows, and deletes manual activities whose only subject is that person; `exportContactAction` includes their activities; `exportOrganizationAction` includes all activities; `enforce_retention` (which prunes never-messaged contacts past `contact_retention_days`) reaches activities through the same person rule; messaged contacts are already exempt from it, so it touches few activity rows. The probe `migration_0037_applied()` is added to `doctor.ts`.

#### 16.5.3 Backend

| File | Change |
|---|---|
| `packages/db/migrations/0037_activity_ledger.sql` | New (above) |
| `packages/db/scripts/verify-migrations.ts` | RLS on both tables; constraints reject a manual row with no actor, an unknown kind and an oversize summary; **a raising projection does not abort a `messages` update**; running the backfill twice leaves the same row count; a recompute within a band writes no activity; a non-member cannot read another org's activities |
| `packages/db/scripts/doctor.ts` | Probe `migration_0037_applied` |
| `packages/db/src/types.ts` | `ActivityKind`, `ActivityChannel` and `ReasonCategory` unions, the single source of truth that zod reuses |
| `packages/db/scripts/seed.ts` | Seed activities, next steps and one lost reason so live screens are not empty |
| `packages/jobs/*` | **No changes.** Projection happens in the database. `verify-jobs.ts` is re-run unchanged to prove send and sync behaviour did not move |
| `apps/web/lib/validation.ts` | `logActivitySchema`, `nextStepSchema`, `outcomeReasonSchema`, `snoozeSchema`, `draftEditSchema` |
| `apps/web/lib/data/activity.ts` | New loader `getTimeline(org, {opportunityId or companyId}, cursor)`, 50 per page, with a demo branch from fixtures |
| `apps/web/lib/data/needs-you.ts` | New loader that gathers candidates with bounded queries (each ≤ 200 rows) and calls the ranker. It replaces `attentionItems` in `dashboard.ts`; the dashboard keeps its existing shape for the other sections |
| `apps/web/lib/data/needs-you-rank.ts` | **Pure** ranking and explanation, `rank(items, now, settings)`: no I/O, fully unit tested |
| `apps/web/lib/data/next-action.ts` | **Pure** state-aware `recommendedAction`, moved out of `opportunity-map.ts` with the old cases kept as fallbacks. Returns `{text, inputs[]}` |
| `apps/web/lib/data/opportunities.ts`, `opportunity-map.ts` | Load the next step, latest activity and latest reply classification, and map them to the new recommendation |
| `apps/web/lib/data/inbox.ts` | Expose each thread's `opportunityId` and company (P0-2) |
| `apps/web/lib/data/personalization.ts` | Export the role `defaultFilter` so Needs you defaults to Mine / Unassigned / Everyone |
| `app/(app)/[org]/opportunities/[id]/actions.ts` | `logActivityAction` (member and above), `setNextStepAction`, `clearNextStepAction`, `disqualifyAction` (writes an `outcomes` row of kind `disqualified` with its reason, and moves the priority to Ignore through the existing override path so learning sees one coherent event) |
| `app/(app)/[org]/pipeline/actions.ts` | `setOpportunityStatusAction` accepts an optional `{reasonCategory, competitorId, reason}` for `lost` and writes it to the `outcomes` row it already inserts |
| `app/(app)/[org]/inbox/actions.ts` | P0-1: `editDraftAction` (subject and body; keeps `evidence_ids`; records `edited_by` / `edited_at` and preserves the AI's `original_body_text`, so master context §27's "AI-generated vs human-edited" becomes measurable; the draft stays unapproved) and `rejectDraftAction` (soft-deletes the draft with a reason; the enrollment parks rather than silently advancing). P0-2: surface `assignThreadAction` |
| `app/(app)/[org]/needs-you/actions.ts` | `snoozeAttentionAction(itemKey, until)` and `unsnoozeAttentionAction` |
| `app/(app)/[org]/settings/actions.ts` | `quietAfterBusinessDays` on the organisation settings form (admin) |

Every new action is zod-validated (`SEC-VAL`), goes through `mutate()` with the right `minRole`, and revalidates the dashboard, Needs you, opportunity, pipeline and inbox paths.

#### 16.5.4 Frontend

| File | Change |
|---|---|
| `packages/ui/src/components/Timeline.tsx` (new) + a `kitchen-sink` example | Accessible ordered-list primitive: an icon per channel, the actor, relative time via `Freshness`, a collapsible body, and quieter styling for system items |
| `packages/ui/src/components/ActionRail.tsx` | `onDismiss` becomes a **Snooze** menu (later today / tomorrow / next week); a slot for the "why" line; the inline secondary action already exists. *Superseded: the Needs you queue (`NeedsYouList`) took over the rail and its snooze, and `ActionRail` was removed on 1 Dec 2026* |
| `app/(app)/[org]/dashboard/page.tsx` | The rail renders the top 5 ranked items + "See all N" → `/{org}/needs-you`; the empty state stays honest ("Nothing needs you right now") |
| `app/(app)/[org]/needs-you/page.tsx` + `NeedsYouQueue.tsx` (new) | Full queue, grouped (Conversations · Follow-ups · New opportunities · Workspace health), with the Mine / Unassigned / Everyone filter, inline actions (Approve / Edit / Reject draft, Reply, Log touch, Set next step, Assign) and snooze |
| `app/(app)/[org]/OrgShell.tsx` / sidebar config | A "Needs you" nav item under Home showing the attention count (fills the sidebar counts §14.2 notes are never populated) |
| `app/(app)/[org]/opportunities/[id]/page.tsx` | Next step in the header; the recommendation lists its inputs; a new **Activity** card (Timeline + "Log activity"); a "Mark not a fit" entry |
| `.../opportunities/[id]/LogActivityForm.tsx`, `NextStepControl.tsx` (new) | Channel, direction, date (defaults to now), summary, optional note, optional next step + due date. Results show in the page's shared `FormMessage` (relies on the M-07 fix) |
| `.../opportunities/[id]/OpportunityActions.tsx` | A "Not a fit" panel (reason category + note), mutually exclusive with Assign / Enrol / Disagree as those panels are today |
| `app/(app)/[org]/pipeline/PipelineBoard.tsx` | Choosing **Lost** opens a small reason panel (category, optional competitor from `competitors`, note). "Skip" is allowed: the reason is encouraged, not forced |
| `app/(app)/[org]/inbox/InboxView.tsx` | Draft **Edit** / **Reject**; the thread header links to its opportunity; an assignee select |
| `app/(app)/[org]/settings/OrgSettingsForm.tsx` | "Follow-up reminder after N business days" |

Design language: existing tokens; the `Card`, `Badge`, `ClaimBadge`, `Freshness` and `FormMessage` patterns; sentence-case copy in Huntloop's voice ("Nothing needs you right now"); no new colours.

#### 16.5.5 AI work in Phase 1

**None.** Ranking and recommendations are deterministic and explained. That is deliberate: Phase 1 adds no model cost, no new prompt surface and no hallucination risk, and its outputs become trusted inputs that later AI phases cite.

#### 16.5.6 Tests

- **DB (`npm run test:migrations`):** as listed in §16.5.3.
- **Unit (vitest, `apps/web`):** `needs-you-rank.test.ts` (ordering, exclusion when a sequence is active, suppressed contacts excluded, snooze respected, business-day maths across weekends, explanation text includes its inputs); `next-action.test.ts` (each state → its recommendation, the old four cases preserved); activity mapping; validation schemas.
- **Jobs (`verify-jobs.ts`):** the unchanged suite passes, proving send, sync and advance behaviour did not move.
- **Playwright:** a new `daily-loop.spec.ts`: log a LinkedIn touch, set a next step, see it in Needs you once due (clock-controlled), snooze it, mark an opportunity lost with a reason, edit and reject a draft. A viewer sees the timeline but no controls. The mobile project covers the queue and the timeline; `a11y.spec.ts` is extended to `/needs-you` and the Activity card.
- **Audit (`npm run audit:site`):** new loaders pass `FEAT-FIXTURE` (demo branch), new actions pass `SEC-VAL`, and the nav item passes `NAV-*`.
- **Live check:** `scripts/check-queries.mjs` is extended with the new loaders' SELECTs, run against the live project.

#### 16.5.7 Acceptance criteria

1. Every email sent or received after the migration appears on its opportunity's timeline within one engine tick, with no change to send or sync code, and a forced trigger error does not prevent a send (proven in `verify-migrations`).
2. A member can log a LinkedIn message, call, meeting or note in at most two interactions from the opportunity page or a Needs you item. A viewer cannot.
3. Stage, band and owner changes, by people or by the engine, appear on the timeline with the correct actor. Rescoring within a band adds nothing.
4. Needs you shows individual ranked items, each with a visible reason. Each item type in §16.3-B is produced by a seeded fixture. Snooze persists across devices. The Mine / Unassigned / Everyone filter works and defaults from the role.
5. An opportunity enrolled in a sequence never appears as "gone quiet", and a suppressed contact is never suggested.
6. The opportunity's recommendation reflects replies, stage and next step, and lists its inputs.
7. Moving to Lost offers a reason; "Mark not a fit" writes a `disqualified` outcome with its reason; both appear on the timeline and reach the learning loop (`analyze_performance` input).
8. Drafts can be edited (edit recorded, original AI text preserved, still unapproved) and rejected (enrollment parked with the reason), and threads link to their opportunity.
9. Erasing a contact redacts their activity bodies, and the workspace export includes activities.
10. `npm run verify` passes; COMMAND.md §6, §7.1.2, §8.2, §8.3, §10.1, §10.7 and §14 are updated; M-07 and M-11 leave the register.

#### 16.5.8 Migration and rollout

- Additive only: new tables, nullable columns and triggers. Nothing is dropped or renamed, so existing readers are unaffected.
- Apply `0037` → run `db:doctor`. The backfill runs inside the migration, bounded by org count; for large tenants the function can be re-run per org.
- Order within the phase: (1) P0-3 / P0-4 · (2) P0-1 / P0-2 · (3) migration + timeline (read-only value straight away) · (4) manual logging, next step, reasons · (5) Needs you queue · (6) recommendation v2.
- Rollback: the UI can be reverted on its own; the triggers can be dropped without losing data, because the ledger is a projection and the source tables are untouched.

#### 16.5.9 Regressions to watch

| Risk | Mitigation |
|---|---|
| A trigger slows or blocks sending or mailbox sync | Exception-isolated, single-row inserts, indexed lookups only; `verify-migrations` asserts the isolation; watch `send-message` latency and `job_health` after deploy |
| Timelines flooded by rescoring | Only band changes are recorded; system items are quieter and collapsible |
| An RLS gap exposing activities across tenants | The standard policy pair plus an explicit cross-tenant read test |
| GDPR erase missing activity text | `erase_contact` updated in the same migration, plus a Playwright privacy test |
| A slower dashboard | Needs you candidate queries are bounded and indexed; the rest of the dashboard keeps its head-count queries |
| Chasing prospects a sequence is already chasing | An active enrollment excludes "gone quiet"; tested |
| Bypassing approval through draft edit | Editing keeps the draft unapproved; only Approve schedules a send. The Inbox shows that the copy was edited and that sentences a person added are not covered by the cited evidence |
| Demo-mode regressions | Fixtures for the timeline and the queue; `FEAT-FIXTURE` / `FEAT-DEMO` |
| COMMAND.md drifting from the UI | The maintenance rule at the top of this file; updated in the shipping commit |

### 16.6 Deliberately not building

| Kima feature | Decision | Reason |
|---|---|---|
| Time tracker | **Rejected** | Measures time spent in the app, not selling; feels like surveillance; no decision gets better because of it |
| Content Studio (news → social posts) | **Rejected for now** | Off the Discover → Learn loop and close to master context §67's "AI spam generator". Revisit only as "share this trigger with my team" if users ask |
| Voice chat | **Deferred** | High cost and little value over text; browser and OS dictation already work in the agent input |
| Hard-coded navigation per product | **Rejected** | Products are data (Phase 5), not navigation |
| API-key / model-picker screen | **Rejected** | Keys are managed through the environment and never shown to tenants; provider health appears on Ops (P2B) |
| Thousands of free-text agent rules | **Rejected** | Huntloop's rules are few, typed, testable and saved inactive. That is a strength |
| Named per-person sections ("Pluto's Section") | **Rejected** | Covered by the owner filter, Assignments and the "Mine" filter in Needs you |
| A separate weekly-learning approval page | **Not needed** | Learn's per-finding accept / decline already does this better |
| LinkedIn automation or scraping | **Rejected** | Platform terms and master context §67; manual logging and copy-ready drafts only |
| Separate co-pilot per product | **Rejected** | Several assistants with overlapping knowledge; an optional product focus on the one assistant (L10) covers it |
| Hand-typed metrics and "Add Deal" numbers on the performance page | **Rejected** | Numbers must come from records; the benchmark's own pages contradicted each other because of this |
| "Force run all" discovery | **Rejected** | Bypasses the backlog cap and spend guards (P2B) that stop paying for leads nobody will read |
| Per-category "FULL" quota bars on the dashboard | **Rejected** | The backlog cap is shown where it can be acted on (Sources, Engine, Needs you) |
| Rows of unlabelled icon actions on lists | **Rejected** | Inaccessible, unusable on phones, invites misclicks; selection actions and the detail page instead |
| Vendor branding in the header ("Powered by …") | **Rejected** | Engine status lives on Engine |

### 16.7 Open decisions for the owner

1. **Transactional email.** *Decided (migration `0040`): Resend*. Invitations, join-request notices, approvals and the daily digest are sent when `RESEND_API_KEY` and `EMAIL_FROM` are configured (not configured in production as of 2026-10-08). Originally: Huntloop sent no product email (invites were a copied link). A daily Needs you digest and goal reminders would need it. The provider is a business choice; P1 and P2 are designed to work without it.
2. **LinkedIn capture.** Manual logging only (recommended for P1), or later a browser extension that records touches the user makes (never automates)?
3. **Deal value.** Should opportunities carry an optional estimated value (needed for pipeline value and demand "value at stake")? Recommended: yes, optional, in P2.
4. **Multi-product timing.** Build P5 now, or wait for a paying customer with more than one product? Recommended: wait.
5. **Plan packaging.** Which phases are gated by plan (master context §56)? The team view and the workspace co-pilot are natural Professional / Team features.

**Decided 2026-10-07 for §16.3-K** (owner accepted the recommendations): (1) low-risk learned preferences apply themselves, labelled, with one-click undo; (2) personal preferences stay per workspace for now; (3) a personal workspace becomes a team one by inviting people, never by merging; (4) stated preferences and Settings → You on every plan, automatic learning may be gated later; (5) a user-scoped memory a colleague wrote *about* someone stays with that person, and its author stops seeing it.

### 16.8 Change log

| Date | Change |
|---|---|
| 2026-11-24 | **DN-38, 45, 46, 98; isolated end-to-end testing** (migration `0069`). **Supplier profile → offering form**: **Read the page** (SA `readSupplyPageAction`) suggests values from one page, each with the words it was read from; fills empty fields only, saves nothing. Needs an AI key. **Quotas**: `intro_requests` (a month) and `needs_open` in a plan's `limits`; none is set, so nothing is limited and nothing is shown; at a limit the database refuses in words. **Engine**: ids are read in pieces, so a large id list no longer reads as no rows; an unreadable reply, bounce or preference fails the job instead of sending; both digests page past 1,000 people; Exchange notices held for quiet hours no longer block the rest. **Tests**: `npm run test:simulation -w @huntloop/jobs` and `npm run test:e2e:live`, both in CI. |
| 2026-11-24 | **DN-37, 47, 60, 73, 74, Phase 4 load and security tests** (migration `0068`). **Onboarding** `/welcome/start`: with the Exchange on, two more first jobs, **Find a product, service, supplier or partner** → `/exchange/new` and **List what I sell for buyers to find** → `/exchange/supplier` (`?job=buy` preselects; SA `startFirstJob` refuses both when the Exchange is off). **`/find`** (public, 404 when the Exchange is off): one field and **Continue**; the words stay in the visitor's browser for at most a day and open the questionnaire after sign-up (`/signup?for=buy`). **Buyer domain**: with `HUNTLOOP_BUYER_HOST` set, `/` there is `/find`, the seller pages redirect to the main domain, and sign-in returns to the host it started on. **Sign-in** opens a buyer-only workspace on My requests. **Assistant** answers "what open requests match us?" from anonymous cards, bands only; it reads (and so logs) cards only for such a question. **Matched requests** shows the 200 best. **Companies**: **Recent merges**, automatic ones included. **Demand** totals are counted in SQL. |
| 2026-11-24 | **Pass 20's P2 and P3 findings, and DN-59, 82, 101, 103–105** (migration `0067`). **Inbox:** the reply label is a select (SA `relabelThreadAction`; a missed opt-out is suppressed, a suppression is never lifted); drafts whose campaign, sequence or opportunity is dead show **Would not send** with the reason, and Approve refuses them; Redraft refuses a sequence that is not running; 200 newest conversations, said when cut. **Outreach:** raising autonomy to 2 or more is admin-only; an unclassified reply parks (Resume) instead of stopping. **Needs you:** Exchange introductions (**Decide**) and unread messages (**Read**) → `/exchange/intros/{id}`. **Command Center:** Hunt now refuses when the engine is not driven or providers are paused; What changed ends with the visit, not a refresh. **Sources:** **Use {feed}** for a feed the scanner found (SA `adoptFeedAction`); Scan now reports queued and missed. **Companies:** a merged company's link redirects to the survivor. **Intelligence:** Corrections, from `human_overrides`. **Engine:** operator pauses and unreadable panels shown; the share-of-queue warning removed. **Integrations:** members see HubSpot's real state. **Analyze:** `?run=1` runs only from Huntloop's own pages. **AI spend** has the demo banner; the Performance CSV is named EXAMPLE-FIGURES without live data. **Team:** seats are members plus pending invitations, enforced on every admission. Activity log covers every admin-only action. |
| 2026-11-24 | **Exchange documented** (§11B, 0059–0066; behind `HUNTLOOP_EXCHANGE`). Opportunities: **Stated need** badge, Add to campaign off for it, and **Research this** hidden when the company was met through the Exchange (the SA and the database refuse it too, 0066). Submit and empty-match copy no longer promise hourly matching. |
| 2026-10-12 | **Security audit fixes** (run-1 of 2026-10-11, all thirteen leads), migration **`0047_security_leads.sql`**: organisation plan/trial/deletion columns guarded; session metering limited to one AI run; same-workspace check on 90 tenant references; join approval and owner un-delete; provider ceiling clamped to the plan; unsubscribe tokens moved to `message_unsubscribe_tokens`; activity authorship frozen; `/discover` reads only the cached domain's front page and reserves each lookup; invitations need a confirmed address. In code: one-line mail headers, reference material kept out of house style, bounded PDF reading. The schema gate now probes `message_unsubscribe_tokens`. User-visible changes recorded in §2.3, §7.4, the Inbox edit row, Memory's **Add a document**, the join-request row and §12.1. Production needs `0046`–`0047`. |
| 2026-10-08 | **Release 0.1.0** to `main` (P3–P6, K0–K6, L1–L12); migrations `0040`–`0045` applied to production; the schema gate now probes `user_questions` (0044). [CHANGELOG.md](CHANGELOG.md) started. |
| 2026-10-07 | **L5–L12 shipped on `feat/personal-learning`** with migration **`0045_assistant_conversations.sql`** (drops 0041's one-conversation-per-person index, adds `conversations.product_id`): product cards and draft-from-website, What it can see, saved and product-focused assistant conversations, Performance Me/Everyone + product split + pipeline value, share report with print styles for the shell, pipeline card facts and column values, Stale view with bulk archive, review backlog by profile on Sources. Production needs `0040`–`0045` before this deploys. |
| 2026-10-07 | **§16.3-L added; L1–L4 shipped on `feat/personal-learning`** (no migration): product filter and Also fits on Opportunities, Needs you why-now/reach lines with inline Log touch and Draft, Reached out today, Outreach log. Found on the way: §10.2 still described the pre-P5 single-product form, corrected. |
| 2026-10-07 | **K5 (partly) and K6 shipped on `feat/personal-learning`**: usual questions in Ask Huntloop, targeting proposals link to the ICP, "Is it working?" on Settings → You. Research-focus learning and recurring-task digests deferred (need usage tracking). |
| 2026-10-07 | **K4 shipped on `feat/personal-learning`**: just-in-time questions (§1.1.10). |
| 2026-10-07 | **K3 shipped on `feat/personal-learning`**: signals from edits, rejections, redrafts, corrections, overrides and losses; the per-person learner; Redraft with a note; I-noticed card. Found on the way: K0's draft insert named `applied_memory_ids` unconditionally, which would have failed every draft on a database without `0044`. The insert now retries without it. |
| 2026-10-07 | **K2 shipped on `feat/personal-learning`**: Settings → You (§10.8), Written-with on drafts and assistant answers, assistant reads the asker's preferences, Memory shows only workspace knowledge. Found on the way: the assistant presented a person's own memories to the model as "a note the team taught Huntloop". Now passed as answer preferences. |
| 2026-10-07 | **K1 shipped on `feat/personal-learning`**: first-job fork `/welcome/start` (§4.1b), personal workspaces, Analyze `?url=&run=1` (§7.3), PersonalStartCard and personal goals (§6.3). Nobody is sent to company research by default any more. |
| 2026-10-07 | **§16.3-K added; K0 shipped on `feat/personal-learning`** (`0044`). Found on the way: user-scoped memories were readable *and editable* by every member under `0004`'s generic tenant policy, and `export_organization` handed an admin every colleague's personal memories, both fixed. Drafts ignored the sender's own preferences (`loadGuidance` read organisation scope only), fixed. Draft edits were stored with the AI original (`0037`) and nothing learned from them, K3. |
| 2026-10-06 | §16 created from the Kima benchmark and a full repository inspection. All items Planned. |
| 2026-10-06 | **§16.3-J complete**: `analyze_performance` reads accepted competitors and demand themes and can conclude `competitive_positioning` and `product_demand` findings citing them by id (`0043`); Learn links company, competitor and theme citations. §14.2 re-verified against the code and trimmed to the four gaps that remain. |
| 2026-10-06 | **P3–P6 implemented** (migrations `0039`–`0042`): competitors and their research, brief sections and deal value, notifications and digests, Ask Huntloop, product list and company page, prospect demand, PDF/DOCX Memory ingest. Every remaining FLOW MISMATCH (M-01…M-16) fixed. Found on the way: `0042`'s erasure trigger read `new.subject` on `activities` rows (PL/pgSQL resolves every field an `and` chain names), so `erase_contact` failed for anyone with a manual activity. Split into nested `if`s. |
| 2026-10-06 | **P2 + P2B shipped**: Performance (cohort funnel, Wilson/z-tested insights, breakdowns with drill-down, loss reasons, goals and pace, stalled deals, cost per outcome, CSV, grounded `explain_performance` narrative); M-11 fixed; paid discovery honours the backlog cap (0038); provider health on Engine; discovery pause shown on Sources and in Needs you. |
| 2026-10-06 | **P0 (1–3) and P1 shipped.** Found and fixed on the way: (1) at autonomy 0–1, first-step drafts had no thread until sent, so the Inbox (threads only) never showed them while the dashboard counted them. The approval queue was unreachable; (2) sequences drafted the next step on top of an unapproved draft, so follow-ups to unsent emails piled up. `advance_enrollments` now holds an enrollment while a draft awaits approval, sets `messages.opportunity_id` on drafts, and stops sequences on opportunities closed as not a fit; (3) `erase_contact` redacted mail *to* a person but not their own replies, now both. The opportunity brief goes two-column at xl instead of lg (at 1024px its main column was ~240px). |
