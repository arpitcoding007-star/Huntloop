# Hero particle engine — the plan

Status: **retired from the home page** (6 Dec 2026). The owner chose the self-playing workspace tour (`_home-v2/TourHero.tsx`) as the hero; the hero component (`HeroParticles.tsx`) and its `.hz*` styles were removed. The engine (`apps/web/lib/particles/`) and its test page (`/dev/particles`) were removed on 6 Dec 2026 too, with the three other hero directions (`_hero-engine/`, `/dev/hero-engine`); all are in git history up to commit 0d11bcd. History: **built** 5 Dec 2026, then **redrawn as seven particle icons** the same day (§14); §3, §5 and the shell in §13 describe the first build.
Scope: the public home page hero (`app/(marketing)/page.tsx`, `section.hz`). The app is not touched.

## 1. What it is

The hero background is one cloud of fine dots that keeps rebuilding itself into the seven stages of the Huntloop engine:

> Discover → Research → Qualify → Find contacts → Reach out → Track → Learn → (Discover again)

(The stages of How it works, since §14. The first build used Discover → Qualify → Enrich → Prioritise → Reach Out → Track → Learn.)

* **One cloud, never a crossfade.** It is the same particles throughout. Each particle has a place in every stage and flies from its place in one stage to its place in the next.
* **Nothing pre-rendered.** No images, video or GIFs. Every stage is drawn in code and turned into points when the page loads.
* **Behind the words.** The headline, sub-line and buttons stay the hero. The cloud is atmosphere: quieter than the text, and kept away from it.

## 2. Visual language

| | Rule |
|---|---|
| Material | Dots 0.6–1.8 CSS px. No lines, strokes or sprites. An outline is dense dots; a filled shape is sparse dots; depth is smaller, fainter dots. |
| Colour, light | Graphite `#2b2f36` for the brightest dots, then slate `#5b6472`, cool grey `#8a93a0`, silver `#b9c0c9`. Alpha 0.25–0.85. On the light ground `#eceef1`, the dimmest drawn dot still reaches about 1.6:1. It is decoration, not text. |
| Colour, dark | Muted white `#e6e8eb`, soft silver `#b4bac2`, cool grey `#7d848e`. Alpha 0.18–0.7. Additive blending is off, so dense areas never bloom into glow. |
| Accent | Meridian blue (`#2f6bff` light, `#6e9bff` dark) on about 1.5% of particles: the "signal" dots. Examples: the magnifier's find, the ticks in Qualify, the top-ranked target, the plane, the newest chart point, the loop's head. Never more than one blue focus per stage. |
| Depth | Every point has z in [-1, 1], with a slow perspective rotation of ±6° about y. Far points are smaller and fainter: atmospheric perspective, not blur. |
| Mood | Slow and exact, like an instrument rather than a game. No neon, no bloom, no gradients behind it, no trails, no camera shake. |

## 3. The seven illustrations

All stages are composed in one coordinate space: a 1000 × 600 frame centred on the hero, scaled to fit (§7). The silhouettes share one visual weight, so the cloud keeps a steady size and density from stage to stage. Each line below gives what a stage shows and how its particles are spent.

1. **Discover.** A magnifying glass over a network of businesses.
   * The network fills the frame: 40–60 nodes (small dense clusters of 30–120 dots), with sparse dotted edges between near neighbours.
   * The lens is a ring (dense) with a handle (medium). Inside the lens, the nodes are drawn at 1.6× scale and full alpha: the lens magnifies.
   * The lens drifts along a slow path across the network. One node under it turns blue: found.
   * Budget: network 70%, lens 20%, ambient 10%.
2. **Qualify.** A checklist: four rows, each a box with a line of "text" dots beside it.
   * Three boxes fill with a tick, drawn in order 250ms apart. The fourth stays empty with a dimmer line.
   * The ticks are blue.
   * Budget: boxes and ticks 45%, text lines 40%, ambient 15%.
