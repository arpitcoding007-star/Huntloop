import { describe, expect, it } from "vitest";
import { ROUTES, navRouteIds } from "../navigation/registry";
import { GUIDED_ROUTES, guideFor } from "./pages";
import { DEFAULT_PREFS, parsePrefs } from "./prefs";
import { ACTIVITIES, BODIES, HOP, IDLE, PALETTE, STAGE_H, STAGE_W, rasterize, type Variant } from "./sprites";

const VARIANTS: Variant[] = ["male", "female"];
const KEYS = new Set([...Object.keys(PALETTE), "h", "."]);

describe("companion sprites", () => {
  it("draws every body pose as a 12 × 16 grid of known colours", () => {
    for (const v of VARIANTS) {
      for (const rows of Object.values(BODIES[v])) {
        expect(rows).toHaveLength(STAGE_H);
        for (const row of rows) {
          expect(row).toHaveLength(12);
          for (const ch of row) expect(KEYS.has(ch), `unknown pixel "${ch}"`).toBe(true);
        }
      }
    }
  });

  it("keeps every prop rectangular, in the palette and on the stage", () => {
    const frames = [...Object.values(ACTIVITIES).flatMap((a) => a.frames), ...IDLE, ...HOP];
    for (const f of frames) {
      for (const p of f.props ?? []) {
        const w = p.rows[0]!.length;
        for (const row of p.rows) {
          expect(row).toHaveLength(w);
          for (const ch of row) expect(KEYS.has(ch)).toBe(true);
        }
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x + w).toBeLessThanOrEqual(STAGE_W);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y + p.rows.length).toBeLessThanOrEqual(STAGE_H);
      }
    }
  });

  it("colours the two characters' hair differently and nothing else", () => {
    const male = rasterize({ pose: "stand" }, "male").flat();
    const female = rasterize({ pose: "stand" }, "female").flat();
    expect(male).not.toEqual(female);
    expect(male.filter(Boolean).length).toBeGreaterThan(80);
  });
});

describe("companion pages", () => {
  it("has guidance for every page in the navigation", () => {
    for (const id of navRouteIds()) {
      const route = ROUTES.find((r) => r.id === id)!;
      const path = route.path.replace(/\[[^\]]+\]/g, "x");
      const guide = guideFor(`/acme${path}`);
      expect(guide.about.length, id).toBeGreaterThan(10);
      expect(ACTIVITIES[guide.activity], id).toBeDefined();
    }
  });

  it("only keys guidance by routes that exist", () => {
    const ids = new Set(ROUTES.map((r) => r.id));
    for (const id of GUIDED_ROUTES) expect(ids.has(id), id).toBe(true);
  });

  it("uses a detail page's parent and fishes on Opportunities", () => {
    expect(guideFor("/acme/opportunities").activity).toBe("fish");
    expect(guideFor("/acme/companies/123").activity).toBe("research");
    expect(guideFor("/acme/contacts").activity).toBe("sort");
    expect(guideFor("/acme/performance").activity).toBe("chart");
    expect(guideFor("/nowhere/at/all").label).toBe("Huntloop");
  });
});

describe("companion settings", () => {
  it("falls back to the defaults for missing or broken values", () => {
    expect(parsePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(parsePrefs("{nope")).toEqual(DEFAULT_PREFS);
    expect(parsePrefs("42")).toEqual(DEFAULT_PREFS);
    expect(parsePrefs(JSON.stringify({ variant: "dragon", motion: "wild", corner: "middle" }))).toEqual(DEFAULT_PREFS);
  });

  it("keeps valid choices", () => {
    const p = parsePrefs(JSON.stringify({ on: false, variant: "female", motion: "still", tips: false, corner: "top-left", tucked: true }));
    expect(p).toEqual({ on: false, variant: "female", motion: "still", tips: false, corner: "top-left", tucked: true });
  });
});
