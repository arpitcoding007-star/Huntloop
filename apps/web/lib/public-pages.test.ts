import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "../proxy";

/**
 * Every page of the public site, through the real guard, as a visitor with no
 * account on a deployment with a database.
 *
 * `/remove` says "no account needed" and was left off the guard's list, so in
 * production it answered "not found" to everybody it was written for, while
 * every test that ran without a database passed. Read from the folders, so a
 * page added later is asked the same question.
 */
const dir = fileURLToPath(new URL("../app/(marketing)/", import.meta.url));

function pages(folder = dir, path = ""): string[] {
  const here = existsSync(`${folder}page.tsx`) ? [path || "/"] : [];
  const below = readdirSync(folder, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith("_"))
    .flatMap((e) => pages(`${folder}${e.name}/`, `${path}/${e.name.startsWith("[") ? "example" : e.name}`));
  return [...here, ...below];
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "key");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://huntloop.example");
  vi.stubGlobal("fetch", async () => new Response("[]", { status: 200, headers: { "content-type": "application/json" } }));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
const get = (path: string) => proxy(new NextRequest(`https://huntloop.example${path}`, { headers: { host: "huntloop.example" } }));

describe("the public site, signed out", () => {
  it("finds the pages it is about to check", () => {
    expect(pages()).toEqual(expect.arrayContaining(["/", "/remove", "/contact", "/privacy", "/pricing", "/for/example"]));
  });

  it.each(pages())("lets a visitor through to %s", async (path) => {
    const res = await get(path);
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("x-middleware-rewrite")).toBeNull();
  });

  it("still asks for a sign-in on a workspace that has the same name as a page", async () => {
    for (const path of ["/contact/dashboard", "/find/dashboard"]) {
      expect((await get(path)).headers.get("location") ?? "").toContain("/login");
    }
  });
});
