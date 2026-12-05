/**
 * The seven pictures of the hero particle engine (design/hero-particles/PLAN.md §3).
 *
 * Owner, 6 Dec 2026: flat, front-on icons. No perspective (no isometric
 * layers, no ground ellipses) and no line crossing another: every element
 * keeps a gap to its neighbours. Each one moves while it holds.
 *
 * Owner, 5 Dec 2026: one monochrome icon per stage, drawn in fine dots and
 * centred, after the reference strip (a lens in its halos, stacked layers, a
 * hexagon with a tick, three people on an orbit, a paper plane and its trail,
 * rising bars with a trend line, an open book with a spark). The stages are
 * the seven of How it works, in its order.
 *
 * Every stage is drawn in one 1000 × 600 frame out of a few primitives
 * (rings, arcs, polylines, fills) and sampled into exactly N points. Nothing
 * here is an image: a picture is a list of shapes, each with a share of the
 * stage's points.
 *
 * Sampling is deterministic. One seeded generator per stage, outlines by
 * length with a jittered stride, fills on an R2 low-discrepancy sequence, so
 * the dots are evenly spaced and identical on every load.
 */

export const FRAME_W = 1000;
export const FRAME_H = 600;
export const STAGE_COUNT = 7;

/* Per-point flags, packed into one float (z of the stage texture). */
export const FLAG_ACCENT = 1; // drawn in the accent colour (none now: the icons are monochrome)
export const FLAG_MOVER = 2; // takes the stage's own small motion
export const FLAG_ORBIT = 4; // turns round the stage's orbit (its halo or trail)
/** Reveal order: 8 × k, k = 1..3. */
export const FLAG_REVEAL = 8;

/** CPU-only tag: the ring that bridges Learn → Discover. */
export const TAG_RING = 1;

export const STAGE_NAMES = ["Discover", "Research", "Qualify", "Find contacts", "Reach out", "Track", "Learn"] as const;

/** Where each stage's attention sits: a morph dissolves outward from here. */
export const FOCUS: readonly (readonly [number, number])[] = [
  [480, 280], // the lens
  [500, 230], // the page
  [500, 300], // the tick
  [500, 230], // the centre person
  [560, 270], // the plane
  [560, 300], // the newest bar
  [500, 175], // the spark
];

/** Stage geometry the shader's motions need, kept in one place. */
export const GEOM = {
  /** Discover's outer halo: Learn's halo lands on it. */
  lens: { x: 500, y: 300, r: 170 },
  /** Learn's halo: wide enough to clear the book's corners. */
  loop: { x: 500, y: 300, r: 220 },
  /** Each stage's orbit: centre and the ellipse's height over its width. */
  orbit: [
    [500, 300, 1],
    [500, 300, 1],
    [500, 300, 1],
    [500, 382, 0.18],
    [440, 420, 0.3],
    [500, 300, 1],
    [500, 300, 1],
  ] as readonly (readonly [number, number, number])[],
  /** Research's stack and Track's baseline. */
  stack: { y: 300 },
  base: { y: 432 },
  spark: { x: 500, y: 172 },
} as const;

export interface StagePoints {
  /** x, y, flags, weight per point. */
  data: Float32Array;
  tags: Uint8Array;
}

/* ── Seeded randomness ─────────────────────────────────────────────────── */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const R2A = 0.7548776662466927;
const R2B = 0.5698402909980532;

/* ── The point sink ────────────────────────────────────────────────────── */

class Sink {
  readonly data: Float32Array;
  readonly tags: Uint8Array;
  n = 0;
  flags = 0;
  weight = 1;
  tag = 0;
  constructor(readonly cap: number) {
    this.data = new Float32Array(cap * 4);
    this.tags = new Uint8Array(cap);
  }
  push(x: number, y: number) {
    if (this.n >= this.cap) return;
    const o = this.n * 4;
    this.data[o] = x;
    this.data[o + 1] = y;
    this.data[o + 2] = this.flags;
    this.data[o + 3] = this.weight;
    this.tags[this.n] = this.tag;
    this.n++;
  }
}