3. **Enrich.** A business profile card with data around it.
   * The card: an outline, an avatar circle and three text lines.
   * Around it, 6–8 small data glyphs (an @, a globe, a chart stub, a pin, a person) sit on dotted spokes back to the card.
   * The spokes carry a slow pulse of brighter dots inward.
4. **Prioritise.** Ranked opportunities and a target.
   * Five horizontal bars of descending length, sorted top to bottom.
   * A target (three concentric rings) locks onto the top bar, which brightens. Its rank dot is blue.
5. **Reach Out.** Two entities joined by a curved dotted path, with a paper plane travelling along it.
   * The entities are left and right nodes, each a small building glyph.
   * The plane is a dense folded-paper triangle with a soft wake of fading dots. It is the blue focus.
   * It completes the path once during the stage's hold.
6. **Track.** An analytics chart above a pipeline.
   * The chart: an area of rising dots with an axis and five or six columns, plus a line whose newest point is blue.
   * Under it, a strip of five pipeline stages as small boxes. A few dots move left to right between them.
7. **Learn.** A neural network inside a continuous loop.
   * The network: three layers of nodes with dotted connections, in a brain-like rounded silhouette.
   * The loop is a ring around it with an arrowhead, rotating slowly. Its head is the blue focus.
   * The loop's ring is the bridge back to stage 1: as the morph begins, its particles unwind into the Discover lens ring. The loop becomes the lens, so the cycle has no seam.

**Ambient dust.** 10–15% of particles are never part of a shape. They drift freely around the scene and give every stage the same atmosphere. Particles a stage does not need are parked as dust, so a sparse stage never collapses into a hole.

## 4. Particle architecture

### 4.1 Rendering: WebGL2, custom and small

| Option | Verdict |
|---|---|
| Three.js | Capable, but about 150KB min+gz for a feature that needs one shader and one draw call. Rejected for weight on the home page. |
| OGL / regl | Lighter (about 25KB), but still a dependency for one pass. |
| **Raw WebGL2 (chosen)** | One `gl.POINTS` draw. All state lives in static attribute buffers and a few uniforms, so the CPU does no per-particle work per frame. About 6–8KB of our own code. |
| WebGPU | Not yet everywhere this site's visitors are. A later option, not a requirement. |
| Canvas 2D | Fallback only: about 3–5k particles at 30fps. Used where WebGL2 is unavailable. |

**Why it is cheap.** The positions for all seven stages are uploaded once, as a 2D float texture: width = particle count, height = 7 stages, RGBA32F. Each frame, the vertex shader:

1. reads the particle's position in the current stage and in the next one;
2. mixes them by `progress`, eased per particle;
3. adds drift, breathing, rotation and cursor displacement;
4. projects the result.

The fragment shader draws a soft round dot: a smoothstep disc, with no texture lookup.

### 4.2 Building the stages

* **Authoring.** Each illustration is a small module of primitives: `ring`, `arc`, `polyline`, `rect`, `text-line`, `cluster`, `curvePath`, plus a fill mode (`outline` / `fill(density)`). It is not an SVG file.
* **Sampling.** Primitives are sampled by length and area with a seeded blue-noise pass, so the dots are evenly spaced and the same on every load.
* **Budget.** Each stage gets exactly N points, by its budget split (§3). Shortfalls are padded with ambient dust; extras are thinned.
* **Pairing.** Each particle must have a sensible "same particle" in the next stage, so morphs read as flowing shapes rather than random swaps.
  * Both point sets are sorted along a Hilbert curve over the frame, and the k-th point of one is paired with the k-th of the other.
  * This is O(N log N), takes about 40ms for 100k points, keeps travel short and local, and makes neighbouring dots move together.
  * The Learn → Discover pair is special-cased: loop-ring points map to lens-ring points, ordered around the ring (§3.7).
* **Where it runs.** In a module Web Worker (`/hero-particles.worker.js`, same origin, so the CSP needs no `blob:`), during idle time after the hero text has painted. The result is transferred to the main thread as one `Float32Array`.

### 4.3 Per-particle attributes (static)

