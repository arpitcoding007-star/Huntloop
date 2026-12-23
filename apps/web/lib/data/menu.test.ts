import { beforeEach, describe, expect, it, vi } from "vitest";

/** What the menu asks, how often, and what it does when it is not answered. */
const state = { rows: {} as Record<string, unknown>, asked: [] as string[], live: true, viewer: "member" };
const down = { data: null, error: { message: "upstream connect error", code: "" } };
const db = {
  from: (table: string) => {
    state.asked.push(table);
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "neq", "is", "limit"]) q[m] = () => q;
    q.then = (done: (v: unknown) => unknown) => Promise.resolve(state.rows[table] ?? { data: [], error: null }).then(done);
    return q;
  },
};
vi.mock("react", async (real) => ({ ...(await real<object>()), cache: (f: unknown) => f }));
vi.mock("./source", () => ({ resolveDataSource: async () => ({ db: state.live ? db : null, source: "live" }) }));
vi.mock("./membership", () => ({ currentViewer: async () => (state.viewer === "member" ? { kind: "member", orgId: "org1", role: "owner" } : null) }));
vi.mock("./org", () => ({ requestUserId: async () => "u1" }));

const { forgetMenuForTests, menuHolds } = await import("./menu");
beforeEach(() => {
  forgetMenuForTests();
  Object.assign(state, { rows: {}, asked: [], live: true, viewer: "member" });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("menuHolds", () => {
  it("holds nothing in a new workspace, and names what it finds", async () => {
    expect(await menuHolds("acme")).toEqual([]);
    state.rows.competitors = { data: [{ id: "c1" }], error: null };
    expect(await menuHolds("acme")).toEqual(["competitors"]);
  });
  it("does not ask again about what it has found", async () => {
    state.rows.people = { data: [{ id: "p1" }], error: null };
    await menuHolds("acme");
    state.asked.length = 0;
    expect(await menuHolds("acme")).toEqual(["people"]);
    expect(state.asked).not.toContain("people");
    expect(state.asked).toContain("competitors");
  });
  it("shows everything rather than hide a page because a read failed", async () => {
    state.rows.competitors = down;
    expect(await menuHolds("acme")).toBeNull();
  });
  it("shows everything in the demo", async () => {
    state.live = false;
    expect(await menuHolds("demo")).toBeNull();
    expect(state.asked).toEqual([]);
  });
});
