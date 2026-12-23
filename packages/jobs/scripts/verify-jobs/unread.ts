/**
 * A safety question the database did not answer is not answered "no".
 *
 * Each of these read `data` and dropped `error`, so a moment's trouble turned
 * "may we?" into "yes": an erased address was looked up and stored again, a
 * suppressed person was drafted to, somebody who had said stop was learned
 * from, and an approved email was told its mailbox was used up for the day.
 */
import { OrgScope, setAdminClientForTests } from "../../src/scope.ts";
import { enrichPerson } from "../../src/handlers/enrich-person.ts";
import { learnPreferencesJob } from "../../src/handlers/learn-preferences.ts";
import { advanceEnrollments, advanceOne } from "../../src/handlers/advance-enrollments.ts";
import { syncMailbox } from "../../src/handlers/sync-mailbox.ts";
import { sendMessage } from "../../src/handlers/send-message.ts";
import { resetRegistryForTests } from "../../../providers/src/registry.ts";
import { expect, expectThrows, fakeClient, ORG_A } from "./harness.ts";
import { connectedMailbox, deferred, incoming, liveEnrollment, sendable, sendContext, syncContext, THREAD_ID, waited } from "./fixtures.ts";

const down = { data: null, error: { message: "connection reset", code: "08006" } };

console.log("\nA safety check the database did not answer");
{
  const saved = { a: process.env.APOLLO_API_KEY, v: process.env.EMAIL_VERIFICATION_API_KEY, f: globalThis.fetch };
  process.env.APOLLO_API_KEY = "test-apollo";
  delete process.env.EMAIL_VERIFICATION_API_KEY;
  resetRegistryForTests();
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ person: { id: "p", first_name: "Ada", last_name: "L", email: "ada@acme.test", email_status: "verified" } }), {
      status: 200,
      headers: { "content-type": "application/json" },
    })) as typeof fetch;
  const run = async (responses: Record<string, unknown>) => {
    const w = fakeClient({
      "select:people": {
        data: { id: "pp", first_name: "Ada", last_name: "L", title: "CTO", company_id: "c", companies: { canonical_domain: "acme.test", name: "Acme" } },
        error: null,
      },
      "select:contact_points": { data: null, error: null },
      "rpc:check_quota_internal": { data: [{ allowed: true, used: 0, quota: 100 }], error: null },
      "rpc:kn_is_tombstoned": { data: false, error: null },
      ...responses,
    });
    setAdminClientForTests(w.client);
    const job = enrichPerson({
      scope: new OrgScope(ORG_A, w.client),
      payload: { personId: "pp" },
      job: { id: "j", org_id: ORG_A, job_name: "enrich_person" } as never,
      now: new Date(),
    });
    return { job, stored: () => w.calls.some((c) => c.table === "contact_points" && c.verb === "upsert") };
  };
  try {
    const removal = await run({ "rpc:kn_is_tombstoned": down });
    await expectThrows("enrich_person retries when the removal list cannot be read", () => removal.job, /removal list/);
    expect("and stores no address meanwhile", !removal.stored());

    const list = await run({ "rpc:can_contact": down });
    await expectThrows("enrich_person retries when the do-not-contact list cannot be read", () => list.job, /do-not-contact/);
    expect("and stores no address then either", !list.stored());

    const old = await run({ "rpc:kn_is_tombstoned": { data: null, error: { message: "no function", code: "PGRST202" } } });
    expect("a database from before the removal list still enriches", (await old.job).ok && old.stored());
  } finally {
    globalThis.fetch = saved.f;
    if (saved.a === undefined) delete process.env.APOLLO_API_KEY; else process.env.APOLLO_API_KEY = saved.a;
    if (saved.v !== undefined) process.env.EMAIL_VERIFICATION_API_KEY = saved.v;
    resetRegistryForTests();
    setAdminClientForTests(null);
  }
}
{
  const w = fakeClient({ "select:profiles": down });
  setAdminClientForTests(w.client);
  await expectThrows(
    "learn_preferences retries when the pause setting cannot be read",
    () =>
      learnPreferencesJob({
        scope: new OrgScope(ORG_A, w.client),
        payload: { userId: "u1" },
        job: { id: "j", org_id: ORG_A, job_name: "learn_preferences" } as never,
        now: new Date(),
      }),
    /pause setting/,
  );
  expect("and reads nothing about the person", !w.calls.some((c) => c.table === "preference_signals"));
  setAdminClientForTests(null);
}
{
  const w = fakeClient({
    "select:enrollments": {
      data: {
        id: "e", campaign_id: "c", opportunity_id: "o", current_step: 0, mailbox_id: null,
        campaigns: { id: "c", name: "C", status: "active", autonomy_level: 0, product_id: null },
        opportunities: { id: "o", company_id: "co", primary_person_id: "p1", outreach_angle: null, status: "qualified" },
      },
      error: null,
    },
    "select:sequence_steps": { data: { id: "s", position: 1, kind: "email", delay_hours: 0, template: { subject: "Hi", body: "Hello" } }, error: null },
    "select:messages": { data: null, error: null },
    "select:people": {
      data: [{ id: "p1", first_name: "Dana", last_name: "O", title: null, is_decision_maker: true, contact_points: [{ kind: "email", value: "dana@acme.test", verification_status: "deliverable" }] }],
      error: null,
    },
    "insert:messages": { data: { id: "new" }, error: null },
    "rpc:is_suppressed": down,
  });
  setAdminClientForTests(w.client);
  await expectThrows(
    "a sequence drafts nobody when the do-not-contact list cannot be read",
    () => advanceOne(new OrgScope(ORG_A, w.client), "e"),
    /do-not-contact/,
  );
  expect("so no message is written", !w.calls.some((c) => c.table === "messages" && c.verb === "insert"));
  setAdminClientForTests(null);
}
{
  const { ctx, calls } = sendContext(sendable(), { "rpc:claim_mailbox_send": down });
  const outcome = await sendMessage(ctx);
  expect("an allowance that cannot be read waits rather than sends", deferred(outcome, calls, "allowance_unread"), outcome);
  expect("and is not reported as used up", waited(calls, /could not be read/).says);
  const until = calls
    .filter((c) => c.table === "messages" && c.verb === "update")
    .map((c) => (c.payload as { not_before?: string }).not_before)
    .find(Boolean);
  expect("for minutes, not until tomorrow", Date.parse(String(until)) - Date.now() < 20 * 60_000, until);
  setAdminClientForTests(null);
}

