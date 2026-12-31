# Button system

How Huntloop's app draws an action. The code is `packages/ui/src/components/Button.tsx`
(plus `ButtonGroup.tsx`); the colours are the `--hl-btn-*` tokens in `tokens.css`.
The public site uses the same ones. Since 31 December 2026 every button is a
capsule (`rounded-button`), as in the approved mock (`design/calm/mock/`). This
replaces the "no pills" rule for controls only; a status is never a pill.

## Principles

- **The fill is the hierarchy.** Solid blue, grey with blue words, words alone. No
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
| `secondary` | Grey fill, blue ink | Everything beside the primary: Edit, Later, Share, Filter, "Move to Contacted" |
| `neutral` | Grey fill, page ink | Tools and toggles inside dense rows: Export, Refresh, menu triggers |
| `ghost` | No fill until hover | Tertiary: Cancel, Log touch, icon buttons in rows and toolbars |
| `danger` | Red tint, red ink | Removes something; asked first elsewhere |
| `destructive` | Solid red | Only the armed second step of `ConfirmButton` |

`dashed` was removed (no uses). The default variant is `secondary`.

## Colours

| Token | Light | Dark | Contrast |
|---|---|---|---|
| `--hl-btn-primary` | `#1F58F0` | `#2A62F4` | white 5.7:1 / 5.6:1; the dark fill is 3.3:1 against the canvas (WCAG 1.4.11) |
| `--hl-btn-tint` / `-ink` | `#E8EEFD` / `#1D4FC0` | blue 18% / `#B9CBF3` | 6.2:1 / 8.8:1 (5.4:1 / 7.9:1 at hover and press) |
| `--hl-btn-neutral` | ink 5.5% | white 7% | page ink, 16:1 / 12:1 |
| `--hl-btn-quiet-hover` | ink 5% | white 6% | ghost hover |
| `--hl-btn-danger` | red 10% | red 16% | danger-text on it |
| `--hl-btn-off` | ink 4% | white 5% | every disabled fill, with muted ink |

Hover moves the fill one step and press moves it two. Primary hover darkens in
light and lightens in dark, so it always moves away from the canvas.

## Sizes

| Size | Height | Type | Glyph | Use |
|---|---|---|---|---|
| `sm` | 36 | 15 | 16 | Inside a row or a card |
| `md` | 44 | 16 semibold | 18 | The app's default |
| `lg` | 52 | 17 semibold | 20 | The one thing a screen is for |

On a phone, an invisible box grows every button's hit area to at least 44×44
(`[data-hl-button]::after` in tokens.css). Rows of small actions keep their look
and still take a thumb.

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
| Toolbars and filters | `neutral` or ghost, `md` to match the 36px search field. |
| Sheets | Beside the title: the way out on the left as words, the action on the right as a `primary` `md`. |
| Alerts | Two of equal width: Cancel, then the action. |
| Forms | The submit sits at the end of the form; in auth cards it spans the card. |
| Empty states | One `secondary` or `primary` `md` that starts the thing. |
| Sidebar, tools and tab bar | Their own controls on glass, not `Button`. |
| Menus | Menu items, not buttons. |
