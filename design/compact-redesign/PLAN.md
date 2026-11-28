# Compact redesign: audit and implementation plan

28 November 2026. Owner brief: redesign the app for phone and desktop, audit every page, section, component and interaction, replace modals that don't earn their place, cut wasted padding, margins and gaps, raise information density without hurting readability, and keep everything that works working.

The owner also approved everything the master-loop session asked about. For PR #48 that means the 20 email-drafting cases in `packages/ai/evals/personalize-message/cases.md` stand as written. The live judge check and pilot run still need an `ANTHROPIC_API_KEY` on the machine that runs them.

## How the audit was done

A Playwright script (`scripts/audit-density.mjs`) loads every route in demo mode at 375 × 812 and 1440 × 900 and records:

- page height and the side and top gutters before the first text;
- every card, measured by how far its first text sits from its border (its *inset*), and whether it sits inside another card;
- anything that sticks out past the viewport;
- tap targets under 32 px, and text under 11 px.

It also takes a full-page screenshot of each route. Baseline across the 35 in-app routes:

| | Phone | Desktop |
|---|---|---|
| Total page height | 63,658 px | 44,623 px |
| Routes with a card inset over 28 px | 20 | 22 |
| Tap targets under 32 px | 141 | 136 |

A one-off TypeScript-AST scan of every `<Card>` in `apps/web` classified how each is composed:

| Composition | Count | Result |
|---|---|---|
| `flush`, with `CardHeader`/`CardBody` | 68 | correct, one 20 px inset |
| padded, with only `CardHeader`/`CardBody` | 63 | **double inset, 40 px** (Card's 20 + the part's 20) |
| padded, with `CardHeader` *and* raw content | 16 | **header at 40 px, body at 20 px**: they don't line up |
| padded, raw content only | 21 | correct |

The 41 px insets in the measurements are the same bug seen from the browser. It's the single largest source of wasted space: on a 375 px phone a settings card loses 80 px of its 343 px width to padding.

## What the screenshots showed

1. **Doubled card padding**: Settings (all 8 pages), Inbox, Learn, Memory, Assistant, Analytics, Team, Imports, Outreach, Performance, Intelligence, Competitor detail, Sign-in and Sign-up.
2. **Card headers crush their own description on phones.** `CardHeader` is a no-wrap row: the title and description on the left, the actions `shrink-0` on the right. Next to a button the description gets about 120 px, one or two words a line ("Is the loop working?", "Activity", "Evidence", "Why deals ended", "Your pace").
3. **"Recommended" on the opportunity page breaks on phones.** The lead text wraps one word per line, about 400 px tall.
4. **Stat cards stack one per row on phones.** `StatGrid` is a single column below 640 px, so the Command Center's 11 stat cards take about 1,700 px, and Performance's take about 1,400 px.
5. **Page chrome is sized for a wide desktop.** The in-app title is 40 px (30 px on a phone), every page hand-writes `px-6 py-8` (24 px gutters on a 375 px phone), and section gaps vary from 24 to 40 px for no reason.
6. **The demo notice is said twice.** In demo mode the shell's banner says "Demo data … nothing here describes a real company", and 30 pages add a 4-line "Illustrative figures" box saying the same thing again. On a phone the two take about 220 px before any content.
7. **Filter chips wrap into stacks on phones.** Opportunities' priority chips take three rows, and Performance's period picker takes two. The segmented controls are hand-built three times with small differences.
8. **Tables scroll sideways inside a 720 px minimum** with 16 px cell padding on phones. The scroll is fine; the minimum and the padding aren't.
9. **Empty states draw a card inside a card.** An `EmptyState` placed in a `Card` keeps its own border and background.
10. **Inbox on a phone** stacks every select on its own row, and message bubbles sit inside the doubled inset.

## Modals

