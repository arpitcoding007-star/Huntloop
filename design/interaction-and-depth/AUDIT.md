# Interface audit: visibility, contrast, clickability, alignment

8 December 2026. This audit ran against the real app on the isolated test stack, using the brochure's seeded
workspace (Ledgerline, 6 opportunities, contacts, a campaign, a competitor, exchange data and consent choices).

- **Coverage:** 45 screens (40 signed-in pages and 5 public pages) × desktop 1440×900 and phone 390×844 × dark and
  light, for 180 runs. Every page loaded with status 200.
- **Tools:** axe-core (WCAG 2.0 A/AA, 2.1 AA, 2.2 AA), custom checks in `design/interaction-and-depth/audit.mjs`, a
  token contrast calculation (`token-contrast.txt`), and a manual review of the screenshots in `audit-shots/`.
- **Rerun:** start `bash audit/pass-22/harness/stack.sh`, then run `node design/interaction-and-depth/audit.mjs`.
  The raw results are in `audit-raw.json`.

Fix references (§) point to `SPEC.md`.

---

## What already passes

- **Text contrast:** axe found no colour-contrast failures on any of the 180 runs. Every text and tone token
  reaches 4.5:1 in both themes (see `token-contrast.txt`).
- **No sideways scroll** on any page at 390px.
- **No fake buttons:** no element has a pointer cursor without being a real link or button.
- **Every page loads** for an owner, in both themes.

## Findings, most important first

### 1. The layers are too close to see, in both themes (the "invisible slab")

The page panel, the cards on it and the items in the cards differ by only a few percent of lightness.

| Step | Dark | Light | Needed |
|---|---|---|---|
| Canvas → page panel (slab) | 1.08:1 (`#141414` → `#1c1c1c`), and the slab's shadow can't show on near-black | 1.11:1 | 1.15:1 or more, plus an edge in dark |
| Page panel → card (`--hl-panel`) | **1.03:1** (`#1c1c1c` → `#1f1f1f`): invisible | 1.09:1 | 1.12:1 or more |
| Card → raised item | 1.32:1 | **1.06:1** (`#f7f8f9` → `#ffffff`): white on near-white | grey item on a white card, or a shadow |

- **Effect, light mode:** on Settings → Your data & visibility, the main panel and the canvas read as one surface.
  Only the white side panel stands out.
- **Effect, dark mode:** cards depend on 1px borders to show where they are, and the no-divider-lines rule wants
  those borders gone.
- **Fix (§1):** dark canvas `#060607`, slab `#141416` with an inset top highlight and a 1px edge at 3.5% white,
  card `#1d1d20`, raised `#28282c`. Light canvas `#d9dce2`, slab `#f5f6f8` with the slab shadow, card `#ffffff`,
  and raised items inside a card `#f1f2f4`. Then remove the card borders.

### 2. Too many blue buttons; the main action doesn't stand out

On Home, "Research a company" is blue, and so is every queue card's "Open" or "Review draft". That's five or more
blue buttons on one screen, on desktop and phone. My automatic check missed them because they use a different
blue token (`--hl-brand-vivid`), so I counted them by eye.

- **Fix (§2):** one primary per screen. The queue cards' actions become raised buttons, with the first one
  emphasised by weight, not colour.

### 3. Status colour is used unevenly

- **Same status, three looks:** Hot appears as a red pill on one queue card and as plain grey text ("Approve · Hot")
  on the next. Warm is grey text on Home but an orange pill on Companies.
- **Watch is blue** (`--hl-priority-watch` = info blue), so it looks like a link or selection.
- **Pills are everywhere,** against the no-pills rule: Due today, Approve, Hot, Warm, Watch, No next step and
  INFERENCE (in capitals).
- **Fix (§5):** a dot and a word everywhere ("● Hot"), in the meaning colour. Watch becomes teal, and Inference
  becomes violet text instead of a capitals pill.

### 4. Some links don't look clickable

- **Company names** in the Companies, Pipeline and Opportunities tables are links that look like plain bold text.
  The only visible control on a row is the pencil icon.
- **Inline links** such as "Review or fix it" (Home, Learn, Mailboxes) differ from the surrounding text by colour
  alone: 1.49:1, where WCAG needs 3:1 or an underline. axe flags this as serious (`link-in-text-block`).
- **Small text links** sit beside headings with no arrow or other link sign: "Set up sending", "Save this view",
  "+ 1 more like this", the "CSV" links on Performance, and "Open, then pick it from Views".
- **Fix (§2):** whole table rows become clickable, with a chevron. Inline links get an underline, and every
  standalone link gets "→".

### 5. Touch targets are too small on the phone

The phone minimum is 44px.

