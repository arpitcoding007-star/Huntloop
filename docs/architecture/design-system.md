---
description: The Huntloop design system. Tokens, layout, components, patterns, accessibility, and the rules every new screen follows.
---

# Design system

> **Layer:** Public · **Audience:** design, engineering · **Status:** normative

This is the reference every screen and component follows. Where code and this page disagree, the code is a bug or this page is out of date. Fix one of them in the same pull request.

* **Code.** `packages/ui`: tokens in `src/tokens.css`, the Tailwind mapping in `src/theme.css`, components in `src/components/`. App-wide utilities are in `apps/web/app/globals.css`.
* **Gallery.** `/kitchen-sink` (no login) shows every component in every state.
* **Enforcement.** `npm run audit:site` fails the build on the hard-coded values this page forbids (`DS-01`…`DS-08`), including a colour utility that names no token (`DS-07`) and Tailwind's default palette (`DS-08`). Lint enforces the accessibility rules, and the end-to-end suite runs axe on every screen at phone and desktop width.

## Principles

Linear's precision, Attio's information architecture and Notion's simplicity, applied to Huntloop's own brand: the mark, Geist, neutral greys and one blue (Monochrome & Blue: Meridian blue, restored on 5 Dec 2026 after short runs of amber, teal and lime).

1. **One accent.** Blue means "act on this" or "this is waiting for you". Violet means a model produced it. Green means confirmed. Grey means unknown. Nothing else is coloured for decoration. See [The accent budget](#the-accent-budget).
2. **Never colour alone.** Every state that matters also carries a word or a shape: a priority is a dot plus a word, a claim is a badge plus a word.
3. **Easy to read first.** Working text is 15px and nothing is smaller than 13. Compactness comes from removing doubled and oversized spacing, never from shrinking what people read. (Until 31 December 2026 working text was 13px and labels 11px capitals; reviewers found it hard to read.)
4. **Inline before overlay.** A control acts where it is. Edits open in place, confirmations arm in place, and panels expand under the thing they act on. A modal is reserved for the two cases in [Overlays](#overlays).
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
| Ground and elevation | A cool grey stage (`#DFE3E7`), the raised slab the work sits on (`#ECEEF1`), cards `#F7F8F9` lifted by a hairline and a soft shadow | Neutral grey with no tint, lifted by value one step at a time: stage `#141414`, slab `#1C1C1C`, panel `#1F1F1F`, cards `#242424`, hover and wells `#2A2A2A`, pressed `#303030`; shadows only on things that float |
| Greys | Cool and neutral, so the blue sits on them cleanly | Neutral, because any tint on near-black reads as a colour |
| Brand blue | `#1F58F0` carrying white ink; words `#1D4FC0`; tint `#E7EEFC` for chips and selection | `#3F63BD` carrying white ink; words `#AEC2EA`; a translucent tint for chips and selection |
| Status | Fills are graphics (about 3:1); words use the darker `-text` leaf | Fills are light enough to be words themselves |
| A well | One step below the card (`#EAEDF0`): a window onto the slab | One step *up* from the card (`#2A2A2A`): a darker box on a dark card reads as a hole |
| Text | Ink `#14161A`, secondary `#3A3F46`, muted `#525961` | `#F2F2F2`, secondary `#C8C8C8`, muted `#9E9E9E` |

Dark is the default: a visitor with no stored preference gets dark, and a pick (light, dark or system) is kept as picked (`lib/theme`, read in `app/layout.tsx`).

Both are checked at 375 and 1440 for contrast, nesting and overflow; see [Accessibility](#accessibility-wcag-22-aa).

## Typography

Outfit for text and Geist Mono for identifiers (`next/font`). The base is 16px at line height 1.43, with −0.011em tracking. Outfit draws small letters inside its box, so a size reads about a pixel smaller than the same size in Geist: do not go under the floor.

**No capitals for labels.** Field labels, table headers and group names are sentence case at `text-caption`. Tracked capitals at 11px were the hardest text in the product to read.

| Utility | Size | Role |
|---|---|---|
| `text-micro` | 13 | The floor: badges, counts, axis labels, kbd chips. Nothing smaller is text. |
| `text-caption` | 13.5 | Metadata, hints, timestamps, helper text, table headers |
| `text-ui` | 15 | **The workhorse**: controls, rows, descriptions |
| `text-body` | 16 | Reading text, form fields |
| `text-lead` | 17 | A page's one introductory line; large buttons |
| `text-subhead` | 18 | Card titles, list item titles |
| `text-section` | 20 | Section titles inside a page (`SectionLabel`) |
| `text-heading` | 22 | A headline figure inside a card (`Figure`) |
| `text-metric-sm` / `text-metric` | 28 / 34 | Stat values (`StatCard`) and the figures that lead a chart |
| `.hl-heading` | 32 (28 on phones) | The in-app page title, exactly one per page |
| `.hl-title` | 28 (22) | Focused flows: sign-in, onboarding, invite |
| `.hl-display` / `.hl-hero` | 42 / 62 | Marketing only |
| `.hl-label` | 13.5, sentence case | The label: names a figure, a field or a group without spending a heading |

* Size utilities set **font size only**; line height stays with the element. Use `leading-normal` (1.5) for UI text that wraps and `leading-prose` (1.6) for paragraphs.
* Numbers that update use `.hl-tabular`. Identifiers (domains, IDs, code) use `font-mono`.
* Weights: 400 for text, 500 for emphasis inside a line and labels, 600 for titles and values, 700 only in `.hl-heading`.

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

**Page wrapper.** `<div className="hl-page max-w-[N]">`. N is 880 for settings and focused forms, 1000–1200 for lists and details, and 1600 for the dashboard and tables.

**Breakpoints** (Tailwind defaults): `sm` 640, `md` 768, `lg` 1024 (the sidebar joins the layout), `xl` 1280, and `min-[1440px]` for the dashboard rail. Design at 375, 768, 1024 and 1440.

**Responsive rules.**

* Nothing scrolls the page sideways. Wide content (tables, boards, tab rows, segmented controls) scrolls inside its own frame.
* A wrapping row with a text column gives that column a base width (`flex-1 basis-56 min-w-0`), so the controls wrap under it instead of crushing it.
* Grids are two-up on phones for metrics (`StatGrid`, `Figures`) and one-up for content cards.
* Containers that sit in panels of unknown width use container queries (`@container`, `@md:`), not viewport breakpoints.

## Radius, elevation, layers, opacity, motion

| Radius | Value | Use |
|---|---|---|
| `rounded-xs` | 4 | Tiny chips |
| `rounded-sm` | 6 | Badges, segments, checkboxes, focus rings on text links |
| `rounded-control` | 8 | Buttons, chips, segmented controls: squared, never pills |
| `rounded-tile` | 10 | Icon tiles |
| `rounded-md` | 12 | Inputs, menus, inner panels |
| `rounded-callout` | 14 | Notes, large buttons |
| `rounded-lg` | 20 | Cards, panels, the shell's slabs |
| `rounded-xl` / `rounded-2xl` | 28 | Modals, drawers, sheets, product mocks |
| `rounded-full` | – | Status dots and avatars only |

Nested corners are concentric: a child's radius is the parent's radius minus the padding between them.

**Elevation.** Light mode lifts with a hairline plus a shadow: `shadow-card` at rest, `shadow-raised` on hover, `shadow-popover` for menus, `shadow-modal` for dialogs. Dark mode lifts by surface value (stage `#141414` → slab `#1C1C1C` → panel `#1F1F1F` → card `#242424` → well and hover `#2A2A2A`), and shadows apply only to things that float.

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
* Variants: `primary` (one per view, the main action), `secondary` (bordered, the default), `ghost` (tertiary, inside dense rows), `danger` and `destructive`.
* Sizes: `sm` 32 (36 on a phone), `md` 36 (40 on a phone; the app default, including page headers), `lg` 44 (focused flows), `xl` 48. The site keeps 42 and 46 for `lg` and `xl`.
* Icon-only buttons need an `aria-label`. A button that has nothing to do yet takes `pending="why"` rather than a silent `disabled`. In a row that may wrap, use `secondary` rather than `ghost`, so the wrapped line doesn't look indented.

**ConfirmButton.** Destructive actions arm in place. The first click turns the button red and says "Confirm", and it disarms on blur, Escape or after 4s. This replaces confirmation dialogs.

**Form: `Field`, `Input`, `Textarea`, `Select`, `ListInput`, `FormMessage`.**
* Fields are 40px in forms and 36px (`h-9 mt-0 text-ui`) in toolbars and rows. A caller's height, margin, width or size replaces the default (`cnOverride`), so ask for the size you want.
* The label sits above the field in sentence case; the hint and error sit below it.
* `FormMessage` reports the result of a save inline, with no toast.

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

`packages/ui/src/components/charts`. One idea runs through every dashboard: **a figure and its line**. The figures are the choice, the chosen one is drawn over time against the period before, and a day opens to show who or what is behind it.

| Component | Use |
|---|---|
| `MetricExplorer` | How a dashboard starts: up to five figures, each with its change and its line. In a Server Component use `_charts/Explorer`, which supplies the app's links |
| `TrendChart` | One measure over time, with the period before in grey. Used by the explorer |
| `StackedColumns` | A whole split into the same two or three parts, day by day (reach-outs by what came of them, jobs by how they ended) |
| `Donut` | One whole and its parts, at a glance. Largest first, five at most, the rest folded into one grey part. The list beside it carries every value |
| `HeatGrid` | A table whose cells are tinted by value, with the value written in each |
| `RangeBar` | A rate with the range it could really be. Use it for any rate from a small group |
| `SegmentBar` | A thin bar split into parts, in a list of bars on one scale |
| `Sparkline` | The shape of a figure, beside the figure |
| `Delta` with `changeOf` | How a figure moved |

**Colour.** A measure keeps its colour on every screen: found `--hl-chart-1` (blue), contacted `-2` (teal), replied `-3` (amber), meetings `-4` (magenta), won `-5` (green), anything else `-6` (grey), and the period before `--hl-chart-before`. Failure is the status red. Any other split takes the same five in the same order. Neighbours were checked with a validator on the card colour in both themes: at least 13.2 apart for red-green colour vision, 18.2 for ordinary vision, and 3:1 against the card. The blue-yellow theme has its own set. Never add a sixth hue.

**Honesty.**
* Unknown is a gap in the line or a dash, never a zero.
* A change is shown only between two known periods. Under 10 in the period before, it gives the number ("from 8") instead of a percentage. A share changes in points.
* Green marks a change only when the direction is good. Spend has no good direction, so it has no colour.
* A rate from fewer than 10 companies is written as a count ("2 of 8") and takes no tint. A stretch of time that has not passed yet says "too soon".
* The last day says "Today so far". A read that hit its ceiling is not drawn as if it were whole.
* A line adds up to its figure. `lib/charts/buckets.ts` cuts days to the window's own edges for this, and a test holds it.

**Reading without a pointer.** Every chart has its numbers behind "Show the numbers", or written on it. A line is a slider for the keyboard: arrows move the readout, Enter opens the day, and the value text is what a screen reader hears. Never put a value only in a tooltip.

**Reading for a chart.** Draw from rows the page already reads. If a new read is needed, take only the columns the line needs, give it a ceiling, and draw nothing past it.

### Overlays

| Need | Use |
|---|---|
| Confirm a destructive action | `ConfirmButton` (inline), or `Confirmed` with an undo |
| Edit a record | An inline panel under the control (`basis-full` in the header row) or an in-place form |
| Explain a value | `HoverPanel` |
| Choose an action | `Menu` |
| Report a result | `FormMessage` inline; `Toast` for background work |
| Go anywhere / run a command | `JumpTo` (⌘K), a modal by convention: it takes the keyboard, and Escape returns you |
| A global reference with no anchor | `Modal` (keyboard shortcuts, `?`, hidden on touch screens) |

Drawers and bottom sheets are not used for content. The navigation drawer is the one drawer. A new modal needs a reason in its pull request that this table doesn't cover.

## Patterns

**Page header.** An optional eyebrow (`hl-label`), then the `h1.hl-heading`, then one `text-ui text-fg-muted` description (`mt-1`, at most about 70ch). Actions sit on the right and wrap under on a phone, at `md` size, with at most one primary. A demo or data notice goes **under** the header.

**Section.** A `SectionLabel` (`text-section`) or an eyebrow, then content `mt-3`. Sections are separated by `mt-section`.

**Two left edges, and only two.**
* Page-level elements sit on the **page gutter**: the page title, its description, page notices and `Figures`.
* A section's heading, its description and its header-row actions sit at the **card inset** (`px-card`: 12px, 16px from `sm`), so they line up with the text inside the cards they introduce, not with the cards' borders.
* `SectionLabel` carries the inset itself. Give a header row (label plus actions) or a description under a heading `hl-inset`. Inside that, `SectionLabel` drops its own inset, and inside a card it never applies.
* A section of plain prose with no card under it takes `SectionLabel inset={false}`, so its title lines up with its paragraph.
* Every card's content starts at that same inset, `StatCard` and the Needs-you queue cards included. The compact queue in the dashboard's 320px rail is the one exception: its cards and its heading share 12px.

**List of records.** Use a `Card flush` with `divide-y` rows, each `px-card py-3`. The identifying text is a link, with metadata in `text-caption text-fg-muted` and controls on the right that wrap under on a phone.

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

* **One chrome.** Every public page uses `SiteHeader` and `SiteFooter` (`(marketing)/_site/SiteChrome.tsx`): the mark, Features / How it works / FAQ, Sign in and **Create a workspace**, the same words for the same action everywhere. A content page is `SitePage`: the 1328 header and footer around a reading column of 880 (760 for documents: legal, changelog). Focused flows (`/discover`, sign-in, sign-up, onboarding) keep their centred, chrome-free frame, because they have one job.
* **Grounds.** The site uses the workspace's own grounds: `--hl-site-ground` is the canvas and `--hl-site-band` the slab, so the site and the app look like one place in both themes.
* **The hero** (`_home-v2/TourHero.tsx`, `tour.css`): the headline over a flat ground (`#1C1C1C` in dark, no grid), then a notched band whose tabs (Needs you, Evidence, Outreach) drive a self-playing tour of the workspace with a drawn cursor and a collaborator's pointer. The tour window is one curved silhouette, a step darker inside (`#141414` in dark); the active tab rides a liquid thumb. The tour ends on Approve, never on "Sent", pauses on a button, and shows each scene finished under reduced motion. Its companies and people are invented, and it says so.
* **Sections.** The home page (`_home-v2/HomeV2.tsx`) has eight sections in the order a visitor asks. Each opens with its heading, with the lead beside it on its last line from 1021px; there are no eyebrows. The closing band is centred, with the mark drawn at heading size above it.
* **Blue.** The primary call to action and the selected state of a demo are blue. Only the one main call to action of a screen wears the running rim light (`.hl-glow`, `_site/glow.css`): the home page's start button and the header's Create a workspace. Honesty notes ("Where Huntloop is the wrong tool", "When to choose a list tool instead", "What to expect") and the dev link are neutral. The legal draft notice stays a warning: a policy not in force is a degraded state.
* **The domain box is never disabled.** It is the page's main action; disabled, it rendered grey in the hero of every use-case page. It stays live and, given something that is not a hostname, says what it needs under the field (`aria-invalid`, `role="alert"`).
* **The footer** (`SiteFooter`, `_site/footer.css`): no boxes. A brand-blue light along the top edge; the mark, one line and **See what's new in Huntloop** (a round breathing dot, the version, the changelog link: the "what's new" link lives here, not in the hero); the link columns; a thin bottom bar with © and the theme toggle; a huge fading wordmark behind it.
* **One screen per section.** Every home page section fits the screen under the 56px header and the scroll snaps from one to the next (`_home-v2/snap.css`, owner, 6 Dec 2026); reduced motion keeps the sizes and drops the snapping. A new section must fit one screen.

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