type Pt = readonly [number, number];
type Draw = (n: number, out: Sink, rnd: () => number) => void;

/* ── Primitives ────────────────────────────────────────────────────────── */

/** Dots along a polyline, by length, spread across `thick`. */
function polyline(pts: readonly Pt[], thick = 3, closed = false): Draw {
  const p = closed ? [...pts, pts[0]!] : pts;
  const lens: number[] = [];
  let total = 0;
  for (let i = 1; i < p.length; i++) {
    const d = Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]);
    lens.push(d);
    total += d;
  }
  return (n, out, rnd) => {
    let seg = 0;
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const u = ((i + rnd()) / n) * total;
      while (seg < lens.length - 1 && acc + lens[seg]! < u) acc += lens[seg++]!;
      const a = p[seg]!;
      const b = p[seg + 1]!;
      const t = lens[seg]! > 0 ? (u - acc) / lens[seg]! : 0;
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const l = Math.hypot(dx, dy) || 1;
      const off = (rnd() - 0.5) * thick;
      out.push(a[0] + dx * t - (dy / l) * off, a[1] + dy * t + (dx / l) * off);
    }
  };
}

function arcPts(cx: number, cy: number, r: number, a0: number, a1: number, ry = r): Pt[] {
  const steps = Math.max(8, Math.ceil((Math.abs(a1 - a0) * Math.max(r, ry)) / 6));
  const pts: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * ry]);
  }
  return pts;
}

const ring = (cx: number, cy: number, r: number, thick = 3, ry = r) => polyline(arcPts(cx, cy, r, 0, Math.PI * 2, ry), thick);
const arc = (cx: number, cy: number, r: number, a0: number, a1: number, thick = 3) => polyline(arcPts(cx, cy, r, a0, a1), thick);
const line = (a: Pt, b: Pt, thick = 2) => polyline([a, b], thick);
const rectLine = (x: number, y: number, w: number, h: number, thick = 3) =>
  polyline([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], thick, true);

function quad(a: Pt, c: Pt, b: Pt, steps = 48): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    pts.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
  }
  return pts;
}

/** Area fill on the R2 sequence inside a test shape. */
function fill(x: number, y: number, w: number, h: number, inside: (px: number, py: number) => boolean = () => true): Draw {
  return (n, out, rnd) => {
    const o1 = rnd();
    const o2 = rnd();
    let k = 0;
    for (let i = 0; i < n && k < n * 40; k++) {
      const px = x + ((o1 + k * R2A) % 1) * w;
      const py = y + ((o2 + k * R2B) % 1) * h;
      if (!inside(px, py)) continue;
      out.push(px, py);
      i++;
    }
  };
}
const rectFill = (x: number, y: number, w: number, h: number) => fill(x, y, w, h);
const disc = (cx: number, cy: number, r: number) => fill(cx - r, cy - r, r * 2, r * 2, (px, py) => (px - cx) ** 2 + (py - cy) ** 2 <= r * r);

function polygonFill(poly: readonly Pt[]): Draw {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of poly) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  const inside = (px: number, py: number) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i]!;
      const [xj, yj] = poly[j]!;
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  return fill(x0, y0, x1 - x0, y1 - y0, inside);
}

/* ── Stage authoring ───────────────────────────────────────────────────── */

interface Item {
  share: number;
  draw: Draw;
  flags?: number;
  weight?: number;
  tag?: number;
}

/**
 * Every dot belongs to a shape (owner, 5 Dec 2026: "no dots outside the
 * elements"). The ambient dust is gone; `_dustShare` is kept in the signature
 * only so the stage definitions read as before. A point a fill could not
 * place (a fill's rejection limit) is re-used from a shape, never scattered.
 */
