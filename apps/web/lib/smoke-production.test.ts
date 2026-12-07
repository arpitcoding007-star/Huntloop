import { describe, expect, it } from "vitest";
import { healthProblems } from "../../../scripts/smoke-production.mjs";

/** TEST-103: a red smoke run says what to fix, from /api/health's own fields. */
describe("healthProblems", () => {
  it("is empty when production says it is healthy", () => {
    expect(healthProblems({ ok: true })).toEqual([]);
  });

  it("names an engine that has never run and the missing secret behind it", () => {
    const problems: string[] = healthProblems({
      ok: false,
      siteUrl: "https://huntloop.pro",
      database: { schema: "complete", serviceKey: true },
      jobs: { queue: "ok", heartbeat: "never", cronSecret: false },
      credentialEncryption: false,
    });
    expect(problems).toEqual([
      "CRON_SECRET is not set, so the engine's tick is refused",
      "the job engine has never run: no tick has reached production",
      "MAILBOX_ENCRYPTION_KEY is not set",
    ]);
  });

  it("asks for the secret when health gives only the public answer (PROD-007)", () => {
    expect(healthProblems({ ok: false, version: "0.9.1", commit: "abc1234" })[0]).toMatch(/CRON_SECRET repository secret/);
  });

  it("refuses an answer that is not health JSON", () => {
    expect(healthProblems(null)).toEqual(["/api/health did not answer with its usual JSON"]);
  });
});
