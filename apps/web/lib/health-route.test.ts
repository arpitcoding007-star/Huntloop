import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * PROD-007: /api/health listed which integrations and secrets were missing to
 * anyone. The public answer is now ok, version and commit; the report needs
 * the cron secret.
 */
vi.mock("@huntloop/jobs", () => ({
  cronSecret: () => process.env.CRON_SECRET?.trim() || null,
  lastSweepSeconds: async () => 30,
  oldestDueSeconds: async () => 0,
}));
vi.mock("../lib/schema", () => ({
  LATEST_MIGRATION: "0099",
  isProductionDeployment: () => true,
  probeSchema: async () => "complete",
  supabaseEnv: () => ({ url: "https://example.supabase.co", key: "k" }),
}));

const { GET } = await import("../app/api/health/route");
const ask = (authorization?: string) =>
  GET(new Request("https://huntloop.test/api/health", { headers: authorization ? { authorization } : {} }));

afterEach(() => {
  delete process.env.CRON_SECRET;
});

describe("/api/health", () => {
  it("tells anyone only whether it is healthy, and which version", async () => {
    process.env.CRON_SECRET = "s3cret";
    const body = await (await ask()).json();
    expect(Object.keys(body).sort()).toEqual(["commit", "detail", "ok", "production", "version"]);
    expect(JSON.stringify(body)).not.toMatch(/apollo|anthropic|cronSecret/);
  });

  it("gives the full report to a caller with the cron secret", async () => {
    process.env.CRON_SECRET = "s3cret";
    const body = await (await ask("Bearer s3cret")).json();
    expect(body.jobs.cronSecret).toBe(true);
    expect(body.integrations).toBeDefined();
  });

  it("a wrong secret is the public answer", async () => {
    process.env.CRON_SECRET = "s3cret";
    const body = await (await ask("Bearer nope")).json();
    expect(body.integrations).toBeUndefined();
  });
});
