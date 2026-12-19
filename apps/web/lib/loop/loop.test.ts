import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { ROUTES, navRouteIds } from "../navigation/registry";
import { LOOP_CHOREOGRAPHY, LOOP_CLIPS, LOOP_REACTION, type LoopClip } from "./manifest.generated";
import { INITIAL, isEventful, reduce, request, settle, sleep, wake, type MachineState } from "./machine";
import { GUIDED_ROUTES, guideFor } from "./pages";
import { clampSpeed, crispScale, effectiveMotion } from "./player";
import { DEFAULT_LOOP_PREFS, parseLoopPrefs } from "./prefs-shared";
import { LOOP_ACTIVITIES, LOOP_REACTIONS, finishFor, plan, stillClip, type LoopRequest, type Now, type Segment } from "./sequence";
import { describe as say } from "./status";
import { resetLoopBus, startLoopTask, trackLoop, useLoopMachine } from "./bus";

const PUBLIC = join(__dirname, "..", "..", "public", "loop");
const clips = (segs: Segment[] | null) => segs?.map((s) => (s.reverse ? `~${s.clip}` : s.clip)) ?? null;
const at = (request: LoopRequest | null, clip: LoopClip | null, frame = 0, loop = false): Now => ({
  request,
  segment: clip ? { clip, loop } : null,
  frame,
});

describe("Loop's assets", () => {
  it("has a light and a dark strip for every clip, at the size the manifest says", () => {
    for (const [name, c] of Object.entries(LOOP_CLIPS)) {
      for (const f of [`${name}.png`, `${name}.dark.png`]) {
        const path = join(PUBLIC, f);
        expect(existsSync(path), f).toBe(true);
        const buf = readFileSync(path);
        expect(buf.readUInt32BE(16), `${f} width`).toBe(c.frames * 96);
        expect(buf.readUInt32BE(20), `${f} height`).toBe(72);
      }
      expect(c.fps).toBe(12);
    }
  });

  it("names only clips that exist in its choreography", () => {
    for (const [a, c] of Object.entries(LOOP_CHOREOGRAPHY)) {
      for (const clip of Object.values(c)) expect(LOOP_CLIPS[clip as LoopClip], `${a} → ${clip}`).toBeDefined();
      expect((c as Record<string, string>).start, a).toBeDefined();
      expect((c as Record<string, string>).loop, a).toBeDefined();
      expect((c as Record<string, string>).finish, a).toBeDefined();
    }
    for (const r of [...Object.values(LOOP_REACTION), ...LOOP_REACTIONS]) expect(LOOP_CLIPS[r as LoopClip], r).toBeDefined();
  });

  it("keeps each strip small enough to load on demand", () => {
    for (const [name, c] of Object.entries(LOOP_CLIPS)) expect(c.bytes, name).toBeLessThan(40_000);
    expect(LOOP_CLIPS.idle.bytes).toBeLessThan(8_000);
  });
});

