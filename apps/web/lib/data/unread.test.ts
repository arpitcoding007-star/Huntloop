import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * What the app does when the database does not answer. Each of these used to
 * take the silence for "nothing there": a member's workspace was not found, a
 * returning person was sent to set up another one, and a settings form opened
 * on defaults that the next save wrote over the real values.
 */
const down = { data: null, count: null, error: { message: "upstream connect error", code: "", details: null } };
const none = { data: null, count: 0, error: null };
const state = { answers: {} as Record<string, unknown>, writes: [] as string[], cookie: undefined as string | undefined };

function table(name: string) {
  let verb = "select";
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq", "neq", "is", "in", "or", "order", "limit", "not", "gt", "gte", "match", "single", "maybeSingle"]) q[m] = () => q;
  for (const m of ["insert", "update", "upsert", "delete"]) q[m] = () => ((verb = m), q);
  q.then = (done: (v: unknown) => unknown) => {
    if (verb !== "select") state.writes.push(`${verb} ${name}`);
    return Promise.resolve(state.answers[`${verb} ${name}`] ?? state.answers[name] ?? none).then(done);
  };
  return q;
}
const db = {
  auth: { getUser: async () => ({ data: { user: { id: "u1", email: "ada@acme.test" } } }), getSession: async () => ({ data: { session: null } }) },
  from: table,
  rpc: (fn: string) => {
    state.writes.push(`rpc ${fn}`);
    return Promise.resolve(state.answers[fn] ?? none);
  },
};
vi.mock("react", async (real) => ({ ...(await real<object>()), cache: (f: unknown) => f }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (state.cookie ? { value: state.cookie } : undefined), getAll: () => [] }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("./source", () => ({
  resolveDataSource: async () => ({ db, source: "live" }),
  load: async (live: (d: unknown) => Promise<unknown>) => ({ data: await live(db), source: "live" }),
}));
vi.mock("./onboarding-schema", () => ({ hasOnboardingSchema: async () => true, hasProfileDetailsSchema: async () => true }));

const { must, optional, ReadFailed } = await import("@huntloop/db");
const member = { data: { id: "org1", memberships: [{ role: "owner", user_id: "u1" }] }, error: null };
const failsWith = (what: RegExp) => expect.objectContaining({ name: "ReadFailed", message: expect.stringMatching(what) });

beforeEach(() => {
  Object.assign(state, { answers: { organizations: member }, writes: [], cookie: undefined });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("must and optional", () => {
  it("hands back an answer, an empty one included", async () => {
    expect(await must(Promise.resolve(none), "x")).toBe(none);
  });
  it("throws a sentence a person can read, without the database's words", async () => {
    const error = await must(Promise.resolve(down), "your products").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ReadFailed);
    expect((error as Error).message).toBe("Huntloop couldn’t read your products just now. Try again in a moment.");
  });
  it("takes a column that is not there yet, or no row for .single(), as an answer", async () => {
    for (const error of [{ message: "m", code: "42703" }, { message: "m", code: "PGRST116", details: "The result contains 0 rows" }]) {
      expect((await must(Promise.resolve({ data: null, error }), "x")).data).toBeNull();
    }
  });
  it("but not two rows where one was asked for", async () => {
    const error = { message: "m", code: "PGRST116", details: "The result contains 2 rows" };
    await expect(must(Promise.resolve({ data: null, error }), "x")).rejects.toThrow();
  });
  it("lets decoration go, with a line in the log", async () => {
    expect((await optional(Promise.resolve(down), "a picture")).data).toBeNull();
    expect(console.error).toHaveBeenCalled();
  });
});

describe("who somebody is", () => {
  it("is not \"not a member\" when the membership cannot be read", async () => {
    const { currentViewer } = await import("./membership");
    state.answers.organizations = down;
    await expect(currentViewer("acme")).rejects.toEqual(failsWith(/this workspace/));
  });
  it("is said in the form, and nothing is saved", async () => {
    const { mutate } = await import("./org");
    state.answers.organizations = down;
    const run = vi.fn();
    expect(await mutate("acme", "x", run)).toMatchObject({ ok: false, error: expect.stringMatching(/couldn’t read this workspace/) });
    expect(run).not.toHaveBeenCalled();
  });
  it("is not \"new here\" when their workspaces cannot be read", async () => {
    const { resolveDestination } = await import("./destination");
    state.answers.memberships = down;
    await expect(resolveDestination()).rejects.toEqual(failsWith(/your workspaces/));
  });
  it("and signing in still lands on a page that can ask again", async () => {
    const { landingPath } = await import("./landing");
    state.answers.memberships = down;
    expect(await landingPath(db as never, "/")).toBe("/orgs?continue=1");
  });
});

describe("a form that would save over what it could not read", () => {
  it("does not open: notifications", async () => {
    const { getNotificationPreferences } = await import("./notifications");
    state.answers.notification_preferences = down;
    await expect(getNotificationPreferences("acme")).rejects.toEqual(failsWith(/notification settings/));
  });
  it("does not open: the assistant's instructions, which a chat may do without", async () => {
    const { getAssistantInstructions, readInstructions } = await import("./assistant-instructions");
    state.answers.assistant_instructions = down;
    await expect(getAssistantInstructions("acme")).rejects.toEqual(failsWith(/instructions/));
    expect(await readInstructions(db as never, "org1", "u1")).toEqual({ mine: "", workspace: "" });
  });
  it("does not open: a project's members", async () => {
    const { listProjectMembers } = await import("./projects");
    state.answers.project_members = down;
    await expect(listProjectMembers(db as never, "p1")).rejects.toEqual(failsWith(/project/));
  });
});

describe("the current project", () => {
  it("unread, never widens a list to every project or files a record under none", async () => {
    const { projectMatchFor, projectForWriteFor } = await import("./projects");
    state.answers.projects = down;
    await expect(projectMatchFor(db as never, "org1")).rejects.toEqual(failsWith(/projects/));
    await expect(projectForWriteFor(db as never, "org1")).rejects.toEqual(failsWith(/projects/));
  });
});

describe("setup", () => {
  it("keeps the workspace's other settings when it cannot read them", async () => {
    const { saveGoalsStep } = await import("./onboarding");
    state.answers["select organizations"] = undefined;
    let asked = 0;
    const from = db.from;
    db.from = (name: string) => {
      /* The membership check reads organizations first, then the step reads its settings. */
      if (name === "organizations" && ++asked > 1) return table("settings-unread");
      return from(name);
    };
    state.answers["settings-unread"] = down;
    const saved = await saveGoalsStep("acme", ["find_companies"] as never, "email" as never).catch((e: unknown) => e);
    db.from = from;
    expect(saved).toMatchObject({ ok: false });
    expect(state.writes).not.toContain("update settings-unread");
  });
});
