---
description: The Huntloop design system. Tokens, layout, components, patterns, accessibility, and the rules every new screen follows.
---

# Design system

> **Layer:** Public · **Audience:** design, engineering · **Status:** normative

This is the reference every screen and component follows. Where code and this page disagree, the code is a bug or this page is out of date. Fix one of them in the same pull request.

* **Code.** `packages/ui`: tokens in `src/tokens.css`, the Tailwind mapping in `src/theme.css`, the drawn vocabulary (`c-*` classes) in `src/calm.css`, components in `src/components/`.
* **The drawing.** `design/calm/mock/` is the approved mock (31 December 2026). A screen it shows is built to its measurements, not to an impression of them. App-wide utilities are in `apps/web/app/globals.css`.
* **Gallery.** `/kitchen-sink` (no login) shows every component in every state.
* **Enforcement.** `npm run audit:site` fails the build on the hard-coded values this page forbids (`DS-01`…`DS-08`), including a colour utility that names no token (`DS-07`) and Tailwind's default palette (`DS-08`). Lint enforces the accessibility rules, and the end-to-end suite runs axe on every screen at phone and desktop width.

## Principles

Apple's calm applied to Huntloop's own brand: the mark, one blue, plain greys, large type and grouped lists. The content is the page; the controls float over it.

