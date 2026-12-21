import { beforeEach, describe, expect, it, vi } from "vitest";
import { fullerSide, mergeRefusal, personName, type DuplicateSide } from "./duplicate-people.shared";

const side = (over: Partial<DuplicateSide> = {}): DuplicateSide => ({
  id: "x", name: "Dana Okonkwo", title: null, linkedin: null, emails: [], phones: [], source: null, contactFor: 0, ...over,
});

describe("which contact is offered first", () => {
  it("prefers the one with a verified address over one that merely has more text", () => {
    const verified = side({ emails: [{ value: "d@a.test", verified: true }] });
    const wordy = side({ title: "VP Finance", linkedin: "linkedin.com/in/d", emails: [{ value: "x@a.test", verified: false }] });
    expect(fullerSide(verified, wordy)).toBe("a");
    expect(fullerSide(wordy, verified)).toBe("b");
  });

  it("offers neither when they know the same", () => {
    expect(fullerSide(side(), side())).toBeNull();
  });
});

describe("words", () => {
  it("names a person from what there is", () => {
    expect(personName(" Dana ", null)).toBe("Dana");
    expect(personName(null, "  ")).toBe("Name not known");
  });

  it("says a refusal without the function's name", () => {
    expect(mergeRefusal("merge_people: these people are at two different companies")).toBe("These people are at two different companies.");
    expect(mergeRefusal("Something else.")).toBe("Something else.");
  });
});

/* ── The actions, against a recording stand-in ───────────────────────────── */

const ORG_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const A = "22222222-2222-4222-8222-222222222222";
const B = "33333333-3333-4333-8333-333333333333";
let calls: { fn: string; args: unknown }[] = [];
let answer: { data: unknown; error: { message: string } | null } = { data: null, error: null };

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("./org", async (importActual) => ({
  ...(await importActual<typeof import("./org")>()),
  mutate: (_org: string, _caller: string, run: (ctx: unknown) => unknown) =>
    run({ db: { rpc: (fn: string, args: unknown) => (calls.push({ fn, args }), Promise.resolve(answer)) }, orgId: ORG_ID }),
}));
const actions = () => import("../../app/(app)/[org]/contacts/duplicates/actions");

beforeEach(() => {
  calls = [];
  answer = { data: "44444444-4444-4444-8444-444444444444", error: null };
});

describe("deciding a pair", () => {
  it("keeps the contact the person chose, and hands back the merge so it can be undone", async () => {
    const res = await (await actions()).mergePeopleAction("acme", B, A);
    expect(calls).toEqual([{ fn: "merge_people_for_org", args: { p_org: ORG_ID, p_winner: B, p_loser: A, p_reason: "Reviewed duplicate" } }]);
    expect(res).toMatchObject({ ok: true, data: { mergeId: answer.data } });
  });

  it("passes on the database's refusal in words", async () => {
    answer = { data: null, error: { message: "merge_people: one of these people is not in this workspace any more" } };
    const res = await (await actions()).mergePeopleAction("acme", A, B);
    expect(res).toMatchObject({ ok: false, error: "One of these people is not in this workspace any more." });
  });

  it("asks nothing of the database for an id that is not one", async () => {
    const { mergePeopleAction, keepPeopleApartAction, undoPersonMergeAction } = await actions();
    for (const res of [await mergePeopleAction("acme", "x", A), await keepPeopleApartAction("acme", A, "x"), await undoPersonMergeAction("acme", "x")]) {
      expect(res.ok).toBe(false);
    }
    expect(calls).toEqual([]);
  });
});
