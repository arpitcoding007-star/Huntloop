/**
 * The seven pictures of the hero particle engine (design/hero-particles/PLAN.md §3).
 *
 * Every stage is drawn in one 1000 × 600 frame out of a few primitives
 * (rings, arcs, polylines, rectangles, discs, "text" lines, clusters) and
 * sampled into exactly N points. Nothing here is an image: a picture is a
 * list of shapes, each with a share of the stage's points.
 *
 * Sampling is deterministic. One seeded generator per stage, outlines by
 * length with a jittered stride, fills on an R2 low-discrepancy sequence, so
 * the dots are evenly spaced and identical on every load.
 */

export const FRAME_W = 1000;
export const FRAME_H = 600;
export const STAGE_COUNT = 7;

/* Per-point flags, packed into one float (z of the stage texture). */
export const FLAG_ACCENT = 1; // drawn in the brand blue
export const FLAG_MOVER = 2; // takes the stage's secondary motion
export const FLAG_DUST = 4; // ambient: never part of a shape
/** Reveal order (Qualify's ticks): 8 × k, k = 1..3. */
export const FLAG_REVEAL = 8;

/** CPU-only tag: the ring that bridges Learn → Discover. */
export const TAG_RING = 1;

export const STAGE_NAMES = ["Discover", "Qualify", "Enrich", "Prioritise", "Reach Out", "Track", "Learn"] as const;

/** Where each stage's attention sits: the morph leaves from here and the new picture assembles from here. */
export const FOCUS: readonly (readonly [number, number])[] = [
  [560, 280], // the lens
  [325, 150], // the first tick
  [500, 300], // the card
  [770, 183], // the target
  [500, 210], // the plane at mid-path
  [700, 150], // the newest point
  [500, 300], // the loop's centre
];

