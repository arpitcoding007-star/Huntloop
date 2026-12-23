import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The contact page: when it exists, where a message goes, and what a visitor is told. */
let ip = "203.0.113.1";
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": ip }) }));

const { contactFormOpen, contactOpen, createContactLimiter, PER_DAY, PER_VISITOR_PER_HOUR } = await import("./contact");
const { IDENTITY } = await import("./legal");
const { sendContactMessage } = await import("../app/(marketing)/contact/actions");

type Sent = { body: Record<string, unknown>; key: string | null };
let sent: Sent[] = [];
let answer = () => new Response(JSON.stringify({ id: "re_1" }), { status: 200 });
let visitor = 0;

beforeEach(() => {
  sent = [];
  answer = () => new Response(JSON.stringify({ id: "re_1" }), { status: 200 });
  /* The limiter lives as long as the process: each test is a new visitor. */
  ip = `203.0.113.${++visitor}`;
  vi.stubEnv("CONTACT_INBOX", "inbox@huntloop.test");
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.stubEnv("EMAIL_FROM", "Huntloop <hello@huntloop.test>");
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    sent.push({ body: JSON.parse(String(init.body)), key: new Headers(init.headers).get("idempotency-key") });
    return answer();
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const ask = (over: Partial<Parameters<typeof sendContactMessage>[0]> = {}) =>
  sendContactMessage({ email: "Ana@Example.com ", topic: "product", message: "Do you read Portuguese sites?", extra: "", ...over });

describe("when the contact page exists", () => {
  it.each(["CONTACT_INBOX", "RESEND_API_KEY", "EMAIL_FROM"])("closes the form without %s", (name) => {
    expect(contactFormOpen()).toBe(true);
    vi.stubEnv(name, " ");
    expect(contactFormOpen()).toBe(false);
    expect(contactOpen()).toBe(Boolean(IDENTITY.contactEmail));
  });
});

describe("sending a message", () => {
  it("goes to our inbox only, and a reply goes to the visitor", async () => {
    expect(await ask()).toEqual({ ok: true, email: "ana@example.com" });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.body).toMatchObject({ to: ["inbox@huntloop.test"], reply_to: "ana@example.com" });
    expect(String(sent[0]!.body.subject)).toContain("A question about Huntloop");
    expect(String(sent[0]!.body.text)).toContain("Do you read Portuguese sites?");
  });

  it("escapes what a stranger typed", async () => {
    await ask({ message: "Hello <img src=x onerror=alert(1)> there\nsecond line" });
    expect(String(sent[0]!.body.html)).not.toContain("<img src=x");
    expect(String(sent[0]!.body.html)).toContain("second line");
  });

  it("carries one key for the same words, so pressing twice arrives once", async () => {
    await ask();
    await ask();
    await ask({ message: "Something quite different" });
    expect(sent[0]!.key).toBe(sent[1]!.key);
    expect(sent[2]!.key).not.toBe(sent[0]!.key);
  });

  it("names the field that is wrong, and sends nothing", async () => {
    const res = await ask({ email: "ana@", message: "Hi" });
    expect(res).toMatchObject({ ok: false, fieldErrors: { email: expect.any(String), message: expect.any(String) } });
    expect(await ask({ topic: "nonsense" })).toMatchObject({ ok: false });
    expect(sent).toHaveLength(0);
  });

  it("never says sent when it was not", async () => {
    answer = () => new Response("no", { status: 422 });
    expect(await ask()).toMatchObject({ ok: false, error: expect.stringContaining("not sent") });
    vi.stubEnv("CONTACT_INBOX", "");
    expect(await ask()).toMatchObject({ ok: false });
    expect(sent).toHaveLength(1);
  });

  it("never tells a visitor which inbox it is", async () => {
    answer = () => new Response("no", { status: 500 });
    expect(JSON.stringify(await ask())).not.toContain("inbox@huntloop.test");
  });

  it("refuses a script that filled the hidden field", async () => {
    expect(await ask({ extra: "https://spam.example" })).toMatchObject({ ok: false });
    expect(sent).toHaveLength(0);
  });

  it("stops one visitor after a few, but not for sends that failed", async () => {
    answer = () => new Response("no", { status: 500 });
    for (let i = 0; i < PER_VISITOR_PER_HOUR + 2; i++) await ask();
    answer = () => new Response(JSON.stringify({ id: "re_1" }), { status: 200 });
    for (let i = 0; i < PER_VISITOR_PER_HOUR; i++) expect(await ask()).toMatchObject({ ok: true });
    const count = sent.length;
    expect(await ask()).toMatchObject({ ok: false, error: expect.stringContaining("try again in an hour") });
    expect(sent).toHaveLength(count);
  });
});

describe("the limit", () => {
  it("is per visitor for an hour, and for everybody for a day", () => {
    let now = 0;
    const limiter = createContactLimiter(() => now);
    for (let i = 0; i < PER_VISITOR_PER_HOUR; i++) expect(limiter.take("a")).toBe(true);
    expect(limiter.take("a")).toBe(false);
    now += 3_600_001;
    expect(limiter.take("a")).toBe(true);
    for (let i = PER_VISITOR_PER_HOUR + 1; i < PER_DAY; i++) expect(limiter.take(`v${i}`)).toBe(true);
    expect(limiter.take("new")).toBe(false);
    now += 24 * 3_600_000;
    expect(limiter.take("new")).toBe(true);
  });
});
