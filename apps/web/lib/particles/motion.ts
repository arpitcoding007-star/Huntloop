/**
 * The choreography (PLAN.md §5), in one place for both renderers.
 *
 * The WebGL vertex shader (shaders.ts) and the Canvas 2D fallback
 * (renderer2d.ts) compute the same thing; this file is the JavaScript copy
 * and the timeline both use. A change to the motion is made in both.
 */
import { FOCUS, FLAG_ACCENT, FLAG_MOVER, FLAG_REVEAL, GEOM, STAGE_COUNT } from "./shapes";

/** Each stage holds long enough to read, then morphs long enough to follow. */
export const HOLD = 3.4;
/** Long enough to fold into the shell and out again (owner's reference, 5 Dec 2026). */
export const MORPH = 2.6;
export const STEP = HOLD + MORPH;
/** Reduced motion: still frames, a crossfade between them. */
export const REDUCED_STEP = 9;
export const REDUCED_FADE = 0.6;
/** Spread of departure times across a morph, by distance from the focus. */
export const SPREAD = 0.1;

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

function bez(t: number): [number, number] {
  const { a, c, b } = GEOM.path;
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
}
function bezAngle(t: number): number {
  const { a, c, b } = GEOM.path;
  const dx = 2 * (1 - t) * (c[0] - a[0]) + 2 * t * (b[0] - c[0]);
  const dy = 2 * (1 - t) * (c[1] - a[1]) + 2 * t * (b[1] - c[1]);
  return Math.atan2(dy, dx);
}
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/**
 * The stage's own small motion inside its hold (PLAN.md §5, "Life inside the
 * hold"): the lens drifts, the plane flies, the target breathes, the loop
 * turns. Returns x, y and a brightness factor. At tau = 0 every motion is at
 * its start, so a morph lands exactly where the hold begins.
 */
