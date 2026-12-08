# Clickability and depth

Owner brief, 8 December 2026: every clickable element must be easy to recognise. Important actions should be
visible without menus, and the layers should show depth, on both desktop and phone.

The problem this fixes: on Home today a list row only looks clickable when it is selected. "Open the queue"
looks like a caption. Cards, rows and numbers all sit at about the same depth, so nothing tells you what you can
press.

Mockups: `design/mockups/iso-dark/home-v4-*.png` (rendered by `design/mockups/iso-dark/home-v4.mjs`).

---

## 1. Five layers

Each layer is one step lighter in dark mode. In light mode each step is lighter or carries a stronger shadow.
Something that sits higher can be pressed or is temporary. Something lower is ground.

| Layer | Token | Used for | Dark | Light |
|---|---|---|---|---|
| 0 Canvas | `--hl-canvas` | The ground behind everything | `#0e0e10` | `#e4e6ea` |
| 1 Slab | `--hl-slab` | The page panel beside the rail | `#151517` | `#f4f5f7` |
| 2 Card | `--hl-panel` | Content you read: a detail, a chart, a section | `#1c1c1f` + top highlight | `#ffffff` + `shadow-card` |
| 3 Raised | `--hl-raised` | Things you press inside a card or slab: rows, tiles, secondary buttons | `#26262a` + top highlight | `#ffffff` + `shadow-raised` on a `#f4f5f7` card, or `#f1f2f4` on white |
| 4 Overlay | popover / sheet | Menus, popovers, the phone sheet | `#2e2e33` + `shadow-popover` | `#ffffff` + `shadow-popover` |

- **Dark mode:** depth comes from lightness plus a 1px top highlight (`inset 0 1px 0 rgba(255,255,255,.05)`),
  because shadows barely show on near-black.
- **Light mode:** depth comes from shadow. Raised items are white on grey, never grey on grey.
- **No borders or divider lines** ([[design-taste]]): separation comes from the layer step and spacing.
- **Radii are concentric.** Slab 22, card 16, raised 12, small controls 10. The inner radius is the outer
  radius minus the padding.

## 2. What clickable looks like

There are five clickable forms, and every clickable thing uses one of them. Anything that uses none of them is
not clickable.

| Form | Looks like | Used for |
|---|---|---|
| **Primary button** | Filled signature blue, white text | The one main action on a screen (Hunt now, Send, Save) |
| **Button** | Raised tile with text, optionally an icon | Other actions (Draft, Log touch, Sources) |
| **Row** | Raised tile spanning the width, with a chevron `›` at the right | Anything that opens something: queue items, companies, settings pages |
| **Tile** | Raised tile with a number and label | Numbers that filter or open (loop stages, priority counts) |
| **Link** | Blue text followed by `→` | Moving to another page ("Open the queue →") |

Rules:

1. **Only clickable text is blue.** Blue text means it is a link or a selection. Status text is never blue; it
   uses its tone colour or plain text.
2. **The whole tile is the target**, not only the title. The pointer cursor covers all of it.
3. **One primary per screen.** A second blue button competes with the first. Use a raised button instead.
4. **A plain number is not clickable.** If a number opens or filters something, make it a tile. If it does not,
   it stays bare (the big "Needs you" number, "What changed").
5. **Don't rely on colour alone.** Selected is shown three ways: one layer higher, a 3px blue bar on the leading
   edge, and medium-weight text.
6. **Icon-only buttons** are 40px raised squares with a tooltip and an `aria-label`. On the phone they appear only
   in the dock and header.

## 3. Every state

Every form has the same six states, built from the layer steps so they look the same everywhere.

| State | Change |
|---|---|
| Rest | Its layer |
| Hover | One step up (+4% lightness in dark, a stronger shadow in light), plus the chevron moving 2px right |
| Pressed | Back down one step plus an inset shadow: it sinks |
| Focus (keyboard) | `--hl-focus-ring`: a 2px gap and a 2px blue ring. Always visible on keyboard focus, never on mouse click |
| Selected | Raised, a blue leading bar, medium-weight text, and the icon in blue |
| Disabled | 45% opacity, no hover, and a tooltip saying why ("Connect a mailbox to send") |

Motion is 120ms ease-out, and none under `prefers-reduced-motion`.

## 4. Discoverability

- **No essential action is hidden.** The top three actions for anything are visible buttons. A `⋯` menu only holds
  rare or destructive ones.
- **Nothing important is hover-only.** Hover can add detail but never the only path to an action, because phones
  have no hover.
- **Every row says where it goes:** a chevron means it opens, a count means it filters, and an external-arrow icon
  means it leaves Huntloop.
- **Empty states always offer the next action** as a primary button, not as text.
- **Order follows priority.** On desktop the primary action is top right and the selected item's actions are
  bottom left of its card. On the phone, primary actions are the round dock key and a full-width button at the
  bottom of a sheet.

## 5. Meaning colours

Owner, 8 December 2026: put back the colour on Hot, Warm and the like, because it made information readable at a glance.
The tokens already exist (`--hl-priority-*`, `--hl-score-*`, `--hl-success/warning/danger/info`, `--hl-ai`, plus a
colour-blind theme). What was missing was a rule for where colour goes.

