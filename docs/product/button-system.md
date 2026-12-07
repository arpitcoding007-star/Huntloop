# Button system

How Huntloop's app draws an action. The code is `packages/ui/src/components/Button.tsx`
(plus `ButtonGroup.tsx`); the colours are the `--hl-btn-*` tokens in `tokens.css`.
The marketing site keeps its own buttons (`look="site"`), unchanged.

## Principles

- **The fill is the hierarchy.** Solid blue, blue tint, grey tint, nothing. No
  borders, glows, gradients or drop shadows on a button. The earlier gel primary
  (glow, top lip, bottom shade) and the outlined secondary are gone from the app.
- **One solid blue per view.** It's the thing the screen is for. Everything
  else steps down.
- **Blue means "go forward".** A tool (filter, export, refresh, edit, "Not a
  fit") is grey, not blue. Otherwise blue would mean nothing.
- **Buttons sit inside the interface.** They size to their label and line up
  with the inputs beside them. They don't stretch across a card or a phone
  screen unless they *are* the screen's one action, as in a sign-in form or the
  phone's opportunity bar.

These follow what the strongest productivity tools converge on (Linear, Vercel
Geist, GitHub Primer, Radix, Apple HIG, Material 3 tonal buttons): a small set of
tonal steps instead of many outlined variants, one filled call to action, and
targets that grow on touch without the drawing growing.

## Variants

| Variant | Look | Use for |
|---|---|---|
| `primary` | Solid blue, white ink | The one action the view exists for: Reply, Add to campaign, Research a company |
| `secondary` | Blue tint, blue ink | A real forward action beside the primary, or the lead action where solid blue would shout (a card's "Set next step") |
| `neutral` | Grey tint, page ink | Tools and toggles: Filters, Export, Refresh, Edit, Disagree, Not a fit, menu triggers |
| `ghost` | No fill until hover | Tertiary: Cancel, Log touch, icon buttons in rows and toolbars |
| `danger` | Red tint, red ink | Removes something; asked first elsewhere |
| `destructive` | Solid red | Only the armed second step of `ConfirmButton` |

`dashed` was removed (no uses). The default variant is `secondary`.

## Colours

| Token | Light | Dark | Contrast |
|---|---|---|---|
| `--hl-btn-primary` | `#1F58F0` | `#3460D4` | white 5.7:1 / 5.6:1; the dark fill is 3.3:1 against the canvas (WCAG 1.4.11) |
| `--hl-btn-tint` / `-ink` | `#E8EEFD` / `#1D4FC0` | blue 18% / `#B9CBF3` | 6.2:1 / 8.8:1 (5.4:1 / 7.9:1 at hover and press) |
| `--hl-btn-neutral` | ink 5.5% | white 7% | page ink, 16:1 / 12:1 |
| `--hl-btn-quiet-hover` | ink 5% | white 6% | ghost hover |
| `--hl-btn-danger` | red 10% | red 16% | danger-text on it |
| `--hl-btn-off` | ink 4% | white 5% | every disabled fill, with muted ink |

Hover moves the fill one step and press moves it two. Primary hover darkens in
light and lightens in dark, so it always moves away from the canvas.

## Sizes

| Size | Mouse | Phone (coarse pointer, below lg) | Radius | Type | Glyph |
|---|---|---|---|---|---|
| `sm` | 28 | 32 | `control-sm` 8 | caption 12 | 14 (16 icon-only) |
| `md` | 32 | 36 | `control` 10 | ui 13 | 16 |
| `lg` | 40 | 44 | `control` 10 | ui 13 | 18 |

On a phone, an invisible box grows every button's hit area to at least 44×44
(`[data-hl-button]::after` in tokens.css). Rows of small actions keep their look
and still take a thumb. The radius follows the height, so a 32px button matches
the 32px input beside it.

## States

- **Hover / pressed:** one and two fill steps; the press also springs (`hl-press`).
- **Focus:** the shared 2px ring, after keyboard input only (`data-hl-input`).
- **Selected:** a toggle with `aria-pressed` wears the blue tint, whatever its variant.
- **Open:** a `neutral` or `ghost` menu trigger stays pressed while its menu is up (`aria-expanded`).
- **Loading:** `loading` swaps the icon for a spinner, or lays one over the label while keeping its width. Sets `aria-busy` and ignores clicks.
- **Disabled:** every filled variant becomes the same quiet grey with muted ink; ghost fades. `pending="why"` keeps it focusable and says why.
- **Success:** `done` fills green with a tick and a small burst; `doneNote` buds a note above it.

## Composites

- **`ButtonGroup`** joins related actions (zoom out and in, Previous and Next).
  The seams are a 1px gap, not a line; only the outer corners are rounded.
- **`SplitButton`** is one action plus its variations in a menu off the chevron
  ("Draft" › "Draft a follow-up"). Use it only when the variations are the same
  action; unrelated actions go in a ⋯ menu.

## By context

| Where | Treatment |
|---|---|
| Page header | `md`; `lg` for a page's one call to action. They wrap at their own width on a phone, no longer stretched. |
| Cards | `sm`. Primary only for the card's own next step (Needs you: Reply), then ghost and neutral. |
| Tables and rows | `sm` ghost icon buttons; the row itself is the link. |
| Toolbars and filters | `neutral` or ghost, `md` to match the 32px search field. |
| Modals | Footer right-aligned: ghost Cancel, then the primary. |
| Sheets (phone) | The footer may span the width when its action is the sheet's whole purpose. |
| Forms | The submit sits at the end of the form; in auth cards it spans the card. |
| Empty states | One `secondary` or `primary` `md` that starts the thing. |
| Dock and rail | Their own controls (smoked glass, blue icon for the current section), not `Button`. |
| Menus | Menu items, not buttons. |
