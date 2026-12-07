import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * ML-60. CRM-003 forgets the saved HubSpot ids when a workspace connects a
 * different portal. Disconnecting deletes the connection row, portal and all,
 * so disconnect-then-connect-another-portal kept the old ids, and the next
 * sync would PATCH ids the new portal has never seen. The portal now survives
 * in the disconnection's activity-log entry.
 */
const ORG_ID = "00000000-0000-4000-8000-000000000001";

interface Call {
  table: string;
  verb: string;
  payload?: unknown;
}
let calls: Call[] = [];
let responses: Record<string, { data: unknown; error: null }> = {};

function fakeDb() {
  return {
    rpc(fn: string, args: unknown) {
      calls.push({ table: fn, verb: "rpc", payload: args });
      return Promise.resolve({ data: null, error: null });
    },
    from(table: string) {
      const call: Call = { table, verb: "select" };
      calls.push(call);
      const chain: Record<string, unknown> = {};
      for (const m of ["select", "eq", "is", "not", "in", "order", "limit", "maybeSingle", "single"]) {
        chain[m] = () => chain;
      }
      for (const verb of ["delete", "upsert", "update", "insert"]) {
        chain[verb] = (payload?: unknown) => {
          call.verb = verb;
          call.payload = payload;
          return chain;
        };
      }
      chain.then = (resolve: (v: unknown) => unknown) =>
        Promise.resolve(responses[`${call.verb}:${table}`] ?? { data: null, error: null }).then(resolve);
      return chain;
    },
  };
}

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
let hubId: string | null = "222";
vi.mock("@huntloop/crm", () => ({
  verifyHubspotToken: async () => ({ ok: true, detail: "" }),
  getHubId: async () => hubId,
  REQUIRED_SCOPES: ["crm.objects.deals.write"],
}));
vi.mock("@huntloop/db", async (importActual) => ({
  ...(await importActual<typeof import("@huntloop/db")>()),
  encryptSecret: (s: string) => `sealed:${s}`,
}));
vi.mock("./org", async (importActual) => ({
  ...(await importActual<typeof import("./org")>()),
  currentUserId: async () => "user-1",
  mutate: (_org: string, _caller: string, run: (ctx: unknown) => unknown) =>
    run({ db: fakeDb(), orgId: ORG_ID, viewer: { kind: "member", orgId: ORG_ID, role: "admin" } }),
}));

const actions = () => import("../../app/(app)/[org]/settings/integrations/actions");
const token = "test-token-not-a-secret";

beforeEach(() => {
  calls = [];
  responses = {};
  hubId = "222";
});

describe("HubSpot reconnect — ML-60", () => {
  it("forgets the old portal's ids when a different portal connects after a disconnect", async () => {
    responses["select:hubspot_connections"] = { data: null, error: null };
    responses["select:audit_logs"] = { data: { meta: { provider: "hubspot", hub_id: "111" } }, error: null };
    const { connectHubspotAction } = await actions();
    const res = await connectHubspotAction("acme", token);
    expect(res.ok).toBe(true);
    expect(calls.some((c) => c.table === "external_ids" && c.verb === "delete")).toBe(true);
  });

  it("keeps them when the same portal reconnects", async () => {
    responses["select:hubspot_connections"] = { data: null, error: null };
    responses["select:audit_logs"] = { data: { meta: { provider: "hubspot", hub_id: "222" } }, error: null };
    const { connectHubspotAction } = await actions();
    expect((await connectHubspotAction("acme", token)).ok).toBe(true);
    expect(calls.some((c) => c.table === "external_ids" && c.verb === "delete")).toBe(false);
  });

  it("refuses a token whose portal cannot be read, saving nothing (CRM-105)", async () => {
    hubId = null;
    const { connectHubspotAction } = await actions();
    expect((await connectHubspotAction("acme", token)).ok).toBe(false);
    expect(calls.some((c) => c.table === "hubspot_connections" && c.verb === "upsert")).toBe(false);
  });

  it("forgets the ids when the old connection never recorded its portal (CRM-105)", async () => {
    responses["select:hubspot_connections"] = { data: { hub_id: null }, error: null };
    const { connectHubspotAction } = await actions();
    expect((await connectHubspotAction("acme", token)).ok).toBe(true);
    expect(calls.some((c) => c.table === "external_ids" && c.verb === "delete")).toBe(true);
  });

  it("records the portal on the disconnection", async () => {
    responses["delete:hubspot_connections"] = { data: [{ hub_id: "111" }], error: null };
    const { disconnectHubspotAction } = await actions();
    expect((await disconnectHubspotAction("acme")).ok).toBe(true);
    const audit = calls.find((c) => c.verb === "rpc")?.payload as { p_meta: unknown };
    expect(audit.p_meta).toEqual({ provider: "hubspot", hub_id: "111" });
  });
});
