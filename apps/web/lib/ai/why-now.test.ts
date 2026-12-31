import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * When "why now" asks a model and when the rules answer. The rules are the
 * floor: no path here may end in a refusal, because the question always has a
 * free, true answer.
 */

const runTask = vi.fn();
const allowance = vi.fn();
const rate = vi.fn();
const counted = vi.fn();

vi.mock("@huntloop/ai", async (importActual) => ({
  ...(await importActual<typeof import("@huntloop/ai")>()),
  runTask: (...args: unknown[]) => runTask(...args),
}));
vi.mock("../data/icp", () => ({
  getActiveIcp: async () => ({ data: { sells: "Quantum-resistant custody", segments: [], sizes: [], regions: [], triggers: ["Raised a funding round"], exclusions: [] } }),
}));
vi.mock("./recorder", () => ({ resolveRecorder: async () => ({ ok: true, recorder: {}, orgId: "org", recorded: true, db: {} }) }));
vi.mock("./memory", () => ({ memoryFor: async () => undefined }));
vi.mock("./budget", () => ({ withinAiBudget: () => allowance(), countAiRun: (...args: unknown[]) => counted(...args) }));
vi.mock("../rate-limit", () => ({ consumeRateLimit: () => rate() }));

const { whyNow } = await import("./why-now");

const today = new Date().toISOString();
const claim = "Acme is accelerating its migration to post-quantum cryptography.";
const evidence = [{ claim, kind: "fact" as const, confidence: "high" as const, sourceUrl: "https://acme.test/announcement/x", excerpt: null, eventDate: today }];
const ask = (over: Partial<Parameters<typeof whyNow>[1]> = {}) => whyNow("acme", { companyName: "Acme", canonicalDomain: "acme.test", priority: "warm", evidence, ...over });
const answer = { hasReason: true, reason: "It is moving to post-quantum signing, which is what you sell.", urgency: "this_month", confidence: "medium", basedOn: [claim] };

beforeEach(() => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test");
  vi.stubEnv("HUNTLOOP_WHY_NOW_MODEL", "");
  runTask.mockReset().mockResolvedValue({ output: answer });
  allowance.mockReset().mockResolvedValue({ allowed: true });
  rate.mockReset().mockResolvedValue({ allowed: true });
  counted.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("whyNow", () => {
  it("asks the model when something recent is on file, with its date and today's", async () => {
    const result = await ask();
    expect(result).toMatchObject({ ok: true, result: { source: "live", whyNow: answer } });
    expect(runTask.mock.calls[0]?.[1]).toMatchObject({ today: today.slice(0, 10), evidence: [{ eventDate: today }] });
    expect(counted).toHaveBeenCalledOnce();
  });

  it.each([
    ["nothing recent is on file", { evidence: [{ ...evidence[0]!, eventDate: "2024-01-01T00:00:00Z" }] }],
    ["nothing is dated", { evidence: [{ ...evidence[0]!, eventDate: null }] }],
    ["the company is a poor fit", { priority: "ignore" as const }],
  ])("spends nothing when %s", async (_name, over) => {
    expect(await ask(over)).toMatchObject({ ok: true, result: { source: "rules", whyNow: { hasReason: false } } });
    expect(runTask).not.toHaveBeenCalled();
  });

  it.each([
    ["the allowance is used", () => allowance.mockResolvedValue({ allowed: false })],
    ["it was asked too often", () => rate.mockResolvedValue({ allowed: false })],
    ["the model is switched off", () => vi.stubEnv("HUNTLOOP_WHY_NOW_MODEL", "off")],
    ["there is no key", () => vi.stubEnv("ANTHROPIC_API_KEY", "")],
  ])("answers by rules, without a call, when %s", async (_name, arrange) => {
    arrange();
    expect(await ask()).toMatchObject({ ok: true, result: { source: "rules", metered: false } });
    expect(runTask).not.toHaveBeenCalled();
  });

  it("answers by rules when the call fails", async () => {
    runTask.mockRejectedValue(new Error("429"));
    expect(await ask()).toMatchObject({ ok: true, result: { source: "rules" } });
  });

  it("does not keep a reason that rests on nothing recent", async () => {
    const old = { ...evidence[0]!, claim: "Was founded in 2014.", eventDate: null };
    runTask.mockResolvedValue({ output: { ...answer, basedOn: [old.claim] } });
    expect(await ask({ evidence: [...evidence, old] })).toMatchObject({ ok: true, result: { source: "rules" } });
  });
});
