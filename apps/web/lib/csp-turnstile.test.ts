import { afterEach, describe, expect, it, vi } from "vitest";

/** The CSP opens to Cloudflare only while a Turnstile site key is set (pass 23, A11). */
describe("CSP and Turnstile", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("allows no frames without a site key", async () => {
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "");
    const { buildCsp } = await import("./csp");
    const policy = buildCsp("n").policy;
    expect(policy).toContain("frame-src 'none'");
    expect(policy).not.toContain("challenges.cloudflare.com");
  });

  it("allows the challenge frame and its calls with one", async () => {
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "0x4AAAAAAA");
    const { buildCsp } = await import("./csp");
    const policy = buildCsp("n").policy;
    expect(policy).toMatch(/frame-src https:\/\/challenges\.cloudflare\.com(;|$)/);
    expect(policy).toMatch(/connect-src[^;]*https:\/\/challenges\.cloudflare\.com/);
  });
});