1. **One accent.** Blue means "act on this" or "this is waiting for you". Violet means a model produced it. Green means confirmed. Grey means unknown. Nothing else is coloured for decoration. See [The accent budget](#the-accent-budget).
2. **Never colour alone.** Every state that matters also carries a word or a shape: a priority is a dot plus a word, a claim is a badge plus a word.
3. **Easy to read first.** Reading text is 17px, notes are 15 and nothing is smaller than 13. Compactness comes from removing doubled and oversized spacing, never from shrinking what people read. (Until 31 December 2026 working text was 13px and labels 11px capitals; reviewers found it hard to read.)
4. **One thing at a time.** A list keeps its place while what you chose opens beside it. A short task is a sheet over the page. A question that sends or removes something is asked once more, in a small alert.
5. **Tokens, not values.** A component or page chooses a step from a scale. A new value is added to the scale first, with its reason.
6. **Every state, both themes, every width.** A component isn't done until it has been seen empty, loading, errored, disabled and focused, in light and dark, at 375px and 1440px.

## Token layers

```
primitive   tokens.css :root            raw scales: spacing, radius, type, motion, layers
semantic    tokens.css [data-theme=…]   colour by meaning: canvas, surface, fg, brand, success…
            tokens.css :root aliases    priority-*, score-*, attention, focus-ring
utility     theme.css @theme inline     Tailwind names: bg-surface, text-ui, rounded-tile…
component   packages/ui/src/components  sizes and variants built only from the above
```

Every colour leaf lives in the `[data-theme]` blocks and nowhere else. Composite tokens are `var()` aliases in `:root`, so one declaration serves both themes. A `data-theme="dark"` attribute on a section inverts everything inside it; that is how the marketing bands work.

## Colour

Semantic names only. A component never names a hex value.

| Role | Utilities | Use |
|---|---|---|
| Ground | `bg-canvas` | The page |
| Chrome | `bg-panel`, `bg-sidebar`, `bg-toolbar` | Top bar, sidebar, drawers |
| Surface | `bg-surface`, `bg-surface-hover`, `bg-surface-active` | Cards, menus, modals; their hover and pressed states. `surface-active` is also the disabled primary's fill |
| Field | `bg-field`, `bg-field-hover` | The inside of an input, one step below its card |
| Well | `bg-well` (via `Well`) | A tinted box inside a card. Never on the page ground |
| Text | `text-fg`, `text-fg-secondary`, `text-fg-muted` | Headings and values; descriptions; metadata (≥ 4.5:1 everywhere) |
| Decoration | `text-fg-faint` | Icons and chevrons only, **never text** (2.7:1) |
| Lines | `border-line-subtle`, `border-line`, `border-line-strong`, `border-line-control` | Card hairlines; control borders; decoration; the edge of a checkbox (3:1) |
| Action | `bg-brand`, `text-brand-text`, `bg-brand-surface`, `border-brand-border` | Primary action, links, the selected item |
| Model output | `bg-ai-surface`, `text-ai-text` | Anything a model concluded (an inference) |
| Status | `{success,warning,danger,info}-{surface,border,text}` and the bare fill | Confirmed, caution, failure, note |
| Priority | `{hot,warm,watch,ignore}`, `-dot`, `-surface`, `-border` | The ranked verdict; aliases of the status hues |
| Interaction | `bg-hover`, `bg-nav-hover`, `bg-nav-active` | The one hover wash; the active nav row |

**The epistemic rule.** A fact (observed at a source) is green, an inference (concluded by a model) is violet, and unknown is grey. `ClaimBadge` always writes the word. Never present an inference in fact colours.

**Contrast.** Every text token is measured against the lightest ground it can sit on; the measurements are in comments in `tokens.css`. In light mode, status *fills* are graphic values (about 3:1), so status *text* always uses the `-text` leaf (`text-success-text`, never `text-success`).

### The accent budget

One accent only means something while it is spent sparingly. The rules were written in December 2026 when the brand was amber, a few degrees from the warning orange, and they hold unchanged for blue:

| Where | Brand blue? | Why |
|---|---|---|
| The one primary action, a link, the focus ring, the current nav row, a count of what is waiting | Yes | The reader can act, or is being asked to |
| A disabled or `pending` primary button | No: `surface-active` fill, muted label, full opacity | It is not asking for anything. A faded brand fill reads as a smear |
| Hover and pressed on secondary and ghost buttons | No: `hover`, then `surface-active` | A pointer passing over a control does not spend the accent |
| A notice about the data (Demo data, Illustrative figures) | No: neutral `Note` or the panel band | A fact about the screen, not a warning. Painting it orange trained people to skip real warnings |
| A degraded state (the engine is not running, a partial import) | Warning orange, always with the triangle and a word | Its meaning never rests on hue alone |

Before this rule the dark Learn screen had four tinted areas above the fold, and only one of them was something to do.

### Two themes, designed as a pair

Neither theme is the other inverted. They share layout, type, sizes, radii and meaning; each colour is chosen for its own ground.

| | Light | Dark |
|---|---|---|
| Ground and elevation | Pale grey ground (`#F5F5F7`), white cards, no lines around them | Black ground, cards `#1C1C1E`, one step up `#2C2C2E` |
| Shadow | 8% black everywhere (owner, 31 Dec 2026): soft under a card, wider under what floats | The same 8%, close to the edge. No wide blur |
| Brand blue | `#1F58F0`; words `#1B4FDC` | `#5B8CFF`; words `#86ABFF` |
| Fills (a chip, a track, a grey button) | `rgb(118 118 128)` at 12% | The same at 26% |
| Text | `#1D1D1F`, muted `#5F5F65` | `#F5F5F7`, muted `#A6A6AC` |
| Glass (sidebar, tools, tab bar, menus, assistant, search) | A blurred sheet of the card colour | The same |

Dark is the default: a visitor with no stored preference gets dark, and a pick (light, dark or system) is kept as picked (`lib/theme`, read in `app/layout.tsx`).

Both are checked at 375 and 1440 for contrast, nesting and overflow; see [Accessibility](#accessibility-wcag-22-aa).

## Typography

The device's own face where it has San Francisco, and Inter with optical sizes everywhere else; Geist Mono for identifiers. Labels are sentence case.

| Class or utility | Size | Role |
|---|---|---|
| `c-ask` | 44 bold | The one question of a setup screen |
| `c-t1`, `.hl-heading` | 34 bold (32 on a phone) | The page's name, one to a page |
| `c-big` | 44 bold | One figure that is the point of a card |
| `c-t2`, `c-mid` | 28 bold | A record's name, a headline sentence; a figure in a row of figures |
| `c-t3`, `text-subhead` | 22 bold | A card's headline |
| `c-hd` | 17 semibold | A sheet's title, a lane's name |
| `c-body`, `text-body` | 17 | Reading text, rows |
| `text-ui` | 16 | Controls |
| `c-sm`, `c-gl` | 15 | Notes and second lines; the name over a list (semibold, muted) |
| `text-caption`, `c-xs`, `text-micro` | 14, 13, 13 | Under a list, chart axes, badges. The floor |

* A headline is a sentence with the answer in it ("34 companies contacted.", "15% wrote back."), not a label.
* Numbers that update use `.hl-tabular`. Identifiers use `font-mono`.

## Spacing and layout

A **4px base** (Tailwind's scale, where `1` is 4px), and on top of it **spacing by role**: named tokens that say which step each *job* uses, responsive by themselves. A component writes `p-card`, not `p-4 sm:p-5`. The phone and desktop values live once, in `tokens.css`, so tightening the whole product is one edit.

| Utility | Token | Phone | ≥ 640 | ≥ 1024 | Use |
|---|---|---|---|---|---|
| `hl-page` | `--hl-gutter` | 16 | 20 | 24 | Page side gutter |
| `hl-page` | `--hl-page-top` / `-bottom` | 16 / 32 | 20 / 40 | 24 / 40 | Above the title, under the last block |
| `p-card`, `px-card`, `hl-inset` | `--hl-inset-card` | 12 | 16 | 16 | Inside every card, list row, callout, table cell; section headings |
| `p-compact` | `--hl-inset-compact` | 10 | 12 | 12 | Chips and boxes not aligned to anything |
| `mt-section`, `space-y-section`, `gap-section` | `--hl-gap-section` | 16 | 24 | 24 | Between page sections |
| `space-y-stack`, `gap-stack` | `--hl-gap-stack` | 12 | 16 | 16 | Between sibling cards |
| `gap-grid` | `--hl-gap-grid` | 12 | 12 | 12 | Cards in a grid (`StatGrid`) |
| `pt-head` | `--hl-gap-head` | 14 | 14 | 14 | A heading to its content (card header to body) |

Inside a component, use the plain scale: 4 to 8px between an icon and its label, 8 between buttons in a group, 6 between a field's label and its input, and 20 (`space-y-5`) between form fields.

**No compounded padding.** A wrapper that only groups things adds no padding; spacing between siblings is the parent's `gap` or `space-y`. One card per level, with one inset. The `Card` rules and the `DS-*` audit exist because 63 cards used to pad twice.

**Density.** Rows are 40px or more in tables. Controls are 36px, and 32px for `sm`. The top bar is 52px. A stat card holds the label, the value with its link on the same baseline, and an optional hint, about 112px tall on desktop. Height comes from content, never from padding.

**Page wrapper.** `c-page` (or `hl-page max-w-[1120px]`): 1120 wide, 28 from the top and 36 from the sides. A page that is read, or a single form, adds `c-read`, which shortens the line and keeps the same left edge. Two panes are `c-split` with `c-pane` (372) and `c-pane2`. Two cards to a row are `c-g2`, 18 apart.

**Breakpoints** (Tailwind defaults): `sm` 640, `md` 768, `lg` 1024 (the sidebar joins the layout), `xl` 1280, and `min-[1440px]` for the dashboard rail. Design at 375, 768, 1024 and 1440.

**Responsive rules.**

* Nothing scrolls the page sideways. Wide content (tables, boards, tab rows, segmented controls) scrolls inside its own frame.
* A wrapping row with a text column gives that column a base width (`flex-1 basis-56 min-w-0`), so the controls wrap under it instead of crushing it.
* Grids are two-up on phones for metrics (`StatGrid`, `Figures`) and one-up for content cards.
* Containers that sit in panels of unknown width use container queries (`@container`, `@md:`), not viewport breakpoints.

## Radius, elevation, layers, opacity, motion

| Radius | Value | Use |
|---|---|---|
| `rounded-button` | full | Buttons, segments, chips, search and filters. Controls only: a status is a dot and a word, never a pill |
| `rounded-sm` | 6 | Badges, focus rings on text links |
| `rounded-tile` | 9 to 10 | Coloured icon tiles |
| `rounded-control` | 12 | Fields, small hover areas |
| `rounded-callout` | 16 | Notes, wells |
| `c-list`, `c-card` | 20, 22 | Lists and cards |
| `rounded-xl`, `c-soft` | 28 | Sheets, the sidebar, the assistant |

Where a browser can draw a squircle (`corner-shape`), cards, lists and glass take it, with a larger radius.

Nested corners are concentric: a child's radius is the parent's radius minus the padding between them.

**Elevation.** Every shadow is 8% black (`--hl-shadow-card`, `-raised`, `-float`, `-popover`, `-modal`). A card has no border. What floats is glass (`hl-glass`): at most three blurred layers on a screen, and none that scroll. Under Reduce transparency and in forced colours, glass is solid.

| Layer | Token | Use |
|---|---|---|
| raised | `z-(--hl-z-raised)` 1 | Lifted inside its own card |
| sticky | `z-(--hl-z-sticky)` 10 | Table headers |
| scrim | `z-(--hl-z-scrim)` 40 | Drawer backdrop |
| drawer | `z-(--hl-z-drawer)` 50 | Navigation drawer |
| skip | `z-(--hl-z-skip)` 60 | Skip link |
| popover | `z-(--hl-z-popover)` 80 | Menus, hover panels |
| toast | `z-(--hl-z-toast)` 90 | Toasts |

Native `<dialog>` (`Modal`, `JumpTo`) sits in the top layer and needs no z-index.

**Opacity.** Disabled controls use 0.5 (buttons) or 0.6 (fields); a decided item kept in a list uses `--hl-opacity-muted` (0.6). Disabled state is never conveyed by opacity alone: the control is also `disabled` or `aria-disabled`.

**Motion.** Use `duration-(--hl-duration-fast)` (120ms) for colour and hover changes, `-base` (180ms) for disclosure and the drawer, and `-slow` (280ms) for overlays entering. Easing is `ease-out-hl`, or `ease-emphasis` for overlays. All three durations become 0ms under `prefers-reduced-motion`, so a component that uses the tokens respects the setting without further work. Transforms also add `motion-reduce:` guards.

**Springs.** Presses, knobs and things that open share one spring, `--hl-spring` (one small overshoot, about 2%, over `--hl-duration-spring` 460ms); `--hl-spring-bouncy` (about 6%) is only for a moment of arrival, such as a count badge. Entrances use `hl-enter-pop`, `hl-enter-modal` and `hl-enter-rise` (and `.hl-stagger` for lists). Colour never takes a spring, so it cannot overshoot into a wrong shade. Both are `linear()` curves with a cubic fallback, and they are off under reduced motion.

## Icons

Lucide (`lucide-react`) at stroke 1.75. Sizes:

* `size-3.5` (14) inline with 12–13px text;
* `size-4` (16) in buttons and rows;
* `size-[18px]` to `size-[22px]` in empty-state tiles.

Icons are `aria-hidden`. An icon-only control carries an `aria-label`. Status icons pair with a word.

## Interaction states

Every interactive element has all of these, in order of precedence:

| State | Treatment |
|---|---|
| Focus (keyboard) | `hl-focusable`: a 2px ring offset by 2px in `--hl-brand-vivid`. Table rows use `hl-focusable-row` (inset outline). It is never removed without a replacement. |
| Disabled | `disabled` / `aria-disabled`, reduced opacity, `cursor-not-allowed`, no press motion. When the reason isn't obvious, `Button`'s `pending` prop explains it in place. |
| Pressed | Half a pixel of travel (`PRESS`), off under reduced motion |
| Hover | `bg-hover` wash or a border step; never the only signal of interactivity |
| Selected / current | `bg-nav-active` or `bg-brand-surface` with `text-brand-text`, plus `aria-current` / `aria-pressed` / `aria-selected` |
| Invalid | `aria-invalid` turns the border to danger; the message sits under the field (`Field`) |
| Busy | The label changes ("Saving…"), the control disables, and the page doesn't jump |

**Touch targets.** The floor is WCAG 2.2's 24×24 (2.5.8), and controls aim for 32px or more. Where the primary pointer is a finger (`pointer-coarse:`), every control is at least 32px: `sm` buttons, icon buttons, segments, tabs, chips, the theme toggle and close buttons all step up from 28px or less. A mouse layout never moves. A target that draws smaller (a standalone text link, a small icon button, a table checkbox) gets an invisible larger hit area: the `hl-hit` utility, the `ConfirmButton` overlay, or a wrapping `label` as in `DataTable`. Links inside a sentence are exempt.

## Components

Each entry gives its sizes, variants and the rules that are not obvious from the props. All are in `/kitchen-sink`.

**Button.**
* A capsule. Variants: `primary` (one per view, the main action), `secondary` (grey fill, blue words, the default), `ghost` (words only), `danger` and `destructive`.
* Sizes: `sm` 36, `md` 44, `lg` 52. The same on the public site.
* Icon-only buttons need an `aria-label`. A button that has nothing to do yet takes `pending="why"` rather than a silent `disabled`. In a row that may wrap, use `secondary` rather than `ghost`, so the wrapped line doesn't look indented.

**ConfirmButton.** Destructive actions arm in place. The first click turns the button red and says "Confirm", and it disarms on blur, Escape or after 4s. This replaces confirmation dialogs.

**Form: `Field`, `Input`, `Textarea`, `Select`, `ListInput`, `FormMessage`.**
* Fields are 40px in forms and 36px (`h-9 mt-0 text-ui`) in toolbars and rows. A caller's height, margin, width or size replaces the default (`cnOverride`), so ask for the size you want.
* The label sits above the field in sentence case; the hint and error sit below it.
* `FormMessage` reports the result of a save inline, with no toast.

**Grouped lists: `Group`, `SwitchRow`, `ChoiceRow`.** How Settings and every sheet are made: a name over a white list (`c-gl`, `c-list`), rows with the label on the left and the value on the right (`c-fld`), a line under it when it needs one (`c-gf`).
* On or off, applied as it is pressed, is a `SwitchRow`. One of a few is a `ChoiceRow` with a line about each. A few of many are chips (`c-chips`, `c-chip`).
* Inside Settings, on a sheet and in setup, `Field` and `Card` draw themselves this way (`[data-settings]` and `dialog` rules in `calm.css`), so a form is written once.
* Something nobody can turn off says "Always on". It is never drawn as a switch.

**Checkbox.** A plain `<input type="checkbox">` with no class: one base rule in `tokens.css` paints every checkbox, so a new one is correct by default and a square one cannot appear.
* A rounded box, 20px (`--hl-check-size`) with a 6px radius (`rounded-sm`). Empty: a 1px `--hl-border-control` edge on `--hl-surface`. Ticked: a solid `--hl-brand` fill, no edge, a white tick (`--hl-brand-ink`). `:indeterminate` takes the same fill with a white dash.
* States: hover steps the edge to `--hl-text-muted` (a ticked box steps to `--hl-brand-hover`); `:focus-visible` is the `hl-focusable` ring; `:disabled` is 0.6 opacity with `cursor-not-allowed`; `aria-invalid="true"` turns an empty edge to `--hl-danger`. Forced colours fall back to the system box.
* Contrast: the empty edge is 3:1 or better against every ground it sits on (white, the page, a hovered row) in both themes (WCAG 1.4.11). `--hl-border-strong` is 2.4:1 on a dark card, so the edge has its own token. The white tick on the fill is 5.6:1.
* The box is 20px, so the tap target comes from the caller: wrap it in a `<label>` that holds its text, or in a `size-8` label with `-m-1.5` as `DataTable` does. Keep the native input, because the label, `name`, `aria-*`, `indeterminate` and the keyboard all depend on it. `indeterminate` is a DOM property: set it from a ref, as the gallery does.
* Radios keep the native look. A `Switch` is a different control and is not built from this.

**Card, CardHeader, CardBody.**
* A card built from `CardHeader` + `CardBody` takes its inset from those parts. A card with its own markup pads itself. A card mixing both stays padded, and its header drops its own inset.
* `flush` is for tables and lists that own their row insets, which use `px-card`.
* `CardHeader` actions wrap under the title on a phone.
* One level of card only. Inside a card, use a `Note`, spacing or a `Well`, never another card and never a hand-built bordered box.
* No divider lines between list rows or panes. Rows are set apart by spacing, a tone change (hover, selected) or a raised card. A table keeps the one rule under its header row. The `DS-09` audit check enforces this. An `EmptyState` inside a card drops its own frame automatically.

**Well.** A tinted box inside a card: `bg-well`, no border, the compact inset, the control radius (concentric with the card). `tone="danger"` for a destructive zone in a settings card. Use it for figure pairs, sequence steps, a persona block, a message in a thread. Selectable rows inside a card are wells too, with `bg-brand-surface` when selected. A well only ever sits inside a card: on the page ground it is the ground's own value and vanishes. Choice tiles that are controls (Getting started, the colour-vision picker, onboarding objectives) keep their border, because the border is the control's edge.

**StatCard / StatGrid.**
* `StatGrid` puts two cards to a row on a phone and three or four from `lg`, with a `gap-grid` gap. An odd last card spans the row.
* The link sits on the value's baseline at the right, so links across a row stay level. On a phone it shows as a chevron, with the words kept for screen readers.
* `StatCard` is for metrics that lead somewhere (`href`). For an inert line of counts, use `Figures`.

**Figures / Figure.** A frameless row of label and number pairs that introduces a page. Two columns on a phone, one row on wider screens, with each number on the foot of its cell.

**DataTable.**
* Rows are at least 40px with a muted header in sentence case.
* Minimum width is 640px; the table scrolls inside its own frame. Cell padding is the card inset (`px-card`), so a table lines up with the cards around it.
* Selection checkboxes have a 32px tap target.
* The identifying cell holds a real link; row click is a convenience on top of it.

**FilterBar.** The scope select and the search share a row; the search never forces a wrap (`basis-40 min-w-0`). With a selection, the bar becomes a selection bar with bulk actions.

**SegmentedNav.** Link-based segments, where each choice is a URL (Mine / Everyone, a period). It never wraps: it scrolls in its own frame. For in-page view switches that aren't URLs, use `role="tablist"` buttons with the same styling.

**Badge, StatusDot, PriorityBadge, ClaimBadge, ScorePill, ScoreRing, Freshness.**
* Badges are 13px with the small radius (`rounded-sm`, 6px: squared, no pills); only their status dot is round. Pick the variant by meaning (see Colour).
* `PriorityBadge` is always dot plus word.
* `ScorePill` opens its explanation in a `HoverPanel`, which works on tap as well as hover.
* `Freshness` shows age and marks it stale past the window.

**Note.** An inline callout: `neutral`, `quiet`, `info`, `success`, `warning` or `danger`. It always carries an icon and text, and uses `role="status"`. This is the in-page alert; banners are only for the shell (`DataSourceBanner`). Pick the tone by what happened, not by how much it should be noticed: a fact about the data (demo data, illustrative figures, read-only) is `neutral` with its own icon and a `<strong>` lead; `warning` is only for a degraded state. Never hand-build a callout: `DemoFigures` and Learn's engine notice both were, each with its own padding.

**EmptyState, ErrorState, LoadingSkeleton, PermissionDenied, RateLimited, Confirmed.**
* Every list and panel renders all of its states.
* An empty state names the one next action. A loading skeleton keeps the final layout's size. An error says what happened and offers a retry.
* `Confirmed` with an undo is preferred over a confirmation step wherever the action can be reversed.

**Menu.** A dropdown for actions and choices, closed with Escape or a click outside, and fully keyboard-navigable. For more than about 7 actions, group them with separators.

**HoverPanel.** An explanation anchored to its trigger that opens on hover, focus or tap. Use it for "why" content, never for actions.

**Modal, JumpTo.** See [Overlays](#overlays).

**Toast.** Transient confirmation of a background action, at most one at a time. Not for errors a person must act on; those go inline.

**Sidebar, TopBar, the drawer.**
* Desktop: a rail of stages (`--hl-sidebar-rail`, 76) beside a panel of pages (`--hl-sidebar-panel`, 252), and the panel can be hidden.
* Below `lg`: an off-canvas drawer with a scrim that closes on Escape, on navigation and on scrim tap.
* The sections and their pages come from the route registry, `apps/web/lib/navigation/registry.ts`, never from a list in a component. `audit:site` NAV-04 fails when a page has no entry.
* The top bar is `--hl-topbar-h` (52) at every width, with four slots: `start` (the workspace switcher), `location`, `command` (`TopBarSearch`, ⌘K) and `end` (the account menu).
* From `lg` its left block is the sidebar's width (`side`): both columns, the rail alone when the panel is hidden (the switcher becomes the mark), or its own width on a section with no panel (Home). The search field is centred over the content column. The plan is `design/navigation/PLAN.md`.

**SidebarQuota, QuotaBar.** Usage against a plan limit. The warning tone starts at 80%.

**EvidenceList, BreakdownList.** Domain lists: claims with their sources, and ranked bars.

### Charts

`packages/ui/src/components/charts`. **A figure and its days.** The figures are the choice, the chosen one is said as a sentence and drawn as a bar a day beside the same day of the period before, and sliding along the chart reads each day out.

| Component | Use |
|---|---|
| `MetricExplorer` | How a dashboard starts: up to five figures. In a Server Component use `_charts/Explorer`, which supplies the app's links |
| `StackedColumns` | A whole split into the same two or three parts, day by day |
| `Donut` | One whole and its parts. Five at most, the rest folded into one grey part |
| `HeatGrid`, `c-heat` | Cells tinted by value, with the value written in each |
| `RangeBar` | A rate with the range it could really be. Use it for any rate from a small group |
| `SegmentBar`, `c-bar` | A bar split into parts; a plain bar in a list of bars on one scale |
| `c-ring` | A share as a loop that closes, with the figure inside |
| `TrendChart`, `Sparkline`, `Delta` | A line, a small line, a change: the shared report |

**Colour.** A measure keeps its colour on every screen: found `--hl-chart-1` (blue), contacted `-2` (teal), replied `-3` (amber), meetings `-4` (magenta), won `-5` (green), anything else `-6` (grey), and the period before `--hl-chart-before`. Failure is the status red. Any other split takes the same five in the same order. Neighbours were checked with a validator on the card colour in both themes: at least 13.2 apart for red-green colour vision, 18.2 for ordinary vision, and 3:1 against the card. The blue-yellow theme has its own set. Never add a sixth hue.

**Honesty.**
* Unknown is a gap in the line or a dash, never a zero.
* A change is shown only between two known periods. Under 10 in the period before, it gives the number ("from 8") instead of a percentage. A share changes in points.
* Green marks a change only when the direction is good. Spend has no good direction, so it has no colour.
* A rate from fewer than 10 companies is written as a count ("2 of 8") and takes no tint. A stretch of time that has not passed yet says "too soon".
* The last day says "Today so far". A read that hit its ceiling is not drawn as if it were whole.
* A line adds up to its figure. `lib/charts/buckets.ts` cuts days to the window's own edges for this, and a test holds it.

**Reading without a pointer.** The explorer is one range input: a finger, a mouse, the arrow keys and a screen reader read the days the same way, and the days are also a table for a screen reader. Performance exports the numbers from Share. Never put a value only in a tooltip.

**Reading for a chart.** Draw from rows the page already reads. If a new read is needed, take only the columns the line needs, give it a ceiling, and draw nothing past it.

### Overlays

| Need | Use |
|---|---|
| A short task (new hunt, new request, invite, filter, edit) | `Modal`: a sheet with the way out on the left, its name in the middle and its action on the right. From the bottom on a phone |
| Ask once more before sending or removing | `Alert`, or `ConfirmButton` where the button itself can ask |
| Explain a value | `HoverPanel` |
| Choose an action, or another page of this place | `Menu` (`TitleMenu` behind a page's name) |
| Report a result | `FormMessage` inline; `Toast` for background work |
| Go anywhere, run a command | `JumpTo` (⌘K) |
| Ask the assistant | `AssistantPanel`, glass over the page's right edge |

## Patterns

**Page header.** `PageHeader`: the name, one muted line under it, and the tools floating at the right. The page's own controls sit on a row under it. The other pages of the same place are behind the name ("Performance ⌄"); Companies and People, which people move between all day, are segments. A demo or data notice goes under the header.

**Extra detail comes after.** A screen answers its question first, in a few cards. What the answer rests on (tests, splits, tables) follows under "In more detail".

**List of records.** A `c-list` of `c-li` rows: a mark, two lines, what is at the end. No lines between rows. To compare along columns, a `c-tb` table inside a `c-list`. The whole row opens the record; its other actions are in a menu that shows on hover, on focus and always on a touch screen.

**Detail page.** A back link (`hl-hit`), the header with the verdict, then the next-step box. Content is two columns from `xl` (a main column plus a 340px side column), stacked below that.

**Forms and settings.** One card per concern. Fields stack, with `space-y-5`. The save button sits at the card's foot and reports inline. Read-only facts render as text, not as disabled inputs.

**AI output.** Mark it as AI (`ai` badge or tint). Every claim carries `ClaimBadge` and its evidence. A model never writes a fact without a source. A paid action is a button the person presses, never a page load.

**Conversations and outreach.** Messages show the direction, the status badges and the age. Drafts awaiting approval show the approve, edit, redraft and reject actions inline. Nothing sends without a person approving it, below autonomy level 2.

**Dashboards.** The rail of what needs a person comes first when stacked. Metrics go in `StatGrid`, breakdowns in cards, and the epistemic legend sits at the foot.

## Accessibility (WCAG 2.2 AA)

Acceptance criteria for every screen:

* Text contrast is at least 4.5:1, and large text and graphics at least 3:1, in both themes.
* Everything is operable by keyboard in a logical order. The skip link reaches `#main`, and focus is always visible.
* Focus management:
  * menus and dialogs return focus to their trigger;
  * the drawer closes on Escape;
  * nothing moves focus on page load.
* Targets are at least 24×24 (with `hl-hit` where needed); controls aim for 32.
* No information is carried by colour alone. Icons are `aria-hidden`, and icon-only controls are labelled.
* Live results use `role="status"`, and state changes are announced (as in `ConfirmButton`).
* Motion respects `prefers-reduced-motion` (use the duration tokens).
* At 320px wide and 200% zoom, nothing is cut off and the page doesn't scroll sideways (1.4.10).
* `a11y.spec.ts` runs axe on every screen at desktop and Pixel 7 width; a new screen is added there.

## Rules for new code

1. Use tokens only: no hex colour, `text-[Npx]`, `duration-[Nms]`, `z-N`, `rounded-[Npx]` or hand-written page gutters. `audit:site` `DS-01`…`DS-08` fails the build. Arbitrary values remain for one-off geometry (a chart's height, a 340px side column).
2. Before writing markup, look for a component that already does the job. Add a variant before a copy. Six private `Figure` components and three hand-built segmented controls were the result of skipping this.
3. When a component sets a default the caller may override, build its classes with `cnOverride`, not `cn`.
4. Put a new component in `/kitchen-sink` in every state, and give it a test for the behaviour that isn't visual.
5. Check the screen at 375 and 1440, in light and dark, before asking for review. `scripts/audit-density.mjs` measures gutters, insets and overflow across every route.

## The public site

The site sells the product, so it holds the same brand with a louder voice: the same mark, Geist, accent budget, tokens and components, at a display scale.

* **One chrome.** Every public page uses `SiteHeader` and `SiteFooter` (`(marketing)/_site/SiteChrome.tsx`): a floating glass bar with the mark, How it works, Who it's for, Sign in and **Create a workspace**, the same words for the same action everywhere. The footer has every link and the theme. A content page is `SitePage`: a reading column of 880 (760 for documents). Focused flows (`/discover`, sign-in, sign-up, onboarding) have no chrome, because they have one job.
* **One measure.** 1080 wide (`s-in`), headlines `s-h1` (88) and `s-h2` (56), the line under them `s-lead`, tiles `s-tile` (`_site/calm.css`).
* **The home page** (`_home-v2/HomeV2.tsx`): one sentence and one lead with its message, "Reasons, not lists", then a real piece of the product per section, and "Start with one company". Its companies and people are invented, and it says so. Loop, the mascot, is never on it.
* **Blue.** The primary call to action is blue. Honesty notes ("Where Huntloop is the wrong tool", "What to expect") are neutral. The legal draft notice stays a warning.
* **The domain box is never disabled.** It is the page's main action; disabled, it rendered grey in the hero of every use-case page. It stays live and, given something that is not a hostname, says what it needs under the field (`aria-invalid`, `role="alert"`).
* **The footer** (`SiteFooter`, `_site/footer.css`): the mark, one line and **See what's new in Huntloop** (the version and the changelog link live here, not in the hero), the link columns, © and the theme.
* **Normal scrolling.** A section is as tall as what it holds, and nothing snaps (owner, 9 Dec 2026).

## Exceptions

* **The public site** (`(marketing)`: `_home/*.css` for the shared engines, `_home-v2/*.css` for the page, `_site/glow.css`) has its own display scale and section rhythm. It shares colour and type tokens but not the in-app spacing rules. Its own rules are in [The public site](#the-public-site).
* **Printed report** (`/performance/report`): print styles drop the chrome and the page gutters.
* **`/kitchen-sink`** may show values outside the scales to demonstrate them.

## Roadmap

Done (31 December 2026), the readability and data redesign (`design/visual-redesign/AUDIT.md`):
* the type ladder up about two pixels, labels in sentence case, muted text a step darker, controls to match;
* the shared charts above, and every dashboard led by its figures and their lines;
* failures grouped by cause, workload and themes ranked, usage as meters, settings as cards;
* loading placeholders in the shape of the charts.

Done (5–6 December 2026):
* Meridian blue back as the one brand colour, on neutral greys in dark with no tint; layered grounds (stage, slab, card) in both themes; dark by default;
* squared controls (8px), with only status dots and avatars round;
* one shared spring for presses and openings, and the entrance animations;
* the phone shell: a glass dock that follows the theme, sheets instead of pop-ups, a large title that shrinks on scroll;
* floating decks without edge lines: thin floating scrollbars, menus and top-bar panels on the page's top line and right edge;
* the public site on the app's grounds, the self-playing tour hero, one screen per home section, and the rim light on the main call to action.

Done (early December 2026), the visual audit of every route in both themes at 375 and 1440:
* the accent budget (written for amber, kept for blue): neutral disabled primary, neutral hover and press, neutral data notices (shell banner and `DemoFigures`);
* `Well` and `bg-well`, with twenty-odd card-in-card boxes moved onto it (Learn, Experiments, Inbox, the assistant thread, Outreach steps, ICP, Usage, Two-step, You, Privacy, Performance's milestones);
* three colour utilities that named no token and painted in the text colour (`border-border`, `border-line-soft`, `text-fg-on-brand`) fixed, and `DS-07` / `DS-08` to keep them out;
* one contrast failure (a success fill used as text in Assistant settings) moved to its `-text` leaf.

Done (November 2026):
* compact layout (`design/compact-redesign/PLAN.md`);
* the type, radius, layer and motion tokens, with all 887 hard-coded font sizes migrated;
* `cnOverride`;
* `Figures`, `SegmentedNav`, `hl-page` and `hl-hit`;
* the `DS-*` audit rules;
* the route registry, and the 48px top bar aligned to the sidebar (`design/navigation/PLAN.md`, PR 1 of 8).
* 32px controls on touch screens (`pointer-coarse:`);
* `Breadcrumbs`, the location trail in the global bar: the section and the pages above, the page's own name once its `h1` scrolls away, and `‹ Parent` on phones (`design/navigation/PLAN.md` step 2). Tab titles come from the registry (`routeMetadata`), and `audit:site` NAV-05 holds each page's `h1` to its registry label.

* `PageHeader` (title, badges, a record's `meta` line, description, actions, `align`; no eyebrow) on every in-app page, and `PageToolbar`, the sticky context toolbar that takes the canvas and a hairline once stuck (`design/navigation/PLAN.md` step 3);
* `Tooltip`: a control's name and shortcut on hover (after 400ms) and on keyboard focus, dismissed with Escape (WCAG 1.4.13), for icon-only controls instead of `title`;
* `FilterFold`: a page's filters inline from `md`, behind one "Filters (n)" button below it;
* `Tabs`: in-page tabs, the full ARIA pattern (Performance's breakdowns); `SegmentedNav` stays the one for switching pages;
* `List` and `ListRow`: every divided list in the app is on `List`, and the rows that are a title, a line of facts and actions are `ListRow` (Intelligence, competitors); `wrapTitle` for rows whose title is a sentence;
* the public site on the shared type tokens, with `text-title` (26px) and `text-title-sm` (22px) for its section headings; `DS-*` now cover it. Its landing hero keeps the display scale in `_home-v2/tour.css` (`.hx h1`).

Next: rows with bespoke layouts (Sources, Members, Assignments, Engine) onto `ListRow` as each screen is next touched.

## Related

* [Frontend](frontend.md)
* Design brief
* [Vision and principles](../product/vision-and-principles.md)
