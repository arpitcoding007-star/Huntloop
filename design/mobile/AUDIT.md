# Mobile design-system audit and correction plan

Status: **audit for owner review, no fixes made** (6 Dec 2026).

Sources:

* five owner screenshots, plus an outside review of them;
* measurements taken in the running app at 390×844 in dark mode, on `/demo/dashboard`, `/opportunities`, `/opportunities/alphio-ai`, `/inbox` and `/pipeline`;
* the token and component source.

Every finding below names its root cause in code. The fixes are made there, not as one-off CSS.

## 1. What the measurements say

| # | Finding | Measured | Root cause |
|---|---|---|---|
| A1 | Three different inner edges on one screen | Card headings at 29px from `main`, Getting started at 33px, Signals bars at 17px | `--hl-inset-card` is **12px** below `sm` (`tokens.css` §spacing). `StartHub` hard-codes `px-4` (16px). `BreakdownList` rows ignore the card inset. |
| A2 | Boxes inside boxes | Getting started: a 20px-radius card holding three 12px-radius bordered rows, plus an AI callout box | `StartHub` and `SetupCard` draw a bordered `rounded-md` per row. `Card` has no phone mode, so every section is a box. |
| A3 | Body text is small and tight on a phone | `p` at **13px / 18.6px** | `text-ui` is 13px with no phone step. `.hl-heading` got a phone size (28px); body text never did. |
| A4 | Faint text fails contrast in dark | `#6e6e6e` on card `#242424` = **3.04:1**. Muted is 5.8:1 (passes). | `--hl-text-faint` is used for real words (timestamps, captions), not only for decoration. |
| A5 | Surfaces barely separate | Slab `#1c1c1c` against card `#242424` = 1.1:1 | The neutral dark ramp from 6 Dec steps by 8 levels. That is fine for desktop shadows, but too flat for a phone with no shadow room. |
| A6 | Small targets | Getting started's collapse and dismiss buttons: 28px. `Button size="sm"`: 32px. Snooze icon: 32px. | Controls have no coarse-pointer size. Only a few call sites add `pointer-coarse:size-8`. |
| A7 | One action row, three treatments | Open (bordered secondary), Log touch and Draft (ghost, icon+text), snooze (icon, top right) | `NeedsYouList` mixes variants, and a phone gets the desktop row. |
| A8 | Composer in pieces | Chips wrap in an uneven grid. The textarea has a resize handle and a heavy 2px focus ring. Send sits in its own column. The FACT, INFERENCE and UNKNOWN badges sit inside a sentence. | `AgentPanel` uses `resize-y`, a free `flex-wrap` chip row and a separate send button; the legend is inline prose. |
| A9 | Stats and feed misaligned | The What changed stats grid sits on a different inset from its feed. Labels wrap to two lines ("opportunities / found"). | `ChangesCard` puts the stats in a 3-column `dl` with no phone layout, and the feed rows truncate differently. |
| A10 | A chart that is not a chart | Signals by type: each bar is one event with count 1, so every bar is 100%. The colours mean nothing. | `dashboard/page.tsx` feeds event titles, not signal types, to `BreakdownList`, and has no scale. |
| A11 | Dock reads as covering content | The surface is 82% opaque, so text shows through mid-scroll. The "N" over Home is the Next.js dev indicator (not in production). | The `--hl-dock-surface` mix is too thin. `devIndicators` is left at its default position (bottom-left). |
| A12 | Radius scale too round for nesting | Cards 20px, inner rows 12px, controls 8px, badges 5–6px, dock 18px, sheet 20px | `--hl-radius-lg: 20px` came from the slab look for desktop. A phone section does not need it. |

## 2. The phone system (proposed rules)

All rules apply below `lg` (1024px), and are measured at 320, 360, 375, 390, 414 and 430px.

**Spacing.** 4px base: 4 · 8 · 12 · 16 · 20 · 24 · 32 · 48.

| Token (phone) | Today | Proposed |
|---|---|---|
| `--hl-gutter` (page sides) | 16 | 12 (15 Dec: owner found 16 too wide) |
| `--hl-inset-card` | 12 | **16** |
| `--hl-gap-stack` (between items) | 12 | 12 |
| `--hl-gap-section` (between sections) | 16 | **24** |
| Heading → description | 2 | 4 |
| Heading → content | 8–12, varies | **12** |
| Button gap | 6–8 | 8 |

**One left edge.** Page title, section headings, row text, stats, chart labels and bars all start at the gutter (12px), or at gutter + inset (28px) inside the few cards that stay. Further indentation is allowed only for a real parent and child.

**Type on a phone.**

