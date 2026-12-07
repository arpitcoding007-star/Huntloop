# Huntloop on a phone — the mobile experience plan

Status: **plan for owner review, nothing built** (6 Dec 2026).
Supersedes the phone rows of `design/redesign` (SPEC §mobile, screens 37 and 50–52), which proposed a plain bottom bar and were never built.

## 0. Where we are

Below `lg` (1024px) the app today is the desktop app squeezed:

* a ☰ drawer holding the rail and the panel
* the desktop top bar, with extras folded into More
* desktop pages reflowed into one column
* cards in boxes
* 28–32px touch targets
* the pixel mascot floating over content

Nothing is designed for a thumb.

This plan gives phones their own shell, patterns and section layouts. The desktop is untouched.

## 1. Principles

1. **Thumb first.** Everything you do often sits in the bottom 40% of the screen. The top is for reading: titles, status, context.
2. **One job per screen, one obvious action.** Each screen says what it is for, and its main action is one tap from the thumb.
3. **Content to the edges.** No rail, no slab, no box around a box. Lists are rows between hairlines (owner's standing rule for mobile). A card appears only where it stands for a real thing you can act on: a reply, an opportunity.
4. **Never cover the work.** The dock gets out of the way of content, forms, keyboards and the screen's own actions. Section 3.4 has the rules.
5. **Gestures are shortcuts, never the only way.** Every swipe has a visible button or a long-press menu that does the same thing, for screen readers and for people who don't know the gesture.
6. **Same brand, its own voice.** Meridian blue, Outfit, the same tokens and status colours. Phone-native shapes, though:
   * larger titles
   * sheets instead of popovers
   * full-screen editors instead of modals
   * no mascot or pixel art anywhere below `lg`

## 2. Scope and breakpoints

| Width | Shell |
|---|---|
| < 768px (phones) | **Mobile shell**: dock, large-title header, sheets, single column |
| 768–1023px (small tablets, phones in landscape) | Mobile shell, with two panes where a list has a detail (Inbox, Opportunities) |
| ≥ 1024px | Today's desktop shell, unchanged |

The switch is CSS-first: both shells are in the markup, and media queries show one. This avoids a server/client flash, and nothing reads the user agent.

## 3. The shell

### 3.1 Large-title header (top)

* **At the top of a page:** the title is 28px semibold, with one line of context under it (for example "3 waiting for you").
* **After 40px of scroll:** it collapses into a 48px bar with the title at 16px, centred. A hairline appears under it.
* **Left:** back, on pushed screens only. On top-level screens, a tap on the workspace name opens the **Workspace sheet** (workspace, project, plan and usage).
* **Right:** at most two icons, 44px targets.
  * Search opens the full-screen search (§5.10).
  * The bell opens the Notifications sheet.
* **Not on phones:** no account avatar, no Create or More in the header. They move to the dock and the Menu sheet.
* **Frosted:** surface at 80% with a 16px backdrop blur, so content scrolling under it stays legible.

### 3.2 The floating dock (bottom)

A floating bar:

* **Position:** 12px from the sides, and 12px plus the safe-area inset from the bottom.
* **Size:** 64px tall.
* **Corners:** 18px. A rounded rectangle, not a capsule (owner's no-pill rule). *Superseded 8 Dec 2026: the owner's reference is a capsule of four icon tabs with the key beside it; see §12.*
* **Surface:** frosted, with a hairline and a soft shadow.

Five slots:

```
┌──────────────────────────────────────────────┐
│  Home   Discover   [ ACTION ]   Outreach  Menu │
└──────────────────────────────────────────────┘
```

| Slot | What it is |
|---|---|
| **Home** | The Today view (§5.1). |
| **Discover** | Opportunities, then Companies, Research and Imports inside it. |
| **Action** (centre) | The contextual action key: a 48px blue square key with 12px corners, raised above the bar. Its icon and label change with the screen (§3.3). |
| **Outreach** | Needs you, Inbox and Drafts. Carries the Needs-you count badge. |
| **Menu** | Opens the **Menu sheet**: Contacts, Pipeline, Learn, Exchange, Settings, the assistant's history, the theme, your account and sign out. Arranged as a grid of large tiles, then rows. |

Each tab is an icon plus an 11px label, and a 64×56px target. The selected tab is blue, with a 3px marker that slides between tabs on the spring (the existing `SlideIndicator`). The Outreach badge pops when its count changes. A press squeezes the tab (`hl-press`).

**Why these five.**

* Home, Discover and Outreach are the daily loop.
* Contacts and Pipeline are visited, but rarely started from.
* Learn is weekly.
* Ask is the action key's default, and is always one long-press away.

The 3 Dec spec put Contacts and Ask in the bar. This plan trades them for a contextual key and a Menu, because five fixed destinations left no room for "do the next thing".

### 3.3 The contextual action key

A tap does the screen's main job. A long-press, or a swipe up from the key, opens the **Action sheet**: every Create verb (today's Create menu) plus Ask Huntloop, as 56px rows.

| Where you are | Tap does | Icon |
|---|---|---|
| Home | Ask Huntloop (full-screen chat) | Sparkles |
| Opportunities list | Research a company | Plus |
| Opportunity detail | Draft outreach | Send |
| Needs you | Open the next item | Arrow |
| Inbox thread | Reply | Reply |
| Contacts | Add a person | Plus |
| Pipeline | Log a touch | Plus |
| Learn, Settings | Ask Huntloop | Sparkles |
| Anything read-only (viewer role) | Ask Huntloop | Sparkles |

The label under the key changes with it, as a 180ms cross-fade. On every change the key morphs once (scale 0.92 → 1, `--hl-spring-bouncy`), so you notice it is now a different action.

### 3.4 How the dock stays out of the way

| Situation | Dock behaviour |
|---|---|
| Scrolling down a list | Slides down out of view (translateY on the spring) after 24px of scroll. Comes back on any upward scroll, on a pause of 600ms, or at the end of the page. |
| Keyboard open (`visualViewport` shrinks by more than 150px) | Hidden. A form's own action bar sits on top of the keyboard instead. |
| A sheet is open | Stays put; the sheet slides over it (sheets are above the dock). |
| A full-screen flow (draft editor, chat, onboarding, search) | Not rendered. The flow has its own close control and action bar. |
| A screen with its own bottom actions (opportunity detail, a draft review) | The dock **morphs into that screen's action bar**: same position and surface, its slots replaced by the screen's 2–3 actions, plus a back-to-dock button. Never two bars stacked. |
| Toasts and snackbars ("Undo") | Appear 8px above the dock, or above the action bar. |
| Every page | Bottom padding = dock height + safe area + 16px, so the last row can always scroll fully clear of the dock. |
| Landscape phone (height < 500px) | The dock becomes a 48px bar with no labels, and auto-hides more eagerly. |

### 3.5 Sheets (the phone's popover, menu and modal)

One `Sheet` primitive, used for every overlay below `lg`:

* **Stops:** peek (about 30%), half (55%) and full (92%), per sheet.
* **Drag:** a grab handle, drag between stops, and fling down to dismiss (velocity-aware).
* **Close:** tap the backdrop, Esc, the back gesture, or the browser back button. Opening a sheet pushes a history entry, so Android back closes it instead of leaving the page.
* **Motion:** rises on `--hl-spring`. The page behind it scales to 0.96 with 8px of top rounding, the native "card stack" look.
* **Accessibility:** focus is trapped inside, `role="dialog"` with a title, and focus returns to the control that opened it.

Today's menus, popovers, hover cards, filters, the period picker and the confirm dialogs all render as sheets on phones. The same components gain a phone presentation; nothing is duplicated.

## 4. Mobile-native patterns

| Pattern | Where | Behaviour |
|---|---|---|
| **Swipe actions on rows** | Needs you, Inbox, Opportunities, Drafts | Swipe right: the positive action (Approve, Reply, Mark qualified). Swipe left: the deferring one (Snooze, Not a fit, Archive). A short swipe reveals a 72px button. A long swipe past 60% commits, with a haptic tick on Android and an Undo snackbar. Rubber-band resistance at the ends. |
| **Long-press menu** | Any row or card | Opens a context sheet with the row's actions. The accessible twin of every swipe. |
| **Pull to refresh** | Lists that sync (Needs you, Inbox, Opportunities) | A blue arc draws as you pull, and springs back. |
| **Push / pop navigation** | List → detail | Detail slides in from the right; swipe from the left edge goes back. Uses the View Transitions API, with a crossfade where it isn't supported. |
| **Swipeable tabs** | Opportunity detail, Learn, Pipeline stages | Horizontal pager with a sliding indicator over the tab names. |
| **Full-screen flows** | Draft editor, assistant chat, search, onboarding, imports | Take over the screen; a close control at top left and an action bar on top of the keyboard. |
| **Expandable action key** | Centre of the dock | Long-press or swipe up opens the Action sheet (§3.3). |
| **Quick-reply chips** | Inbox thread, assistant | A scrolling row of 8px-corner chips above the composer (like the chat reference). |
| **Sticky section headers** | Long grouped lists (Contacts A–Z, Pipeline by stage) | Headers stick under the collapsed title bar. |

## 5. Section by section

### 5.1 Home → "Today"

* **Header:** "Today". The context line reads "3 need you · 2 replies".
* **Card stack:** the Today queue as one card at a time, full width.
  * Swipe right to act (Reply, Approve, Open), left to snooze.
  * A thin progress row above shows how many cards are left.
  * When the stack is done, it says so plainly: "You're clear. Next: 4 new opportunities".
* **Below the stack:** "What changed" as rows between hairlines, then "Why now" as three opportunity rows.
* **Getting started:** a compact row with a progress bar. Tapping it opens the Hub sheet; it is never a card that pushes everything down.
* **Action key:** Ask.

### 5.2 Discover → Opportunities

* **List:** each opportunity is a row, not a table.
  * Line 1: company name, priority dot, score.
  * Line 2: the "why now" line.
  * Line 3: evidence and freshness, muted.
* **Filters:** a scrolling chip row of priorities (8px corners), plus a Filter button that opens a sheet with scope, product, stale and saved views.
* **Search:** search sits in the collapsing header, not in a toolbar.
* **Swipe:** right marks it qualified or opens a draft; left is Not a fit, with a reason sheet.
* **Bulk select:** long-press starts selection mode. The dock morphs into a selection bar: Add to campaign, Archive, Cancel.
* Companies, Research and Imports are a segmented row under the title.

### 5.3 Opportunity detail

* **Header:** company, priority, score ring and owner, compact.
* **Tabs:** a swipeable pager.
  * **Why**: the recommendation, why this company, the problem and the gap.
  * **People**: decision makers as rows. A tap opens a person sheet with email, verify, and draft to them.
  * **Evidence**: claim rows with their fact or inference badges.
  * **Activity**: the timeline.
* **Action bar** (the dock, morphed): **Draft outreach** (primary, blue), Owned by you, and ⋯ (Disagree, Not a fit, Set next step).
* **Ask about this company:** opens the full-screen chat scoped to the company.

### 5.4 Outreach

* **Segmented control:** Needs you · Inbox · Drafts, with Log under ⋯.
* **Needs you:** a triage list with swipe (Approve or Reply right, Snooze left). Tapping an item opens its full-screen review.
* **Inbox:** a conversation list, then a thread that reads like a messaging app.
  * Their messages on the left in the surface colour; yours on the right in the blue tint.
  * Day separators.
  * Quick-reply chips and a composer pinned above the keyboard.
* **Draft review:** a full-screen editor with Subject, Body, a "Why this angle" sheet, and **Approve and send** in the keyboard action bar. Nothing ever sends without a person tapping Approve.

### 5.5 Contacts (from Menu)

* Search first, then people as rows: avatar initials in a rounded square, name, role and company.
* A–Z sticky headers.
* Saved lists are a segment.
* A person opens as a pushed screen: contact actions as big rows (Email, Copy, Verify), then their companies and history.

### 5.6 Pipeline (from Menu)

* Stages are a **swipeable pager**, one stage per page, with stage names and counts in a scrolling tab row.
* **Moving a deal:** long-press a deal, then "Move to…" opens a stage sheet. No drag-and-drop on phones; it is unreliable under a thumb.
* **Action key:** Log a touch.

### 5.7 Learn (from Menu)

* **Performance:** headline numbers as a 2×2 grid of large figures, then one chart per screen width, swipeable. The period picker is a sheet.
* **Other pages:** Intelligence, Competitors and "What we've learned" are reading lists with pushed details.
* **AI Assistant settings** live under Menu → Settings.

### 5.8 Settings and account (from Menu)

* A grouped list, native-settings style: You, Workspace, Team, Outbound, Integrations, Data & privacy, Plan & usage.
* Each row pushes a screen.
* Forms use full-width 48px fields, and a sticky Save bar appears only when something changed.
* Destructive actions stay two-step (`ConfirmButton`); on phones the armed state is a full-width red row.

### 5.9 Ask Huntloop (assistant)

* Full screen: the conversation title, then the thread, then the composer above the keyboard.
* Suggested questions are chips.
* Each answer's "what it rests on" opens a sheet.
* Opened from the action key on Home, Learn and Settings, from long-press anywhere, or from "Ask about this company".
* History lives in Menu → Conversations.

### 5.10 Search (full screen)

* Opens with the field focused and the keyboard up.
* Before typing: recent searches and jump-to suggestions.
* While typing: results grouped (Pages, Companies, People, Commands), with 56px rows.
* The same index as ⌘K. Only the presentation is new.

### 5.11 Notifications

* A half sheet: unread on top, then filter chips, then rows.
* Swipe left to mark one read.
* "Mark all read" sits at the bottom of the sheet, in thumb reach.

### 5.12 Onboarding and auth (phones)

* Full screen, one question per screen.
* The progress bar is at the top; the Continue button is pinned above the keyboard.
* No slab card on phones; the form fills the screen with 24px gutters.

## 6. Visual language (mobile)

| | Phone |
|---|---|
| Ground | `--hl-canvas`, edge to edge. No slab, no rail capsule. |
| Grouping | Rows between hairlines; cards only for actionable items (Today stack, Needs-you items). |
| Corners | Rows: none. Cards 14px. Sheets 20px (top only). Dock 18px. Action key 12px. Chips and buttons 8px. Dots stay round. |
| Type | Large title 28/34 semibold; section 13px mono caps label; body 15px (one step up from desktop's 14, for reading at arm's length); metadata 12px. |
| Targets | Minimum 44×44px; list rows 56–64px; primary buttons 48px tall, full width in action bars. |
| Colour | Meridian blue for the selected tab, the action key, primary buttons and links. Status colours unchanged. Dark mode uses the neutral greys. |
| Depth | Dock and sheets float, with blur and a soft shadow. Everything else is flat on the ground. |
| Excluded | The pixel mascot (`Companion`) and any pixel art: not rendered below `lg`. |

## 7. Motion (phone)

Uses the existing spring tokens; nothing new to learn.

| Moment | Motion |
|---|---|
| Dock hide/show | translateY on `--hl-spring`, 460ms; 200ms out |
| Tab change | indicator slides; new page crossfades 160ms (no slide: tabs are siblings) |
| Push/pop | detail slides 100% from the right with a 30% parallax underneath, 380ms |
| Sheet | rises on the spring; drag follows the finger 1:1; release settles to the nearest stop by velocity |
| Swipe row | follows the finger; past the threshold the action icon grows and the colour fills; commit springs the row out, list closes the gap |
| Action key change | 0.92 → 1 bouncy pop and label crossfade |
| Pull to refresh | arc draws with pull distance; on release spins until done, then springs back |

* **Reduced motion:** all translation becomes a 120ms fade; gestures still work.
* **Performance:** only `transform` and `opacity` are animated; gesture handlers are passive pointer events with `touch-action` set per axis.

## 8. Accessibility

* Every gesture has a button or long-press menu twin.
* Swipe actions are listed in each row's long-press sheet, and exposed as a "More actions" button for screen readers.
* The dock is `<nav aria-label="Primary">` with `aria-current`. The action key has a full label ("Draft outreach to Alphio AI").
* Sheets: dialog semantics, trapped focus, restored focus, Esc and back close them.
* Contrast is held as today; targets meet 44px; text scales with the OS setting (rem everywhere, no fixed-height text rows).

## 9. Technical plan

New in `packages/ui` (phone presentation, shared logic):

* `Dock`, `DockTab` and `ActionKey`, including hide-on-scroll, keyboard detection and the action-bar morph.
* `Sheet`, covering stops, drag, history integration and focus. `Menu`, `Modal` and `HoverPanel` render through it below `lg`.
* `LargeTitleHeader`, which collapses on scroll (IntersectionObserver on a sentinel).
* `SwipeRow`, using pointer events, thresholds, undo and haptics. It also produces the long-press sheet.
* `PullToRefresh`.
* `Pager`: a swipeable tab pager built on CSS scroll-snap, with `SlideIndicator`.
* `ActionBar`, which sits above the keyboard via `visualViewport`.
* `useKeyboardOpen` and `useScrollDirection` hooks.

In the app:

* **`OrgShell`:**
  * Phone shell below `md`, with the dock, header and Menu sheet.
  * The drawer is removed.
  * `Companion` is not rendered below `lg`.
  * `viewport-fit=cover` and safe-area padding.
* **Context for the action key:** a `useDockAction()` hook. Each page registers its main action (label, icon, handler or href); without one, the key defaults to Ask.
* **Routes:** the same routes. Phone layouts are components that switch on breakpoint inside each page, not separate URLs.
* **Optional:** a PWA manifest and icons, so Huntloop installs to the home screen and opens standalone (no browser bars). This makes the dock feel native.

Tests:

* Playwright at 390×844 and 360×740, plus a landscape pass.
* Checks that the dock never overlaps the last row, a focused input or a sticky action.
* Swipe and long-press reachability.
* axe on every phone screen.

## 10. Phases

| Phase | What ships | Done when |
|---|---|---|
| **1. Shell** | Dock, action key (Ask default), large-title header, Menu sheet, Workspace sheet, safe areas, keyboard and scroll hiding, mascot off on phones | Every page is reachable in two taps with a thumb; no page is covered by the dock |
| **2. Primitives** | Sheet (and Menu/Modal on phones through it), SwipeRow, Pager, ActionBar, PullToRefresh | Kitchen sink shows each one on a 390px frame |
| **3. Daily loop** | Today, Needs you, Inbox thread, Draft review, Opportunities list + detail | The morning routine (triage → reply → approve) works one-handed |
| **4. The rest** | Contacts, Pipeline, Learn, Settings, Search, Notifications, onboarding | No desktop-only layout left below `md` |
| **5. Polish** | View transitions, haptics, PWA install, landscape, Playwright + axe suite | Suite green at 390 and 360 widths |

## 11. Decisions for the owner

1. **Dock slots.** Home · Discover · Action · Outreach · Menu (this plan), or the 3 Dec set: Home · Discover · Contacts · Outreach · Ask?
2. **The centre key.** Contextual (this plan), or always Ask?
3. **Swipe directions.** Right = act and left = defer (this plan)? The opposite is common in mail apps.
4. **Tablets (768–1023).** The mobile shell (this plan), or the desktop shell?
5. **Install to home screen (PWA).** In Phase 5, or not at all?
6. **Mockups first?** The next step can be phone mockups of the five Phase 1 and 3 screens, light and dark, before any code.

## 12. Built (6 Dec 2026)

The owner approved the plan with its defaults:

* dock slots: Home · Discover · action key · Outreach · Menu
* the centre key is contextual
* swipe right acts, swipe left defers
* small tablets get the phone shell
* the install manifest is in

### What shipped

| Area | Where |
|---|---|
| Phone shell below `lg` | `apps/web/app/(app)/[org]/_phone/PhoneShell.tsx`. Header with the workspace or a back link; compact title once the page title scrolls away; search and bell. Dock with the Menu sheet (section tiles, drill-in, account, theme) and the Create sheet (hold or swipe up on the key). No drawer and no corner companion below `lg`. |
| Action key per screen | `_phone/dock-action.tsx` (`<DockAction>`). By default: Ask; Research in Discover when you can create. Needs you gives it "Next". |
| Primitives | `packages/ui`: `Sheet`, `SheetRow`, `Dock`, `SwipeRow`, `Pager`, `ActionBar`, `PullToRefresh`, plus `utils/phone.ts` (keyboard, scroll-hide, bottom claim, haptics). |
| Overlays | `Menu` opens as a bottom sheet on phones. `Modal` is a sheet below 640px. The command bar is full screen. Toasts sit above the dock. |
| Today | Home's Needs you rail is a one-card stack with progress. |
| Needs you | Cards swipe: right acts, left snoozes to tomorrow. |
| Opportunities | The list is rows between hairlines (every `DataTable` on a phone). |
| Opportunity detail | Its own action bar replaces the dock: Draft outreach, Ask, and a way back to the dock. |
| Inbox | Threads read as a conversation. |
| Pipeline | One stage per page in a swipeable pager. |
| Everywhere | Pull to refresh (touch). 16px, 44px fields on touch phones. `viewport-fit=cover` safe areas. `app/manifest.ts`. |

### Built after (6 Dec 2026, second pass)

| Item | Where |
|---|---|
| Sheets join the history | `Sheet` pushes one same-URL entry while open (Next accepts an outside `pushState` without a URL and copies its own state in). Back closes the sheet; closing it any other way pops the entry; a link tapped inside a sheet pops first, then navigates, so no dead Back step is left. |
| Page push and pop | `_phone/PageTransition.tsx`: a `<ViewTransition>` keyed by path around the page in the workspace layout. Taps push from the right, the Back gesture pops from the left. Phones only, off under reduced motion; the shell and dock do not move. CSS in `globals.css`. |
| Long-press and swipe on rows | `packages/ui` `RowGestures.tsx`: `useRowGestures`, `GestureItem`, `SwipeRail`. `DataTable` takes `rowActions` and `rowTitle`. Opportunities: swipe right adds to a campaign, left selects, long-press for Open / Add to campaign / Select (archive stays behind its confirm). Inbox threads: swipe right replies, left snoozes (or reopens), long-press adds Close and Open the company. |
| Notifications as a sheet | The phone bell opens the same feed as the popover, in a half-height sheet, with View all updates at its foot. |
| Opportunities filters | One sticky row: search plus a filter button with a count. Product, priority, stale, search field and saved views are in its sheet. |
| Dock | `Dock`: owner's references (6 Dec). Shape: a notch behind the centre key; the key a saturated blue (`--hl-dock-key`) with a glow and a blue line on the bar's bottom edge; the lit tab blue, the count a blue rounded square. 56px tall, 14px notch, 12px inside the cards' edges so it reads as a floating island. Material: the desktop rail's solid slab, following the theme (a cool grey a step darker than the cards, with a dark hairline, in light, near-black with a light hairline in dark; tokens under `[data-hl-dock]` in `tokens.css`), opaque, no blur. |
| Dock (8 Dec, replaces the row above) | `Dock`: owner's reference (8 Dec). Four icon-only tabs in a capsule of dark smoked glass, and the round action key on its own beside it. The same smoked glass, in both themes, as the desktop rail and the phone header's two floating capsules (workspace or section name, and search with the bell). The lit tab is its icon in Huntloop blue; the rail's edge marker and its divider line are gone. Slimmer than before, 12px from the screen's edges like the header. The notch and the blue edge line of 6 Dec are retired. |
| Opportunity header actions | Owner, campaign, Disagree and Not a fit are in the action bar's ⋯ sheet. |

### Not built, by decision

* Learn's swipeable charts. Learn has no charts today: its findings are text cards with proposals, and paging them would hide all but one on a phone. Revisit when Learn gains charts.
* Settings' own grouped list: Menu → Settings already is that list.
