/**
 * The choreography (PLAN.md §5), in one place for both renderers.
 *
 * The WebGL vertex shader (shaders.ts) and the Canvas 2D fallback
 * (renderers.ts) compute the same thing; this file is the JavaScript copy
 * and the timeline both use. A change to the motion is made in both.
 */
import { FOCUS, FLAG_ACCENT, FLAG_MOVER, FLAG_ORBIT, FLAG_REVEAL, GEOM, STAGE_COUNT, TRACK_MARKS } from "./shapes";

/** Each stage holds long enough to read, then morphs long enough to follow. */
export const HOLD = 3.4;
/** The liquid hand-off between icons: 30% longer than the old fold (owner, 5 Dec 2026). */
export const MORPH = 3.38;
export const STEP = HOLD + MORPH;
/** Reduced motion: still frames, a crossfade between them. */
export const REDUCED_STEP = 9;
export const REDUCED_FADE = 0.6;
/** Departure spread across a morph, by distance from the focus, and by chance. */
export const SPREAD = 0.22;
export const JITTER = 0.14;
/** How far the current carries a dot mid-morph, in frame units. */
export const FLOW = 46;
/** Track's breath: two full breaths per hold, so the hold ends where it began. */
export const BREATH_W = (4 * Math.PI) / HOLD;
/** Research's reading line: where it starts, how far it sweeps, how fast. */
export const SCAN = { y0: 190, span: 240, speed: 70, width: 18 } as const;
/** The orbit's turn, radians a second. */
export const ORBIT_SPEED = 0.22;

export interface Moment {
  /** The stage holding, or leaving. */
  a: number;
  /** The stage arriving. */
  b: number;
  /** Seconds since stage a's hold began (keeps counting through the morph). */
  tau: number;
  /** 0 during the hold, 0 → 1 across the morph. */
  progress: number;
  /** The stage a visitor would name right now (the caption). */
  shown: number;
}

export function moment(t: number): Moment {
  const k = Math.floor(t / STEP);
  const tau = t - k * STEP;
  const a = ((k % STAGE_COUNT) + STAGE_COUNT) % STAGE_COUNT;
  const b = (a + 1) % STAGE_COUNT;
  const progress = tau < HOLD ? 0 : (tau - HOLD) / MORPH;
  return { a, b, tau, progress, shown: progress > 0.5 ? b : a };
}

/** Reduced motion: which still is showing and how far the fade to the next has gone. */
export function reducedMoment(t: number): { a: number; b: number; fade: number } {
  const k = Math.floor(t / REDUCED_STEP);
  const local = t - k * REDUCED_STEP;
  const a = ((k % STAGE_COUNT) + STAGE_COUNT) % STAGE_COUNT;
  const fade = Math.max(0, (local - (REDUCED_STEP - REDUCED_FADE)) / REDUCED_FADE);
  return { a, b: (a + 1) % STAGE_COUNT, fade };
}

export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function hash(n: number): number {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}

const has = (flags: number, f: number) => Math.floor(flags / f) % 2 === 1;

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/**
 * The stage's own small motion inside its hold (owner, 6 Dec 2026: every
 * icon moves while it holds): halos turn, the lens searches, a reading line
 * sweeps the page, the seal pulses and its tick develops, the people bob in
 * turn, the plane glides and its trail flows, the bars rise and breathe,
 * the spark twinkles. Returns x, y
 * and a brightness factor. At tau = 0 every motion is at its start, so a
 * morph lands exactly where the hold begins.
 */
export function secondary(stage: number, x: number, y: number, flags: number, tau: number, simple = false): [number, number, number] {
  let bright = 1;
  const reveal = Math.floor(flags / FLAG_REVEAL);
  if (stage === 2 && reveal > 0) {
    const t0 = 0.3 + 0.25 * (reveal - 1);
    bright *= smooth(t0, t0 + 0.6, tau);
  }
  if (has(flags, FLAG_ORBIT)) {
    if (simple) return [x, y, bright];
    // Reach out's trail does not turn: it flows, a brightness running along it.
    if (stage === 4) return [x, y, bright * (0.55 + 0.45 * Math.sin(x * 0.045 - tau * 4))];
    const [cx, cy, k] = GEOM.orbit[stage]!;
    const a = tau * ORBIT_SPEED * (stage % 2 === 0 ? 1 : -1);
    const dx = x - cx;
    const dy = (y - cy) / k;
    return [cx + Math.cos(a) * dx - Math.sin(a) * dy, cy + (Math.sin(a) * dx + Math.cos(a) * dy) * k, bright];
  }
  if (!has(flags, FLAG_MOVER)) return [x, y, bright];
  switch (stage) {
    case 0:
      return [x + 8 * Math.sin(tau * 0.6), y + 6 * Math.sin(tau * 0.95), bright];
    case 1: {
      const scan = SCAN.y0 + ((((tau * SCAN.speed) % SCAN.span) + SCAN.span) % SCAN.span);
      return [x, y, bright * (0.55 + 0.45 * Math.exp(-(((y - scan) / SCAN.width) ** 2)))];
    }
    case 2: {
      const d = Math.hypot(x - 500, y - 300);
      return [x, y, bright * (0.8 + 0.4 * Math.max(0, Math.sin(d * 0.05 - tau * 3)))];
    }
    case 3: {
      const ph = (x < 400 ? 0 : x > 600 ? 2 : 1) * 0.9;
      return [x, y - 6 * (Math.sin(tau * 1.8 - ph) + Math.sin(ph)), bright];
    }
    case 4:
      return [x + 12 * Math.sin(tau * 0.8), y - 8 * Math.sin(tau * 1.1), bright];
    case 5: {
      const g = (0.25 + 0.75 * smooth(0, 1.6, tau)) * (1 - 0.035 * (1 - Math.cos(tau * BREATH_W)));
      if (reveal > 0) {
        const cy = TRACK_MARKS[reveal - 1]!;
        return [x, y + (GEOM.base.y - (GEOM.base.y - cy) * g - cy), bright];
      }
      return [x, GEOM.base.y - (GEOM.base.y - y) * g, bright];
    }
    case 6: {
      const { x: cx, y: cy } = GEOM.spark;
      const k = 1 + 0.14 * Math.sin(tau * 2.2);
      return [cx + (x - cx) * k, cy + (y - cy) * k, bright * (0.8 + 0.2 * Math.cos(tau * 2.2))];
    }
  }
  return [x, y, bright];
}