describe("Loop's sequences", () => {
  it("starts work once, then repeats only the pending part", () => {
    expect(clips(plan(at(null, null), { action: "researching", taskId: "a" }))).toEqual(["researchStart", "researchLoop"]);
    const loop = plan(at(null, null), { action: "researching", taskId: "a" })!;
    expect(loop[1]!.loop).toBe(true);
    /* The same pending work again changes nothing — no replayed setup. */
    expect(plan(at({ action: "researching", taskId: "a" }, "researchLoop", 3, true), { action: "researching", taskId: "a" })).toBeNull();
  });

  it("reaches an outcome clip only for a reported outcome", () => {
    const now = at({ action: "verifying", taskId: "v" }, "verifyLoop", 2, true);
    expect(clips(plan(now, { action: "verifying", taskId: "v", outcome: "done" }))).toEqual(["verifyDone", "idle"]);
    expect(clips(plan(now, { action: "verifying", taskId: "v", outcome: "error" }))).toEqual(["verifyFinish", "error", "idle"]);
    expect(clips(plan(now, { action: "verifying", taskId: "v", outcome: "empty" }))).toEqual(["verifyFinish", "noResults", "idle"]);
    expect(clips(plan(now, { action: "verifying", taskId: "v", outcome: "queued" }))).toEqual(["verifyFinish", "notification", "idle"]);
  });

  it("retracts on cancel with no catch or celebration", () => {
    const now = at({ action: "outreach", taskId: "o" }, "outreachLoop", 0, true);
    expect(clips(plan(now, { action: "outreach", taskId: "o", outcome: "cancel" }))).toEqual(["~outreachStart", "idle"]);
    const fishing = at({ action: "searching", taskId: "s" }, "fishWait", 4, true);
    expect(clips(plan(fishing, { action: "searching", taskId: "s", outcome: "cancel" }))).toEqual(["fishCancel", "idle"]);
  });

  it("retracts from part-way through a start when the work disappears", () => {
    const segs = plan(at({ action: "researching", taskId: "r" }, "researchStart", 7), { action: "idle" })!;
    expect(segs[0]).toMatchObject({ clip: "researchStart", reverse: true, from: 7 });
    expect(segs[1]!.clip).toBe("idle");
  });

  it("fishes for lead searches: cast, wait, and a catch only for a confirmed lead", () => {
    expect(clips(plan(at(null, null), { action: "searching", taskId: "s" }))).toEqual(["fishCast", "fishWait"]);
    const wait = at({ action: "searching", taskId: "s" }, "fishWait", 0, true);
    expect(clips(plan(wait, { action: "searching", taskId: "s", outcome: "done" }))).toEqual(["fishCatch", "idle"]);
    expect(clips(plan(wait, { action: "searching", taskId: "s", outcome: "gold" }))).toEqual(["fishGold", "idle"]);
    expect(clips(plan(wait, { action: "searching", taskId: "s", outcome: "empty" }))).toEqual(["fishEmpty", "idle"]);
    expect(clips(plan(wait, { action: "searching", taskId: "s", outcome: "error" }))).toEqual(["fishError", "idle"]);
    expect(clips(plan(wait, { action: "searching", taskId: "s", dozing: true }))).toEqual(["fishDoze"]);
    const doze = at({ action: "searching", taskId: "s", dozing: true }, "fishDoze", 0, true);
    expect(clips(plan(doze, { action: "searching", taskId: "s" }))).toEqual(["fishWake", "fishWait"]);
  });

  it("ignores duplicate and stale outcomes", () => {
    const after = at({ action: "researching", taskId: "a", outcome: "done" }, "researchFinish", 3);
    expect(plan(after, { action: "researching", taskId: "a", outcome: "done" })).toBeNull();
    const other = at({ action: "researching", taskId: "b" }, "researchLoop", 0, true);
    expect(plan(other, { action: "researching", taskId: "a", outcome: "done" })).toBeNull();
  });

  it("never celebrates work it did not see start", () => {
    expect(plan(at(null, "idle", 0, true), { action: "verifying", taskId: "x", outcome: "done" })).toBeNull();
    expect(clips(plan(at(null, "idle", 0, true), { action: "verifying", taskId: "x", outcome: "error" }))).toEqual(["error", "idle"]);
  });

  it("plays reactions once and returns to rest", () => {
    expect(clips(plan(at(null, "idle", 0, true), { action: "welcome" }))).toEqual(["welcome", "idle"]);
    expect(clips(plan(at(null, "idle", 0, true), { action: "achievement" }))).toEqual(["achievement", "idle"]);
  });

  it("has a meaningful still for every request", () => {
    for (const a of LOOP_ACTIVITIES) {
      expect(LOOP_CLIPS[stillClip({ action: a })], a).toBeDefined();
      for (const o of ["done", "error", "empty", "cancel"] as const) expect(finishFor(a, o).length, `${a} ${o}`).toBeGreaterThan(0);
    }
    expect(stillClip({ action: "verifying", outcome: "done" })).toBe("verifyDone");
    expect(stillClip(null)).toBe("idle");
  });
});

describe("Loop's event machine", () => {
  const start = (s: MachineState, id: string, activity: "researching" | "verifying" = "researching") =>
    reduce(s, { id, activity, phase: "start" });

  it("shows the newest work, then its outcome", () => {
    let s = start(INITIAL, "a");
    expect(request(s)).toEqual({ action: "researching", taskId: "a", dozing: undefined });
    s = reduce(s, { id: "a", activity: "researching", phase: "done" });
    expect(request(s)).toEqual({ action: "researching", outcome: "done", taskId: "a" });
    expect(request(settle(s))).toEqual({ action: "idle" });
  });

  it("ignores ends for work it never saw, and second ends", () => {
    const s = reduce(INITIAL, { id: "zz", activity: "researching", phase: "done" });
    expect(s).toBe(INITIAL);
    let t = start(INITIAL, "a");
    t = reduce(t, { id: "a", activity: "researching", phase: "done" });
    expect(reduce(t, { id: "a", activity: "researching", phase: "error" })).toBe(t);
  });

  it("stays on running work when another finishes, but always shows a failure", () => {
    let s = start(start(INITIAL, "a"), "b", "verifying");
    s = reduce(s, { id: "b", activity: "verifying", phase: "done" });
    expect(request(s).action).toBe("researching");
    s = start(s, "c", "verifying");
    s = reduce(s, { id: "c", activity: "verifying", phase: "error" });
    expect(request(s)).toEqual({ action: "error" });
  });

  it("dozes only when quiet, wakes with a stretch", () => {
    const s = sleep(INITIAL);
    expect(request(s).action).toBe("inactive");
    const w = wake(s);
    expect(request(w)).toEqual({ action: "inactive", outcome: "done", taskId: "doze" });
    /* With work pending, the search dozes by its rod instead. */
    const busy = sleep(reduce(INITIAL, { id: "s", activity: "searching", phase: "start" }));
    expect(request(busy)).toEqual({ action: "searching", taskId: "s", dozing: true });
    expect(isEventful(INITIAL)).toBe(false);
    expect(isEventful(busy)).toBe(true);
  });
});

