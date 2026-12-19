# Loop — Huntloop's mascot

Loop is a small pixel-art detective (navy coat and fedora, brand-blue scarf and
hatband) who works alongside the person: it shows the work they started while
it runs, shows how it ended, and otherwise rests. Every Loop in the product is
one component, `LoopMascot`, fed by one event bus.

## Sources

| File | What it is |
|---|---|
| `source/loop-motion.css` | The supplied motion sheet: a 2304 × 2880 PNG (24 × 40 cells of 96 × 72) embedded in CSS, with keyframes for fishing, welcome, research, discover, process, verify and success at 12 fps. **The canonical art.** |
| `source/loop-motion.html` | The supplied review page for that sheet. |
| `source/Huntloop-Motion.md` | The supplied motion brief. |
| `source/huntloop.css` | The first supplied art: six 64 × 64 poses as box-shadows. Kept for reference; superseded by the motion sheet, whose figure every clip now uses. |

Colours follow the owner's instruction "just use Huntloop colors": the source
orange (scarf, hatband, sparkles) becomes the brand blues `#2F6BFF`,
`#1D4FC0` and `#8AA5DC`; the coat stays navy, lit with Meridian `#3F63BD`;
the check is the "done" green `#0A6743`. Skin, hair, the dock and the fish keep
their natural colours. The palette lives in `scripts/loop/build.mjs`.

## Build

```
node scripts/loop/build.mjs            # strips, manifest, contact sheets
node scripts/loop/build.mjs --check    # fails if committed output is stale
node scripts/loop/build.mjs --preview=researchStart,researchLoop --out=x.png
```

Out:

- `apps/web/public/loop/<clip>.png` and `<clip>.dark.png` — one horizontal
  strip per clip; the dark strip adds a soft one-pixel rim (`#3A4567`) so the
  navy outline doesn't sink into a dark ground.
- `apps/web/lib/loop/manifest.generated.ts` — clips (frames, fps, content
  hash, bytes) and the choreography below.
- `design/loop/contact-light.png`, `contact-dark.png` — every frame, for review.

69 clips, 1,435 frames, ~406 KB of strips in total. A strip is fetched only
the first time its clip plays; rest (`idle`) is 5.3 KB for both themes.

### Why strips, not the supplied CSS

The box-shadow version is about 2,500 shadows per pose, all repainted on every
pose change. The motion CSS inlines a 290 KB sheet that every page would parse
to show one pose. Strips cost one small PNG per clip actually shown, and a
frame change is one `background-position` write: no canvas, no animation
library, no React render per frame.

## Clips and choreography

Every piece of work is **start** (once) → **loop** (while genuinely pending,
only the repeating middle) → **finish** for its outcome → rest.

| Activity | Start → loop | Done | Other outcomes |
|---|---|---|---|
| `searching` (lead search) | cast → wait (doze while long pending) | catch (`gold`: gold fish) | empty, error (snapped line), cancel (reel in), rejected (boot) |
| `discovering` | lift binoculars → sweep | lower binoculars | finish, then reaction |
| `researching` | draw lens → follow details | inspect and pocket | " |
| `processing` | open laptop → typing | close and put away | " |
| `websiteScanning` | browser panel unfolds → scan and scroll | fold away | " |
| `findingContacts` | open address book → turn pages | record lifts out with a check | close the book |
| `verifying` | raise document → scan lines | **check drawn**, then filed | put away, no check |
| `emailVerification` | envelope in hand → turn it over | **stamped** | set aside |
| `matching` | two cards → compare | bulb lights, nod | cards put away |
| `addingToCrm` | open folder → record waits | record goes in, check | folder closed |
| `outreach` | fold, seal → hold ready | **launched** | lowered |
| `thinking` | look up, hand to head → scratch | lower and refocus | " |
| `loading` | check watch → tap foot, glance | refocus | " |
| `walking` | shift weight → steps with arm swing | brake, plant | " |
| `inactive` | yawn → doze with z's | wake and stretch | — |

"Then reaction": `empty` → `noResults` (look both ways, shrug), `error` →
`error` (stop, react, reset), `queued` → `notification` (raise and wave a
flag: accepted, not done). `cancel` always reverses the start from wherever
it got to; no catch, no celebration.

