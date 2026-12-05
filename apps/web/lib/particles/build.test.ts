import { describe, expect, it } from "vitest";
import { buildCloud, hilbert } from "./build";
import { moment, HOLD, MORPH, secondary, STEP } from "./motion";
import { FLAG_ACCENT, FLAG_ORBIT, GEOM, STAGE_COUNT } from "./shapes";

/**
 * The particle engine's pure parts: the seven pictures, the pairing and the
 * timeline (design/hero-particles/PLAN.md §3–5). The renderers are checked in
 * the browser (e2e/hero-particles.spec.ts).
 */

const N = 12000; // the phone's count: every picture must hold at this size
const cloud = buildCloud(N);
const at = (s: number, i: number) => cloud.data.subarray(s * N * 4 + i * 4, s * N * 4 + i * 4 + 4);

describe("the cloud", () => {
  it("gives every particle a place in all seven stages", () => {
    expect(cloud.data.length).toBe(STAGE_COUNT * N * 4);
    for (let s = 0; s < STAGE_COUNT; s++)
      for (let i = 0; i < N; i += 97) {
        const [x, y] = at(s, i);
        expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
        expect(x).toBeGreaterThan(-200);
        expect(x).toBeLessThan(1200);
      }
  });

  it("is the same on every load", () => {
    const again = buildCloud(N);
    expect(again.data).toEqual(cloud.data);
  });

  it("draws every icon in one colour, centred, inside the frame", () => {
    for (let s = 0; s < STAGE_COUNT; s++) {
      let accent = 0;
      let sx = 0;
      for (let i = 0; i < N; i++) {
        const [x, y, f] = at(s, i);
        if (Math.floor(f! / FLAG_ACCENT) % 2) accent++;
        sx += x!;
        expect(y!, `stage ${s}`).toBeGreaterThan(20);
        expect(y!, `stage ${s}`).toBeLessThan(580);
      }
      expect(accent, `stage ${s}: monochrome`).toBe(0);
      expect(Math.abs(sx / N - 500), `stage ${s}: centred`).toBeLessThan(40);
    }
  });

  it("pairs each morph locally: most particles travel a short way", () => {
    for (let s = 0; s < STAGE_COUNT; s++) {
      const t = (s + 1) % STAGE_COUNT;
      const d: number[] = [];
      for (let i = 0; i < N; i++) {
        const a = at(s, i);
        const b = at(t, i);
        d.push(Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!));
      }
      d.sort((x, y) => x - y);
      // Random pairing over a 1000 × 600 frame has a median near 400.
      expect(d[Math.floor(N / 2)]!, `stage ${s} → ${t} median travel`).toBeLessThan(260);
    }
  });

  it("turns Learn's halo into Discover's", () => {
    // Every dot on Discover's solid halo (not its turning dashes) came from
    // Learn's.
    let onLens = 0;
    let fromLoop = 0;
    for (let i = 0; i < N; i++) {
      const [lx, ly, f] = at(0, i);
      const r = Math.hypot(lx! - GEOM.lens.x, ly! - GEOM.lens.y);
      if (Math.abs(r - GEOM.lens.r) > 3 || f !== 0) continue;
      onLens++;
      const [x, y] = at(STAGE_COUNT - 1, i);
      if (Math.abs(Math.hypot(x! - GEOM.loop.x, y! - GEOM.loop.y) - GEOM.loop.r) < 4) fromLoop++;
    }
    expect(onLens).toBeGreaterThan(500);
    expect(fromLoop / onLens).toBeGreaterThan(0.9);
  });
});

describe("the timeline", () => {
  it("holds, then morphs, then moves on, and comes round", () => {
    expect(moment(1)).toMatchObject({ a: 0, b: 1, progress: 0, shown: 0 });
    expect(moment(HOLD + MORPH * 0.75)).toMatchObject({ a: 0, b: 1, shown: 1 });
    expect(moment(STEP * 6 + 1)).toMatchObject({ a: 6, b: 0 });
    expect(moment(STEP * 7 + 1)).toMatchObject({ a: 0, b: 1 });
    // The morph is 30% longer than the old 2.6s fold.
    expect(MORPH).toBeCloseTo(2.6 * 1.3, 5);
    expect(STEP * STAGE_COUNT).toBeCloseTo(47.46, 1);
  });

  it("starts every motion at rest, so a morph lands where the hold begins", () => {
    for (let s = 0; s < STAGE_COUNT; s++) {
      // Track's bars arrive low and rise; everything else starts still.
      if (s === 5) continue;
      for (const flags of [2, FLAG_ORBIT]) {
        const [x, y] = secondary(s, 420, 260, flags, 0);
        expect(x, `stage ${s}`).toBeCloseTo(420, 3);
        expect(y, `stage ${s}`).toBeCloseTo(260, 3);
      }
    }
    const [, low] = secondary(5, 480, GEOM.base.y - 100, 2, 0);
    const [, high] = secondary(5, 480, GEOM.base.y - 100, 2, HOLD);
    expect(low).toBeCloseTo(GEOM.base.y - 25, 3);
    expect(high).toBeCloseTo(GEOM.base.y - 100, 3);
  });

  it("turns an orbit dot along its ellipse", () => {
    const [cx, cy, k] = GEOM.orbit[3]!;
    const [x, y] = secondary(3, cx + 240, cy, FLAG_ORBIT, 2);
    expect(Math.hypot((x - cx) / 240, (y - cy) / (240 * k))).toBeCloseTo(1, 3);
  });
});

describe("hilbert", () => {
  it("keeps neighbours near each other", () => {
    expect(Math.abs(hilbert(100, 100) - hilbert(101, 100))).toBeLessThan(64);
  });
});