/**
 * The current a morph rides on: the curl of a slowly moving potential, so it
 * swirls without bunching. Unit-ish magnitude.
 */
export function current(x: number, y: number, time: number): [number, number] {
  const qx = x * 0.0085;
  const qy = y * 0.0085;
  const tt = time * 0.4;
  const s1 = Math.sin(qx + tt);
  const c1 = Math.cos(qx + tt);
  const s2 = Math.sin(1.3 * qy - 0.8 * tt);
  const c2 = Math.cos(1.3 * qy - 0.8 * tt);
  const c3 = Math.cos(2.3 * qx - 1.7 * qy + 1.3 * tt);
  return [-1.3 * s1 * s2 - 0.85 * c3, -(c1 * c2 + 1.15 * c3)];
}

export interface Placed {
  x: number;
  y: number;
  size: number;
  alpha: number;
  accent: number;
}

/**
 * One particle's place in frame units, for the 2D fallback. Mirrors the
 * vertex shader: the liquid morph, the cloth light, drift and breathing.
 */
export function place(data: Float32Array, n: number, i: number, m: Moment, time: number, drift: number, out: Placed, simple = false, _shell?: Float32Array): Placed {
  const oa = m.a * n * 4 + i * 4;
  const ob = m.b * n * 4 + i * 4;
  const seed = hash(i + 0.5);
  const [ax, ay, ba] = secondary(m.a, data[oa]!, data[oa + 1]!, data[oa + 2]!, m.tau, simple);
  const [bx, by, bb] = secondary(m.b, data[ob]!, data[ob + 1]!, data[ob + 2]!, 0, simple);
  const f = FOCUS[m.a]!;
  const d = Math.min(1, Math.hypot(data[oa]! - f[0], data[oa + 1]! - f[1]) / 420);
  const jit = hash(i * 1.37 + 3.1);
  const t = easeInOutCubic(Math.min(1, Math.max(0, (m.progress - d * SPREAD - jit * JITTER) / (1 - SPREAD - JITTER))));
  let x = ax + (bx - ax) * t;
  let y = ay + (by - ay) * t;
  // The liquid hand-off (shaders.ts): carried by the current, loosened, turned.
  const fl = Math.sin(Math.PI * t);
  if (fl > 0) {
    const [cx, cy] = current(x, y, time);
    x += cx * FLOW * fl + (hash(seed * 3.1) - 0.5) * 36 * fl;
    y += cy * FLOW * fl + (hash(seed * 7.7) - 0.5) * 36 * fl;
    const a = 0.22 * fl * (m.a % 2 === 0 ? 1 : -1);
    const dx = x - 500;
    const dy = y - 300;
    x = 500 + Math.cos(a) * dx - Math.sin(a) * dy;
    y = 300 + Math.sin(a) * dx + Math.cos(a) * dy;
  }
  let shade = 1;
  const band = 0.82 + 0.18 * Math.sin(x * 0.011 + y * 0.007 + time * 0.5 + 1.5 * Math.sin(y * 0.013 + time * 0.3));
  shade *= 1 + (band - 1) * drift * (1 - fl);
  const amp = drift;
  x += amp * Math.sin(time * (0.3 + seed * 0.4) + seed * 40);
  y += amp * Math.cos(time * (0.25 + ((seed * 7) % 1) * 0.4) + seed * 90);
  const k = 1 + 0.006 * Math.sin((time * Math.PI * 2) / 7) * drift;
  out.x = 500 + (x - 500) * k;
  out.y = 300 + (y - 300) * k;
  const w = data[oa + 3]! + (data[ob + 3]! - data[oa + 3]!) * t;
  out.size = (0.55 + 1.05 * w) * (1 - 0.2 * fl);
  out.alpha = (0.14 + 0.66 * w) * shade * (ba + (bb - ba) * t) * (1 - 0.3 * fl);
  const accA = has(data[oa + 2]!, FLAG_ACCENT) ? 1 : 0;
  const accB = has(data[ob + 2]!, FLAG_ACCENT) ? 1 : 0;
  out.accent = accA + (accB - accA) * t;
  return out;
}
