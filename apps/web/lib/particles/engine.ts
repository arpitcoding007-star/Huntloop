/**
 * The hero particle engine (design/hero-particles/PLAN.md). A reusable module:
 * give it a canvas and a cloud, tell it where the frame sits and where the
 * text is, and it runs the loop.
 *
 *   const engine = createParticleEngine(canvas, { count, mode: "full" });
 *   engine.load(await buildCloudIdle(count));
 *   engine.setLayout(layout);
 *   engine.on("stage", (i) => …);
 *   engine.start();
 *
 * It owns the clock (paused time, not skipped time), the adaptive governor,
 * the static fallback for a device that cannot keep up, and the theme
 * transition. The page owns the observers that say when to pause.
 *
 * The canvas carries its state for tests and debugging:
 * `data-state` (loading, running, paused, static), `data-renderer` and
 * `data-mode`.
 */
import { assemble, buildStage, type Cloud } from "./build";
import { moment, reducedMoment, REDUCED_STEP, STEP, type Moment } from "./motion";
import { createCanvasRenderer, createWebGLRenderer, type FrameState, type Layout, type Palette, type Renderer } from "./renderers";
import { STAGE_COUNT, STAGE_NAMES } from "./shapes";

export { STAGE_NAMES };
export type { Layout, Palette };

export interface EngineOptions {
  /** "full": the choreography. "reduced": still frames and a crossfade (prefers-reduced-motion). */
  mode: "full" | "reduced";
  /** "auto" tries WebGL2, then Canvas 2D. */
  renderer?: "auto" | "webgl" | "2d";
  /** The governor never draws fewer than this. */
  floor?: number;
  /** Go static if the first second runs slower than 24ms a frame (low-power devices). */
  staticIfSlow?: boolean;
  /** Phones: no travelling pulses or packets. */
  simple?: boolean;
  /** The Canvas 2D fallback's particle cap. */
  cap2d?: number;
}

export interface EngineStats {
  fps: number;
  frameMs: number;
  drawn: number;
  total: number;
  stage: number;
  renderer: "webgl" | "2d" | "none";
  state: EngineState;
  /** The governor has cut the count at least once. */
  governed: boolean;
  /** Main-thread time the engine spent in its worst recent frame, ms. */
  cpuMax: number;
}

type EngineState = "loading" | "running" | "paused" | "static";

export interface ParticleEngine {
  readonly renderer: "webgl" | "2d";
  load(cloud: Cloud): void;
  setLayout(layout: Layout): void;
  /** Animate to a new palette over 400ms; particles keep their places. */
  setPalette(p: Palette, animate?: boolean): void;
  pointer(x: number, y: number, strength: number): void;
  ripple(x: number, y: number): void;
  start(): void;
  pause(): void;
  resume(): void;
  /** Jump the clock to the start of a stage (the test page). */
  jump(stage: number): void;
  on(event: "stage", fn: (stage: number) => void): () => void;
  stats(): EngineStats;
  destroy(): void;
}

const THEME_MS = 400;
const GOVERNOR_WINDOW = 60;
const GOVERNOR_MS = 20;
const SLOW_MS = 24;
const REDUCED_FPS_GAP = 1 / 15; // a still picture needs few frames