| Overlay | Where | Decision |
|---|---|---|
| Keyboard shortcuts (`Modal`) | Account menu, `?` | **Keep on keyboards, remove on touch.** It is opened by a global key with nothing to anchor to, which is what a dialog is for. On a touch screen it lists keys that don't exist, so the menu item is hidden when the primary pointer is coarse. |
| Jump to / ⌘K (`JumpTo`, a `Modal`) | Top bar, ⌘K | **Keep.** A command palette is modal by convention: it takes the keyboard, and Escape returns you where you were. |
| Destructive confirms | 30 call sites | **Already inline.** `ConfirmButton` arms in place ("click again to confirm") and disarms on blur, Escape or a timer. No dialog to replace. |
| Menus, hover panels, the nav drawer | shell, score pills | Already contextual. No change. |

So the modal side of the brief is mostly done already. Two overlays remain, and both are the right tool. The work is in layout and density.

## Density system (the rules every change below follows)

| Token | Phone (< 640) | Tablet (640–1023) | Desktop (≥ 1024) |
|---|---|---|---|
| Page side gutter | 16 | 24 | 32 |
| Page top / bottom | 20 / 32 | 24 / 40 | 28 / 48 |
| Gap between page sections | 20 | 24 | 24 |
| Card inset | 16 | 20 | 20 |
| Gap between sibling cards | 12 | 16 | 16 |
| In-app page title (`.hl-heading`) | 24 / 30 | 30 / 36 | 30 / 36 (was 40 / 46) |
| Card title | 16 | 16 | 16 (was 17) |
| Stat value | 24 | 28 | 28 (was 32) |

Body text stays 13–14 px and line heights don't change, so density comes from removing doubled and oversized spacing, not from shrinking what people read.

## Component plan

Each item names the file, the change, and how it's checked.

### Foundations: `packages/ui/src/tokens.css`, `apps/web/app/globals.css`
- `--hl-text-display` 40 → 30 px and the phone override 30 → 24 px. `.hl-heading` is used by all 40 in-app titles, so this is one edit.
- New `hl-page` utility (Tailwind `@utility`, so call sites can still override it): the gutters and top/bottom padding from the table above. It replaces the 45 hand-written `px-6 py-8 lg:px-8` page wrappers. Each wrapper keeps its own `max-w-[…]`.
- Check: the audit's gutter column reads 16 / 24 / 32, and `audit:site` passes.

### `Card`, `CardHeader`, `CardBody` (`packages/ui/src/components/Card.tsx`)
- `Card` stops padding itself when every direct child is a `CardHeader` or `CardBody`, since those parts already carry the inset. `flush` keeps its meaning. A card that mixes a header with its own markup (the 16 mixed cards, mostly Exchange) stays padded and marks itself `data-pad`, and the header inside it drops its own inset, so the header and the content line up without touching those call sites. A caller's own `p-*` class is left alone.
- Inset 16 px on phones, 20 px from `sm`, applied the same way to Card, CardHeader and CardBody.
- `CardHeader` wraps: on phones the actions drop under the title and description instead of squeezing them. On wider screens it's unchanged.
- `data-slot` attributes on the three parts, so a nested `EmptyState` or `Note` can drop its own frame.
- Check: unit test for the padding rule; the audit shows no card inset over 28 px.

### `StatCard`, `StatGrid` (`StatCard.tsx`)
- `StatGrid`: two columns on phones, `gap-3`, four (or three) from `lg`. With three columns, an odd last card spans the row on phones, so nothing is left alone.
- `StatCard`: 14 px inset on phones, value 24 px on phones and 28 px from `sm`, and the label wraps to two lines instead of truncating at phone widths.
- Check: the Command Center's phone height drops by at least a third.

### `EmptyState` (`States.tsx`)
- Inside a card it drops its border and background, and tightens to `py-6`.

### `Note` (`Note.tsx`)
- Padding 12 → 10 px vertical on phones. Unchanged otherwise.