/** Stage geometry the shader's secondary motions need, kept in one place. */
export const GEOM = {
  lens: { x: 560, y: 280, r: 110 },
  target: { x: 770, y: 183 },
  path: { a: [260, 300], c: [500, 120], b: [740, 300] } as const,
  strip: { x0: 250, w: 500 },
  loop: { x: 500, y: 300, r: 235 },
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

/** A dense node: dots that crowd toward the centre. */
function cluster(cx: number, cy: number, r: number): Draw {
  return (n, out, rnd) => {
    for (let i = 0; i < n; i++) {
      const a = (i * 2.399963) + rnd() * 0.3; // golden-angle spiral
      const d = r * Math.sqrt((i + 0.5) / n) ** 1.3;
      out.push(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
    }
  };
}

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

/** A line of "text": short word-blocks with gaps. */
function textLine(x: number, y: number, w: number, rndSeed: number, h = 6): Draw {
  const r = mulberry32(rndSeed);
  const words: [number, number][] = [];
  let cx = x;
  while (cx < x + w - 10) {
    const ww = Math.min(14 + r() * 46, x + w - cx);
    words.push([cx, ww]);
    cx += ww + 9;
  }
  const total = words.reduce((s, [, ww]) => s + ww, 0);
  return (n, out, rnd) => {
    let used = 0;
    words.forEach(([wx, ww], i) => {
      const k = i === words.length - 1 ? n - used : Math.round((n * ww) / total);
      used += k;
      rectFill(wx, y - h / 2, ww, h)(k, out, rnd);
    });
  };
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

/* 1 · Discover — a lens over a network of businesses. */
function discover(n: number): StagePoints {
  const r = mulberry32(101);
  const nodes: [number, number, number][] = [];
  for (let tries = 0; nodes.length < 52 && tries < 4000; tries++) {
    const x = 40 + r() * 920;
    const y = 40 + r() * 520;
    if (nodes.every(([nx, ny]) => Math.hypot(nx - x, ny - y) > 78)) nodes.push([x, y, 6 + r() * 9]);
  }
  const { x: lx, y: ly, r: lr } = GEOM.lens;
  const edges: Item[] = [];
  nodes.forEach(([x, y], i) => {
    nodes.slice(i + 1).forEach(([x2, y2]) => {
      if (Math.hypot(x2 - x, y2 - y) < 150) edges.push({ share: 0.0018 * Math.hypot(x2 - x, y2 - y) / 100, draw: line([x, y], [x2, y2], 1.2), weight: 0.45 });
    });
  });
  const nodeItems: Item[] = nodes.map(([x, y, s]) => ({ share: 0.0035 * s, draw: cluster(x, y, s), weight: 0.6 }));
  // Inside the lens: the nodes under it, drawn at 1.6×, at full weight. One is found.
  const under = nodes.filter(([x, y]) => Math.hypot(x - lx, y - ly) < lr * 0.8);
  const found = under.reduce<[number, number, number] | null>((best, nd) => (!best || Math.hypot(nd[0] - lx, nd[1] - ly) < Math.hypot(best[0] - lx, best[1] - ly) ? nd : best), null);
  const magnified: Item[] = under.map((nd) => {
    const mx = lx + (nd[0] - lx) * 1.6;
    const my = ly + (nd[1] - ly) * 1.6;
    const isFound = nd === found;
    return { share: isFound ? 0.04 : 0.03, draw: cluster(mx, my, Math.min(nd[2] * 1.6, lr * 0.5)), flags: FLAG_MOVER | (isFound ? FLAG_ACCENT : 0), weight: 1 };
  });
  const hx = lx + Math.cos(Math.PI / 4) * lr;
  const hy = ly + Math.sin(Math.PI / 4) * lr;
  return compose(
    [
      ...nodeItems,
      ...edges,
      ...magnified,
      { share: 0.13, draw: ring(lx, ly, lr, 5), flags: FLAG_MOVER, weight: 1, tag: TAG_RING },
      { share: 0.05, draw: line([hx, hy], [hx + 75, hy + 75], 11), flags: FLAG_MOVER, weight: 0.9 },
    ],
    n,
    0.1,
    1,
  );
}

/* 2 · Qualify — a checklist that ticks itself. */
function qualify(n: number): StagePoints {
  const items: Item[] = [];
  for (let i = 0; i < 4; i++) {
    const y = 150 + i * 100;
    const ticked = i < 3;
    items.push({ share: 0.06, draw: rectLine(300, y - 25, 50, 50, 4), weight: ticked ? 1 : 0.6 });
    items.push({ share: 0.1, draw: textLine(385, y - 6, 300 - i * 25, 900 + i), weight: ticked ? 0.75 : 0.4 });
    items.push({ share: 0.05, draw: textLine(385, y + 12, 170, 950 + i, 4), weight: ticked ? 0.5 : 0.3 });
    if (ticked) items.push({ share: 0.005, draw: polyline([[310, y], [322, y + 13], [342, y - 14]], 5), flags: FLAG_ACCENT | FLAG_REVEAL * (i + 1), weight: 1 });
  }
  return compose(items, n, 0.15, 2);
}

/* 3 · Enrich — a profile card with data around it. */
function enrich(n: number): StagePoints {
  const cx = 500, cy = 300;
  const items: Item[] = [
    { share: 0.11, draw: rectLine(cx - 130, cy - 85, 260, 170, 4), weight: 1 },
    { share: 0.04, draw: ring(cx - 85, cy - 35, 26, 4), weight: 1 },
    { share: 0.015, draw: disc(cx - 85, cy - 35, 10), flags: FLAG_ACCENT, weight: 1 },
    { share: 0.05, draw: textLine(cx - 45, cy - 45, 150, 31), weight: 0.8 },
    { share: 0.04, draw: textLine(cx - 45, cy - 25, 110, 32, 5), weight: 0.55 },
    { share: 0.07, draw: textLine(cx - 105, cy + 25, 210, 33), weight: 0.6 },
    { share: 0.05, draw: textLine(cx - 105, cy + 50, 160, 34), weight: 0.5 },
  ];
  const R = 235;
  const glyphs: ((x: number, y: number) => Item[])[] = [
    (x, y) => [{ share: 0.02, draw: ring(x, y, 16, 3) }, { share: 0.01, draw: ring(x + 2, y, 6, 3) }], // @
    (x, y) => [{ share: 0.02, draw: ring(x, y, 18, 3) }, { share: 0.012, draw: ring(x, y, 7, 2.5, 18) }, { share: 0.008, draw: line([x - 18, y], [x + 18, y], 2) }], // globe
    (x, y) => [0, 1, 2].map((k) => ({ share: 0.01, draw: rectFill(x - 15 + k * 12, y + 14 - (k + 1) * 9, 7, (k + 1) * 9) })), // chart stub
    (x, y) => [{ share: 0.015, draw: ring(x, y - 6, 11, 3) }, { share: 0.01, draw: polyline([[x - 10, y], [x, y + 18], [x + 10, y]], 3) }], // pin
    (x, y) => [{ share: 0.012, draw: ring(x, y - 9, 8, 3) }, { share: 0.015, draw: arc(x, y + 16, 16, Math.PI, Math.PI * 2, 3) }], // person
    (x, y) => [{ share: 0.02, draw: rectLine(x - 16, y - 12, 32, 24, 3) }, { share: 0.008, draw: polyline([[x - 16, y - 12], [x, y + 2], [x + 16, y - 12]], 2) }], // mail
    (x, y) => [{ share: 0.02, draw: rectLine(x - 14, y - 16, 28, 32, 3) }, { share: 0.01, draw: textLine(x - 9, y - 4, 18, 77, 3) }], // document
  ];
  glyphs.forEach((g, i) => {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / glyphs.length + 0.2;
    const gx = cx + Math.cos(a) * R * 1.25;
    const gy = cy + Math.sin(a) * R * 0.95;
    items.push(...g(gx, gy).map((it) => ({ weight: 0.85, ...it })));
    const ex = cx + Math.cos(a) * 160;
    const ey = cy + Math.sin(a) * 110;
    items.push({ share: 0.022, draw: line([ex, ey], [gx - Math.cos(a) * 28, gy - Math.sin(a) * 28], 1.5), flags: FLAG_MOVER, weight: 0.45 });
  });
  return compose(items, n, 0.12, 3);
}

/* 4 · Prioritise — ranked bars and a target locking on. */
function prioritise(n: number): StagePoints {
  const items: Item[] = [];
  const widths = [420, 350, 280, 210, 140];
  widths.forEach((w, i) => {
    const y = 170 + i * 70;
    items.push({ share: 0.05 * (w / 420) + 0.03, draw: rectLine(280, y, w, 26, 3), weight: i === 0 ? 1 : 0.75 - i * 0.07 });
    items.push({ share: 0.07 * (w / 420), draw: rectFill(284, y + 4, w - 8, 18), weight: i === 0 ? 0.6 : 0.35 });
    items.push({ share: 0.006, draw: disc(250, y + 13, 6), flags: i === 0 ? FLAG_ACCENT : 0, weight: i === 0 ? 1 : 0.6 });
  });
  const { x: tx, y: ty } = GEOM.target;
  [22, 40, 58].forEach((r, i) => items.push({ share: 0.04 + i * 0.012, draw: ring(tx, ty, r, 3), flags: FLAG_MOVER, weight: 0.95 - i * 0.15 }));
  items.push({ share: 0.008, draw: disc(tx, ty, 5), flags: FLAG_MOVER | FLAG_ACCENT, weight: 1 });
  return compose(items, n, 0.13, 4);
}

/* 5 · Reach Out — a paper plane between two businesses. */
function building(x: number, y: number): Item[] {
  const items: Item[] = [
    { share: 0.06, draw: rectLine(x - 45, y - 60, 90, 120, 4), weight: 0.95 },
    { share: 0.02, draw: polyline([[x - 50, y - 60], [x, y - 92], [x + 50, y - 60]], 4), weight: 0.95 },
  ];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) items.push({ share: 0.0035, draw: rectFill(x - 30 + c * 22, y - 42 + r * 28, 12, 14), weight: 0.6 });
  items.push({ share: 0.006, draw: rectFill(x - 9, y + 30, 18, 30), weight: 0.7 });
  return items;
}
function reachOut(n: number): StagePoints {
  const { a, c, b } = GEOM.path;
  const mid = quad(a, c, b, 2)[1]!; // t = 0.5
  // The plane, pointing along the path's tangent at its midpoint (horizontal there).
  const plane: Pt[] = [[mid[0] + 34, mid[1]], [mid[0] - 26, mid[1] - 20], [mid[0] - 14, mid[1]], [mid[0] - 26, mid[1] + 18]];
  return compose(
    [
      ...building(200, 360),
      ...building(800, 360),
      { share: 0.09, draw: polyline(quad(a, c, b), 2), weight: 0.45 },
      { share: 0.006, draw: polygonFill(plane), flags: FLAG_MOVER | FLAG_ACCENT, weight: 1 },
      { share: 0.03, draw: polyline(plane, 3, true), flags: FLAG_MOVER, weight: 1 },
      { share: 0.02, draw: line([mid[0] - 30, mid[1]], [mid[0] - 95, mid[1]], 10), flags: FLAG_MOVER, weight: 0.3 },
    ],
    n,
    0.12,
    5,
  );
}

/* 6 · Track — a chart above a pipeline. */
function track(n: number): StagePoints {
  const tops: Pt[] = [[290, 330], [370, 300], [450, 310], [530, 250], [610, 215], [690, 160]];
  const items: Item[] = [
    { share: 0.07, draw: polyline([[250, 110], [250, 380], [740, 380]], 3), weight: 0.8 },
    { share: 0.09, draw: polygonFill([[250, 380], ...tops.map(([x, y]) => [x, y + 6] as Pt), [690, 380]]), weight: 0.28 },
    { share: 0.08, draw: polyline(tops, 3), weight: 1 },
  ];
  tops.forEach(([x, y], i) => items.push({ share: 0.025, draw: rectLine(x - 14, y + 18, 28, 362 - y, 2), weight: 0.45 + i * 0.05 }));
  items.push({ share: 0.012, draw: disc(700, 150, 9), flags: FLAG_MOVER | FLAG_ACCENT, weight: 1 });
  for (let i = 0; i < 5; i++) items.push({ share: 0.035, draw: rectLine(258 + i * 100, 430, 84, 44, 3), weight: 0.7 });
  // A few packets travelling the pipeline, left to right.
  [300, 430, 560, 690].forEach((x) => items.push({ share: 0.008, draw: cluster(x, 452, 6), flags: FLAG_MOVER, weight: 0.95 }));
  return compose(items, n, 0.13, 6);
}

/* 7 · Learn — a neural network inside a turning loop. */
function learn(n: number): StagePoints {
  const { x: cx, y: cy, r: R } = GEOM.loop;
  const layers = [[380, 4], [500, 5], [620, 4]] as const;
  const nodes: Pt[][] = layers.map(([x, k]) => Array.from({ length: k }, (_, i) => [x, cy + (i - (k - 1) / 2) * 52] as Pt));
  const items: Item[] = [
    { share: 0.06, draw: ring(cx - 55, cy - 8, 125, 3, 120), weight: 0.45 },
    { share: 0.06, draw: ring(cx + 55, cy + 8, 125, 3, 120), weight: 0.45 },
  ];
  nodes.flat().forEach(([x, y]) => items.push({ share: 0.012, draw: cluster(x, y, 11), weight: 1 }));
  for (let l = 0; l < 2; l++) for (const p of nodes[l]!) for (const q of nodes[l + 1]!) items.push({ share: 0.0035, draw: line(p, q, 1.2), weight: 0.4 });
  // The loop, with its arrowhead at the top: its ring becomes Discover's lens.
  items.push({ share: 0.15, draw: arc(cx, cy, R, -Math.PI / 2 + 0.25, Math.PI * 1.5 - 0.05, 5), flags: FLAG_MOVER, weight: 0.95, tag: TAG_RING });
  const ax = cx + Math.cos(-Math.PI / 2 + 0.25) * R;
  const ay = cy + Math.sin(-Math.PI / 2 + 0.25) * R;
  items.push({ share: 0.01, draw: polygonFill([[ax + 20, ay + 2], [ax - 6, ay - 18], [ax - 2, ay + 22]]), flags: FLAG_MOVER | FLAG_ACCENT, weight: 1 });
  return compose(items, n, 0.12, 7);
}

export const STAGES: readonly ((n: number) => StagePoints)[] = [discover, qualify, enrich, prioritise, reachOut, track, learn];
