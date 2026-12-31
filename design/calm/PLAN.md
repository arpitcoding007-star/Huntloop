# Calm: build plan

Status: proposed, 31 December 2026. Nothing is built yet.

The direction the owner approved from a clickable mock: quieter, larger, one decision at a time. It follows the principles of Apple's interface guidelines (content first, controls that step back, sheets, grouped lists) and none of Apple's own assets. Pictures of the mock are in [`mock/`](mock/).

## What must stay true

* Every page, action, permission and shortcut that works today still works. A role that can't do something today can't after.
* Only real figures. Unknown is not zero; a small group shows counts, not a rate; no change is shown without a period to compare with.
* Fact, inference and unknown keep their colour, their icon and their word.
* Text never drops below 13px, and working text is 15 to 17px.
* No database migration, and no new outside service.

## What the mock left out, and where it goes

| Today | In the new look |
|---|---|
| Workspace and project switchers (top bar) | The head of the sidebar; one menu |
| Opportunities left, plan (top bar) | The account row at the foot; details in Usage |
| Breadcrumbs | A back link above a record's title. The sidebar shows the section |
| Search and jump (⌘K, `/`), ⌘J, `j`/`k` | Unchanged; the sidebar's search field opens it |
| Create menu, Help, What's new | The + button; the account menu |
| Second menu panel | Gone. Its pages become a row of tabs at the top of the page they belong to |
| Pages that appear when they're useful (`appearsWith`) | Same rule. A waiting page is reached from More |
| Hide the menu panel | Hide the whole sidebar, still remembered per browser |
| Saved views, bulk select, add to campaign, HubSpot push | Opportunities keeps its table as a second view, List or Table |
| Scan now, sources, refresh on Home | The + menu and the page's own menu |
| Colour vision setting | Unchanged; both extra colour sets are redone |
| Usage, loop picture, signals and source cards on Home | Performance, Usage and Sources, linked from Today |

### The sidebar

| Row | Tabs at the top of the page |
|---|---|
| Today | – |
| Needs you | Needs you, Inbox, Drafts and campaigns, Log |
| Pipeline | Board, Table |
| Opportunities | Opportunities, Matches |
| Companies | Companies, People, Lists, Find professionals |
| Exchange (when on) | Requests, Introductions, Supplier profile, Market, Privacy |
| Performance | Performance, Prospect demand |
| What we've learned | Learned, Intelligence, Competitors, Experiments, Memory |
| Settings | Its own list, as today, plus Sources and the assistant's pages |

Research a company, Import a list and New request open from +. Conversations opens from the assistant. The addresses of pages don't change, so links and bookmarks keep working.

## Stages

Each stage is one or more commits, leaves the app working, and ends with before and after pictures at phone, tablet and desktop size in light and dark.

### 1. Foundations

`packages/ui/src/tokens.css`, `theme.css`, `apps/web/app/layout.tsx`, `packages/ui/src/components/*`

* Colour: ground, card and ink for light and dark, and both colour-vision sets. Every text pair measured.
* Type: the system font on Apple devices, Inter elsewhere, self-hosted. Outfit and Geist removed; Geist Mono stays for addresses.
* Shape: new radii (card 22, list 20, sheet 28, field 12). Buttons and filter choices become capsules through **a new `--hl-radius-button`**. `rounded-control` is used in 37 files, including fields, tracks and tiles that must not turn into capsules, so each use is sorted by hand.
* Material: one glass token, used only by the sidebar, floating tools, tab bar, menus and alerts. Solid when the person asks for less transparency or the browser can't blur.
* Components: button, icon button, card, grouped list and row, form row, switch, segmented control, tabs, table, menu, sheet, alert, toast, empty state, score ring, charts. Status stays a dot and a word.
* `/kitchen-sink` shows every one in every state. Rules DS-01 to DS-09 stay on.

Done when: every existing page still passes its checks with only these changes.

### 2. Shell

`OrgShell`, `Sidebar`, `TopBar`, `Dock`, `_phone/PhoneShell`, `lib/navigation/*`