function compose(items: Item[], n: number, _dustShare: number, seed: number): StagePoints {
  const rnd = mulberry32(seed);
  const out = new Sink(n);
  const shapeN = n;
  const total = items.reduce((s, it) => s + it.share, 0);
  let used = 0;
  items.forEach((it, i) => {
    const k = i === items.length - 1 ? shapeN - used : Math.round((shapeN * it.share) / total);
    used += k;
    out.flags = it.flags ?? 0;
    out.weight = it.weight ?? 1;
    out.tag = it.tag ?? 0;
    it.draw(Math.max(0, k), out, rnd);
  });
  // Short by a few? Copy shape points, nudged by under a unit: still on the shape.
  const placed = out.n;
  while (out.n < n && placed > 0) {
    const j = Math.floor(rnd() * placed);
    const o = out.n * 4;
    out.data.set(out.data.subarray(j * 4, j * 4 + 4), o);
    out.data[o] = out.data[o]! + (rnd() - 0.5) * 0.8;
    out.data[o + 1] = out.data[o + 1]! + (rnd() - 0.5) * 0.8;
    out.tags[out.n] = out.tags[j]!;
    out.n++;
  }
  return { data: out.data, tags: out.tags };
}

/* ── Icon helpers ──────────────────────────────────────────────────────── */

/** Keep only the dots of `draw` for which `keep` holds, still exactly n of them. */
function clipped(draw: Draw, keep: (x: number, y: number) => boolean): Draw {
  return (n, out, rnd) => {
    if (n <= 0) return;
    // Oversample, keep what passes, then take an even stride through it:
    // primitives emit their dots in order along the shape, so taking the
    // first n would fill one end and leave the other bare.
    const tmp = new Sink(n * 4);
    draw(n * 4, tmp, rnd);
    const kept: number[] = [];
    for (let i = 0; i < tmp.n; i++) if (keep(tmp.data[i * 4]!, tmp.data[i * 4 + 1]!)) kept.push(i);
    const m = Math.min(n, kept.length);
    for (let j = 0; j < m; j++) {
      const i = kept[Math.floor((j * kept.length) / m)]!;
      out.push(tmp.data[i * 4]!, tmp.data[i * 4 + 1]!);
    }
  };
}

/** A ring broken into `dashes` runs, each `duty` of its slot. */
function dashedRing(cx: number, cy: number, r: number, dashes: number, duty: number, thick = 3, ry = r, a0 = 0): Draw {
  const parts = Array.from({ length: dashes }, (_, i) => {
    const a = a0 + (i * Math.PI * 2) / dashes;
    return polyline(arcPts(cx, cy, r, a, a + (duty * Math.PI * 2) / dashes, ry), thick);
  });
  return (n, out, rnd) => {
    let used = 0;
    parts.forEach((p, i) => {
      const k = i === parts.length - 1 ? n - used : Math.round(n / parts.length);
      used += k;
      p(k, out, rnd);
    });
  };
}

