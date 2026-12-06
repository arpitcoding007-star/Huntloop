import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * ML-62. At the seat limit, inviting an address that already holds a live
 * invitation replaces that invitation (the old link is revoked), so it takes
 * no new seat. It was refused with the seat-limit message all the same.
 */
const ORG_ID = "00000000-0000-4000-8000-000000000001";

let pendingForAddress = 0;
let inserted = false;

function fakeDb() {
  return {
    auth: { getUser: async () => ({ data: { user: { id: "user-1" } } }) },
    rpc(fn: string) {
      if (fn === "org_seats") return Promise.resolve({ data: [{ used: 2, quota: 2, allowed: false }], error: null });
      return Promise.resolve({ data: null, error: null });
    },
    from(table: string) {
      let verb = "select";
      const chain: Record<string, unknown> = {};
      for (const m of ["select", "eq", "is", "gt", "not", "in", "order", "limit", "maybeSingle", "single"]) {
        chain[m] = () => chain;
      }
      for (const v of ["update", "insert", "delete", "upsert"]) {
        chain[v] = () => {
          verb = v;
          if (table === "invitations" && v === "insert") inserted = true;
          return chain;
        };
      }
      chain.then = (resolve: (v: unknown) => unknown) => {
        if (table === "invitations" && verb === "select")
          return Promise.resolve({ data: null, count: pendingForAddress, error: null }).then(resolve);
        if (table === "invitations" && verb === "insert")
          return Promise.resolve({
            data: { id: "inv-2", token: "tok", expires_at: "2027-01-01T00:00:00Z" },
            error: null,
          }).then(resolve);
        return Promise.resolve({ data: null, count: 0, error: null }).then(resolve);
      };
      return chain;
    },
  };
}

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@huntloop/jobs", () => ({
  assignedEmail: () => ({}),
  invitationEmail: () => ({}),
  isEmailConfigured: () => false,
  sendEmail: async () => ({ ok: false }),
}));
vi.mock("./org", async (importActual) => ({
  ...(await importActual<typeof import("./org")>()),
  mutate: (_org: string, _caller: string, run: (ctx: unknown) => unknown) =>
    run({ db: fakeDb(), orgId: ORG_ID, viewer: { kind: "member", orgId: ORG_ID, role: "admin" } }),
}));

const actions = () => import("../../app/(app)/[org]/team/actions");

beforeEach(() => {
  pendingForAddress = 0;
  inserted = false;
});

describe("inviting at the seat limit — ML-62", () => {
  it("refuses a new person", async () => {
    const { inviteMemberAction } = await actions();
    const res = await inviteMemberAction("acme", { email: "new@example.com", role: "member" });
    expect(res.ok).toBe(false);
    expect(inserted).toBe(false);
  });

  it("lets a live invitation be replaced, since it keeps its own seat", async () => {
    pendingForAddress = 1;
    const { inviteMemberAction } = await actions();
    const res = await inviteMemberAction("acme", { email: "pending@example.com", role: "admin" });
    expect(res.ok).toBe(true);
    expect(inserted).toBe(true);
  });
});
