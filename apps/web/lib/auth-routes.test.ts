import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * The two auth route handlers, end to end through their own code (pass 23,
 * A20): every branch of the callback, and the sign-out that must always
 * leave this browser without its session.
 *
 * Supabase and the cookie store are replaced; what is under test is which
 * redirect each case produces and which cookies leave.
 */

const jar = new Map<string, string>();
const deleted: string[] = [];
const auth = {
  exchange: { error: null as null | { code: string } },
  signOut: { error: null as null | { code: string; status: number } },
  signOutScope: "" as string | undefined,
};

vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => jar.set(name, value),
    delete: (name: string) => {
      deleted.push(name);
      jar.delete(name);
    },
  }),
}));

vi.mock("@huntloop/db", () => ({
  createTenantClient: () => ({
    auth: {
      exchangeCodeForSession: async () => ({ error: auth.exchange.error }),
      signOut: async (opts?: { scope?: string }) => {
        auth.signOutScope = opts?.scope;
        return { error: auth.signOut.error };
      },
    },
  }),
}));

vi.mock("./data/landing", () => ({
  landingPath: async (_db: unknown, next: string) => (next !== "/" ? next : "/acme/dashboard"),
}));

const { GET: callback } = await import("../app/auth/callback/route");
const { POST: signOut } = await import("../app/auth/signout/route");

const at = (path: string) => new NextRequest(new URL(path, "https://huntloop.test"));
const where = (res: Response) => {
  const url = new URL(res.headers.get("location")!);
  return url.pathname + url.search;
};

beforeEach(() => {
  jar.clear();
  deleted.length = 0;
  auth.exchange.error = null;
  auth.signOut.error = null;
  auth.signOutScope = "";
});

describe("auth/callback", () => {
  it("lands a fresh session where the resolver says", async () => {
    expect(where(await callback(at("/auth/callback?code=c1")))).toBe("/acme/dashboard");
  });

  it("honours a safe next and refuses an unsafe one", async () => {
    expect(where(await callback(at("/auth/callback?code=c1&next=%2Facme%2Finbox")))).toBe("/acme/inbox");
    expect(where(await callback(at("/auth/callback?code=c1&next=%2F%2Fevil.example")))).toBe("/acme/dashboard");
  });

  it("explains each failure in its own words", async () => {
    expect(where(await callback(at("/auth/callback")))).toBe("/login?error=missing_code");
    expect(where(await callback(at("/auth/callback?error=access_denied&error_code=otp_expired")))).toBe("/login?error=invalid_link");
    expect(where(await callback(at("/auth/callback?error=access_denied")))).toBe("/login?error=incomplete");
    auth.exchange.error = { code: "pkce_code_verifier_not_found" };
    expect(where(await callback(at("/auth/callback?code=c1")))).toBe("/login?error=other_device");
    auth.exchange.error = { code: "flow_state_expired" };
    expect(where(await callback(at("/auth/callback?code=c1")))).toBe("/login?error=invalid_link");
  });

  it("does not spend a token-hash link on a GET: it forwards to the confirm page", async () => {
    const res = await callback(at("/auth/callback?next=%2Facme%2Finbox&token_hash=pkce_0123456789abcdef&type=email"));
    expect(where(res)).toBe("/login/confirm?token_hash=pkce_0123456789abcdef&type=email&next=%2Facme%2Finbox");
  });
});

describe("auth/signout", () => {
  const post = (next?: string) => {
    const body = new FormData();
    if (next) body.set("next", next);
    return signOut(new NextRequest(new URL("/auth/signout", "https://huntloop.test"), { method: "POST", body }));
  };

  it("signs out this session only", async () => {
    await post();
    expect(auth.signOutScope).toBe("local");
  });

  it("deletes the session cookies even when the auth server refuses", async () => {
    jar.set("sb-p-auth-token.0", "x").set("sb-p-auth-token.1", "y").set("huntloop.org", "acme").set("hl-theme", "dark");
    auth.signOut.error = { code: "unexpected_failure", status: 500 };
    const res = await post();
    expect(deleted.sort()).toEqual(["huntloop.org", "sb-p-auth-token.0", "sb-p-auth-token.1"]);
    expect(jar.has("hl-theme")).toBe(true);
    expect(res.status).toBe(303);
    expect(where(res)).toBe("/login");
  });

  it("returns an invitee to sign-up with their invitation, and 'another account' to its page", async () => {
    expect(where(await post("/invite/abc"))).toBe("/signup?next=%2Finvite%2Fabc");
    expect(where(await post("/signup"))).toBe("/signup");
    expect(where(await post("https://evil.example"))).toBe("/login");
  });
});