One-off reactions: `welcome`, `goodbye` (wave, then walk out), `success`,
`achievement` (with confetti), `error`, `noResults`, `notification`.

Supplied clips were split where their frames meet (measured pixel
differences): e.g. research 0–24 start, 25–33 loop, 34–47 finish; verify's
check (frames 19–47) plays only on a confirmed `done`.

## Rules the code keeps

- **No outcome on a timer.** `lib/loop/sequence.ts` reaches a catch, check,
  stamp or launch only through an outcome the app reported. Outcomes for work
  that isn't on screen show at most an honest reaction (an error, a shrug),
  never a celebration. Duplicate and stale outcomes are ignored; outcomes
  still waiting are cleared on route change.
- **Queued is not done.** Most Huntloop work runs in the background; a
  request that only queues it ends in `queued` (the flag), never `done`.
- **One sequence per instance.** A start, finish or reaction on screen plays
  out before the next plan; a loop or rest is interrupted at the next frame.
- **Text beside the art.** `lib/loop/status.ts` says in words what Loop shows;
  the corner companion keeps it in a live region.
- **Nothing runs unseen.** Timers stop off screen (IntersectionObserver), in a
  background tab, when Paused or Static; Hidden renders nothing.

## Preferences (Settings → You → Loop)

| Mode | Behaviour |
|---|---|
| Full motion | Everything plays. Becomes Reduced when the device asks for reduced motion. |
| Reduced motion | Setups are skipped; pending work and rest are stills; meaningful finishes and reactions still play. |
| Paused | Frozen on the current frame; resume from the card or Loop's menu. |
| Static | A still that says what is happening; a passing outcome holds 1.5 s then rest. No frames play. |
| Hidden | No Loop anywhere: not rendered, no space kept (empty states fall back to their icon), no timers. |

Also: the corner shows Loop **always** or **only when something is
happening**; page tips; corner and tuck.

Stored in `localStorage["hl:loop"]` and in the signed-in user's own auth
metadata (`user_metadata.loop`, via `lib/loop/prefs-actions.ts`), newest
`updatedAt` wins — so choices follow the person across devices with no table
or migration. The old companion's `hl:companion` settings migrate once.

## Using Loop

```tsx
import { LoopMascot } from "@/app/_components/loop/LoopMascot";

<LoopMascot action="researching" />                       // start → loop
<LoopMascot action="researching" outcome="done" />         // → finish → rest
<LoopMascot action="idle" interactive size={192} />        // click to wave
<LoopMascot action="thinking" framing="figure" size={56} />// small places
```

Props: `action`, `outcome`, `taskId`, `dozing`, `size` (width; snaps to
half-pixel steps, smoothed below 1×), `framing` (`stage` 96 × 72 or `figure`
56 × 56), `speed` (0.25–3), `direction`, `motion` (`auto` follows the
person and the device), `visible`, `respectPrefs`, `label`, `interactive`,
`onComplete`, `placement`.

Reporting real work to the corner Loop:

```ts
import { trackLoop, startLoopTask } from "@/lib/loop/bus";

await trackLoop("researching", askResearchAction(org, id), (r) => (r.ok ? "queued" : "error"));
const task = startLoopTask("searching"); /* … */ task.end("done");
```

Empty and error states take `art={<LoopArt kind="empty|noResults|error" />}`.

### Where Loop appears

- Workspace corner (desktop): every page, help panel, drag/tuck, pause.
- Wired to real requests: Analyze (researching), Research this, competitor
  research (queued), Reveal work email (findingContacts), Push to HubSpot
  (addingToCrm, queued), source scans and website-to-product draft
  (websiteScanning), CSV import (processing), retry send (outreach, queued),
  onboarding company research.
- Ask Huntloop: thinking while the answer is written.
- Empty/error states: opportunities (lead discovery), company search, matches,
  Needs you, not found, both error boundaries.
- Not on the landing page: the owner chose to keep Loop inside the product.
- Settings → You → Loop: the five modes, with a live Loop.

## Preview

`/kitchen-sink/loop` (development only): every clip looping, every activity
and outcome, reactions, sizes, speeds (0.25–3×), motion modes, framing, light
and dark grounds, a phone-width frame, frame stepping and a request log.
