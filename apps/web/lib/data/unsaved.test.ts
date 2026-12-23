import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * What a person is told when a save did not happen. Each of these said it had.
 */
const ID = "11111111-1111-4111-8111-111111111111";
const down = { data: null, error: { message: "connection reset", code: "08006" } };
const state = { answers: {} as Record<string, unknown>, log: [] as string[] };

function table(name: string) {
  let verb = "select";
  let what = "";
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq", "neq", "is", "in", "or", "order", "limit", "not", "gt", "gte", "match", "single", "maybeSingle"]) q[m] = () => q;
  for (const m of ["insert", "update", "upsert", "delete"]) q[m] = (v?: Record<string, unknown>) => ((verb = m), (what = Object.keys(v ?? {}).join(",")), q);
  q.then = (done: (v: unknown) => unknown) => {
    if (verb !== "select") state.log.push(`${verb} ${name}`);
    const answer = state.answers[`${verb} ${name}`];
    return Promise.resolve((typeof answer === "function" ? (answer as (w: string) => unknown)(what) : answer) ?? { data: null, error: null }).then(done);
  };
  return q;
}
const db = {
  auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
  from: table,
  rpc: async (fn: string) => (state.log.push(`rpc ${fn}`), { data: null, error: null }),
};
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, getAll: () => [] }) }));
vi.mock("./org", async (real) => ({
  ...(await real<typeof import("./org")>()),
  currentUserId: async () => "u1",
  /* As the real one: a throw comes back as the sentence it carries. */
  mutate: async (_o: string, _c: string, run: (ctx: unknown) => Promise<unknown>) => {
    try {
      return await run({ db, orgId: "org1", viewer: { kind: "member", orgId: "org1", role: "owner" } });
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  },
}));

const opportunity = { data: { id: ID, company_id: "co1", status: "qualified", priority: "hot", next_step: null }, error: null };
beforeEach(() => {
  Object.assign(state, { answers: { "select opportunities": opportunity }, log: [] });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("a save that did not happen is not reported as done", () => {
  it("a conversation that could not be deleted", async () => {
    const { deleteConversationAction } = await import("../../app/(app)/[org]/assistant/actions");
    state.answers["select conversations"] = { data: { id: ID }, error: null };
    state.answers["delete conversation_messages"] = down;
    expect(await deleteConversationAction("acme", ID)).toMatchObject({ ok: false, error: expect.stringMatching(/couldn’t save this deletion/) });
    expect(state.log).not.toContain("update conversations");
  });

  it("a company marked not a fit that is still in the list", async () => {
    const { disqualifyAction } = await import("../../app/(app)/[org]/opportunities/[id]/activity-actions");
    state.answers["update opportunities"] = down;
    expect(await disqualifyAction("acme", ID, { category: "not_a_fit" } as never)).toMatchObject({ ok: false });
    /* Recorded first, a second try would be refused as already recorded. */
    expect(state.log).not.toContain("insert outcomes");
  });

  it("a preference is forgotten together with what it was learned from", async () => {
    const { forgetPreferenceAction } = await import("../../app/(app)/[org]/settings/you/actions");
    state.answers["select memories"] = { data: { id: ID, origin: "learned" }, error: null };
    state.answers["delete memory_evidence"] = down;
    expect(await forgetPreferenceAction("acme", ID)).toMatchObject({ ok: false });
    expect(state.log).not.toContain("update memories");
  });

  it("a logged call says when its next step was not kept", async () => {
    const { logActivityAction } = await import("../../app/(app)/[org]/opportunities/[id]/activity-actions");
    state.answers["update opportunities"] = (what: string) => (what.startsWith("next_step") ? down : { data: [], error: null });
    const said = await logActivityAction("acme", ID, { kind: "note", channel: "other", direction: "internal", summary: "Spoke", nextStep: { text: "Send the deck", dueAt: null } });
    expect(said).toMatchObject({ ok: true, message: expect.stringMatching(/next step could not be saved/) });
    expect(state.log).toContain("insert activities");
  });

  it("a rejected draft says when its sequence is still running", async () => {
    const { rejectDraftAction } = await import("../../app/(app)/[org]/inbox/actions");
    const draft = { id: ID, direction: "outbound", subject: "Hi", body_text: "Hello", ai_generated: false, scheduled_at: null, sent_at: null, original_body_text: null, enrollment_id: "e1" };
    state.answers["select messages"] = { data: draft, error: null };
    state.answers["update messages"] = { data: { id: ID }, error: null };
    state.answers["update enrollments"] = down;
    expect(await rejectDraftAction("acme", ID, "")).toMatchObject({ ok: true, message: expect.stringMatching(/could not be paused/) });
  });
});