* `seed`: a random value, for drift and twinkle phase.
* `depth`: the z position.
* `size`: the dot size.
* `tone`: an index into a four-step palette.
* `accentMask`: which stages this particle is blue in.
* `delay`: its stagger in the morph (§5).

They are computed once in the worker.

### 4.4 Uniforms

* Time and timing: `uTime`, `uStage`, `uNext`, `uProgress`.
* Interaction and theme: `uPointer` (xy plus strength), `uTheme` (0 light → 1 dark, interpolated), `uPalette` (8 colours).
* Layout: `uFrame` (scale and offset for the breakpoint), `uTextSafe` (the headline's rectangle, §6), `uRotate`.
* Quality: `uDensityCut` (renders only the first k particles when quality drops; buffers are pre-shuffled so any prefix is an even subset).

### 4.5 The engine as a reusable module

`packages/particle-morph`, or `app/(marketing)/_home/particles/` until a second user appears:

```ts
const engine = createMorphEngine(canvas, {
  stages: [discover, qualify, enrich, prioritise, reachOut, track, learn],
  count: chooseCount(),            // §8
  palette: { light, dark },
  timing: { hold: 3400, morph: 1700 },
  loop: true,
});
engine.setTheme("dark");           // animates uTheme; never restarts
engine.setTextSafe(rect);
engine.pause(); engine.resume(); engine.destroy();
engine.on("stage", (i) => …);      // drives the visually hidden stage label
```

Stages are data (primitive lists), so another page can reuse the engine with its own drawings.

## 5. Choreography

* **Cycle.** Each stage holds for 3.4s, then morphs for 1.7s, so a full loop takes about 36s. The hold is long enough to read the shape, and the morph long enough to follow the dots.
* **Stagger.** Particles do not all leave at once. Each one's `delay` comes from its distance to the stage's focal point (the lens, the tick, the plane). Particles leave from the focus outward and arrive centre-first, so the new picture assembles like an exposure developing. The spread is 0–35% of the morph time.
* **Easing.** Each particle uses `easeInOutCubic` on its own time slice. Its travel bows into a slight arc (a perpendicular offset of ±4% of the distance, by seed), so flows curve instead of sliding in straight lines.
* **Midflight.** During a morph the cloud's rotation eases a further 4° and dot alpha dips 15%, then recovers. The transition breathes, and no frame is ever a blur of overlapping shapes.
* **Life inside the hold.** No stage is a still:
  * the lens drifts and the plane flies;
  * ticks draw on, and the chart's newest point pulses;
  * the loop rotates.
  These are small secondary motions computed in the shader from `uTime` and the stage.
* **Always on.** Every particle drifts gently around its target (curl-noise, amplitude 1.2px). The whole cloud breathes, with a scale of 1 ± 0.6% on a 7s sine.
* **Seam.** Learn → Discover uses the same morph as every other pair, plus the loop-to-lens mapping, so the cycle never visibly restarts.

## 6. The hero around it

* **Layer.** The canvas sits absolutely positioned behind `.hzt`, with `pointer-events: none` and `aria-hidden="true"`. It never takes a click, a scroll or focus.
* **Text-safe zone.** The headline's measured rectangle, plus 24px, goes to the shader as `uTextSafe`.
  * Particles that pass through it fade to 12% alpha, and their drift pushes outward.
  * The headline and the call-to-action buttons therefore always sit on near-empty ground.
  * Contrast stays at the page's own values: no scrim, no gradient wash.
* **Composition.**
  * Desktop: the illustration is placed in the right two-thirds of the frame, 40% of the time off-centre, so the centred headline reads first.
  * Tablet: behind and below the text.
  * Phone: below the buttons, in the hero's lower half.
* **The existing Dial** (the hero's current illustration of invented examples) — owner decision (§11.1): keep it under the hero with the particles behind both, or let the particle engine replace it.
* **Stage name.** An optional small mono caption, "02 · QUALIFY", in the hero's corner, tied to the engine's `stage` event. Without it, nothing tells a visitor what each shape is. A visually hidden live region is not used, because a changing announcement every 5s would be noise; the static hero text already says what Huntloop does.

## 7. Responsive behaviour

| Tier | Detection | Particles | Treatment |
|---|---|---|---|
| Desktop, capable GPU | ≥1024px, WebGL2, `navigator.hardwareConcurrency ≥ 8`, unmasked renderer not on the low list | 120k | Full motion, cursor interaction, DPR up to 2 |
| Desktop, ordinary | ≥1024px | 60k | DPR clamped to 1.5 |
| Tablet | 768–1023px, or coarse pointer at ≥768 | 30k | No cursor interaction; touch causes a brief ripple at the tap point |
| Phone | <768px | 12k | Illustration scaled to 92% of width, below the CTA. Simpler secondary motions (no travelling pulses). DPR 1.5. |
| Low-power / Save-Data / `deviceMemory ≤ 2` | `navigator.connection.saveData`, `deviceMemory` | 5k, or static | Static frame (§9) if the first-second frame time is over 24ms |

The engine also has an **adaptive governor**:

* It measures the frame time over a rolling 60 frames.
* If the average exceeds 20ms, it halves `uDensityCut`, down to a floor of 4k.
* It never raises the count again during a visit, so quality does not oscillate.

## 8. Performance

* **Never in the way of the page.** The canvas starts after the hero's text has painted (`requestIdleCallback` after load, with a 1.2s timeout). Shapes are built in the worker. LCP is the headline and is not affected.
* **Payload.** The engine and its shape modules come to about 18KB gzip, loaded with `import()` only on the home page.
* **Per frame.** One draw call, no allocations, and only uniforms uploaded.
* **Suspended when unseen.**
  * An IntersectionObserver stops the loop once the hero is out of view.
  * `visibilitychange` stops it in a background tab.
  * On return, the cycle resumes from where it was: time is paused, not skipped.
* **Scrolling.** The canvas is in its own layer (`contain: strict`), so there is no main-thread work during scroll. The pointer listener is passive and on `window`, so it never blocks.
* **Resize.** Debounced 150ms. It changes only `uFrame` and the canvas size; shapes are never rebuilt for a resize.
* **Context loss.** The engine listens for `webglcontextlost` and `webglcontextrestored`, and rebuilds buffers from the cached arrays.
* **CSP.** Shaders are strings in our bundle, so there is no `eval`. The worker is a same-origin file, so `worker-src 'self'` is the only addition the policy needs.

## 9. Reduced motion and fallbacks

| Case | What shows |
|---|---|
| `prefers-reduced-motion: reduce` | The engine renders one still frame per stage. Stages change every 9s with a 600ms opacity crossfade. This is the one place a crossfade is used, on purpose: travel is the motion being avoided. No drift, no cursor response. |
| No WebGL2 | The Canvas 2D renderer with 4k particles, the same choreography at 30fps. |
| No JavaScript / before load | A CSS `radial-gradient` dot field matching the Discover silhouette's density map: a tiny inline SVG mask, no image file. It is replaced by the engine without a jump. |
| Print | Hidden. |

## 10. Theme switching

* Both palettes are uniforms.
* Changing the theme animates `uTheme` from 0 to 1 over 400ms, inside the running loop. Particles keep their places and their stage. Nothing restarts and nothing is rebuilt.
* The engine follows the site's theme the way the page itself does: a `MutationObserver` on `<html data-theme>`, plus `prefers-color-scheme`.

## 11. Decisions for the owner

1. **The Dial.** Keep the current hero illustration with particles behind it, or let the particle engine replace it as the hero's picture? Recommendation: replace it. The particles say "the engine" better, and the Dial moves down to the "How it works" section.
2. **Stage caption.** Show the small "02 · QUALIFY" caption? Recommended, for meaning.
3. **Blue accent.** On (1.5% of dots) or fully monochrome?
4. **Particle ceiling on top desktops.** 120k (recommended) or up to 200k.

**Owner answers (5 Dec 2026):**
1. Replace the Dial. The particles are the hero's picture, and the Dial moves to "How it works".
2. Show the stage caption.
3. Blue accent on: about 1.5% of dots, on each picture's focus point.
4. Ceiling: 120k. There is no 200k tier on 4K screens.

## 12. Build phases (after approval)

| Phase | Ships | Done when |
|---|---|---|
| 1. Engine | WebGL2 renderer, uniforms, governor, pause and resume, context loss, theme uniform; a test page at `/dev/particles` with a debug overlay (fps, count, stage) | 120k particles at 60fps on a 2020 MacBook Air; under 4ms CPU per frame |
| 2. Shapes | Primitive library, blue-noise sampler, Hilbert pairing, worker; the seven illustrations at 1000×600 | Each stage recognisable in a still frame at 12k particles (the phone's count) |
| 3. Choreography | Stagger, arcs, midflight breath, secondary motions, loop seam | A full 36s loop with no frame where two shapes read at once |
| 4. Hero | Canvas under `.hzt`, text-safe zone, breakpoints, caption, fallbacks, reduced motion | Headline contrast unchanged (axe); LCP and CLS unchanged (Lighthouse, before and after) |
| 5. Proof | Playwright: canvas present, `aria-hidden`, paused off-screen, reduced-motion static; a performance trace on a throttled phone profile | Scrolling the home page at 4× CPU throttle shows no long tasks from the engine |

## 13. Built (5 Dec 2026)

All five phases are built.

| Part | Where |
|---|---|
| The seven pictures | `apps/web/lib/particles/shapes.ts`: primitives, R2/jittered sampling, one seeded generator per stage |
| Pairing, the seam, the shell layout | `apps/web/lib/particles/build.ts`: Hilbert-rank pairing, loop → lens ring mapping, one shuffle so any prefix is an even sample |
| Motion | `shaders.ts` (WebGL2) and its twin `motion.ts` (Canvas 2D) |
| Engine | `engine.ts`: clock (paused, not skipped), governor, static fallback, theme transition, `data-state` / `data-mode` / `data-renderer` on the canvas |
| Device and layout | `device.ts`: tiers, frame placement, text-safe rect, palette from tokens |
| Hero | Removed 6 Dec 2026 (was `_home/HeroParticles.tsx` with `.hzp*` in `home.css`; see git history) |
| Test page | `/dev/particles` (development only): fps, count, stage, renderer, build time; `?n=`, `?r=2d`, `?reduced=1`, `?stage=` |
| Tests | `lib/particles/build.test.ts` (the browser spec left with the hero) |

### Changed from the plan, and why

* **No ambient dust (owner, 5 Dec 2026).** Every dot belongs to a picture; nothing floats outside the elements. §3's dust budget is gone.
* **The folding shell (owner's reference videos, 5 Dec 2026; replaced in §14).** Between pictures the whole cloud folds into one turning, creased sphere of dots, lit from the upper left with its far side in shadow, then unfolds into the next picture. Each particle has a fixed place on the shell, laid out along a Hilbert curve over the sphere in the same rank order the pictures are paired in, so the sphere is evenly covered and neighbours stay neighbours. Still pictures carry slow bands of light, like cloth.
* **Timing.** The morph is 2.6s (was 1.7s) so the fold reads; a full loop is about 42s. Departures spread over 10% of the morph (was 35%), so the cloud reaches the shell together.
* **Built on the main thread, not in a worker.** The site's script policy is nonce + `'strict-dynamic'`, under which a same-origin worker URL is not trusted. One stage per idle slice, with a native numeric sort, builds 120k particles in about 650ms without a long task.
* **Software GPUs get the low tier.** A machine with no GPU (SwiftShader, llvmpipe) renders WebGL on the CPU; it gets 5k particles and goes static if its first second is slow.
* **The performance check times the engine's own frames.** The same scroll with the engine stopped shows 50–170ms long tasks from the page's other scroll-driven sections, so a page-wide long-task count cannot single out the engine.

## 14. Redrawn as seven particle icons (5 Dec 2026)

The owner found the first pictures childish and generic. They asked for one premium, monochrome icon per stage after a reference strip, a liquid hand-off between icons, and the picture centred on desktop. The Dial left the site in the same change.

### The icons

All seven are centred on (500, 300) in the same 1000 × 600 frame, and use the stage names of How it works (`STAGE_NAMES` in `shapes.ts`; `HeroParticles.tsx` repeats them).

| Stage | Icon | Its own motion in the hold |
|---|---|---|
| 1 · Discover | A magnifier inside a solid halo and two dashed, wider ones | The lens searches in a small loop; the dashed halos turn |
| 2 · Research | Three stacked isometric layers, the top one densest; lower layers hidden behind upper ones | The layers breathe apart and back |
| 3 · Qualify | A hexagon seal with an inner rule and a tick, inside two dashed halos | A pulse runs out from the centre; the halos turn |
| 4 · Find contacts | Three people, the one who decides in front, on a dashed orbit ellipse, with dashed arcs above | The orbit turns along its ellipse |
| 5 · Reach out | A folded paper plane over a dashed elliptical trail | The plane glides; the trail turns |
| 6 · Track | Three rising bars on a baseline and a trend line with ringed nodes | The bars arrive low and rise |
| 7 · Learn | An open book with a second page edge, a four-pointed spark above, and a halo | The spark twinkles |

* **Monochrome.** No blue: no point carries `FLAG_ACCENT`, and the test checks it. Dots take the text colour (`--hl-text`) in each theme, so they read as ink on light and as light on dark. Weight sets the opacity, which gives the depth: strokes 1, fills 0.1–0.6, halos 0.2–0.5.
* **Two kinds of motion.** `FLAG_MOVER` takes the stage's own motion. `FLAG_ORBIT` (the old dust bit) turns round the stage's orbit, `GEOM.orbit[stage]`: a centre and an ellipse ratio. On a phone the orbits hold still.
* **The seam.** Learn's halo (r 200) becomes Discover's solid halo (r 170) around the same centre, particle for particle (`TAG_RING`, `joinSeam` in `build.ts`). The two rings have nearly the same share, so more than 90% of Discover's halo comes from Learn's.
* **Even trimming.** `clipped()` oversamples a shape, keeps what passes its test, then takes an even stride through what is left. Taking the first n would fill one end of an arc and leave the other bare.

### The liquid hand-off

The folding shell is gone: a sphere between every pair of pictures read as a separate event. Now:

* **Dissolve.** Each dot leaves by its distance from the stage's focus (spread over 22% of the morph) plus its own jitter (14%), so the icon loosens from its focus outward instead of moving as one block.
* **Current.** Mid-way (weighted by `sin(πt)`), each dot rides the curl of a slowly moving potential, up to 46 frame units, plus up to 18 units of loosening by seed. A curl field swirls without bunching, so the cloud flows like a liquid and stays even.
* **Turn.** The whole cloud turns up to 0.22 rad about the centre, alternating direction from stage to stage, then settles.
* **Breath.** Dots shrink by 20% and dim by 30% at the middle of the flow, so no frame reads as two icons at once.
* **Timing.** Hold 3.4s, morph **3.38s** (2.6s × 1.3); a loop takes about 47s.

`shaders.ts` takes `SPREAD`, `JITTER`, `FLOW` and `ORBIT_SPEED` from `motion.ts`, so the two renderers cannot drift apart. The shell coordinates are still built and uploaded, but no shader reads them.

### Placement, count, reduced motion

* **Centred on desktop.** The frame box is the middle 70% of the hero's width, under the words (`heroLayout` in `device.ts`). The stage caption sits under it on the same axis, and the no-JavaScript dot field is centred to match.
* **24k dots at most.** The hero builds `min(tier.count, 24000)`; the test page still takes the full tier count. Past that the strokes merge into solid ink and stop reading as particles, and the GPU does less work.
* **Reduced motion.** Stills show each icon settled (`tau = 2`, with Track's bars risen), not its first instant.