* One floating sidebar, floating tools at the top right with the bell last, a tab bar on phones.
* The registry gains page tabs, and stays the one source for menu, search and page titles.
* The assistant panel, search, notifications and account menu in the new material.

Done when: a test walks every route in the registry from the sidebar, tabs, + or More, as owner and as viewer.

### 3. Today and the work

`dashboard`, `opportunities`, `needs-you`, `inbox`, `outreach`

* Today: the most urgent item with its action, your pace, next up, what changed, new signals, sending.
* Opportunities: list and record side by side from 1024px; two pages on a phone. The list keeps its place while you move between records.
* Needs you and Inbox: the same layout, with approve, edit, reject and reply in place. Sending asks for confirmation where a person approves it.
* First-run: the getting-started view and questions in the new look.

### 4. Results

`performance`, `analytics`, `demand`, `pipeline`, `learn`, `intelligence`, `competitors`

* Performance: one sentence, one chart, periods of 7, 30 and 90 days as well as the months it has today, day by day with keyboard and touch.
* Pipeline: columns with drag, and a menu for people who don't drag.
* What we've learned: a card for each finding, only for findings the data supports.

### 5. Records and settings

`companies`, `contacts`, `exchange`, `matches`, `imports`, `sources`, `memory`, `assistant`, `settings`, `team`, `ops`

* Tables, record pages, grouped settings, and every form.
* Short tasks that open as pages today (research, import, new request, invite) become sheets, and keep their address.

### 6. Before signing in

`(auth)`, `(onboarding)`, `(marketing)`

* Sign in and getting started, one question at a time.
* Public pages take the new type, colour, shapes and navigation. The home page keeps its own sections between the mock's first screen and closing. Loop stays off it.

### 7. Finish

* Update `design-system.md`, `button-system.md` and the changelog.
* Full `npm run verify`, all browser suites, the live suite, accessibility, and the bundle limit (275 kB; 207 today).
* Walk every page as owner, admin, member and viewer.

## Risks

| Risk | What keeps it safe |
|---|---|
| Merging two menus hides a page | The route-walking test in stage 2 |
| Side-by-side lists load more on a direct link | One shared list query, measured before and after |
| Glass is slow on older phones | At most three blurred layers on a screen, and none that scroll |
| Tests that name old labels | Each changed test is listed with its reason; behaviour checks are never loosened |
| Older rules in the docs contradict this look | Each is changed in the same commit, with the date and reason |

## Decisions already in the mock

* Buttons and filter choices are capsules. This replaces "no pills" for controls only; statuses never are.
* No lines between rows.
* The AI Assistant button becomes a quiet icon with the other tools.
* Loop moves from the corner of every page into the assistant and empty screens.
* Black ground in dark mode.

## Decided while building

* **The mock is the specification** (owner, 31 December 2026: "exactly like the mocks"). Sizes, spacing and layouts are its own, kept in `packages/ui/src/calm.css`. What the mock has no place for goes behind a name, in a menu or below what it draws.
* **Every shadow is 8% black,** and dark mode has no wide blur (owner, same day). This is the one place the product differs from the mock's pictures.
* A place's other pages are behind its name instead of a second row of segments. Only Companies and People are segments, as drawn.
* **On a phone a sheet covers about half the page** (owner, same day: pop-ups took too much space). Short rows go two abreast, and what is used less is folded behind one row. Only writing takes the whole screen.
* The sidebar is the same list for everyone. A page with nothing in it yet waits behind its place's name.
* The home page takes the mock's header, first screen, "Reasons, not lists" and closing, and keeps the product's own sections between them.
* **The home page's first screen plays** (owner, same day: "why doesn't the whole thing animate and show what we are doing"). The mock's card is the finished picture; before it, one company goes from the event to the reply. It can be paused, rests out of sight, and is still under reduced motion. The headline is a little smaller on short screens, so the story is on the first one.
* Not drawn as switches, because they are not choices: asking before a first message, stopping on a reply, looking again every day. They say "Always on".

## Going live

Not part of this plan. The work happens on its own branch, `claude/calm-look`, started from the finished readability work (`claude/visual-redesign-6dea73`), so that can go live first, on its own. Merging, pushing and deploying each wait for the owner's yes.
