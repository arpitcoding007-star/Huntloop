# Top navigation: audit and plan

29 November 2026. **Status: approved by the owner on 29 November 2026, with the recommendations in §18.** Work happens on `main` (owner, 29 Nov 2026), so each "PR" below is a step. Steps 1 (the route registry and the bar's geometry) 2 (location), 3 (PageHeader and PageToolbar), 4 (command bar), 5 (switcher, Create, More, account menu), 6 (live counts), 7 (the `notifications` migration, approved by the owner on 29 Nov 2026) and 8 (the bell and Updates) are done. The follow-ups from each step are done too (30 Nov 2026): every page on `PageHeader`, `Tooltip`, `c` for Create, notification row actions and grouping, notification settings in Settings → You (`/exchange/notifications` redirects), What's new (D-7), Pipeline's Table view (D-6), `FilterFold` on phones, page commands, prefixes and scopes in the command bar, and recent workspaces first in the switcher. Opening one Exchange notification reads only that one (migration 0074, approved by the owner on 30 Nov 2026). The opportunity list's toolbar is a sticky `PageToolbar` that becomes the selection bar while rows are ticked. Nothing in the plan is left open. Step 7 differs from §5.6 in one way: the Exchange keeps `exchange_notifications` and the feed reads both tables, rather than moving its rows behind a view.

The owner's brief: analyse the whole authenticated experience and plan the top navigation bar section by section. Decide what stays global and what changes with the page, section, role and workflow. Cover the command bar, notifications, contextual navigation, communication, account controls, visual design, responsive behaviour, states, consistency, accessibility and performance. Audit every page and say what the bar holds there, what goes, and what changes.

This plan builds on the design system (`docs/architecture/design-system.md`) and keeps its rules: one accent, never colour alone, density by subtraction, inline before overlay, tokens not values. Where this plan needs a rule the design system doesn't have yet, it says so, and the design-system page changes in the same pull request.

---

## Contents

1. [Summary](#1-summary)
2. [What exists today](#2-what-exists-today)
3. [Findings: missing, redundant, broken](#3-findings-missing-redundant-broken)
4. [The system: what is global and what is contextual](#4-the-system-what-is-global-and-what-is-contextual)
5. [Component specifications](#5-component-specifications)
6. [Page-by-page configuration matrix](#6-page-by-page-configuration-matrix)
7. [Roles, flags and modes](#7-roles-flags-and-modes)
8. [Visual specification](#8-visual-specification)
9. [Responsive behaviour](#9-responsive-behaviour)
10. [Interaction states](#10-interaction-states)
11. [Navigation consistency rules](#11-navigation-consistency-rules)
12. [Accessibility](#12-accessibility)
13. [Performance](#13-performance)
14. [Architecture](#14-architecture)
15. [Delivery plan](#15-delivery-plan)
16. [Acceptance criteria](#16-acceptance-criteria)
17. [Not changing](#17-not-changing)
18. [Decisions for the owner](#18-decisions-for-the-owner)

---

## 1. Summary

Today the top bar shows the workspace, a search button and the account menu, at 64px, on every page. It doesn't say where you are, it has no notifications, and it never changes. Pages make up for this themselves: six hand-built back links, two eyebrows that repeat what the chrome says, and page-level counts that go stale because the shell loads them once.

The plan is **two bars with one owner each**:

* **The global bar** (48px, in the org layout, never remounts). It holds the workspace switcher, a location trail, the command bar, an **icon strip** (Create, notifications and a `⋯` More menu, in the style of the owner's reference, §5.10) and the account menu. Its *contents* react to the page (trail, condensed title, command suggestions, which Create items and notification categories apply), but its *layout* never moves.
* **The page header and context toolbar** (inside `<main>`, one per page). These hold the page's title and description, its actions, and its tabs, filters, search, sort, view and export. The toolbar sticks when the page scrolls. This is the design system's roadmap item 1, `PageHeader`, extended with a `PageToolbar`.

One **route registry** feeds the sidebar, the trail, the palette's pages, document titles, the role and flag gates and the NAV audits. Today these are four hand-kept lists that already disagree in two places.

The biggest additions are:

* a **notification centre**: a bell with a popover and an Updates page. It merges the Exchange's notifications with replies, approvals, join requests, signals and engine alerts. It's a data project as much as a UI one: only the Exchange has read/unread state today.
* a **command bar** that suggests things before you type: what needs you, recent records, commands for this page, and Create. It can also hand a question to Ask Huntloop.
* a **workspace switcher menu** in place of the link to `/orgs`;
* a **Create menu**;
* **navigation shortcuts** (`g` chords, `c`, `/`), with a setting to turn single-key shortcuts off (WCAG 2.1.4).

Eight PRs, in an order where each one ships something usable (§15). One of them adds a migration and waits for the owner.

---

## 2. What exists today

### Shell anatomy

| Part | File | What it does now |
|---|---|---|
| Shell | `apps/web/app/(app)/[org]/OrgShell.tsx` | Client component, built once in the org layout. Builds the nav sections, the ⌘K wiring, the drawer and the account menu. |
| Layout data | `apps/web/lib/data/chrome.ts` (`getShellChrome`) | Workspace name, plan label, opportunity quota, signed-in account, Needs-you count, Exchange flag. Loaded **once per layout render**: it doesn't refresh on client-side navigation. |
| Top bar | `packages/ui/src/components/TopBar.tsx` | `h-16` (64px), `bg-toolbar`, hairline bottom, `px-4`. Left block `lg:w-[240px]`. It supports breadcrumbs, a help link, a feedback link and extra actions. The app passes `breadcrumbs={[]}` and no help or actions. |
| Workspace switcher | inline in `OrgShell` (`logo` prop) | A **link to `/orgs`**: the mark (28px), the workspace name (16px semibold), the plan (11px) and a `ChevronsUpDown` icon that promises a menu which isn't there. |
| Search | `TopBar` → `JumpTo` (via `Sidebar`) | A button labelled "Search or jump to…" with ⌘K, 36px tall, up to 660px wide, centred. Below `md` it collapses to a 36px icon. |
| Palette | `packages/ui/src/components/JumpTo.tsx`, `apps/web/lib/palette-actions.ts`, `[org]/search-actions.ts` | A native `<dialog>` with the combobox pattern. It finds pages, then verbs ("Analyze acme.com", "Opportunities at …", "Show hot/warm/watch"), then records (opportunities, companies and people; from 2 characters, 5 per kind, at most 15). Opening it with nothing typed shows only the page list. |
| Account menu | `[org]/AccountMenu.tsx` | Avatar (36px) → a 264px menu: What Huntloop knows about you, Account & privacy, Workspace settings, Integrations, Switch workspace, Theme (inline radios), Keyboard shortcuts (`?`, hidden on touch), Help & docs (when configured), Huntloop home page, Sign out. |
| Sidebar | `packages/ui/src/components/Sidebar.tsx` | A 76px rail of stages (Home, Hunt, Engage, Learn, Exchange†, Company, Team, Operate, and Settings at the foot) and a 240px panel of the stage's pages, with the quota meter. Below `lg` it's a drawer. It binds ⌘K. |
| Shell banners | `DataSourceBanner`, `SetupCard`, Exchange suspension `Note` | Between the bar and the page. |
| Shortcuts | `AccountMenu` (`?`), `Sidebar` (⌘K), PR #46 (`j`/`k`/`s` on Needs you) | Five global bindings in the `?` dialog. |

† Only when `HUNTLOOP_EXCHANGE` is on.

### Pages audited

45 in-app routes under `[org]` (`page.tsx`), plus `/orgs`, the eight `/welcome/*` steps, `/invite/[token]` and the print report. Each page builds its own header by hand: an `h1.hl-heading`, sometimes an eyebrow, a description and actions. The matrix in §6 lists every page.

| Pattern | Pages |
|---|---|
| Hand-built back link (`ArrowLeft` + parent name) | `opportunities/[id]`, `companies/[id]`, `competitors/[id]`, `exchange/requests/[id]`, `exchange/requests/[id]/compare`, `exchange/intros/[id]` |
| Eyebrow above the title | `dashboard` (the workspace name), every Settings page (`SettingsHeading`: "Settings") |
| `SegmentedNav` in the header | `needs-you` (Mine / Unassigned / Everyone), `performance` (Me / Everyone, and the period) |
| `FilterBar` | `opportunities`, `companies` |
| Header cross-links between sibling pages | `outreach` ↔ `outreach/log`, `exchange/updates` → `exchange/notifications` |
| A primary action in the header | `dashboard`, `opportunities`, `companies`, `sources`, `exchange`, `exchange/market` |

### Notification data that exists

| Source | Read state | Where it shows |
|---|---|---|
| `exchange_notifications` (0064): `match_alert`, `intro_requested`, `intro_accepted`, `intro_declined`, `new_message`, `reconfirm`; per user, with `read_at`, `hot` and `href` | **Yes**, per person | Exchange → Updates |
| Needs-you queue (`packages/db/src/needs-you.ts`): `reply`, `approval`, `next-step`, `quiet`, `late-stage`, `hot-untouched`, `demand-shipped`, `learning`, `discovery-paused` | No (it's a queue: an item stays until it's done) | Needs you, the dashboard rail, the sidebar count |
| Changes since a moment (`lib/data/changes.ts`): opportunities found, triggers recorded, replies received | No | Command Center |
| Join requests (`team/JoinRequests.tsx`) | No (pending until decided) | Team → Members |
| Engine state (`ops`): discovery paused, no `CRON_SECRET` | No | Operate → Engine |
| Quota (`chrome.quota`) | n/a | Sidebar meter |
| Email preferences: `notification_preferences` (0040: daily digest, timezone) and Exchange alerts (0064) | n/a | Settings → General (`NotificationsForm`), Exchange → Exchange notifications |

Inbox threads have a status (`open`) but **no unread state**. The sidebar comment on Inbox records why the old "12" badge was removed.

---

## 3. Findings: missing, redundant, broken

### Missing

| ID | Finding |
|---|---|
| M-1 | **No notifications in the chrome.** Replies, intro requests, join requests and a stopped engine are visible only if you visit the page that holds them. |
| M-2 | **No location.** The bar never says where you are. On a phone, with the drawer closed, nothing on screen names the section. |
| M-3 | **The workspace switcher is a page**, not a menu, so switching takes two page loads. Its chevron promises a menu. |
| M-4 | **The palette is blank until you type.** No recent items, no suggestions, no commands for the current page, and no way to hand a question to Ask Huntloop. |
| M-5 | **No global Create.** Each create verb lives on its own page, two or three clicks deep. |
| M-6 | **Counts go stale.** `getShellChrome` runs in the layout, and layouts persist across client navigation, so the Needs-you count shows the value from the last full load. |
| M-7 | **Five shortcuts.** No navigation shortcuts, and no setting for single-key shortcuts (WCAG 2.1.4 needs one once they exist page-wide). |
| M-8 | **No tooltip primitive.** Icon-only controls rely on `title`, which never shows on focus and shows late on hover. |
| M-9 | **No previous/next on detail pages.** Working down a filtered list of opportunities means going back to the list each time. |
| M-10 | **Onboarding has no account menu.** A person mid-setup can't sign out or switch account without leaving the flow. |
| M-11 | **The Needs-you count is invisible on phones** unless the drawer is open. |
| M-12 | **No unread state for Inbox replies** (data, not UI; see §5.6). |

### Redundant

| ID | Finding | Resolution |
|---|---|---|
| R-1 | The dashboard eyebrow repeats the workspace name, which sits beside it in the switcher. | Remove the eyebrow. |
| R-2 | The "Settings" eyebrow on all eight Settings pages will repeat the trail. | Remove once the trail ships. |
| R-3 | Six hand-built back links duplicate what the trail does. | Remove; the trail's parent crumb (and `‹ Parent` on phones) replaces them. |
| R-4 | "Switch workspace" sits in the account menu *and* behind the switcher. | Keep the switcher; remove it from the account menu (decision D-3). |
| R-5 | Exchange → Updates is a notification list; Exchange → Exchange notifications is a preferences page. Both will duplicate the notification centre and Settings. | Updates becomes the Exchange category of `/[org]/updates`; preferences move to Settings → You → Notifications. Both old routes redirect. |
| R-6 | Outreach and Outreach log link to each other from their headers and are also two sidebar rows. | Tabs in a shared toolbar (decision D-2 on whether the sidebar keeps both rows). |
| R-7 | "Feedback" is a text link in the bar when configured. | Move into the strip's `⋯` More menu, with Help (§5.10). The bar keeps icons, not text links. |
| R-8 | On a list page the section and page are named three times: the lit sidebar row, the panel heading and the `h1`. A crumb would make it four. | The trail shows the **section** on top-level pages and adds the page title only when the `h1` has scrolled away (§5.3). |

### Broken or inconsistent

| ID | Finding |
|---|---|
| B-1 | **Misaligned left edge.** The bar's left block is `lg:w-[240px]`; the sidebar is 316px (76 + 240) with the panel and 76px without. The comment in `TopBar` says the block matches the sidebar so search starts where the page does. It doesn't, at either width. |
| B-2 | **64px bar for 32–36px controls.** 16px of the first screen is spent on padding on every page, 8% of an 812px phone. |
| B-3 | **Names don't match their nav labels.** `/learn` is "What we've learned" in the nav and "Learn" in its `h1` (and Learn is also the section). `/demand` is "Prospect demand" in the nav and "What prospects ask for" in its `h1`. "Exchange privacy" and "Exchange notifications" repeat the section name inside the Exchange section. |
| B-4 | **Viewers are offered spend verbs.** `paletteActions` offers "Analyze acme.com" to every role; the Analyze page then refuses. The Dashboard already hides the same button (audit FEAT-04). |
| B-5 | **The four lists disagree.** Sidebar sections, palette pages (derived from the sidebar), document titles (45 `metadata` exports) and page `h1`s are kept by hand, which is how B-3 happened. |
| B-6 | **"Command Center" names two things.** It's the dashboard's name; the brief also calls the ⌘K surface the "Command Centre". Shipping both would make "open the Command Center" ambiguous (decision D-1). In this plan the ⌘K surface is the **command bar**, and the dashboard keeps its name. |

---

## 4. The system: what is global and what is contextual

### Anatomy

```
Desktop ≥ 1280, sidebar panel open
┌──────────────────────────────┬────────────────────────────────────────────────────────────────────────────┐
│ ▣ Acme Robotics      ⌃⌄      │  Hunt / Opportunities / Northwind ·   [⌕ Search or jump to…     ⌘K]    + 🔔³ ⋯  (●) │  ← global bar, 48px
├──────┬───────────────────────┼────────────────────────────────────────────────────────────────────────────┤
│ rail │ panel                 │ [banners: demo / setup / suspension]                                        │
│      │                       │ Northwind Traders  ● Hot  Stated need             [Assign] [⋯]             │  ← page header (scrolls)
│      │                       │ northwind.com · Qualified                                                   │
│      │                       │ ─────────────────────────────────────────────────────────────────────────  │
│      │                       │ [Brief] [Activity] [Agent]                 ‹ 3 of 128 ›   ⧉ ⤓ ⋯            │  ← context toolbar (sticks)
│      │                       │ …                                                                           │
```

* The left block of the bar is **exactly the sidebar's width** (316 open, 76 collapsed), and its right border continues the sidebar's border. The trail starts on the page gutter.
* The command bar is centred over the content column and doesn't move when the trail changes length.
* The right cluster is fixed: the icon strip (Create, notifications, More) and the account avatar. Nothing else ever appears there, so it never reflows between pages. When space runs out, strip items move into `⋯` rather than disappearing (§5.10).

### The rule

| Global bar | **Persistent** | Changes with context |
|---|---|---|
| Workspace switcher | Always, same place | Width tracks the sidebar; name hidden when collapsed |
| Location trail | Always present (it can be empty on Home) | Section, parent, current record; condensed title on scroll |
| Command bar | Always | Suggestions, page commands, Create verbs, role-filtered actions |
| Create | When the role can create anything | Items by role, flag and current section (the section's own verbs first) |
| Notifications | When signed in | Count, categories by flag and role |
| Account menu | Always | Items by role and mode |

| Page (inside `<main>`) | **Owned by the page** |
|---|---|
| Page header | Title, badges, description, actions (one primary at most) |
| Context toolbar | Tabs, segments, filters, search-in-page, sort, view, period, export, previous/next |
| Selection bar | Replaces the toolbar while rows are selected (FilterBar already does this) |

Nothing moves between the two. A page never injects a control into the global bar, and the global bar never carries a page's filter. The one bridge is the **condensed title**: the page's title appears as the last crumb once the `h1` scrolls out of view.

---

## 5. Component specifications

### 5.1 Global bar (`TopBar`, rebuilt)

**API.** Slots instead of a prop bag: `start` (switcher), `location` (trail), `command` (command bar trigger), `end` (actions cluster), `onMenuClick`. The `breadcrumbs`, `feedbackHref`, `helpHref` and `actions` props go.

**Layout.** CSS grid, so the centre never shifts:

```
grid-template-columns: var(--hl-shell-side) minmax(0,1fr) auto minmax(max-content,1fr);
                       [switcher]           [trail]       [command] [end, justify-end]
```

`--hl-shell-side` is set by `OrgShell` from the sidebar state (316 / 76 at `lg`+, `auto` below), and it animates with the panel (`--hl-duration-base`, `ease-out-hl`).

**Size.** 48px at every width (new token `--hl-topbar-h`). The switcher and command field are 32px. The icon strip's buttons are 28px (32 on a coarse pointer, §5.10). The avatar draws at 28. On a coarse pointer `hl-hit` takes every target in the bar to at least 40.

**Surface.** `bg-toolbar`, a `border-line-subtle` hairline at the bottom, no shadow in either theme. The switcher block has `border-r border-line-subtle` from `lg`, continuing the sidebar's edge.

**Print.** Hidden, as now.

### 5.2 Workspace switcher

**Trigger.** A 32px button: the mark (20px), the workspace name (`text-ui`, semibold, truncated) over the plan (`text-micro`, muted), and `ChevronsUpDown` (14px, `text-fg-faint`). When the sidebar is collapsed: the mark and chevron only, with the name in a tooltip. On phones: the mark and the name, without the plan.

**Menu** (the `Menu` component, `align="start"`, 288px):

1. A header with the current workspace's name, plan and **your role in it** (a `Badge`: Owner, Admin, Member or Viewer).
2. Your workspaces: at most 7, most recently opened first, each with name, plan and role. The current one is checked (`menuitemradio`). Choosing one goes to that workspace's equivalent page when it exists, otherwise its Command Center.
3. A separator, then "All workspaces" (`/orgs`), plus "Create a workspace" and "Finish setup" when those apply (both already offered on `/orgs`).

**Data.** The membership list `/orgs` already reads, loaded **when the menu opens** (preloaded on pointer-enter or focus) and not in the layout. While it loads, two skeleton rows at their final height. If it fails: "Couldn't load your workspaces" with a link to `/orgs`.

**Keyboard.** Enter or Space opens it; arrow keys move; Escape returns focus to the trigger (all from `Menu`).

### 5.3 Location trail (breadcrumbs and page title)

**What it shows.** `Section / Parent page / Current`, from the route registry (§14).

| Page kind | Trail at rest | After the `h1` scrolls away |
|---|---|---|
| Home (Command Center) | (empty) | Command Center |
| Top-level page (Opportunities) | **Hunt** | Hunt / Opportunities |
| Child page (Outreach log) | Engage / **Outreach** | Engage / Outreach / Log |
| Record (opportunity) | Hunt / **Opportunities** | Hunt / Opportunities / Northwind Traders |
| Record child (Compare) | Exchange / My requests / **{request}** | … / {request} / Compare |
| Settings page | **Settings** | Settings / Scoring |

* The section crumb is plain text (sections have no page of their own). Pages and records are links.
* The condensed (last) crumb fades in (opacity plus a 4px rise, `--hl-duration-base`; reduced motion: instant) when an `IntersectionObserver` reports that the page's `h1` has left `<main>`'s viewport. Screen readers always get the full trail. The current crumb is `aria-current="page"` and is never hidden from the accessibility tree.
* **Two sections.** A page in two sections (Product and ICP are under Company and Settings) shows whichever section the sidebar has lit. This is the Sidebar's existing sticky rule, now exposed through the shell context.
* **Overflow.** Each crumb is at most 200px and truncates with an ellipsis. When the trail still doesn't fit (a container query on the trail), middle crumbs collapse into a `…` button that opens a menu of them. The current crumb is last to truncate. Record names are middle-truncated at 32 characters with the full name in a tooltip.
* **Phones.** Below `md` the trail becomes one control: `‹ Parent` (a 32px ghost link, `hl-hit`) on child and record pages, and nothing on top-level pages, where the switcher shows instead.
* **Document title.** `{Current} · {Section} · {Workspace} — Huntloop`, generated from the same registry. This replaces the 45 hand-written `metadata` exports; record pages supply their name.

### 5.4 Command bar (the ⌘K surface)

**Compact state** (the trigger in the bar). The field is 32px tall, `rounded-md`, `bg-toolbar-well`, with a transparent border that becomes `border-line` on hover. It contains the search icon (16), "Search or jump to…" (`text-ui`, muted) and a `kbd` chip (⌘K or Ctrl K, `text-micro` mono). Its width is `clamp(240px, 34vw, 520px)`. Below `lg` the `kbd` goes and the label shortens to "Search…". Below `md` it becomes a 32px icon button. On a touch-only device the `kbd` is never shown.

**Expanded state** (the `JumpTo` dialog). It stays a native `<dialog>` (modal by design-system convention), but it opens **anchored**: its top edge sits 8px under the bar and it's 640px wide, centred on the field. It grows out of the field's rectangle (opacity and scale from 0.98, `--hl-duration-base`, `ease-emphasis`; reduced motion: none). It's at most `min(560px, 100dvh − 80px)` tall. On phones: full width minus 16px margins, 8px from the top.

**Before you type** (suggestions, each group shown only when it has something real):

| Group | Contents | Source |
|---|---|---|
| Continue | The top 3 Needs-you items, with their kind ("Reply from …", "Draft waiting for approval") | `getDefaultNeedsYou` (already cached per request) |
| Recent | The last 5 records and pages opened in this workspace on this device | `localStorage` `hl:recent:{org}`, written by `PageHeader` on mount |
| On this page | Up to 5 commands the current page registered (§14, `useCommands`) | The page |
| Create | The Create verbs this role may use (§5.5) | The registry |
| Go to | Every page, grouped by section (today's list) | The registry |

**With a query**, the order is pages, then **this page's commands**, then actions, then records, then **Ask Huntloop**. (Today's order is pages, actions, records.) Prefixes: `>` limits to commands and actions, `@` to people, `#` to companies and opportunities. `Tab` cycles the scope chips (All, Pages, Commands, Records). The prefixes are listed in the `?` dialog.

**AI assistance.**

* "Ask Huntloop: '{query}'" is the last row once the query has 3 or more words or ends in "?". It opens `/assistant?c=new&q=…` with the question filled in, and the person presses Send. **Nothing spends from the palette**: this is the rule already written in `palette-actions.ts`, kept.
* For roles that can't spend, the row is absent.
* Needs `assistant/page.tsx` to accept `q` (it takes only `c` today).

**Contextual commands** are registered by the page while it's mounted. Each is a link, or a client callback that runs an existing server action. A command that would spend money or send a message **moves focus to the page's own button** instead of running ("Research this → focus the Research button"), so Enter in a palette is never a paid or outbound action.

**Role filtering.** Every action and command declares `minRole` and `spend`. `paletteActions` takes the viewer and drops what the viewer can't do (fixes B-4).

**States.** A query under 2 characters doesn't search records. "Searching…" appears after 300ms (not before, so fast answers don't flicker). On failure: "Record search is unavailable. Pages and commands still work." On no matches: "Nothing matches '{q}'", followed by the Ask and Analyze rows where they apply.

**Keyboard.** ⌘K or Ctrl K toggles it (exists). `/` opens it when focus isn't in a field (new). ↑ ↓ move, Enter opens, ⌘/Ctrl Enter opens a link in a new tab, Tab changes scope, Escape closes and returns focus.

### 5.5 Create menu

The first button in the icon strip (§5.10): `Plus`, icon-only at every width, labelled "Create" with the tooltip "Create · C". It opens a `Menu`. Shortcut: `c`. It's hidden entirely for viewers and in demo mode (absent, not greyed out). On phones it moves into the `⋯` menu as "Create…", which opens the same items. Its verbs are also in the command bar's Create group.

| Item | Goes to | Gate |
|---|---|---|
| Analyze a URL | `/analyze` | `canSpend` |
| Add a company | `/companies?new=1` (opens the existing inline form) | member+ |
| Add a source | `/sources?new=1` | member+ |
| Import a CSV | `/imports` | member+ |
| Add a competitor | `/competitors?new=1` | member+ |
| New Exchange request | `/exchange/new` | member+, Exchange flag |
| Invite a teammate | `/team?invite=1` | admin+ |
| New conversation with Ask Huntloop | `/assistant?c=new` | `canSpend` |

The current section's verbs come first, after a separator from the rest (on Hunt pages, "Analyze a URL" and "Add a company" lead). The `?new=1` and `?invite=1` parameters are new: each opens the page's existing inline form, focused. No new modals.

### 5.6 Notification centre

#### Model

A **notification is an event addressed to one person**. It's read or unread, and it can be archived. A Needs-you item is **work**: it stays until it's done. The two link to each other but never merge.

* Reading a notification doesn't clear its work item.
* Finishing the work marks any notification that pointed at it as read.

This keeps the bell from becoming a second queue, and Needs you from becoming an inbox of things already seen.

#### Categories

Only categories with something in them are shown, and Exchange appears only with the flag.

| Category | Contains |
|---|---|
| For you | Approvals waiting, next steps due, assignments to you, "What we've learned" ready |
| Replies & messages | Prospect replies (Inbox), Exchange intro messages |
| Opportunities & signals | New Hot opportunities, triggers recorded (grouped), prospect demand shipped |
| Exchange | Matches, intro requests and decisions, reconfirm requests |
| Team | Join requests (admins), people joining, role changes |
| System | Discovery paused, the engine not running (admins), quota at 80% and 100%, integration errors |

#### Priority

The two wordless tiers are shown by a dot and their row style, and the row's text says what happened.

| Level | Meaning | Treatment |
|---|---|---|
| **Needs action** | Someone or something waits on this person, and it can lapse or cost: an intro request with a decide-by date, an approval, a join request, a reply on a Hot opportunity, the engine stopped, quota at 100% | Icon tile in `bg-brand-surface` with `text-brand-text`, and the words "Needs action" as a `Badge`. **Counts toward the bell number.** |
| Important | Worth knowing today: a new Hot opportunity, a reply on Warm, an intro accepted, quota at 80%, an integration disconnected | Neutral tile; warning tile for system problems |
| FYI | Activity: assignment changes by others, triggers, demand shipped, a teammate joined | Neutral tile, grouped by default |

#### Unread indicator on the bell

| State | Bell shows | Accessible name |
|---|---|---|
| Unread "Needs action" items | A count (1–9, then "9+") in `bg-attention` (the Needs-you count's tone), 16px, `text-micro` semibold | "Notifications, 3 need action" |
| Only unread Important or FYI items | An 8px `bg-brand` dot with a 2px ring in the bar's colour | "Notifications, new updates" |
| All read | Nothing | "Notifications" |
| Count unavailable | Nothing, never a false zero (PANEL-106) | "Notifications" |

#### Popover (tablet and desktop)

* **Placement and size.** 400px wide, `align="end"`, 8px under the bell, `rounded-lg`, `bg-panel`, `border-line`, `shadow-popover`, `z-(--hl-z-popover)`. At most `min(600px, 100dvh − 72px)` tall, and the list scrolls inside it.
* **Header.** "Notifications" (`text-subhead`), an "Unread" toggle (`aria-pressed`), "Mark all read" (with a 5-second undo via `Confirmed`) and a settings icon linking to Settings → You → Notifications.
* **Needs-you strip.** When the queue isn't empty: "7 things need you" with a link to `/needs-you`, so the queue's count is reachable on every width (fixes M-11).
* **Category chips.** A `SegmentedNav`-style row of buttons (`role="tablist"`): All, then the non-empty categories with their unread counts. The row scrolls in its own frame.
* **List.** Grouped by day (Today, Yesterday, Earlier this week, Older). Notifications with the same `group_key` collapse into one row ("5 triggers on 3 accounts"), which expands in place.
* **Row (≥ 56px).**
  * A 32px icon tile.
  * The title in `text-ui`: unread rows are `font-medium` with a 6px brand dot at the leading edge, and a hidden "Unread" for screen readers.
  * The body in `text-caption`, muted, clamped to 2 lines.
  * `Freshness` age and the source.
  * Up to two inline actions (`sm` buttons).
  * On hover or focus: "Mark read" and a "⋯" menu (Mute this kind, Open in new tab).
* **Footer.** "View all updates" links to `/[org]/updates`.

#### Inline actions (only where acting from the row is safe)

| Kind | Inline action | Why not more |
|---|---|---|
| Join request | Approve · Decline (`ConfirmButton`) | Both are the same server actions as on Team |
| Exchange intro request (buyer) | Accept · Decline | Accepting names both parties, so it arms in place (`ConfirmButton`) |
| Reconfirm request | "Still open" · "Close request" | |
| Approval waiting | **Review**, a link to the draft | Nothing sends without a person reading it, so there's no Approve here |
| Reply received | Open thread | |
| Engine or discovery stopped | Open Engine | |
| Quota | See plan (Settings → General, PR #45) | |

#### Updates page (`/[org]/updates`, the expanded view)

* The same feed at page width, with the toolbar: category tabs, Unread toggle, search, date range, "Mark all read", and archive for the selection (bulk selection uses `FilterBar`'s selection bar).
* Archived notifications live under an "Archived" tab for 90 days.
* `/exchange/updates` redirects to `/updates?category=exchange`.
* On phones **the bell links straight here**, with no popover. The design system keeps drawers and bottom sheets out of content, and a 400px popover can't fit a 375px screen.

#### Freshness

`OrgShell` asks a new `getShellCounts` server action for `{ needsYou, unreadAction, unreadOther }`:

* on window focus, on `visibilitychange` to visible, every 60 seconds while visible, and after any server action that returns `ok` (`router.refresh` already runs there);
* never while hidden;
* with exponential backoff to 5 minutes after errors.

This fixes M-6 for the sidebar count as well. The counts are head-count queries; see §13 on the Needs-you count's cost.

#### Live announcements

When the "Needs action" count rises while the page is open, a polite `role="status"` region says "2 new notifications need action", at most once a minute. Nothing else is announced.

#### Data: what exists and what's new

* **Exists, with read state:** `exchange_notifications`.
* **Exist, state-based:** the Needs-you kinds, join requests, engine state and quota. They can be turned into notification rows by the code that already detects them.
* **Missing:** a general per-person `notifications` table, and unread state for Inbox replies.

**Recommended:** one migration that adds `notifications` (generalising `exchange_notifications`: `org_id`, `user_id`, `kind`, `category`, `priority`, `title`, `body`, `href`, `subject_type`, `subject_id`, `group_key`, `dedupe_key unique`, `actor_id`, `read_at`, `archived_at`, `created_at`, RLS by `user_id`) and moves the Exchange rows into it. `exchange_notifications` stays as a compatible view until the digest job is switched over.

The writers are the jobs and actions that already detect each event: the reply ingest, the approval queue, discovery, the join-request insert, the engine check and the quota check. Unread Inbox replies come from `reply_received` rows (the thread is unread while its notification is).

This is a **migration PR and waits for the owner** (decision D-4). The alternative, device-local read state with no migration, is rejected: a bell that is unread on the laptop and read on the phone is a notification that lies, which the codebase has refused before (the Inbox "12").

#### Preferences

Settings → You → Notifications:

* per-category in-app and email switches;
* the daily digest and timezone (moved from General, where they are per-person settings on a workspace page);
* the Exchange alert settings (moved from `/exchange/notifications`, which redirects).

### 5.7 Communication: where each thing lives

| Thing | Where it lives | In the bar | Why |
|---|---|---|---|
| Messages: prospect replies | Engage → Inbox; work in Needs you (`reply`) | Bell → Replies & messages | One bell. A second "messages" icon would duplicate Needs you and Inbox (rejected alternative). |
| Messages: Exchange conversations | Exchange → Introductions → thread | Bell → Exchange (`new_message`) | |
| Connection requests: people asking to join | Team → Members (join requests) | Bell → Team, Approve/Decline inline (admins) | |
| Connection requests: introductions | Exchange → Introductions | Bell → Exchange, Accept/Decline inline (buyer) | |
| Business opportunities | Hunt → Opportunities; Exchange matched requests (supplier) | Bell → Opportunities & signals (Hot only) and Exchange (matches) | Only Hot opportunities notify; the rest are the list's job |
| Demand signals | Learn → Prospect demand; Exchange → Market demand; triggers on accounts | Bell → Opportunities & signals (grouped FYI) | Signals are frequent, so they're grouped and never counted on the bell |
| Activity updates | Command Center "since you were last here"; Settings → Activity log (admins) | Bell → FYI rows; the full log stays in Settings | |

Huntloop has no social graph, and this plan doesn't add one: "connections" here means join requests and introductions.

### 5.8 Account menu

The trigger is a 32px button with a 28px avatar (the photo or initials). While open it gets the `aria-expanded` ring it already has. The groups, in order:

1. **Header.** The name, the email and the role badge in this workspace. In demo mode: "Sample data · nobody signed in", as now.
2. **You.** "Profile & preferences" (Settings → You, renamed from "What Huntloop knows about you", which reads as a privacy page), Notifications (Settings → You → Notifications), and Account & privacy.
3. **Workspace.** Workspace settings, Members (admins), Integrations, and Activity log (admins). "Switch workspace" is removed (R-4, D-3).
4. **Appearance.** Theme (inline Light / Dark / System, as now).
5. **Leave.** Sign out (a POST, as now). In demo mode, "Sign in" plus a primary "Start free" button in the bar's end slot where the bell would be.

Help, shortcuts, feedback, What's new and the home page move to the strip's `⋯` More menu (§5.10). The account menu then answers only "who am I, which workspace, how does it look, leave": 9 items at most in 5 groups (10 today, and it would have been 15 had help stayed here).

### 5.9 Page header and context toolbar (`PageHeader`, `PageToolbar`)

These are the design system's roadmap item 1, specified here because the bar depends on them.

**`PageHeader`** (in flow, scrolls away):

* the `h1.hl-heading`, which registers itself as the condensed crumb;
* badges (`PriorityBadge`, status);
* the description (`text-ui`, muted, at most about 70ch);
* actions at `md` size, at most one primary, wrapping under on phones;
* `recent` (it records this page in Recent) and `commands` (it registers `useCommands`).

There are no eyebrows except where the eyebrow carries information the trail doesn't, which is nowhere after R-1 and R-2.

**`PageToolbar`** (sticky):

* **Position.** Sits right under the header and sticks to the top of `<main>` (`z-(--hl-z-sticky)`). It's 44px tall: 32px controls and 6px of vertical padding.
* **Stuck state.** At rest it has no border or fill. Once stuck (an `IntersectionObserver` sentinel, never a scroll listener) it gets `bg-canvas` and a `border-line-subtle` hairline at the bottom.
* **Slots.** Leading: tabs or segments. Middle: filters and search-in-page (`basis-40 min-w-0`, the FilterBar rule). Trailing: count, period, previous/next, then an **icon strip** (§5.10): the view switch as a group (`List` / `KanbanSquare` / `Table2`, the current view filled), then sort (`ArrowUpDown`), copy link (`Link`), export (`Download`), and `⋯` for the rest.
* **Overflow.** Below `md` the filters fold into a "Filters (n)" `Menu` button. Tabs and segments scroll in their own frame and never wrap (the `SegmentedNav` rule).
* **Selection.** The toolbar becomes the selection bar while rows are selected.

**Previous / next** (record pages reached from a list):

* "‹ 3 of 128 ›" with the shortcuts `[` and `]`.
* It uses the ordered ids the list saved to `sessionStorage` (`hl:list:{route}`) with the filters that produced them.
* It's absent when the page was reached any other way. Prev/next that silently used a different ordering would be worse than none.

### 5.10 Icon strip (from the owner's reference)

The owner's reference is a row of icon-only controls: thin line icons, square buttons, no borders, the active one on a filled rounded square, and `⋯` at the end for everything that doesn't fit. That becomes the one pattern for icon controls in the bar and in page toolbars.

**The button.**

* It's `Button` `variant="ghost" size="sm"` with an icon and no label. No new component, just a documented use of the existing one, plus an `IconStrip` wrapper for spacing, the selected state and overflow.
* **28px square, 32 on a coarse pointer** (the `sm` touch rule from `feat/touch-controls`), with `rounded-tile` (8px) rather than the button's 10. A 10px radius on a 28px square reads as a circle, and the reference is clearly square.
* The icon is Lucide at 16px, stroke 1.75. The design system's icon size for buttons and Huntloop's existing icon set, so the reference needs no new icons.
* At rest: `text-fg-secondary`, no fill, no border. Hover: `bg-nav-hover`, `text-fg`.
* **Selected or open: `bg-nav-active` and `text-fg`**, the reference's filled square. It always carries `aria-pressed` (a view switch), `aria-expanded` (opens a menu or popover) or `aria-current`, so the fill is never the only signal.
* Focus: `hl-focusable`.
* Every one has an `aria-label` and a `Tooltip` with its name and shortcut. An icon-only control without a visible name needs both.

**Spacing.**

* 2px between buttons in one group, so a group reads as one object, as in the reference.
* 8px between groups. No dividers.

**Overflow (`⋯`).** `Ellipsis`, always the last button. It opens a `Menu`.

* When the strip's container is too narrow (a container query, not a viewport breakpoint), buttons move into it from the left of the strip in a fixed priority order. In the menu they show as rows with their icon and label.
* A button whose state matters (the current view) shows its state in the menu as a checked `menuitemradio`.
* A strip never wraps and never scrolls.

**In the global bar**, left to right:

| Button | Icon | Opens | Collapses into `⋯` |
|---|---|---|---|
| Create | `Plus` | Create menu (§5.5) | First, below `md` |
| Notifications | `Bell`, plus a count or dot | Popover, or `/updates` on phones (§5.6) | Never |
| More | `Ellipsis` | Help & docs · Keyboard shortcuts (`?`) · Single-key shortcuts on/off · Send feedback · What's new · Huntloop home page | n/a |

The avatar follows the strip after an 8px gap. It isn't part of the strip, because it's a person, not a tool.

**In page toolbars:**

* A record page's strip carries what today is a row of small secondary buttons: open website (`Globe`), copy link (`Link`), export or download (`Download`), print (`Printer`), then `⋯` with the rest.
* A list page's strip carries the view switch, sort and export.
* Labelled buttons stay labelled where the label is the point: a primary action, a verb someone needs to read before pressing ("Not a fit"), or anything that sends or spends.

**What it replaces.**

* The bar's "Feedback" text link and the Help items in the account menu (now in More).
* Per-page small secondary buttons that were icon plus label only because no tooltip existed.

---

## 6. Page-by-page configuration matrix

The global bar's switcher, command bar, bell and account menu are the same on every in-app page. This matrix lists what **changes**.

* **Trail** is the resting trail; the condensed title is added on scroll (§5.3).
* **Header actions** are the page's own, with their role gate in brackets.
* **Commands** are what the page registers for the command bar.
* **Remove / change** is the part of today's page that goes or moves.

Pages with no toolbar have nothing to filter. That's deliberate: a toolbar with one control is padding.

### Home

| Route | Trail | Title & badges | Context toolbar | Header actions | Commands | Remove / change |
|---|---|---|---|---|---|---|
| `/dashboard` | (empty) | Command Center | none | The layout's first action; Analyze a URL [spend]; Sources | Open Needs you · Analyze a URL · Review sources | Remove the workspace-name eyebrow (R-1). Create leads with Analyze. |

### Hunt

| Route | Trail | Title & badges | Context toolbar | Header actions | Commands | Remove / change |
|---|---|---|---|---|---|---|
| `/opportunities` | Hunt | Opportunities | Search ("Filter by company") · priority segments All/Hot/Warm/Watch · product · stale only · Clear · count · sort · **Export CSV** (new) | Analyze a URL [spend] | Show Hot/Warm/Watch · Clear filters · Export CSV · Analyze a URL | FilterBar moves into the sticky toolbar. The list saves ordered ids for prev/next. |
| `/opportunities/[id]` | Hunt / Opportunities | {Company} · PriorityBadge · Stated need · status | Section tabs (Brief, Activity, Agent; only if the page is split, otherwise none) · **‹ n of N ›** | Assign / Owned by · Disagree · Not a fit [member+] · Push to CRM [when connected] · Research this [spend] | Assign to me · Mark not a fit (arms the button) · Research this (focuses the button) · Draft outreach · Open website · Copy link · Previous/next | Remove the back link (R-3). The NextStepBar stays in the page. |
| `/companies` | Hunt | Companies | Search · scope · count | Add a company [member+] | Add a company · Import a CSV · Review merges | FilterBar into the toolbar. `?new=1` opens the add form. |
| `/companies/[id]` | Hunt / Companies | {Company} · domain | ‹ n of N › (when reached from the list) | Website · LinkedIn per person | Open website · Copy link · Opportunities at this company | Remove the back link. |
| `/analyze` | Hunt | Analyze a URL | none (it's a focused flow) | none | Analyze {clipboard URL}, when the clipboard holds a URL and the person allowed clipboard access | For viewers the page explains why, as now. |
| `/imports` | Hunt | Imports | none | none | Download template | |

### Engage

| Route | Trail | Title & badges | Context toolbar | Header actions | Commands | Remove / change |
|---|---|---|---|---|---|---|
| `/needs-you` | Engage | Needs you · count | Mine / Unassigned / Everyone · kind filter (Replies, Approvals, Next steps, Quiet, Other) · keyboard hint (PR #46) | Reach-out goal [admin+] | Mine/Unassigned/Everyone · Next item | The segments move from the header into the toolbar. |
| `/outreach` | Engage | Outreach | **Tabs: Sequences · Log** | Per-sequence actions stay in their cards | Go to log · New sequence (if one exists) | Remove the header link to the log (R-6). |
| `/outreach/log` | Engage / Outreach | Log | Tabs (shared) · channel · outcome · date range · search · Export CSV | none | Filter by channel · Export CSV | Remove the header link back to Outreach. |
| `/inbox` | Engage | Inbox | Status Open/Closed/All · owner (members) · read-as label · search · **Unread** (after the migration) | none | Next thread · Previous thread · Mark closed · Filter: mine | Unread per person arrives with the notifications migration (M-12). |
| `/pipeline` | Engage | Pipeline | Owner · product · total value · **view Board/Table** (Table is new, D-6) | none | Filter by owner · Switch view | The board scrolls sideways in its own frame under a fixed toolbar. |

### Learn

| Route | Trail | Title & badges | Context toolbar | Header actions | Commands | Remove / change |
|---|---|---|---|---|---|---|
| `/performance` | Learn | Performance | Me / Everyone · period · Share report · Export | none | Period 7/30/90 days · Me / Everyone · Open shareable report | Both `SegmentedNav`s move into the toolbar. |
| `/performance/report` | Learn / Performance | Report · period | none | Print | Print | Chrome hidden in print, as now. |
| `/assistant` | Learn | Ask Huntloop; with `?c=`: the conversation's title as the record crumb | none (the conversation list is the page's own column) | New conversation [spend] | New conversation · Ask "{query}" ranked first here | Accepts `?q=` (new). |
| `/intelligence` | Learn | Intelligence · AI | Evidence filter (fact / inference), if the page has more than one screen of it | none | Show facts only | |
| `/learn` | Learn | **What we've learned** · AI | none | Review all | Review next | Rename the `h1` from "Learn" (B-3). |
| `/memory` | Learn | Memory | Search · subject | Add a memory [member+] | Add a memory | |
| `/demand` | Learn | **Prospect demand** · AI | Status · product | none | Filter: shipped | `h1` matches the nav (B-3). "What prospects ask for" becomes the description. |

### Exchange (only with `HUNTLOOP_EXCHANGE`)

| Route | Trail | Title & badges | Context toolbar | Header actions | Commands | Remove / change |
|---|---|---|---|---|---|---|
| `/exchange` | Exchange | My requests | Open / Closed | New request [member+] | New request | |
| `/exchange/new` | Exchange / My requests | New request | none (focused flow) | none | none | For viewers, the read-only note, as now. Panel row removed (D-5). |
| `/exchange/requests/[id]` | Exchange / My requests | {request summary, middle-truncated} · intent · status | Matches: sort · shortlisted only | Request controls [member+] | Compare shortlisted · Close request | Remove the back link. |
| `/exchange/requests/[id]/compare` | Exchange / My requests / {summary} | Compare | none | none | Back to request | Remove the back link. |
| `/exchange/intros` | Exchange | Introductions | Pending / Accepted / Declined | none | Show pending | |
| `/exchange/intros/[id]` | Exchange / Introductions | {counterpart} | none | Accept · Decline (buyer) | Accept · Decline (arm the buttons) | Remove the back link. |
| `/exchange/updates` | **Redirects** to `/updates?category=exchange` | | | | | R-5 |
| `/exchange/supplier` | Exchange | Supplier profile · Verified | none | none | Edit offerings | |
| `/exchange/market` | Exchange | Market demand | Region · category | Supplier profile | | |
| `/exchange/privacy` | Exchange | **Privacy** | none | Export my data | Export my data | Drop "Exchange" from the title (B-3). |
| `/exchange/notifications` | **Redirects** to Settings → You → Notifications | | | | | R-5 |

### Company

| Route | Trail | Title & badges | Context toolbar | Header actions | Commands | Remove / change |
|---|---|---|---|---|---|---|
| `/settings/product` | Company (or Settings, whichever is lit) | Product | none | none | | |
| `/settings/icp` | Company (or Settings) | ICP · AI | none | ICP proposal actions stay in the page | Review proposal | |
| `/sources` | Company | Sources · engine state | Status · type | Add a source [member+] | Add a source · Open Engine | `?new=1` |
| `/competitors` | Company | Competitors | Status (Active / Proposed / Dismissed) | Add a competitor [member+] | Add a competitor | `?new=1` |
| `/competitors/[id]` | Company / Competitors | {Competitor} · tier · status | none | Editor actions | Open website | Remove the back link. |

### Team

| Route | Trail | Title & badges | Context toolbar | Header actions | Commands | Remove / change |
|---|---|---|---|---|---|---|
| `/team` | Team | Members | Role filter (when more than 10 members) | Invite [admin+] | Invite a teammate [admin+] | `?invite=1`. Join requests also arrive in the bell (admins). |
| `/team/assignments` | Team | Assignments | Member · status | none | Filter: unassigned | |

### Operate

| Route | Trail | Title & badges | Context toolbar | Header actions | Commands | Remove / change |
|---|---|---|---|---|---|---|
| `/ops` | Operate | Engine · running / stopped | none | none | Open Sources | Its alerts feed System notifications (admins). |
| `/analytics` | Operate | AI spend | **Period** (from "Last 30 days", today a SectionLabel) · Export | none | Period | |

### Settings (rail foot)

| Route | Trail | Title | Context toolbar | Remove / change |
|---|---|---|---|---|
| `/settings` | Settings | General | none | Remove the eyebrow (R-2). The digest settings move to You → Notifications. |
| `/settings/you` | Settings | You | **Tabs: Profile · Notifications · Shortcuts** (new; the Tabs component, roadmap item 3) | Notification and shortcut preferences arrive here. |
| `/settings/scoring` | Settings | Scoring | none | |
| `/settings/integrations` | Settings | Integrations | none | Integration errors feed System notifications. |
| `/settings/activity` | Settings | Activity log [admin] | Actor · action · date · Export CSV (PR #42) | |
| `/settings/privacy` | Settings | Data & privacy | none | |

### Outside the org shell (authenticated)

| Route | Bar | Contents |
|---|---|---|
| `/orgs` | **Lite bar**, 48px | The brand lockup at the start, the account menu at the end (sign out, theme, help). No switcher (this page is the switcher), no command bar, no bell (there's no workspace yet). |
| `/welcome/*` (8 steps) | **Focus bar**, 48px | The brand centred, as now. At the end: the theme toggle and a minimal account menu (Signed in as…, Sign out) (M-10). Progress stays in the page. |
| `/invite/[token]` | Focus bar | The same, with the account menu when signed in. |
| Demo (`/demo/…`) | Global bar | The switcher reads "Demo workspace · Sample data". No bell and no Create. The end slot has a primary "Start free" (`sm`). The command bar works (records come from fixtures). |
| `/performance/report` print | none | Hidden in print, as now. |

### Shell strips (between the bar and the page)

The order is: Exchange suspension (danger), then `DataSourceBanner` (demo / no schema), then `SetupCard`. They stay page content, not part of the bar, so the bar's height is constant. Each keeps its own dismiss rules.

---

## 7. Roles, flags and modes

| Element | Owner | Admin | Member | Viewer | Demo |
|---|---|---|---|---|---|
| Workspace switcher | ✓ | ✓ | ✓ | ✓ | Shows the demo workspace; menu links to sign-up |
| Trail | ✓ | ✓ | ✓ | ✓ | ✓ |
| Command bar: pages, records | ✓ | ✓ | ✓ | ✓ | ✓ (fixtures) |
| Command bar: write commands | ✓ | ✓ | ✓ | — | — |
| Command bar: spend verbs, Ask | ✓ (`canSpend`) | ✓ | ✓ if `canSpend` | — | — |
| Create | ✓ | ✓ | ✓ (no Invite) | hidden | hidden |
| Bell | ✓ | ✓ | ✓ | ✓ | hidden |
| Team and System categories (join requests, engine) | ✓ | ✓ | — | — | — |
| Account menu: Members, Activity log | ✓ | ✓ | — | — | — |

* **Exchange flag off.** The Exchange category, the Exchange Create item and Exchange commands are **absent**, as the section is today.
* **Exchange suspension.** The Exchange category shows the suspension as one System row, and intro actions are absent.

Every gate reads `canWrite`, `canAdmin`, `canOwn` or `canSpend` from `lib/data/membership.ts`, never a role string compared by hand. The server still refuses regardless: the UI gate saves a click, and the database's RLS is still what enforces access.

---

## 8. Visual specification

New tokens go into `tokens.css` first, each with its reason (design-system rule 5).

| Token | Value | Why |
|---|---|---|
| `--hl-topbar-h` | 48px | 32px controls plus 8px above and below. Saves 16px on every screen (B-2). |
| `--hl-toolbar-h` | 44px | The sticky context toolbar. |
| `--hl-shell-side` | 316 / 76 / auto | Set by the shell; aligns the bar's left block with the sidebar (B-1). |
| `--hl-popover-w-panel` | 400px | The notification popover. |
| `--hl-palette-w` | 640px | The command bar, expanded. |

| Element | Spec |
|---|---|
| Bar padding | `px-3` on phones, `px-4` from `sm`. The trail starts on the page gutter (`--hl-gutter`). |
| Icon strip | 28px square buttons (32 on a coarse pointer), `rounded-tile`, 16px icons; selected or open = `bg-nav-active` (§5.10) |
| Gaps | 2px between strip buttons in a group, 8px between groups and before the avatar, 12px minimum between the trail and the command bar |
| Dividers | One continuous vertical hairline: the sidebar's border carried up through the bar (`lg`+). No other dividers in the bar. Crumb separators are `/` in `text-fg-faint`, `aria-hidden`. |
| Type | Switcher name `text-ui` 600, plan `text-micro`. Crumbs `text-ui`: parents `text-fg-muted` (hover `text-fg`), current `text-fg` 500. Command placeholder `text-ui` muted. Counts `text-micro` 600 `hl-tabular`. |
| Icons | Lucide, 16px, stroke 1.75, `aria-hidden`. Bell `Bell`, Create `Plus`, search `Search`, switcher `ChevronsUpDown` (14, faint). |
| Radius | Switcher and command field `rounded-md` (10). Strip buttons `rounded-tile` (8). Popovers `rounded-lg` (16). Palette `rounded-xl` (24, as Modal). Count badge `rounded-full`. |
| Elevation | Bar: hairline only. Popovers: `shadow-popover`. Palette: `shadow-modal`. In dark mode, popovers lift by surface value (`bg-panel` on `bg-toolbar`) plus their shadow (they float). |
| Hover | `bg-toolbar-hover` for bar controls (today's token), `bg-hover` inside popovers. |
| Pressed / expanded | `bg-nav-active` while a control's popover is open (`aria-expanded`), as well as the avatar's existing ring. |
| Focus | `hl-focusable` on everything (2px `--hl-brand-vivid` ring, 2px offset). Crumb links use `rounded-sm` for their ring. |
| Tooltip (new `Tooltip` primitive) | `text-caption`, `bg-fg` with `text-fg-inverse`, `rounded-sm`, 4×8 padding, `shadow-popover`. Shows after 500ms on hover and at once on keyboard focus; hides on Escape. Carries the shortcut in a `kbd` ("Notifications" or "Create · C"). Not shown on touch. Labels only: explanations stay in `HoverPanel`. |
| Motion | Colour 120ms (`fast`). Popover and palette entry 180ms (`base`, `ease-emphasis`). Condensed crumb 180ms. Bell count change: scale 0.85→1 over 180ms, once. Width of the left block with the panel: 180ms. All are 0ms under reduced motion through the tokens. |
| Light / dark | All colours are semantic tokens; no new colour leaves. Measure `fg-muted` on `toolbar` and `attention-ink` on `attention` in both themes and record the ratios in `tokens.css` comments, as for every other pair. |

**Brand.** The mark keeps its lockup proportions at 20px. The bar never shows the word "Huntloop": the workspace is what the bar names (the decision recorded in `OrgShell`).

---

## 9. Responsive behaviour

Design widths: 375, 768, 1024, 1440; check at 320 and 200% zoom.

| Width | Sidebar | Start | Location | Command | End |
|---|---|---|---|---|---|
| ≥ 1440 | Rail plus panel (316) or rail only (76) | Switcher: mark, name, plan (or mark only when collapsed) | Full trail | Field, up to 520px, with ⌘K | `+` `🔔` `⋯` · avatar |
| 1280–1439 | as above | as above | Full trail, middle crumbs collapse if needed | Field ~440 | `+` `🔔` `⋯` · avatar |
| 1024–1279 | as above | as above | Middle crumbs collapse first | Field 240–360, no `kbd` | `+` `🔔` `⋯` · avatar |
| 768–1023 | Drawer (≡) | ≡ · mark and name (no plan) | Parent / Current only | Field 200, "Search…" | `+` `🔔` `⋯` · avatar |
| < 768 | Drawer | ≡ · then the mark and name on top-level pages, **or** `‹ Parent` on child and record pages | (folded into start) | Icon button | `🔔` (links to `/updates`) `⋯` (now holding Create…) · avatar |
| 320 | Drawer | ≡ · `‹ Parent` truncating to a minimum of 0 | | Icon | `🔔` `⋯` · avatar. Total: 3 × 32 + 2 × 28 + avatar + gaps + gutters ≈ 220px; nothing scrolls sideways |

**The drawer** gets a header row: the workspace switcher and a close button. On phones the bar may show `‹ Parent` instead of the workspace, and the drawer is where a phone user expects to switch.

**Overflow.**

* The end cluster never wraps or shrinks.
* The trail shrinks first, then the command field (down to its minimum).
* The switcher name truncates last.
* Page toolbars fold filters into "Filters (n)" below `md`; tabs scroll in their own frame.

**Safe areas.** The bar gets `padding-top: env(safe-area-inset-top)` and a matching height, for an installed home-screen app on iOS.

**Coarse pointer.** Visual sizes stay; every bar control gets `hl-hit` to 40px. This follows the touch rule from `feat/touch-controls`.

---

## 10. Interaction states

| Control | Default | Hover | Pressed | Focus | Expanded / current | Loading | Empty | Error | Disabled |
|---|---|---|---|---|---|---|---|---|---|
| Switcher | Name and plan | `bg-toolbar-hover` | ½px press | Ring | `bg-nav-active`, menu open | Skeleton rows in the menu | Only the current workspace, plus "Create a workspace" | Message with a link to `/orgs` | never |
| Crumb link | `fg-muted` | `fg`, underline on hover only | none | Ring (`rounded-sm`) | Current crumb: `fg` 500, not a link | n/a | Home: none | n/a | n/a |
| Command trigger | Well and placeholder | Border `line`, `fg-secondary` | none | Ring | Dialog open; the trigger keeps `aria-expanded` | Records: "Searching…" after 300ms | Suggestions; or "Nothing matches" with Ask and Analyze | "Record search is unavailable…" inline | never |
| Strip button (any) | Icon, `fg-secondary`, no fill | `bg-nav-hover`, `fg`; tooltip after 500ms | press | Ring; tooltip at once | `bg-nav-active`, `fg`, with `aria-pressed`/`aria-expanded` | n/a | n/a | n/a | `pending` with the reason in the tooltip; absent if the role can't use it |
| Create | `Plus` | as strip | press | Ring | `bg-nav-active`, menu open | n/a | (never empty: hidden instead) | n/a | Absent for viewers, never greyed out |
| More (`⋯`) | `Ellipsis` | as strip | press | Ring | `bg-nav-active`, menu open; collapsed strip items listed first | n/a | Never empty (Help and shortcuts are always there) | n/a | never |
| Bell | Icon, plus a count or dot | `bg-toolbar-hover` | press | Ring | `bg-nav-active`, popover open | No badge until counts arrive (no spinner in the bar) | Popover: "You're up to date" and the Needs-you link if it isn't empty | No badge; the popover shows "Couldn't load notifications" with Retry | n/a |
| Notification row | Unread: dot, 500 | `bg-hover`; Mark read appears | press | Ring (`hl-focusable-row`) | Expanded group | Skeleton rows at 56px | n/a | An inline action's failure shows under the row (`FormMessage`) | An action already taken shows its result ("Approved") |
| Avatar | Photo or initials | brightness 0.96 | none | Ring | Brand ring (exists) | n/a | n/a | Initials when the photo fails (exists) | n/a |
| Toolbar controls | As their components | | | | Selected: `bg-brand-surface` with `text-brand-text` and `aria-pressed`/`aria-selected` | The list keeps its height; controls disable while a query is pending | The page's `EmptyState` | Inline `Note` with retry | `pending` with the reason |

**Busy rule** (from the design system). A control that starts work changes its label ("Approving…"), disables, and keeps its size.

---

## 11. Navigation consistency rules

1. **The bar never remounts and never changes height.** It lives in the org layout. Pages change its contents, never its geometry. CLS from the chrome on any navigation is 0.
2. **Reserved space.**
   * The trail lives in its own `minmax(0,1fr)` column, so its length never moves the command field.
   * The bell's badge is absolutely positioned on the icon.
   * The condensed crumb fades in place.
3. **One place per job.** A function appears in exactly one of: the global bar, the page header, the toolbar, the sidebar. The exceptions are deliberate cross-links, and each is listed here:
   * Create's verbs also exist on their own pages (the page is where the verb's form lives).
   * The Needs-you count shows in the sidebar and in the bell's strip (the sidebar is hidden on phones).
   * Product and ICP sit under Company and Settings (the Sidebar's existing, documented choice).
4. **Loading looks like loaded.** `loading.tsx` renders `PageHeader` and `PageToolbar` skeletons at their final height, so content arriving never pushes the toolbar.
5. **The section survives detail pages.** The rail, the panel row and the trail all light the parent list on a record page (the longest-prefix rule `OrgShell` already uses).
6. **Shortcuts are global and listed.** Every binding is in the `?` dialog, generated from the same registry that binds them. Nothing is bound that isn't listed (the rule the current dialog states).
7. **Redirects, not dead ends.** Every route this plan removes redirects (308) to its replacement. NAV-01 is extended to fail on a nav entry or a redirect pointing at a route that doesn't exist.

---

## 12. Accessibility

* **Landmarks.** `<header>` (banner) holds the bar. The trail is `<nav aria-label="Breadcrumb"><ol>`. The sidebar stays `<nav aria-label="Primary">`. The skip link stays the first focusable element and still targets `#main`.
* **Tab order.** Skip link, ≡ (below `lg`), switcher, crumbs, command trigger, Create, bell, More, avatar, then the sidebar, then `main`. The icon strip is ordinary tab stops, not a roving toolbar: three buttons don't need arrow-key navigation, and a page toolbar's view switch, which does, is a `radiogroup` with arrow keys. The page toolbar comes after the header in `main`, in reading order.
* **Names and roles.**
  * Switcher: "Workspace: Acme Robotics, Growth plan. Switch workspace", `aria-haspopup="menu"`.
  * Command trigger: "Search or jump to", `aria-haspopup="dialog"`, `aria-keyshortcuts="Meta+K Control+K /"`.
  * Create: "Create", `aria-keyshortcuts="C"`.
  * Bell: "Notifications, 3 need action", `aria-haspopup="dialog"`, `aria-expanded`.
  * Notification popover: a non-modal `role="dialog"` with `aria-label="Notifications"`. Focus moves to its heading on open, Escape and outside-click close it, and focus returns to the bell. The category row is a `tablist`, and the list is a list of `article`s with their title as the accessible name.
  * The palette keeps the combobox pattern (`aria-activedescendant`).
* **Single-character shortcuts** (`g` chords, `c`, `/`, `[`, `]`) can be turned off (Settings → You → Shortcuts, and the account menu) and never fire inside an editable field. This satisfies WCAG 2.1.4. The Needs-you keys keep their focus-only condition from PR #46.
* **Never colour alone.** "Needs action" is a word. Unread is a dot, a weight and a hidden "Unread". Counts are numbers.
* **Contrast.** Every new pair is measured in both themes (badge ink on `attention`, `fg-muted` on `toolbar`, tooltip ink on `fg`) and recorded in `tokens.css`.
* **Targets.** 32px visual everywhere in the bar; 40px hit areas on a coarse pointer.
* **Motion.** Duration tokens only, so `prefers-reduced-motion` turns it all off.
* **Reflow.** At 320px and at 200% zoom nothing in the bar is cut off and nothing scrolls sideways (1.4.10). The trail and the field truncate; the end cluster stays.
* **Announcements.** Only the rising "Needs action" count, politely and at most once a minute (§5.6). Inline notification actions announce their result (`role="status"`).
* **Testing.**
  * `a11y.spec.ts` adds the open states: the switcher menu, Create, the notification popover, the palette with suggestions, and `/updates`.
  * A keyboard-only end-to-end test walks the bar.
  * A manual screen-reader pass with NVDA and VoiceOver, recorded in the PR. It was not done for PR #46 and should be done here.

---

## 13. Performance

* **Shell weight.**
  * The bar's own code stays in the shell.
  * The notification popover, Create menu, workspace menu and tooltip content load on first intent: `next/dynamic`, preloaded on pointer-enter or focus of their trigger.
  * Budget: the shell's client JS grows by no more than 8 KB gzip. It's measured in the PR with the Next build output.
* **No scroll listeners.** The condensed crumb and the stuck toolbar use `IntersectionObserver`.
* **Counts.**
  * `getShellCounts` is one server action and three head-count queries for the notification counts.
  * The **Needs-you count is the costly one**: `getDefaultNeedsYou` ranks the whole queue to count it. Polling it every 60 seconds per open tab needs a count-only path or a short per-person cache (`unstable_cache`, 60s, tagged so actions invalidate it). This PR builds that path and measures it before and after.
  * Polling stops while the tab is hidden and backs off on errors.
* **Interaction to next paint.** Opening any popover or the palette never awaits the network. Suggestions come from state already in the client (the count, recent items, registered commands); records stream in after.
* **Prefetch.** Crumb links use `next/link` prefetch, as nav rows do.
* **Rendering.** Counts live in a small context that only the bell, the sidebar rows and the Needs-you strip read, so a count change doesn't re-render the page.

---

## 14. Architecture

### Route registry (`apps/web/lib/navigation/`)

One plain module, safe for the server and the client, with **no component references** (icons are string keys resolved in the client, because icon components can't cross the server-to-client boundary, which is why `OrgShell` builds the nav today).

```ts
export interface RouteMeta {
  id: string;                         // "opportunities.detail"
  pattern: `/[org]/${string}`;        // "/[org]/opportunities/[id]"
  section: SectionId;                 // "hunt"
  label: string;                      // nav label, crumb and default <title>
  parent?: string;                    // "opportunities.list"
  title?: "dynamic";                  // the page supplies a record name
  nav?: { icon: IconKey; order: number; badge?: "ai"; count?: "needsYou" };
  access?: { min?: Role; spend?: boolean; flag?: "exchange" };
  toolbar?: "list" | "board" | "report" | "none";
  create?: { label: string; href: string; icon: IconKey; access?: RouteMeta["access"] };
  redirectFrom?: string[];            // "/[org]/exchange/updates"
}
```

It feeds:

* the Sidebar's `sections` (built in `OrgShell` from the registry);
* the trail;
* the palette's pages and Create group;
* document titles (a `titleFor(route, recordName?)` used by every page's `generateMetadata`);
* the role and flag gates;
* the redirects;
* `audit.mjs`: NAV-01 extended, plus **NAV-04** (every `page.tsx` under `[org]` has a registry entry) and **NAV-05** (the `h1` text of a static page equals its registry label; fixes B-3 permanently).

### Shell context (`ShellProvider` in `OrgShell`)

It holds:

* the current route meta;
* the lit section (from the Sidebar's sticky rule);
* the record's display name (set by `PageHeader`);
* the `h1`'s visibility (for the condensed crumb);
* the registered page commands;
* the live counts.

Hooks: `useRoute()`, `usePageTitle(name)`, `useCommands(commands)`, `useShellCounts()`.

### Data

* `getShellCounts(org)`: a server action, `{ needsYou, unreadAction, unreadOther }`.
* `listNotifications(org, { category, unread, before })`: paged by `created_at`, 30 per page.
* `markNotificationsRead(org, ids | "all")` and `archiveNotifications(org, ids)`: `mutate()` with `minRole: "viewer"`, since everyone may manage their own.
* The `notifications` migration and writers (§5.6). The writers are idempotent through `dedupe_key`, as the Exchange's are.

### Components (`packages/ui`)

| New | Changed |
|---|---|
| `PageHeader`, `PageToolbar`, `Breadcrumbs`, `IconStrip` (§5.10), `Tooltip`, `Popover` (a non-menu anchored panel with focus management; `Menu`'s positioning extracted and shared), `NotificationList`, `NotificationRow`, `CountBadge` (shared with the Sidebar's count) | `TopBar` (slots), `JumpTo` (suggestion groups, scopes, anchored entry), `Menu` (positioning shared with `Popover`), `Sidebar` (built from the registry; drawer header) |

Each goes into `/kitchen-sink` in every state, in both themes.

---

## 15. Delivery plan

Each PR is branched from `origin/main`, passes `verify` and End-to-end, and is checked at 375, 768, 1024 and 1440 in light and dark. The design-system page changes in the same PR as the behaviour it describes.

| # | PR | Contents | Depends on |
|---|---|---|---|
| 1 | **Registry and bar geometry** | The route registry. The Sidebar and palette built from it. The `TopBar` slots API. `--hl-topbar-h` at 48. The left block tracks the sidebar (B-1). NAV-04. No new features. | — |
| 2 | **Location** | `Breadcrumbs`, condensed title, `‹ Parent` on phones, generated document titles. Removes back links (R-3) and eyebrows (R-1, R-2). Renames (B-3) and NAV-05. | 1 |
| 3 | **PageHeader and PageToolbar** | The two components (roadmap item 1). All ~45 pages migrated. Sticky toolbar. Filters folded on phones. Outreach tabs (R-6). Prev/next on record pages. | 2 |
| 4 | **Command bar** | Suggestions (Continue, Recent, On this page, Create, Go to), `useCommands`, scopes and prefixes, Ask Huntloop (`?q=`), role filtering (B-4), anchored entry, `/` and `g` chords, the shortcut setting, `Tooltip`, and the `?` dialog generated from the registry. | 3 |
| 5 | **Switcher, icon strip, Create, account menu** | The workspace menu (M-3), `IconStrip` with the `⋯` More menu (§5.10), the Create menu with `?new=1` / `?invite=1`, account menu regrouping (R-4, R-7), drawer header, and bar variants for `/orgs`, `/welcome` and `/invite` (M-10). | 1 |
| 6 | **Live counts** | `getShellCounts`, the count-only Needs-you path with its measurement, the polling rules (M-6). | 1 |
| 7 | **Notifications: schema and writers** | ⚠ **Migration, so it waits for the owner** (D-4). `notifications` table, the Exchange rows moved, the compatibility view, writers for every kind in §5.6, Inbox unread (M-12). | — |
| 8 | **Notifications: UI** | Bell, popover, `/updates`, the Exchange merges and redirects (R-5), Settings → You → Notifications, inline actions, live announcements. | 6, 7 |

PRs 1, 5, 6 and 7 are independent of each other after PR 1 and can run in parallel; 2 → 3 → 4 are sequential; 8 needs 6 and 7. Expect `CHANGELOG.md` and `COMMAND.md` conflicts between siblings, resolved when each merges (the same pattern as the current open PRs).

---

## 16. Acceptance criteria

### Global

1. The bar is 48px at every width (plus the safe-area inset where there is one). Its height and the command field's position don't change between any two in-app pages: measured with `scripts/audit-density.mjs`, extended to record the bar's box on every route.
2. CLS caused by the chrome is 0 on navigation between any two routes (Playwright `PerformanceObserver` over the route list).
3. At 1024 and 1440, the bar's left block's right edge equals the sidebar's right edge to the pixel, with the panel open and collapsed (B-1).
4. No route scrolls sideways at 320px; the bar shows ≡, its start control, search, bell and avatar.
5. axe passes on every route at desktop and Pixel 7 width, **including** the switcher menu, the Create menu, the notification popover, the palette with suggestions, and `/updates`.
6. Every control in the bar is reachable and operable by keyboard alone; every popover returns focus to its trigger on Escape; nothing moves focus on page load.
7. A viewer sees no Create button, no write or spend command, and no Ask row. A member sees no Invite, join requests or engine alerts. Each is asserted in an end-to-end test per role.
8. With the Exchange flag off, no Exchange category, item or command appears anywhere in the chrome.
9. `audit:site` passes, with NAV-04 and NAV-05 added and no new hard-coded values (`DS-01`…`DS-06`).
10. Every icon-only control in the bar and in toolbars has an `aria-label` and a tooltip that shows on keyboard focus. Every selected or open strip button has `aria-pressed`, `aria-expanded` or `aria-current` as well as its fill (a lint or unit test over `IconStrip`).
11. Narrowing any icon strip moves buttons into `⋯` in priority order; no strip wraps or scrolls at any width from 320 to 1440.

### Location

12. Every in-app route renders a trail from the registry. Record pages show the record's name. The current crumb has `aria-current="page"`.
13. The condensed crumb appears within one frame of the `h1` leaving the viewport and disappears when it returns; under reduced motion, without animation.
14. Every `<title>` follows `{Current} · {Section} · {Workspace} — Huntloop`.

### Command bar

15. Opening the palette with nothing typed shows only groups that have content, within 50ms of the key press, with no network wait.
16. Pressing Enter in the palette never starts a paid model call or sends a message: a test drives every registered command with a spend or send flag and asserts it only moves focus or navigates.
17. `/` opens the palette and `g o` goes to Opportunities, except inside a field; both do nothing when single-key shortcuts are off.

### Notifications

18. The bell's number equals the number of unread "Needs action" notifications for that person in that workspace, and nothing else. With none, it shows no number. When the count can't be read, it shows nothing at all.
19. Reading a notification on one device shows it as read on another after the next count refresh.
20. Approving or declining a join request, or accepting an introduction, from the popover has the same effect and the same audit-log entry as doing it on its page.
21. `/exchange/updates` and `/exchange/notifications` redirect (308) to their replacements.
22. Counts refresh on focus and every 60 seconds while visible, and stop while hidden (asserted with fake timers and `visibilitychange`).

### Performance

23. The shell's client JS grows by at most 8 KB gzip over PRs 1–8 combined, excluding the lazily loaded panels.
24. INP for opening the bell popover, the Create menu and the palette stays under 200ms on a mid-range Android profile (Playwright CPU throttling ×4).

---

## 17. Not changing

* The sidebar's structure: the rail of stages, the panel of pages, the collapse control and the drawer below `lg`.
* ⌘K's modal-by-convention status and its combobox pattern.
* The bar never showing the word "Huntloop". The account menu stays the home for theme. Help moves to the strip's `⋯` More menu: this revises the `OrgShell` decision that put help in the account menu "rather than as two more icons in the bar", because `⋯` is one icon, not two, and holds feedback and shortcuts as well.
* Shell banners as page content, not bar content.
* The Needs-you queue and its keyboard model (PR #46).
* The marketing site's header.

---

## 18. Decisions for the owner

| # | Decision | Recommendation |
|---|---|---|
| D-1 | The ⌘K surface's name, given the dashboard is "Command Center" | Call it the **command bar** in docs and say "Search or jump to" in the UI. Keep Command Center for the dashboard. |
| D-2 | Outreach and Outreach log | Tabs in a shared toolbar; **keep both sidebar rows** for now, and revisit after a month of usage. |
| D-3 | "Switch workspace" in the account menu | Remove it; the switcher is at the top left at every width, and in the drawer on phones. |
| D-4 | The `notifications` migration (PR 7) | Approve the schema in §5.6. It's the one migration in the plan, and nothing in PR 8 can ship without it. |
| D-5 | "New request" as an Exchange panel row once Create exists | Remove it; "My requests" carries the primary New request button, and Create has it everywhere. |
| D-6 | A Table view for Pipeline | Yes, in PR 3, reusing `DataTable`. Or drop the view toggle if the board is enough. |
| D-7 | "What's new" in the account menu | An in-app page rendering `CHANGELOG.md` entries, newest first. Or drop the item until there's a public changelog. |
| D-8 | Single-key shortcuts on by default | On, with the setting to turn them off (Linear and GitHub do the same). Off would hide them from most people. |
| D-9 | Bar height | 48px. 44px would match the toolbar but leaves 6px around 32px controls, which looks cramped beside the 28px avatar. |
| D-10 | How the icon reference is applied | As in §5.10: one icon-strip pattern for the bar (`+` `🔔` `⋯`) and for page toolbars (view switch, sort, link, export, `⋯`), with labels kept on primary, send and spend actions. The reference's own icons (list, terminal, ±, globe, folder) are read as a **style**, not a set of destinations. If they were meant as destinations, the closest Huntloop matches are Needs you (`ListTodo`), the command bar (`SquareTerminal`), Create (`SquarePlus`), Analyze a URL (`Globe`) and Imports (`Folder`). |