console.log("\nWhat a sequence does when it cannot read what it needs");
const enrollment = {
  data: {
    id: "e", status: "active", campaign_id: "c", opportunity_id: "o", current_step: 0, mailbox_id: "m",
    campaigns: { id: "c", name: "C", status: "active", autonomy_level: 0, product_id: null },
    opportunities: { id: "o", company_id: "co", primary_person_id: "p1", outreach_angle: null, status: "qualified" },
  },
  error: null,
};
const emailStep = { data: { id: "s", position: 1, kind: "email", delay_hours: 0, template: { mode: "template", subject: "Hi", body: "Hello {{company}}" } }, error: null };
const sequence = (responses: Record<string, unknown>) => {
  const w = fakeClient({
    "select:enrollments": enrollment,
    "rpc:due_enrollments_fair": { data: [{ id: "e", org_id: ORG_A }], error: null },
    "select:sequence_steps": emailStep,
    "select:people": {
      data: [{ id: "p1", first_name: "Dana", last_name: "O", title: null, is_decision_maker: true, contact_points: [{ kind: "email", value: "dana@acme.test", verification_status: "deliverable" }] }],
      error: null,
    },
    "select:companies": { data: { name: "Acme" }, error: null },
    "insert:messages": { data: { id: "new" }, error: null },
    "rpc:is_suppressed": { data: false, error: null },
    ...responses,
  });
  setAdminClientForTests(w.client);
  const set = () => w.calls.filter((c) => c.table === "enrollments" && c.verb === "update").map((c) => (c.payload as { status?: string }).status);
  return { ...w, set, drafted: () => w.calls.some((c) => c.table === "messages" && c.verb === "insert") };
};
{
  const w = sequence({ "select:sequence_steps": down });
  await expectThrows("a next step that cannot be read is not the end of the sequence", () => advanceOne(new OrgScope(ORG_A, w.client), "e"), /next step/);
  expect("so nothing marks it finished", !w.set().includes("stopped"), w.set());
}
{
  const w = sequence({ "select:companies": down });
  await expectThrows("nobody is written to as “this company”", () => advanceOne(new OrgScope(ORG_A, w.client), "e"), /this company/);
  expect("the draft waits for the name", !w.drafted());
}
{
  const w = sequence({ "select:sequence_steps": down });
  const result = (await advanceEnrollments({
    scope: new OrgScope(ORG_A, w.client),
    payload: {},
    job: { id: "j", org_id: null, job_name: "advance_enrollments" } as never,
    now: new Date(),
  })) as { ok: boolean; result?: { waited?: number; problems?: string[] } };
  expect("the sweep leaves it due and says why", result.result?.waited === 1 && /couldn’t read/.test(String(result.result?.problems)), JSON.stringify(result));
  expect("rather than parking it until a person notices", !w.set().includes("parked"), w.set());
}
setAdminClientForTests(null);