### New `SegmentedNav` (`packages/ui/src/components/SegmentedNav.tsx`)
- A row of links with one marked `aria-current`, built the way the three hand-made copies are. It never wraps: on a narrow screen it scrolls sideways inside itself.
- Replaces Needs you's "Whose work", Performance's "Whose figures" and "Period", and any other copy found.

### `FilterBar`, chip rows
- The search field's `min-w-[200px]` becomes `min-w-0 basis-40`, so the scope select and the search share one row on a phone.
- The Opportunities priority chips become one row that scrolls sideways on phones, instead of three.

### `DataTable` (`DataTable.tsx`)
- Cell padding `px-3` on phones, `px-4` from `sm`. Minimum width 720 → 640 px.
- The first column sticks on phones so the row's name stays visible while scrolling sideways (opt-in with `stickyFirst`, turned on for Opportunities and Companies).

### Shell: `DataSourceBanner`, `DemoFigures`
- `DataSourceBanner`: one line on phones ("Demo data: fixtures, not a real company."), with the full sentence from `sm`. The gutter matches `hl-page`.
- `DemoFigures`: drops the boilerplate the shell banner already says and keeps the page-specific sentence, as a single compact line.

### Account menu
- "Keyboard shortcuts" is hidden when the primary pointer is coarse (a touch screen). `?` still opens the dialog wherever there's a keyboard.

## Page plan

| Page | Change |
|---|---|
| Command Center | Priority, Loop this week and Outcomes use the compact two-column stat grid on phones. On phones the Needs-you rail moves under the page header instead of above it, so the page opens with its title and actions. |
| Opportunity detail | "Recommended" stacks on phones (the label, then the lead, then "Set next step"). Evidence, Activity and Decision-maker headers wrap their actions. The page-header actions share a row. |
| Opportunities | One-row priority chips; sticky company column; the scope select and search share a row. |
| Needs you | `SegmentedNav`; compact demo line; tighter queue gaps. |
| Inbox | The conversation card's assignee and status selects share a row; the approval actions sit on one line where they fit; single inset. |
| Performance | Both `SegmentedNav`s; compact stat grid; "Is the loop working?" header wraps. |
| Settings (8 pages) | Single inset on every card; the layout uses `hl-page`; header-to-content gap 32 → 20 px. |
| Learn, Memory, Assistant, Analytics, Intelligence, Team, Imports, Outreach, Competitors, Sources, Demand, Ops | Single inset via the `Card` fix; `hl-page`; section gaps on the 20/24 scale. |
| Sign-in, Sign-up | Single inset on the form card; it sits higher on a phone. |
| Exchange (8 pages, behind `HUNTLOOP_EXCHANGE`) | The 16 mixed cards wrap their raw content in `CardBody`. |
| Marketing and legal | Out of scope. They are a separate, already-tuned design (`home.css`); the audit found no density problems there. |

## Not changing

- Colours, type families, radii and the brand. This is about spacing, not a new look.
- Any data, server action, route or permission.
- Copy, except the demo notices, which said the same thing twice.

## Verification

1. `npm run typecheck`, `npm run lint`, `npm test` (adds a `Card` padding test and a `SegmentedNav` test).
2. The full demo end-to-end suite on both Playwright projects, desktop and Pixel 7 (439 tests at baseline), including the axe checks in `a11y.spec.ts`.
3. `npm run audit:site`, `npm run build` and `npm run audit:bundle`.
4. The audit script re-run: every route compared with the baseline on height, gutters, card inset, overflow and small targets.
5. A visual pass in the browser pane: the Command Center, an opportunity, Inbox, Performance and Settings at 375 px light and 1440 px dark.

## Delivery

One pull request, `feat/compact-redesign`, branched from `origin/main`, because the design-system change and its call-site clean-ups only make sense together. No migration. The commit list follows the sections above, so it can be reviewed a piece at a time.

## What changed from the plan