describe("Loop's bus", () => {
  beforeEach(() => resetLoopBus());

  it("reports an action's real outcome", async () => {
    await trackLoop("researching", Promise.resolve({ ok: true }));
    await expect(trackLoop("researching", Promise.reject(new Error("x")))).rejects.toThrow("x");
    const t = startLoopTask("verifying");
    t.end("done");
    t.end("error"); // ignored
    expect(typeof useLoopMachine).toBe("function");
  });
});

describe("Loop's words", () => {
  it("says what is happening without the art", () => {
    expect(say({ action: "idle" })).toBe("Ready");
    expect(say({ action: "searching" })).toBe("Looking for leads");
    expect(say({ action: "searching", outcome: "queued" })).toMatch(/background/);
    for (const a of LOOP_ACTIVITIES) expect(say({ action: a }), a).not.toBe("Ready");
  });
});

describe("Loop's settings", () => {
  it("falls back to the defaults for missing or broken values", () => {
    expect(parseLoopPrefs(null)).toEqual(DEFAULT_LOOP_PREFS);
    expect(parseLoopPrefs("{nope")).toEqual(DEFAULT_LOOP_PREFS);
    expect(parseLoopPrefs("[]")).toEqual(DEFAULT_LOOP_PREFS);
    expect(parseLoopPrefs(JSON.stringify({ mode: "wild", corner: "middle", updatedAt: -4 }))).toEqual(DEFAULT_LOOP_PREFS);
  });

  it("keeps all five modes", () => {
    for (const mode of ["full", "reduced", "paused", "static", "hidden"] as const)
      expect(parseLoopPrefs(JSON.stringify({ mode })).mode).toBe(mode);
  });

  it("carries the old companion's choices over", () => {
    expect(parseLoopPrefs(JSON.stringify({ on: false })).mode).toBe("hidden");
    expect(parseLoopPrefs(JSON.stringify({ on: true, motion: "still" })).mode).toBe("static");
    expect(parseLoopPrefs(JSON.stringify({ visible: true, motion: "reduced" })).mode).toBe("reduced");
  });

  it("lets the device's reduced motion soften Full only", () => {
    expect(effectiveMotion("full", true)).toBe("reduced");
    expect(effectiveMotion("static", true)).toBe("static");
    expect(effectiveMotion("paused", true)).toBe("paused");
    expect(effectiveMotion("full", false)).toBe("full");
  });

  it("stays crisp: whole or half art pixels, smoothed only when shrunk", () => {
    expect(crispScale(96)).toEqual({ k: 1, pixelated: true });
    expect(crispScale(200)).toEqual({ k: 2, pixelated: true });
    expect(crispScale(150)).toEqual({ k: 1.5, pixelated: true });
    expect(crispScale(48)).toEqual({ k: 0.5, pixelated: false });
    expect(crispScale(56, "figure")).toEqual({ k: 1, pixelated: true });
    expect(clampSpeed(9)).toBe(3);
    expect(clampSpeed(Number.NaN)).toBe(1);
  });
});

describe("Loop's help pages", () => {
  it("has guidance for every page in the navigation", () => {
    for (const id of navRouteIds()) {
      const route = ROUTES.find((r) => r.id === id)!;
      const path = route.path.replace(/\[[^\]]+\]/g, "x");
      expect(guideFor(`/acme${path}`).about.length, id).toBeGreaterThan(10);
    }
  });

  it("only keys guidance by routes that exist", () => {
    const ids = new Set(ROUTES.map((r) => r.id));
    for (const id of GUIDED_ROUTES) expect(ids.has(id), id).toBe(true);
    expect(guideFor("/nowhere/at/all").label).toBe("Huntloop");
  });
});
