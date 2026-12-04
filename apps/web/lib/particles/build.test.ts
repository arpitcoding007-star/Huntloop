import { describe, expect, it } from "vitest";
import { buildCloud, hilbert } from "./build";
import { moment, HOLD, MORPH, secondary, STEP } from "./motion";
import { FLAG_ACCENT, FLAG_DUST, GEOM, STAGE_COUNT } from "./shapes";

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

  it("puts every dot on a shape, none loose, and keeps the blue to a few dots", () => {
    for (let s = 0; s < STAGE_COUNT; s++) {
      let dust = 0;
      let accent = 0;
      for (let i = 0; i < N; i++) {
        const f = at(s, i)[2]!;
        if (Math.floor(f / FLAG_DUST) % 2) dust++;
        if (f % 2 === 1) accent++;
      }
      expect(dust, `stage ${s}: loose dots`).toBe(0);
      expect(accent / N, `stage ${s} accent`).toBeGreaterThan(0.003);
      expect(accent / N, `stage ${s} accent`).toBeLessThan(0.03);
      void FLAG_ACCENT;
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

  it("turns Learn's loop into Discover's lens", () => {
    // Every dot on the lens ring (flagged as a mover, so not the network
    // underneath it) came from the loop.
    let onLens = 0;
    let fromLoop = 0;
    for (let i = 0; i < N; i++) {
      const [lx, ly, f] = at(0, i);
      const r = Math.hypot(lx! - GEOM.lens.x, ly! - GEOM.lens.y);
      if (Math.abs(r - GEOM.lens.r) > 3 || Math.floor(f! / 2) % 2 !== 1) continue;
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
    expect(STEP * STAGE_COUNT).toBeCloseTo(42, 1);
  });

  it("starts every secondary motion at rest, and the plane at the start of its path", () => {
    for (let s = 0; s < STAGE_COUNT; s++) {
      if (s === 4) continue;
      const [x, y] = secondary(s, 420, 260, 2, 0);
      expect(x, `stage ${s}`).toBeCloseTo(420, 3);
      expect(y, `stage ${s}`).toBeCloseTo(260, 3);
    }
    // The plane is drawn at mid-path; its flight begins at the sender.
    const [px, py] = secondary(4, 500, 210, 2, 0);
    expect(px).toBeCloseTo(GEOM.path.a[0], 0);
    expect(py).toBeCloseTo(GEOM.path.a[1], 0);
    const [ex] = secondary(4, 500, 210, 2, HOLD);
    expect(ex).toBeCloseTo(GEOM.path.b[0], 0);
  });
});

describe("hilbert", () => {
  it("keeps neighbours near each other", () => {
    expect(Math.abs(hilbert(100, 100) - hilbert(101, 100))).toBeLessThan(64);
  });
});