/** A path broken into `dashes` runs along its length, each `duty` of its slot. */
function dashedPath(pts: readonly Pt[], dashes: number, duty: number, thick = 3): Draw {
  const lens: number[] = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  const total = lens[lens.length - 1]!;
  const at = (u: number): Pt => {
    let i = 1;
    while (i < lens.length - 1 && lens[i]! < u) i++;
    const t = (u - lens[i - 1]!) / (lens[i]! - lens[i - 1]! || 1);
    const a = pts[i - 1]!, b = pts[i]!;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  const slot = total / dashes;
  const parts = Array.from({ length: dashes }, (_, i) => {
    const run: Pt[] = [];
    for (let k = 0; k <= 6; k++) run.push(at(i * slot + (k / 6) * slot * duty));
    return polyline(run, thick);
  });
  return (n, out, rnd) => {
    let used = 0;
    parts.forEach((p, i) => {
      const k = i === parts.length - 1 ? n - used : Math.round(n / parts.length);
      used += k;
      p(k, out, rnd);
    });
  };
}

/** Inside a convex or concave polygon. */
function inPoly(poly: readonly Pt[], px: number, py: number) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function hexPts(cx: number, cy: number, r: number): Pt[] {
  return Array.from({ length: 6 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as Pt;
  });
}

/** A four-pointed spark. */
function starPts(cx: number, cy: number, r: number, waist = 0.22): Pt[] {
  return Array.from({ length: 8 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 4;
    const d = i % 2 === 0 ? r : r * waist;
    return [cx + Math.cos(a) * d, cy + Math.sin(a) * d] as Pt;
  });
}

/* 1 · Discover — a lens in widening halos: every source, searched. */
function discover(n: number): StagePoints {
  const lx = 480, ly = 280, lr = 76;
  const hx = lx + Math.cos(Math.PI / 4) * (lr + 6);
  const hy = ly + Math.sin(Math.PI / 4) * (lr + 6);
  const { x: cx, y: cy, r: R } = GEOM.lens;
  return compose(
    [
      { share: 0.2, draw: ring(lx, ly, lr, 9), flags: FLAG_MOVER, weight: 1 },
      { share: 0.12, draw: disc(lx, ly, lr - 12), flags: FLAG_MOVER, weight: 0.16 },
      { share: 0.08, draw: line([hx, hy], [hx + 54, hy + 54], 15), flags: FLAG_MOVER, weight: 1 },
      { share: 0.13, draw: ring(cx, cy, R, 3), weight: 0.5, tag: TAG_RING },
      // No texture round the lens: a hole in it that stayed put while the
      // lens moved read as a drop shadow.
      { share: 0.2, draw: dashedRing(cx, cy, 212, 44, 0.45, 3), flags: FLAG_ORBIT, weight: 0.34 },
      { share: 0.16, draw: dashedRing(cx, cy, 250, 30, 0.25, 2.5), flags: FLAG_ORBIT, weight: 0.22 },
    ],
    n,
    0,
    1,
  );
}

/* 2 · Research — one page, read line by line (a highlight sweeps down
   the lines while it holds). The corner is cut, not folded, so no line
   crosses the page. */
function research(n: number): StagePoints {
  const page: Pt[] = [[400, 166], [556, 166], [600, 210], [600, 434], [400, 434]];
  const rows: [number, number, number][] = [
    [206, 520, 10],
    [252, 568, 6],
    [284, 556, 6],
    [316, 568, 6],
    [348, 544, 6],
    [380, 568, 6],
    [412, 512, 6],
  ];
  const items: Item[] = [
    { share: 0.2, draw: polyline(page, 6, true), weight: 1 },
    { share: 0.14, draw: polygonFill([[412, 178], [550, 178], [588, 216], [588, 422], [412, 422]]), weight: 0.07 },
  ];
  rows.forEach(([y, x1, t], i) => items.push({ share: i === 0 ? 0.09 : 0.06, draw: line([432, y], [x1, y], t), flags: FLAG_MOVER, weight: i === 0 ? 1 : 0.8 }));
  items.push({ share: 0.14, draw: dashedRing(500, 300, 218, 48, 0.42, 3), flags: FLAG_ORBIT, weight: 0.32 });
  items.push({ share: 0.08, draw: dashedRing(500, 300, 256, 32, 0.24, 2), flags: FLAG_ORBIT, weight: 0.2 });
  return compose(items, n, 0, 2);
}

/* 3 · Qualify — a hexagon seal, and the tick that earns it. */
function qualify(n: number): StagePoints {
  const c = 300;
  const tick: Pt[] = [[436, 302], [482, 348], [568, 254]];
  return compose(
    [
      { share: 0.26, draw: polyline(hexPts(500, c, 150), 8, true), flags: FLAG_MOVER, weight: 1 },
      { share: 0.09, draw: polyline(hexPts(500, c, 126), 2.5, true), flags: FLAG_MOVER, weight: 0.4 },
      { share: 0.17, draw: polygonFill(hexPts(500, c, 120)), weight: 0.13 },
      { share: 0.14, draw: polyline(tick, 15), flags: FLAG_MOVER, weight: 1 },
      { share: 0.12, draw: dashedRing(500, c, 205, 54, 0.4, 3), flags: FLAG_ORBIT, weight: 0.32 },
      { share: 0.08, draw: dashedRing(500, c, 245, 36, 0.22, 2), flags: FLAG_ORBIT, weight: 0.2 },
    ],
    n,
    0,
    3,
  );
}

/* 4 · Find contacts — three people side by side, the one who decides in
   the middle and ringed. Nobody overlaps anybody: 16px between shoulders.
   They bob in turn while it holds. */
function person(x: number, headY: number, hr: number, sr: number, baseY: number, w: number): Item[] {
  const shoulders = (px: number, py: number) => py <= baseY && Math.hypot(px - x, py - baseY) <= sr - 10;
  return [
    { share: 0.06 * w, draw: ring(x, headY, hr, 7), flags: FLAG_MOVER, weight: w },
    { share: 0.05 * w, draw: disc(x, headY, hr - 9), flags: FLAG_MOVER, weight: w * 0.45 },
    { share: 0.08 * w, draw: arc(x, baseY, sr, Math.PI, Math.PI * 2, 7), flags: FLAG_MOVER, weight: w },
    { share: 0.08 * w, draw: fill(x - sr, baseY - sr, sr * 2, sr, shoulders), flags: FLAG_MOVER, weight: w * 0.4 },
  ];
}
function contacts(n: number): StagePoints {
  return compose(
    [
      ...person(500, 214, 44, 100, 398, 1),
      ...person(318, 262, 30, 66, 398, 0.62),
      ...person(682, 262, 30, 66, 398, 0.62),
      { share: 0.07, draw: dashedRing(500, 214, 64, 22, 0.5, 3), flags: FLAG_MOVER, weight: 0.5 },
      { share: 0.06, draw: line([236, 418], [764, 418], 3), weight: 0.32 },
      { share: 0.1, draw: clipped(dashedRing(500, 300, 250, 44, 0.4, 3), (_, y) => y < 230), flags: FLAG_ORBIT, weight: 0.28 },
    ],
    n,
    0,
    4,
  );
}

/* 5 · Reach out — a flat paper plane in two wings, a gap along the fold,
   and the dashed trail it left curving behind it. The trail flows while
   it holds; it never reaches the plane. */
function reachOut(n: number): StagePoints {
  const N: Pt = [690, 188];
  const A: Pt = [330, 300];
  const F: Pt = [486, 318];
  const N2: Pt = [700, 204];
  const F2: Pt = [506, 334];
  const B: Pt = [562, 420];
  const trail = quad([150, 478], [228, 362], [304, 352], 40);
  const trail2 = quad([196, 512], [266, 420], [330, 404], 40);
  return compose(
    [
      { share: 0.22, draw: polygonFill([N, A, F]), flags: FLAG_MOVER, weight: 0.5 },
      { share: 0.13, draw: polyline([N, A, F], 5, true), flags: FLAG_MOVER, weight: 1 },
      { share: 0.13, draw: polygonFill([N2, F2, B]), flags: FLAG_MOVER, weight: 0.3 },
      { share: 0.1, draw: polyline([N2, F2, B], 5, true), flags: FLAG_MOVER, weight: 0.85 },
      { share: 0.12, draw: dashedPath(trail, 11, 0.5, 5), flags: FLAG_ORBIT, weight: 0.6 },
      { share: 0.07, draw: dashedPath(trail2, 9, 0.35, 3), flags: FLAG_ORBIT, weight: 0.3 },
    ],
    n,
    0,
    5,
  );
}

/* 6 · Track — three bars rising, and the trend line riding above them:
   each point sits 40 above its bar, so the line never cuts a bar. The bars
   rise as it arrives and then breathe, the line with them. */
function track(n: number): StagePoints {
  const y0 = GEOM.base.y;
  const bars: [number, number][] = [[388, 92], [480, 150], [572, 214]];
  const items: Item[] = [{ share: 0.05, draw: line([320, y0 + 10], [680, y0 + 10], 2.5), weight: 0.32 }];
  bars.forEach(([x, h], i) => {
    items.push({ share: 0.1 + i * 0.03, draw: rectFill(x - 27, y0 - h, 54, h), flags: FLAG_MOVER, weight: 0.42 + i * 0.12 });
    items.push({ share: 0.04 + i * 0.01, draw: rectLine(x - 27, y0 - h, 54, h, 3), flags: FLAG_MOVER, weight: 0.7 + i * 0.1 });
  });
  const pts: Pt[] = bars.map(([x, h]) => [x, y0 - h - 44] as Pt);
  const segs: Pt[][] = [];
  for (let i = 1; i < pts.length; i++) {
    // Each segment stops short of the rings at its ends.
    const [a, b] = [pts[i - 1]!, pts[i]!];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d;
    segs.push([[a[0] + ux * 22, a[1] + uy * 22], [b[0] - ux * 22, b[1] - uy * 22]]);
  }
  segs.forEach((sg) => items.push({ share: 0.05, draw: polyline(sg, 4), flags: FLAG_MOVER, weight: 0.85 }));
  // A marker rides its bar as a solid circle: its reveal bits name it (1..3)
  // so the rise moves it rather than squashing it (motion.ts, TRACK_MARKS).
  pts.forEach(([x, y], i) => {
    const flags = FLAG_MOVER + FLAG_REVEAL * (i + 1);
    items.push({ share: 0.035, draw: ring(x, y, 14, 5), flags, weight: 1 });
    items.push({ share: 0.012, draw: disc(x, y, 5), flags, weight: i === pts.length - 1 ? 1 : 0.8 });
  });
  return compose(items, n, 0, 6);
}

/* 7 · Learn — a flat open book, two pages with a gap at the spine, and the
   spark of what it taught above it. The halo clears every corner. */
function page(side: 1 | -1): { outline: Pt[]; inside: (x: number, y: number) => boolean } {
  const s = (x: number) => 500 + side * x;
  const top = quad([s(174), 262], [s(90), 240], [s(10), 262], 24);
  const bottom = quad([s(10), 414], [s(90), 394], [s(174), 410], 24);
  const outline: Pt[] = [...top, ...bottom];
  return { outline, inside: (x, y) => inPoly(outline, x, y) };
}
function learn(n: number): StagePoints {
  const L = page(-1);
  const R = page(1);
  const { x: sx, y: sy } = GEOM.spark;
  const { x: cx, y: cy, r } = GEOM.loop;
  const items: Item[] = [];
  [L, R].forEach((p) => {
    items.push({ share: 0.2, draw: clipped(fill(320, 236, 360, 182, p.inside), (x, y) => [[9, 0], [-9, 0], [0, 9], [0, -9]].every(([dx, dy]) => inPoly(p.outline, x + dx!, y + dy!))), weight: 0.42 });
    items.push({ share: 0.11, draw: polyline(p.outline, 5, true), weight: 1 });
  });
  items.push({ share: 0.05, draw: polygonFill(starPts(sx, sy, 32)), flags: FLAG_MOVER, weight: 1 });
  items.push({ share: 0.03, draw: ring(sx, sy, 46, 2), flags: FLAG_MOVER, weight: 0.25 });
  items.push({ share: 0.16, draw: ring(cx, cy, r, 3), weight: 0.34, tag: TAG_RING });
  items.push({ share: 0.08, draw: dashedRing(cx, cy, 262, 40, 0.3, 2), flags: FLAG_ORBIT, weight: 0.2 });
  return compose(items, n, 0, 7);
}

/** Track's marker centres (y), in bar order: each bar's top less 44. */
export const TRACK_MARKS = [GEOM.base.y - 92 - 44, GEOM.base.y - 150 - 44, GEOM.base.y - 214 - 44] as const;

export const STAGES: readonly ((n: number) => StagePoints)[] = [discover, research, qualify, contacts, reachOut, track, learn];
