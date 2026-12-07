import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * SEC-004 (audit pass 24): an emailed sign-in link stops on a page that says
 * which account the browser is now in, and says when it replaced another.
 */

const state = {
  users: [] as (string | null)[],
  verifyError: null as null | { code: string },
};

vi.mock("next/headers", () => ({
  cookies: async () => ({ getAll: () => [], set: () => undefined, delete: () => undefined }),
  headers: async () => new Headers(),
}));

vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { to });
  },
}));

vi.mock("@huntloop/db", () => ({
  createTenantClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: (() => { const id = state.users.shift() ?? null; return id ? { id } : null; })() } }),
      verifyOtp: async () => ({ error: state.verifyError }),
    },
  }),
}));

vi.mock("./data/landing", () => ({
  landingPath: async (_db: unknown, next: string) => (next !== "/" ? next : "/acme/dashboard"),
}));

const { confirmEmailLink } = await import("../app/(auth)/actions");

const form = (type: string, next = "/") => {
  const f = new FormData();
  f.set("token_hash", "pkce_0123456789abcdef");
  f.set("type", type);
  f.set("next", next);
  return f;
};

async function landing(f: FormData): Promise<string> {
  try {
    await confirmEmailLink(f);
  } catch (e) {
    return (e as { to?: string }).to ?? String(e);
  }
  return "no redirect";
}

beforeEach(() => {
  state.users = [];
  state.verifyError = null;
});

describe("confirmEmailLink", () => {
  it("stops on the signed-in page, carrying where to go next", async () => {
    state.users = [null, "u1"];
    expect(await landing(form("magiclink", "/acme/inbox"))).toBe("/login/signed-in?next=%2Facme%2Finbox");
  });

  it("says so when the link replaced another account", async () => {
    state.users = ["victim", "attacker"];
    expect(await landing(form("magiclink", "/attacker/settings/integrations"))).toBe(
      "/login/signed-in?next=%2Fattacker%2Fsettings%2Fintegrations&switched=1",
    );
  });

  it("does not call the same account a switch", async () => {
    state.users = ["u1", "u1"];
    expect(await landing(form("email"))).toBe("/login/signed-in?next=%2Facme%2Fdashboard");
  });

  it("confirming a new address goes straight on: it is the same account", async () => {
    state.users = ["u1", "u1"];
    expect(await landing(form("email_change", "/acme/settings/you"))).toBe("/acme/settings/you");
  });

  it("a refused link goes back to sign-in", async () => {
    state.verifyError = { code: "otp_expired" };
    expect(await landing(form("magiclink"))).toBe("/login?error=invalid_link");
  });
});
