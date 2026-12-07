# Navigation and controls audit, December 2026

A pass over every way into a page on phone and desktop: the rail and its
panel, the phone dock and Menu sheet, the header, menus, sheets and the
Settings overview. The question for each control was whether it is where a
person looks for it, whether it repeats another, and whether it can be
reached by touch and by keyboard.

## Fixed

| Finding | Change |
|---|---|
| *What you sell* and *Who buys it* had no nav row: they were children of Learn → Business knowledge, though they drive every score. | They now sit in Settings under **Your market**, beside Scoring (`lib/navigation/registry.ts`). Business knowledge still links to both. |
| Settings groups mixed unrelated pages ("Data" held Scoring). | Settings is grouped Workspace / Your market / Outbound / Data / Admin, the same in the sidebar and on the Settings overview. The overview also gained Projects, which it had left out. |
| The phone header's search and bell were 36px, under the 44px touch minimum. | Both are 44px. |
| The phone header's section name looked tappable and did nothing. | Tapping it scrolls the page to the top, as a title bar does on iOS. |
| A focus ring stayed on a button after a tap (script-restored focus counts as `:focus-visible`). | `useInputModality()` marks `<html data-hl-input>`; rings hide after pointer input and return on the first key. Text fields always keep theirs. |
| The phone Menu sheet listed *Workspace settings* and *Integrations* directly under the Settings tile that opens both. | Rows whose page a tile already opens are filtered out. |

Nothing was removed without another way to it: each moved page is still
reachable from its old parent, search (⌘K) and the Settings overview.

## Proposed, not built

- **Split Learn.** It holds twelve pages that answer two different questions:
  what the loop has learned (Performance, Intelligence, Competitors, Learnings,
  Experiments, Demand) and how the AI assistant is set up (Conversations,
  Business knowledge, AI context, Preferences, Assistant settings, Memory).
  The second set could move to Settings → AI, which would leave Learn as
  analysis alone. This changes where people have learned to look, so it
  waits for the owner.
- **Desktop account menu and phone Menu sheet** list help, theme and
  sign-out in different orders. One shared order would help people who use
  both.