| Role | Size / line height | Weight |
|---|---|---|
| Page title | 28 / 34 (today 28) | 600 |
| Section heading | 18 / 24 (today 15–16) | 600 |
| Card or row title | 16 / 22 | 600 |
| Body | **15 / 22** (today 13 / 18.6) | 400 |
| Secondary | 13 / 19 | 400 |
| Metadata | 12 / 17 | 500 |
| Badge | 11 / 16 | 600 |
| Dock label | 11 / 14 | 500 |
| Stat figure | 26 / 32, tabular | 600 |

The outside review suggested a 24px title and 14px body. I recommend 28px and 15px instead, to match the plan's "read at arm's length" and iOS defaults.

**Radius hierarchy.** One step per level, and never two rounded borders nested.

| Element | Radius |
|---|---|
| Sheet (top corners) | 20 |
| Dock | 18 |
| Card that stays a card | **14** (today 20) |
| Action key | 14 |
| Button, input, chip | 10 (today 8) |
| Badge | 5 |
| Dots | round |

The outside review's 16px card corner is close; 14 keeps the card a step below the sheet and the dock.

**Surfaces, dark.** The ground stays `#1c1c1c`. Phone cards go to `#262626` with a 1px `#333` hairline instead of a shadow. Raised controls and chips sit at `#303030`, and the dock at 94% opacity with a stronger hairline. In light mode the ground is `#eceef1`, cards white with a `#dde1e6` hairline.

**Contrast.** Faint becomes `#8a8a8a` in dark (4.6:1 on cards) for anything that is words. A new `--hl-text-decor` keeps the old value for rules and ornaments only.

**Targets.** Minimum 44×44.

* Buttons: 44px tall on a coarse pointer, at every size (`sm` included).
* Icon buttons: 44px hit area. The glyph stays 20px, with the extra area from padding or `hl-hit`.
* Icons: 20px in content, 22px in the dock, stroke 1.75.

**Action hierarchy, per card or row.**

1. One primary: filled, or secondary when the card is not the page's main task.
2. At most two secondary: ghost with an icon.
3. Everything else goes in a ⋯ / long-press sheet.

No icon-only control floats in a corner without a label or a menu.

**Few boxes.** On a phone, sections are flat: a heading, then content, separated by 24px and a hairline. Cards remain only for items you act on: a Needs you item, an opportunity, a draft. Lists inside a section are rows between hairlines, never bordered rows.

## 3. Root-cause fixes, in order

1. **Tokens** (`tokens.css`, phone media block): inset 16, section 24, body 15/22, section heading 18, card radius 14, control radius 10, faint and decor split, phone surface ramp, dock surface at 94%. This one change fixes A1, A3, A4, A5, A12 and part of A11 everywhere.
2. **Card**: a phone presentation. `Card` below `lg` is flat: no border, radius or background, with a hairline and a 24px gap between siblings. Add `<Card tone="item">` for actionable items that keep a box. `CardHeader` gets the 18px heading, a 4px description gap and a 12px gap to content.
3. **Button and icon controls**: a coarse-pointer size floor (44px), a radius of 10, and an `IconButton` primitive with a 44px hit area. This fixes A6 everywhere at once.
4. **List rows**: `ListRow` and `DataTable` phone rows (already moved to hairlines on 6 Dec) take the inset and type rules, with the title, a line of metadata, and a trailing value right-aligned.
5. **Composer** (shared by the opportunity assistant, the AI panel and Ask): becomes `packages/ui` `Composer`.
   * No resize handle; it grows from 1 to 6 lines with its content.
   * The send button sits inside the field's bottom-right corner, 36px.
   * A 1px brand focus ring, not 2px.
   * Suggestion chips in one horizontal scrolling row, above the field.
   * The FACT, INFERENCE and UNKNOWN legend becomes an ⓘ that opens a sheet.
6. **Stat row**: a `Figures` phone layout. Two columns; the figure 26px over a one-line label; at 320px it falls to one column with label and figure side by side.
7. **Chart cards**: `BreakdownList` gets a scale (bars relative to a real maximum with an axis note), a stated colour legend or one colour, and labels on the shared left edge. The dashboard feeds it signal **types** (Funding, Hiring, Regulatory…) from the source's `signal_type`, not event titles.
8. **Dock**: opaque enough to read as a surface (94%), a `--hl-line` hairline, and labels and icons on one optical baseline. Next's dev indicator moves to the top-right (`devIndicators.position`) so it never sits on a tab in development.

## 4. Component-by-component corrections