**Each colour means one thing everywhere.**

| Meaning | Colour | Dark | Light | Used by |
|---|---|---|---|---|
| Hot, score under 40, failed, bounced, blocked | Red | `#f87171` | `#ae1b22` | Priority, score, send status, deliverability |
| Warm, score 40–69, waiting on you, expiring | Amber | `#fb923c` | `#9a4a06` | Priority, score, "needs you" states, quotas near the limit |
| Watch (cooling, not now) | Teal | `#2dd4bf` | `#0f766e` | Priority |
| Ignore, unknown, archived, not started | Grey | `--hl-text-muted` | `--hl-text-muted` | Priority, claim "Unknown", empty states |
| Positive reply, score 70+, verified, fact, done | Green | `#4ade80` | `#0a6743` | Replies, score, address status, claim "Fact", milestones |
| Inference, AI-written, suggestion | Violet | `#c4b5fd` | `#5b21b6` | Claim "Inference", drafts, Huntloop suggests |
| Clickable, selected, focus | Blue | `#2f6bff` / `#86a8ff` text | `#2f6bff` / `#1d4fc0` text | Section 2 only |

- **Watch changes from blue to teal,** so blue keeps meaning "you can press this".
- Scores keep their four steps (under 40, 40–69, 70–89, 90+). 90+ uses the deeper green that already exists.

**Colour stays small.** It goes on four marks, never on a whole tile or card:

1. **Dot:** 8px, before a label ("● Hot").
2. **Tone text:** the one-line status under a row title ("Positive reply, today" in green).
3. **Score number or ring:** the number in its score colour.
4. **Tone surface:** only for a whole-row alert (a bounced mailbox, a blocked send), at the existing
   `*-surface` tint.

Selection keeps its blue left bar, so a selected Hot row shows both: the blue bar for "selected" and the red dot for
"Hot". No pills: badges become a dot and a word.

**Colour is never alone.** Every coloured mark has a word next to it ("● Warm", "92 Good fit"). The colour-blind theme
swaps to the Okabe–Ito palette that already exists, and every tone colour reaches 4.5:1 on the layer it sits on, in
both themes.

## 6. Size and spacing

| | Desktop | Phone |
|---|---|---|
| Minimum target | 40 × 40 | 44 × 44 |
| Row height | 56–64 | 64–72 |
| Gap between targets | 8 | 8 |
| Text in controls | 13.5–14.5px | 15–16px |

Muted text must reach 4.5:1 contrast on its own layer, and labels on blue reach 4.5:1 on `#2f6bff`.

## 7. Phone

- **Every row is a raised tile with a chevron,** because there is no hover to reveal anything.
- **Detail opens as a sheet** (layer 4) over the list, with its actions in a sticky bar at the bottom of the sheet.
- **The dock stays smoked glass** ([[chrome-smoked-glass]]), with the round action key for the primary action.
- **Swipe actions exist but are never the only way:** the same actions are in the sheet.

## 8. Keyboard and screen readers

- Tab order follows reading order, and the focus ring is always visible.
- Rows are `<a>` or `<button>`, never a `<div>` with an `onClick`.
- Selected rows carry `aria-current="true"`, and tiles that filter carry `aria-pressed`.
- Lists of tiles are real lists. A tile's accessible name includes its number: "31 Researched, filter".

## 9. Rollout

1. **Tokens:** add the card top highlight, and make `--hl-raised` and the hover and pressed steps match section
   1 in both themes. Add a `--hl-select-bar`.
2. **Primitives in `@huntloop/ui`:** Button (primary and raised), IconButton, ListRow (raised, chevron, selected
   bar), a new StatTile (number tile), Link (blue with an arrow), and Card (layer 2). Unit tests cover each state.
3. **Lint check:** in `npm run audit:site`, flag `onClick` on a non-interactive element, blue text that isn't a
   link, and more than one primary button on a page.
4. **Screens in order:** Home, Hunt, Engage, Company, Learn, Team, Settings, onboarding, then the phone shell.
   Each is checked with screenshots in both themes and keyboard-tabbed in e2e.
5. **Docs:** encyclopedia style chapter and brochure screenshots after the screens change.

## 10. Home, as built (8 December 2026)

- **Two level cards under the title.** "Waiting for you" (priority tiles, then up to five queue rows) and "Why
  now" (the selected row's reason, who to reach, its action) share a top edge, a bottom edge and a title line
  (owner: "why aren't the two on the same line?"). Below the container's 4xl width they stack, the list first,
  and the priority tiles go two by two.
- **The top bar stays.** Workspace and project switchers on the left, Search (Ctrl K) in the middle, the
  assistant, notifications and the account menu on the right, all visible. Page actions (Refresh, Sources,
  Hunt now, Research a company) sit with the page title, with Hunt now as the one solid blue.
- **Standalone links are blue text with an arrow** ("Open the queue →"). Links inside sentences are
  underlined (`apps/web/app/globals.css`).
- Built in `apps/web/app/(app)/[org]/dashboard/HomeFocus.tsx`.