export function createParticleEngine(canvas: HTMLCanvasElement, opts: EngineOptions): ParticleEngine | null {
  const want = opts.renderer ?? "auto";
  let renderer: Renderer | null = null;
  if (want !== "2d") renderer = createWebGLRenderer(canvas);
  if (!renderer && want !== "webgl") renderer = createCanvasRenderer(canvas);
  if (!renderer) return null;
  const r = renderer;
  const is2d = r.kind === "2d";
  const floor = opts.floor ?? 4000;

  let cloud: Cloud | null = null;
  let layout: Layout | null = null;
  let drawn = 0;
  let state: EngineState = "loading";
  let raf = 0;
  let last = 0;
  let clock = 0; // seconds of animation time; stops while paused
  let shown = -1;
  const listeners = new Set<(s: number) => void>();

  let from: Palette = { base: [0.6, 0.6, 0.6], accent: [0.25, 0.39, 0.74] };
  let to: Palette = from;
  let themeT = 1;
  let themeStart = 0;

  let pointerX = -1e4;
  let pointerY = -1e4;
  let pointerS = 0;
  let pointerTarget = 0;
  let rippleX = 0;
  let rippleY = 0;
  let rippleAt = -1;

  const frames: number[] = [];
  const cpu: number[] = [];
  let ticks = 0;
  let fps = 0;
  let frameMs = 0;
  let warm = 0;
  let firstSecond: number[] | null = opts.staticIfSlow ? [] : null;
  let governed = false;
  let last2d = 0;

  const setState = (s: EngineState) => {
    state = s;
    canvas.dataset.state = s;
  };
  canvas.dataset.renderer = r.kind;
  canvas.dataset.mode = opts.mode;
  setState("loading");

  const emit = (s: number) => {
    if (s === shown) return;
    shown = s;
    canvas.dataset.stage = String(s);
    listeners.forEach((fn) => fn(s));
  };

  const frameState = (m: Moment, alpha: number, count: number): FrameState => ({
    m,
    time: clock,
    count,
    drift: opts.mode === "full" ? 1 : 0,
    alpha,
    simple: opts.simple ?? false,
    pointer: [pointerX, pointerY, opts.mode === "full" ? pointerS : 0],
    ripple: [rippleX, rippleY, Math.max(0, clock - rippleAt), rippleAt >= 0 && clock - rippleAt < 0.9 && opts.mode === "full" ? 1 - (clock - rippleAt) / 0.9 : 0],
  });

  const render = (now: number) => {
    if (!cloud || !layout) return;
    if (themeT < 1) themeT = Math.min(1, (now - themeStart) / THEME_MS);
    if (opts.mode === "reduced") {
      const rm = reducedMoment(clock);
      // A still shows each icon settled (Track's bars risen), not its first instant.
      const still = (s: number): Moment => ({ a: s, b: s, tau: 2, progress: 0, shown: s });
      r.draw(frameState(still(rm.a), 1 - rm.fade, drawn), from, to, themeT);
      if (rm.fade > 0) r.draw(frameState(still(rm.b), rm.fade, drawn), from, to, themeT, false);
      emit(rm.fade > 0.5 ? rm.b : rm.a);
    } else {
      const m = moment(clock);
      r.draw(frameState(m, 1, drawn), from, to, themeT);
      emit(m.shown);
    }
  };

  const governor = (dt: number) => {
    frames.push(dt);
    if (frames.length > GOVERNOR_WINDOW) frames.shift();
    const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
    frameMs = avg;
    fps = avg > 0 ? 1000 / avg : 0;
    if (firstSecond) {
      firstSecond.push(dt);
      if (firstSecond.reduce((a, b) => a + b, 0) > 1000) {
        const slow = firstSecond.reduce((a, b) => a + b, 0) / firstSecond.length > SLOW_MS;
        firstSecond = null;
        if (slow) {
          // A device that cannot keep up gets one still picture, not a stutter.
          cancelAnimationFrame(raf);
          setState("static");
          return true;
        }
      }
    }
    // Halve the count while frames run long; never raise it again in this visit.
    if (++warm > GOVERNOR_WINDOW && frames.length === GOVERNOR_WINDOW && avg > GOVERNOR_MS && drawn > floor) {
      drawn = Math.max(floor, Math.floor(drawn / 2));
      frames.length = 0;
      warm = 0;
      governed = true;
    }
    return false;
  };

  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const t0 = performance.now();
    step(now);
    // The first frames after a start pay for shader and texture warm-up once;
    // the steady state is what the budget is about.
    if (++ticks > 3) {
      cpu.push(performance.now() - t0);
      if (cpu.length > GOVERNOR_WINDOW) cpu.shift();
    }
  };

  const step = (now: number) => {
    const dt = last ? now - last : 16.7;
    last = now;
    // Paused time is not skipped: a long gap (a background tab the browser
    // throttled) counts as one frame.
    const advance = Math.min(dt, 100) / 1000;
    if (opts.mode === "reduced" || is2d) {
      // A still picture or the CPU renderer draws less often.
      const gap = opts.mode === "reduced" ? REDUCED_FPS_GAP : 1 / 30;
      clock += advance;
      if (now - last2d < gap * 1000 - 2) return;
      last2d = now;
    } else {
      clock += advance;
    }
    if (pointerS !== pointerTarget) pointerS += (pointerTarget - pointerS) * 0.12;
    if (opts.mode === "full" && !is2d && governor(dt)) {
      render(now);
      return;
    }
    render(now);
  };

  const engine: ParticleEngine = {
    renderer: r.kind,
    load(c) {
      cloud = c;
      r.load(c);
      drawn = is2d ? Math.min(c.n, opts.cap2d ?? 4000) : c.n;
    },
    setLayout(l) {
      layout = l;
      r.resize(l);
      if (state === "paused" || state === "static") render(performance.now());
    },
    setPalette(p, animate = true) {
      if (!animate || state === "loading") {
        from = p;
        to = p;
        themeT = 1;
        if (state === "paused" || state === "static") render(performance.now());
        return;
      }
      // From wherever the last transition got to.
      const t = themeT;
      const mixc = (a: readonly number[], b: readonly number[]) => a.map((v, i) => v + (b[i]! - v) * t) as unknown as Palette["base"];
      from = { base: mixc(from.base, to.base), accent: mixc(from.accent, to.accent) };
      to = p;
      themeT = 0;
      themeStart = performance.now();
      if (state === "paused" || state === "static") {
        themeT = 1;
        from = p;
        render(performance.now());
      }
    },
    pointer(x, y, strength) {
      pointerX = x;
      pointerY = y;
      pointerTarget = strength;
    },
    ripple(x, y) {
      rippleX = x;
      rippleY = y;
      rippleAt = clock;
    },
    start() {
      if (!cloud || !layout) return;
      if (state === "running" || state === "static") return;
      setState("running");
      last = 0;
      raf = requestAnimationFrame(tick);
    },
    pause() {
      if (state !== "running") return;
      cancelAnimationFrame(raf);
      // The slow-device check measures one unbroken second; a pause starts it over.
      if (firstSecond) firstSecond = [];
      setState("paused");
    },
    resume() {
      if (state !== "paused") return;
      setState("running");
      last = 0;
      frames.length = 0;
      warm = 0;
      raf = requestAnimationFrame(tick);
    },
    jump(stage) {
      const s = ((stage % STAGE_COUNT) + STAGE_COUNT) % STAGE_COUNT;
      clock = opts.mode === "reduced" ? s * REDUCED_STEP : s * STEP;
      if (state !== "running") render(performance.now());
    },
    on(_e, fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    stats() {
      return { fps, frameMs, drawn, total: cloud?.n ?? 0, stage: shown, renderer: r.kind, state, governed, cpuMax: cpu.length ? Math.max(...cpu) : 0 };
    },
    destroy() {
      cancelAnimationFrame(raf);
      listeners.clear();
      r.destroy();
    },
  };
  return engine;
}

/**
 * Build the cloud one stage per idle slice, so the page stays responsive
 * while the shapes are made (PLAN.md §8). The last slice pairs the seam and
 * shuffles.
 *
 * Built on the main thread rather than in a worker: the site's script policy
 * is nonce + 'strict-dynamic', under which a same-origin worker URL is not
 * trusted, and a stage is a short task once the sort is a native numeric one.
 */
export function buildCloudIdle(n: number, signal?: AbortSignal): Promise<Cloud> {
  const idle: (cb: () => void) => void =
    typeof window !== "undefined" && "requestIdleCallback" in window
      ? (cb) => window.requestIdleCallback(cb, { timeout: 400 })
      : (cb) => setTimeout(cb, 16);
  return new Promise((resolve, reject) => {
    const stages: ReturnType<typeof buildStage>[] = [];
    const next = () => {
      if (signal?.aborted) return reject(new DOMException("aborted", "AbortError"));
      if (stages.length < STAGE_COUNT) {
        stages.push(buildStage(stages.length, n));
        idle(next);
      } else {
        resolve(assemble(stages, n));
      }
    };
    idle(next);
  });
}