| Component | Correction |
|---|---|
| Today stack (Needs you card) | Badge row on top, title 16/600, one "why" line, then why-now as its own line: the INFERENCE badge leads a full-width line, not squeezed beside a label. The reach line goes under it. Action row: **Open** primary at full width, with Log touch and Draft as two equal ghost buttons beneath. Snooze moves into the card's ⋯ (and stays the left swipe). |
| Getting started | No inner boxes: three rows between hairlines with a chevron, title 16 and description 13. The header's collapse and dismiss buttons become one ⋯ with a 44px target. The selected row is marked with a blue left bar, not a muted fill. |
| What changed | Stats in a 3-up row of 26px figures with one-line labels ("found", "triggers", "replies"). The feed is rows: company 15/600, the event under it, the time right-aligned on line one. Everything on one edge. |
| Signals by type | Grouped by type, with a scale, the count right-aligned, one colour, and a note when everything is 1. |
| Opportunity detail | The header's action strip (score, status, Add to campaign, Owned by, Disagree, Not a fit) splits: score and status stay as a meta line; Add to campaign moves to the action bar's ⋯; Disagree and Not a fit go in that same sheet. |
| Assistant composer | `Composer` (§3.5). |
| Filters (Opportunities) | The Filters button, the saved views and the scope and search row become one sticky row: search field plus a filter icon with a count. Saved views go in the filter sheet. |
| Pipeline card | Stage `Select` becomes a "Move to…" row that opens a sheet of stages (44px rows), not a full-width native select inside the card. |
| Inbox | Stat tiles become a summary line. The draft review becomes a full-screen editor with Approve in the keyboard bar. |
| Sheets, menus | Already 52px rows. Add the hairline group dividers and 13px section labels consistently. |
| Empty, loading, error | `States` get a phone layout: an icon at 32px, a 16/600 title, a 15px description, one action. Skeletons match the new row heights. |

## 5. Acceptance criteria (measurable)

1. **One left edge.** On every audited page at 390px, every heading, row title, stat and chart label sits on exactly the gutter or gutter + inset. Asserted by a Playwright script that collects text-node left edges per section and allows two values.
2. **No nesting.** No element with a border and radius sits inside another bordered, rounded element below `lg`, except items in a sheet and inputs. Checked by script.
3. **Targets.** No focusable element under 44×44 on a coarse pointer, except inline text links. Checked by script.
4. **Contrast.** Every text node at least 4.5:1 against its computed background, in both themes. Checked with axe and the script's own ratio pass.
5. **Dock.** At every scroll position, the bottom 92px of content is either clear of the dock or the dock is hidden. At the end of every page, the last element ends above the dock (exists: `e2e/app-shell.spec.ts`).
6. **No sideways scroll.** At 320px on every page (exists for 6 pages; extend to all).
7. **Visual regression.** Playwright screenshots of 12 key screens × 6 widths (320, 360, 375, 390, 414, 430) × 2 themes, compared with `toHaveScreenshot`.
   * Seeded with long names: a 40-character company and a 3-line why-now.
   * Run at 200% text size.

## 6. Order of work, if approved

1. Tokens and Card phone mode, Button and IconButton floors. Re-measure §1. Most of A1 to A6 and A12 should close here, before any page is touched.
2. Composer, Figures, BreakdownList and the signal-type data.
3. Page corrections (§4), Home first: it is the screen in all five screenshots.
4. The checks in §5 as a Playwright project `mobile-audit`, and the screenshot baselines.

This order follows the review's own advice, which I agree with: fix the foundation before any more animation or decoration.

## 7. Status (6 Dec 2026)

All four steps of §6 are built.

* **Step 2.** `Composer`, `Figures` phone layout, single-colour `BreakdownList` with a scale note, and signal types (`lib/signal-types.ts`).
* **Step 3 (§4).** Today stack, Getting started, What changed, Signals by type, opportunity detail (actions in the ⋯ sheet), Composer, Opportunities filters (one sticky row and a filter sheet), Pipeline "Move to…" sheet, Inbox summary line, and `States` (no box, 32px icon, 16/600 title, 15px sentence; skeletons take a phone row height). The Inbox draft as a full-screen editor with Save and approve on a bar above the keyboard followed on 8 Dec (`inbox/PhoneDraftEditor.tsx`, covered in `e2e/engage.spec.ts`).
* **Step 4 (§5).** `e2e/mobile-audit/audit.spec.ts`, run with `npm run test:e2e:audit` (its own config, `playwright.audit.config.ts`, so the ordinary suite never includes it). It measures one left edge, no nesting, 44px targets, contrast in both themes (axe), dock clearance and no sideways scroll at 320px on eight screens, and holds screenshot baselines for six screens × 320/390/430 × light/dark. The baselines are per platform; the ones in the repo were made on Windows.
  * Simplified from §5: two widths fewer and no long-name seeding yet; the 200% text-size check (390px, all eight screens) was added 8 Dec.