The owner asked mid-way for a polish pass first: alignment, spacing, placement, proportions, type and responsive flaws. These came out of that pass, in addition to the plan above:

- **Command Center.** The Needs-you rail stays above the title on a stacked layout. That was a deliberate earlier fix (UX-11), so the plan's row saying it would move is withdrawn. Instead:
  - When the rail stacks, its cards sit two-up rather than stretching "Reply" across the page.
  - Header buttons drop from the 42 px marketing size to the 32 px every other page uses, so they fit one row on a phone.
  - The "Analyze a company URL" chip only shows to people without the "Analyze a URL" button it duplicated.
  - Each **Why now** card has two rows, with the score and the evidence toggle in one right-hand column.
  - The fact/inference/unknown legend no longer breaks between a badge and its words.
- **Stat cards.** The "Open …" link is pinned to the foot of the card, so links across a row stay level when one hint wraps. On phones the icon tile steps aside so labels fit on one line.
- **Opportunity page.** "Recommended" stacks its label, its button and its sentence. The trigger's age moved into the company's facts line. "Disagree", "Not a fit" and "Push to HubSpot" became bordered buttons, so a wrapped row doesn't look indented.
- **Form controls (`Form.tsx`).** `controlClass` lets a caller's height, top margin, width, horizontal padding or font size replace the control's default. Before, `cn` concatenated both, and 13 toolbar selects asked for 32 px but drew at 40 px, 6 px lower than the buttons beside them.
- **`Figures` (new, `Figures.tsx`).** One shared counter row replaces six private copies (Inbox, Imports, Intelligence, Memory, Outreach, Assignments). The copies set numbers in monospace and fell into ragged columns on phones. Numbers sit at the foot of their cell, so a row stays level when a label wraps.
- **Squeezed rows.** 22 wrapping rows had a `flex-1 min-w-0` text column with no base width. On a phone that column shrank to a word wide instead of letting the buttons wrap (Sources' monitored list was the worst). Each now has `basis-56`.
- **Performance.** The period picker made the whole page wider than a phone; it now scrolls inside its own frame. The "Split by" tabs scroll instead of wrapping. The floating CSV link moved into its card's header. On a narrow card, "Is the loop working?" lists its steps as a checklist instead of five boxes.
- **Inbox.** Assignee, status and Reply form one row of 32 px controls.
- **Sources.** The demo notice and backlog notices moved under the title, inside the page width.
- **Outreach.** A "wait" step's Edit button lines up with the other steps'.

## Results

Re-measured with `scripts/audit-density.mjs` across the 35 in-app routes (Exchange is flag-gated and was covered by the end-to-end suite instead):

| | Phone before | Phone after | Desktop before | Desktop after |
|---|---|---|---|---|
| Total page height | 63,658 px | 51,771 px (−19%) | 44,623 px | 42,086 px (−6%) |
| Routes with a card inset over 28 px | 20 | 3 | 22 | 6 |
| Routes where `<main>` scrolls sideways | 1 (Performance, found during the pass) | 0 | 0 | 0 |

| Phone page | Before | After |
|---|---|---|
| Command Center | 4,533 px | 3,092 px |
| Performance | 4,829 px | 3,621 px |
| Opportunity (Alphio AI) | 4,771 px | 3,956 px |
| Settings → General | 2,900 px | 2,445 px |
| Inbox | 2,527 px | 1,862 px |
| Sources | 1,926 px | 1,247 px |

The insets still flagged are measurement artefacts, not padding:
- a `Note` callout's text sits after its icon;
- the Opportunities table's first text sits after the checkbox column;
- Demand's and Engine's empty states are centred;
- the shareable report is a print layout.

No visible text is under 11 px; the script's small-text count comes from closed panels.

Not addressed: tap targets under 32 px (about 136 per width, mostly 28 px `sm` buttons and inline links). Raising them changes row heights across the product, and that is its own decision.