console.log("\nWhat sending does when it cannot read what it needs");
for (const [name, message, table, columns, what] of [
  ["a campaign's level: unapproved mail is not taken for approved", { enrollment_id: "en", approved_by: null }, "enrollments", /^campaigns\(autonomy_level\)$/, /campaign/],
  ["the domain checks: a failing domain is not taken for a sound one", { enrollment_id: "en" }, "mailboxes", /domain_status/, /domain/],
] as const) {
  const seen: Record<string, unknown> = {};
  const probe = sendContext(sendable(message), {
    [`select:${table}`]: async (r: { payload?: unknown }) => {
      if (columns.test(String(r.payload))) {
        seen.asked = true;
        return down;
      }
      return table === "mailboxes" ? { data: connectedMailbox(), error: null } : liveEnrollment();
    },
  });
  await expectThrows(name, () => sendMessage(probe.ctx), what);
  expect("and nothing is sent or counted against the day", seen.asked === true && !probe.calls.some((c) => c.table === "claim_mailbox_send"));
  setAdminClientForTests(null);
}

console.log("\nWhat an arriving reply does when its conversation cannot be read");
for (const [name, threads] of [
  ["a reply that cannot be matched is not filed as somebody's other mail", down],
  ["a reply whose opportunity cannot be read is not stored and forgotten", (r: { payload?: unknown }) => (r.payload === "opportunity_id" ? down : { data: { id: THREAD_ID }, error: null })],
] as const) {
  const { ctx, calls, restore } = syncContext([incoming({ providerThreadId: "t-1" })], { "select:threads": threads });
  await expectThrows(name, () => syncMailbox(ctx), /conversation/);
  restore();
  expect("it is left for the next sync, with the sequence's fate undecided", !calls.some((c) => c.verb === "insert" && c.table === "messages") && !calls.some((c) => c.table === "mailboxes" && c.verb === "update"), calls.map((c) => `${c.verb}:${c.table}`));
}
{
  const { ctx, calls, restore } = syncContext([incoming()], { "select:threads": { data: { id: THREAD_ID, opportunity_id: "o" }, error: null }, "insert:messages": down });
  await expectThrows("a reply that could not be stored is not passed over", () => syncMailbox(ctx), /could not be stored/);
  restore();
  expect("the mailbox is read from the same place next time", !calls.some((c) => c.table === "mailboxes" && c.verb === "update"));
}
{
  const { ctx, restore } = syncContext([incoming()], { "insert:messages": { data: null, error: { message: "duplicate key", code: "23505" } } });
  const outcome = await syncMailbox(ctx);
  restore();
  expect("one another sync stored first is not a failure", outcome.ok, outcome);
}