- **Most buttons are 32 or 36px tall:** Review draft, Open, Snooze, Save, Edit, Approve, Not now, the segmented
  filters and the size chips on Who buys it.
- **The dock tabs are 73×40.**
- **Checkboxes are 16px** on Settings → You, Your data & visibility, Contacts and Experiments. axe flags these as
  serious even on desktop (`target-size`, which needs 24px).
- **Table links are 19–21px tall** on phone; the Hot/Warm pills inside rows are 20px.
- **Project colour swatches are 1×1 px inputs:** a visually hidden radio with no larger visible target measured.
  This needs a manual check.
- **Fix (§6):** controls 44px tall on phone, 40px on desktop. Checkboxes get a 24px box inside a full-row label.
  The dock becomes 62px.

### 6. The companion and its tooltip cover content

The pixel companion and its speech bubble sit over the bottom-right of every signed-in page. They cover queue card
text on Home, a sentence on Your data & visibility, and table space on Companies.

- **Fix:** the companion is being rebuilt anyway ([[pixel-assistant-rebuild]]). Until then, reserve space: the
  page gets bottom padding while the bubble is open, and the bubble closes after a few seconds or on scroll.

### 7. The phone hides actions behind unlabelled icons

On Home, Refresh, Sources and Hunt now are bare icons (32×36), and Hunt now is an important action. The dock
also covers the last card unless you scroll past it.

- **Fix (§4, §7):** Hunt now becomes the round dock key or a labelled button, and Sources moves into the Menu
  tab. Content gets bottom padding equal to the dock's height plus 16px.

### 8. Pages don't share one left edge

Settings pages centre a narrow column, so the heading starts at x=458. Discover pages start their heading at
x=340, right after the side panel. Moving between sections makes the heading jump.

- **Fix:** every page starts at the slab's padding edge. Reading-width pages cap the column width but stay
  left-aligned.

### 9. Smaller items

- **What's new:** the scrolling `<main>` has no focusable content, so keyboard users can't scroll it (axe,
  `scrollable-region-focusable`). Give the scroll region `tabindex="0"` and an `aria-label`.
- **Blue text that isn't a link:** "Decision maker" on Contacts, role names on Team, "· working in it" on
  Projects. These become tone text or plain text (§2, rule 1).
- **Public homepage:** three "Open workspace" buttons in the brand fill on one screen (nav, hero and the end of the
  page). Only one is visible at a time, so this is acceptable.
- **`--hl-text-decor`** (`#6e6e6e` dark, `#9aa1a9` light) is 3.04:1 and 2.45:1. That's fine for decoration but
  must never carry words. Check that it's only used on icons and separators.

---

## Order of work

1. **Tokens:** layer steps (finding 1) and the meaning colours (Watch to teal, §5). Changing tokens alone fixes
   findings 1 and 3a on every screen at once.
2. **Shared components:** Button (primary and raised), ListRow with a chevron and selected bar, StatTile,
   StatusDot (to replace the PriorityBadge pill and the ClaimBadge capitals), and Link with an arrow or underline.
   Phone sizes are built into each.
3. **Screens:** Home and Needs you (findings 2, 3, 7), then the tables (Companies, Opportunities, Pipeline,
   Contacts: finding 4), then Settings (findings 5 and 8), then the phone shell (findings 5 and 7).
4. **Guard:** extend `npm run audit:site` with a rendered check like this audit's. Flag more than one brand-filled
   button in view, controls under 24px on desktop or 44px on phone, blue non-link text, and a pill-shaped status.
5. **Rerun this audit** and refresh the brochure and encyclopedia screenshots.

---

## Status, 8 December 2026

| Finding | State |
|---|---|
| 1 Layers | Fixed in `packages/ui/src/tokens.css` (slab, card and edge steps in both themes) |
| 2 Blue buttons | Fixed on Home: Hunt now is the one primary; queue actions use the blue tint or grey |
| 3 Status colour | Fixed: dot and word everywhere (Badge, PriorityBadge, ClaimBadge); Watch is teal |
| 4 Links | Fixed: linked table rows with chevrons; inline links underlined |
| 5 Targets | Checkboxes back to the 20px box (axe target-size passes); dock tabs 44px; the dock itself stays 52px, as the owner asked for a slim dock |
| 6 Companion | Tip closes on scroll as well as after six seconds; the companion is being rebuilt |
| 7 Phone actions | Hunt now always labelled; Sources stays an icon button with a label for screen readers |
| 8 Left edge | Fixed: `hl-page` is left-aligned everywhere |
| 9 Smaller | What's new focusable; Projects and Team text no longer blue; the public site's sample scores are left as they are |