export function secondary(stage: number, x: number, y: number, flags: number, tau: number, simple = false): [number, number, number] {
  let bright = 1;
  const reveal = Math.floor(flags / FLAG_REVEAL);
  if (stage === 1 && reveal > 0) {
    const t0 = 0.25 + 0.25 * (reveal - 1);
    bright *= smooth(t0, t0 + 0.2, tau);
  }
  if (!has(flags, FLAG_MOVER)) return [x, y, bright];
  if (simple && (stage === 2 || stage === 5)) return [x, y, bright];
  switch (stage) {
    case 0:
      return [x + 40 * Math.sin(tau * 0.55), y + 22 * Math.sin(tau * 0.9), bright];
    case 2: {
      const d = Math.hypot(x - 500, y - 300);
      return [x, y, bright * (0.7 + 0.6 * Math.max(0, Math.sin(d * 0.06 + tau * 4)))];
    }
    case 3: {
      const { x: cx, y: cy } = GEOM.target;
      const k = 1 + 0.07 * Math.sin(tau * 3);
      return [cx + (x - cx) * k, cy + (y - cy) * k, bright];
    }
    case 4: {
      const t = smooth(0, HOLD, tau);
      const [mx, my] = bez(0.5);
      const [px, py] = bez(t);
      const a = bezAngle(t) - bezAngle(0.5);
      const dx = x - mx;
      const dy = y - my;
      return [px + Math.cos(a) * dx - Math.sin(a) * dy, py + Math.sin(a) * dx + Math.cos(a) * dy, bright];
    }
    case 5:
      if (y > 440) return [GEOM.strip.x0 + ((((x - GEOM.strip.x0 + tau * 70) % GEOM.strip.w) + GEOM.strip.w) % GEOM.strip.w), y, bright];
      return [x, y, bright * (0.75 + 0.25 * (1 + Math.sin(tau * 4)))];
    case 6: {
      const { x: cx, y: cy } = GEOM.loop;
      const a = tau * 0.32;
      const dx = x - cx;
      const dy = y - cy;
      return [cx + Math.cos(a) * dx - Math.sin(a) * dy, cy + Math.sin(a) * dx + Math.cos(a) * dy, bright];
    }
  }
  return [x, y, bright];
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
 * vertex shader's morph, the folding shell, the cloth light, drift and breathing.
 */
export function place(data: Float32Array, n: number, i: number, m: Moment, time: number, drift: number, out: Placed, simple = false, shell?: Float32Array): Placed {
  const oa = m.a * n * 4 + i * 4;
  const ob = m.b * n * 4 + i * 4;
  const seed = hash(i + 0.5);
  const [ax, ay, ba] = secondary(m.a, data[oa]!, data[oa + 1]!, data[oa + 2]!, m.tau, simple);
  const [bx, by, bb] = secondary(m.b, data[ob]!, data[ob + 1]!, data[ob + 2]!, 0, simple);
  const f = FOCUS[m.a]!;
  const d = Math.min(1, Math.hypot(data[oa]! - f[0], data[oa + 1]! - f[1]) / 650);
  const t = easeInOutCubic(Math.min(1, Math.max(0, (m.progress - d * SPREAD) / (1 - SPREAD))));
  let x = ax + (bx - ax) * t;
  let y = ay + (by - ay) * t;
  // The folding shell (shaders.ts, shell()).
  const sh = smooth(0, 0.35, t) * (1 - smooth(0.65, 1, t));
  let shade = 1;
  if (sh > 0 && shell) {
    const lon = (shell[i * 4]! - 0.5) * Math.PI * 2;
    const lat = Math.asin(Math.min(1, Math.max(-1, shell[i * 4 + 1]! * 2 - 1)));
    let sx = Math.cos(lat) * Math.sin(lon);
    let sy = Math.sin(lat);
    let sz = Math.cos(lat) * Math.cos(lon);
    const f = 1 + 0.08 * Math.sin(3 * lon + 2 * lat + time * 0.9) + 0.05 * Math.sin(5 * lat - 2 * lon - time * 0.7);
    sx *= f; sy *= f; sz *= f;
    const a1 = time * 0.35;
    [sx, sz] = [Math.cos(a1) * sx - Math.sin(a1) * sz, Math.sin(a1) * sx + Math.cos(a1) * sz];
    [sy, sz] = [Math.cos(0.35) * sy - Math.sin(0.35) * sz, Math.sin(0.35) * sy + Math.cos(0.35) * sz];
    x += (500 + sx * 250 - x) * sh;
    y += (300 + sy * 250 - y) * sh;
    const l = Math.hypot(sx, sy, sz) || 1;
    const nd = ((sx / l) * -0.5 + (sy / l) * -0.6 + (sz / l) * 0.65) / Math.hypot(0.5, 0.6, 0.65);
    const lit = (0.18 + 0.82 * Math.min(1, Math.max(0, nd * 0.5 + 0.5))) * (0.35 + 0.65 * smooth(-0.6, 0.4, sz / l));
    shade = 1 + (lit * 1.25 - 1) * sh;
  }
  const band = 0.82 + 0.18 * Math.sin(x * 0.011 + y * 0.007 + time * 0.5 + 1.5 * Math.sin(y * 0.013 + time * 0.3));
  shade *= 1 + (band - 1) * drift * (1 - sh);
  const amp = drift;
  x += amp * Math.sin(time * (0.3 + seed * 0.4) + seed * 40);
  y += amp * Math.cos(time * (0.25 + ((seed * 7) % 1) * 0.4) + seed * 90);
  const mid = Math.sin(Math.PI * m.progress);
  const k = 1 + 0.006 * Math.sin((time * Math.PI * 2) / 7) * drift;
  out.x = 500 + (x - 500) * k;
  out.y = 300 + (y - 300) * k;
  const w0 = data[oa + 3]! + (data[ob + 3]! - data[oa + 3]!) * t;
  const w = w0 + (0.55 - w0) * sh;
  out.size = 0.6 + 1.2 * (w0 + (0.4 - w0) * sh);
  out.alpha = (0.18 + 0.55 * w) * shade * (ba + (bb - ba) * t) * (1 - 0.1 * mid);
  const accA = has(data[oa + 2]!, FLAG_ACCENT) ? 1 : 0;
  const accB = has(data[ob + 2]!, FLAG_ACCENT) ? 1 : 0;
  out.accent = accA + (accB - accA) * t;
  return out;
}
