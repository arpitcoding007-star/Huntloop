import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "../proxy";

/** The home page through the real proxy, on a deployment with a database. */
const asked: string[] = [];
beforeEach(() => {
  asked.length = 0;
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "key");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://huntloop.example");
  vi.stubGlobal("fetch", async (url: string | URL | Request) => {
    asked.push(String(url instanceof Request ? url.url : url));
    return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
const get = (path: string, cookie = "") => proxy(new NextRequest(`https://huntloop.example${path}`, { headers: { host: "huntloop.example", cookie } }));

describe("the home page in the proxy", () => {
  it("reaches a signed-out visitor without a call to the database, still with its security policy", async () => {
    const res = await get("/", "hl-theme=dark");
    expect(asked).toEqual([]);
    expect(res.headers.get("x-middleware-next")).toBe("1");
    expect([...res.headers.keys()].some((k) => k.startsWith("content-security-policy"))).toBe(true);
  });
  it("asks as before for a visitor with a session, and for every workspace page", async () => {
    await get("/", "sb-p-auth-token=x");
    expect(asked.length).toBeGreaterThan(0);
    asked.length = 0;
    const res = await get("/acme/dashboard");
    expect(res.headers.get("location") ?? "").toContain("/login");
  });
});
