/**
 * Turns the seven pictures into one cloud (PLAN.md §4.2).
 *
 * Each particle needs a place in every stage, and its places must be close
 * to each other so a morph reads as shapes flowing rather than dots swapping.
 * Every stage's points are sorted along one Hilbert curve over the frame and
 * particle k takes the k-th point of every stage. Neighbours on the curve are
 * neighbours on the page, so each transition, Learn → Discover included,
 * pairs by the same rank and moves locally.
 *
 * The seam is special-cased: the particles on Learn's loop ring are given
 * exactly the places on Discover's lens ring, in order round the ring, so the
 * loop visibly becomes the lens.
 *
 * Finally every stage is permuted by one seeded shuffle, so any prefix of the
 * particles is an even sample of the whole picture. Drawing fewer particles
 * (the phone, the adaptive governor) is then just drawing the first k.
 */
import { FRAME_H, FRAME_W, GEOM, mulberry32, STAGE_COUNT, STAGES, TAG_RING, type StagePoints } from "./shapes";

const ORDER = 1024;

/** Hilbert index of a point on an ORDER × ORDER grid over the frame. */
export function hilbert(x: number, y: number): number {
  let ix = Math.max(0, Math.min(ORDER - 1, Math.floor(((x + 120) / (FRAME_W + 240)) * ORDER)));
  let iy = Math.max(0, Math.min(ORDER - 1, Math.floor(((y + 80) / (FRAME_H + 160)) * ORDER)));
  let d = 0;
  for (let s = ORDER >> 1; s > 0; s >>= 1) {
    const rx = (ix & s) > 0 ? 1 : 0;
    const ry = (iy & s) > 0 ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry);
    if (ry === 0) {
      if (rx === 1) {
        ix = s - 1 - ix;
        iy = s - 1 - iy;
      }
      const t = ix;
      ix = iy;
      iy = t;
    }
  }
  return d;
}

function sortedByHilbert(st: StagePoints, n: number): Uint32Array {
  // Key and index packed into one double, so the sort is the engine's native
  // numeric sort rather than a comparator called n log n times.
  const packed = new Float64Array(n);
  for (let i = 0; i < n; i++) packed[i] = hilbert(st.data[i * 4]!, st.data[i * 4 + 1]!) * 262144 + i;
  packed.sort();
  const idx = new Uint32Array(n);
  for (let i = 0; i < n; i++) idx[i] = packed[i]! % 262144;
  return idx;
}

export interface Cloud {
  /** Particles. */
  n: number;
  /** STAGE_COUNT × n × (x, y, flags, weight), stage-major. */
  data: Float32Array;
  /** n × (u, v, 0, 0): each particle's fixed place on the folding shell. */
  shell: Float32Array;
}

/** Inverse Hilbert: index d on a side × side grid → (x, y). */
function hilbertXY(side: number, d: number): [number, number] {
  let x = 0;
  let y = 0;
  let t = d;
  for (let s = 1; s < side; s *= 2) {
    const rx = 1 & (t / 2);
    const ry = 1 & (t ^ rx);
    if (ry === 0) {
      if (rx === 1) {
        x = s - 1 - x;
        y = s - 1 - y;
      }
      const tmp = x;
      x = y;
      y = tmp;
    }
    x += s * rx;
    y += s * ry;
    t = Math.floor(t / 4);
  }
  return [x, y];
}

/** Build one stage's points in particle order. Separate so it can run in idle slices. */
export function buildStage(s: number, n: number): { data: Float32Array; tags: Uint8Array } {
  const st = STAGES[s]!(n);
  const idx = sortedByHilbert(st, n);
  const data = new Float32Array(n * 4);
  const tags = new Uint8Array(n);
  for (let k = 0; k < n; k++) {
    const j = idx[k]!;
    data.set(st.data.subarray(j * 4, j * 4 + 4), k * 4);
    tags[k] = st.tags[j]!;
  }
  return { data, tags };
}

/** Learn's loop ring → Discover's lens ring, particle for particle, in order round the ring. */
function joinSeam(learn: { data: Float32Array; tags: Uint8Array }, discover: { data: Float32Array; tags: Uint8Array }, n: number) {
  const byAngle = (st: { data: Float32Array; tags: Uint8Array }, cx: number, cy: number) => {
    const out: number[] = [];
    for (let i = 0; i < n; i++) if (st.tags[i] === TAG_RING) out.push(i);
    const ang = (i: number) => Math.atan2(st.data[i * 4 + 1]! - cy, st.data[i * 4]! - cx);
    return out.sort((a, b) => ang(a) - ang(b));
  };
  const lens = byAngle(discover, GEOM.lens.x, GEOM.lens.y);
  const loop = byAngle(learn, GEOM.loop.x, GEOM.loop.y);
  const m = Math.min(lens.length, loop.length);
  const A = lens.slice(0, m); // particles that must hold loop places in Learn
  const B = loop.slice(0, m); // particles that hold them now
  const old = learn.data.slice();
  const oldTags = learn.tags.slice();
  const inA = new Set(A);
  const inB = new Set(B);
  const C = A.filter((i) => !inB.has(i)); // receive a loop place; their old place needs a home
  const D = B.filter((i) => !inA.has(i)); // gave up a loop place; need a place
  const move = (to: number, from: number) => {
    learn.data.set(old.subarray(from * 4, from * 4 + 4), to * 4);
    learn.tags[to] = oldTags[from]!;
  };
  for (let j = 0; j < m; j++) move(A[j]!, B[j]!);
  for (let j = 0; j < C.length; j++) move(D[j]!, C[j]!);
}

/** Assemble the stages into a cloud: seam, then one shuffle for every stage. */
export function assemble(stages: { data: Float32Array; tags: Uint8Array }[], n: number): Cloud {
  joinSeam(stages[STAGE_COUNT - 1]!, stages[0]!, n);
  const perm = new Uint32Array(n);
  for (let i = 0; i < n; i++) perm[i] = i;
  const r = mulberry32(4242);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const t = perm[i]!;
    perm[i] = perm[j]!;
    perm[j] = t;
  }
  const data = new Float32Array(STAGE_COUNT * n * 4);
  stages.forEach((st, s) => {
    const base = s * n * 4;
    for (let i = 0; i < n; i++) data.set(st.data.subarray(perm[i]! * 4, perm[i]! * 4 + 4), base + i * 4);
  });
  // The shell: rank k (the shared Hilbert order of every picture) walks a
  // Hilbert curve over the sphere's longitude and (equal-area) latitude, so
  // the sphere is evenly covered and picture neighbours stay neighbours.
  const side = 512;
  const cells = side * side;
  const shell = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const k = perm[i]!;
    const [hx, hy] = hilbertXY(side, Math.floor(((k + 0.5) * cells) / n));
    shell[i * 4] = (hx + 0.5) / side;
    shell[i * 4 + 1] = (hy + 0.5) / side;
  }
  return { n, data, shell };
}

/** Build the whole cloud at once (tests, the 2D fallback). The engine builds it in idle slices. */
export function buildCloud(n: number): Cloud {
  const stages = [];
  for (let s = 0; s < STAGE_COUNT; s++) stages.push(buildStage(s, n));
  return assemble(stages, n);
}
