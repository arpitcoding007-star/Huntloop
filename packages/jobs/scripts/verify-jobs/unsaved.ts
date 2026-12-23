/**
 * A save that did not happen, where taking it for done would hurt somebody:
 * an opt-out nobody kept, a hold that held nothing, a rule that does harm
 * marked as switched off.
 */
import { OrgScope, setAdminClientForTests } from "../../src/scope.ts";
import { advanceEnrollments } from "../../src/handlers/advance-enrollments.ts";
import { checkCrmStanding } from "../../src/crm-standing.ts";
import { evaluateExperiments } from "../../src/experiments.ts";
import { syncMailbox } from "../../src/handlers/sync-mailbox.ts";
import { expect, expectThrows, fakeClient, ORG_A, type Recorded } from "./harness.ts";
import { encryptSecret, INBOUND_ID, incoming, syncContext, THREAD_ID } from "./fixtures.ts";

const down = { data: null, error: { message: "connection reset", code: "08006" } };
const OPT_OUT = { subject: "Re: hello", text: "Please unsubscribe me." };
const thread = { "select:threads": { data: { id: THREAD_ID, opportunity_id: "o1" }, error: null } };
const wrote = (calls: Recorded[], verb: string, table: string) => calls.some((c) => c.verb === verb && c.table === table);

console.log("\nAn opt-out that could not be written down");
{
  const { ctx, calls, restore } = syncContext([incoming(OPT_OUT)], { ...thread, "upsert:suppressions": down });
  await expectThrows("the job fails, so it is run again", () => syncMailbox(ctx), /not to be contacted/);
  restore();
  expect("the reply is not marked as acted on", !wrote(calls, "insert", "message_events"));
  expect("and the mailbox is read from the same place next time", !wrote(calls, "update", "mailboxes"));
}
{
  const { ctx, calls, restore } = syncContext([incoming(OPT_OUT)], { ...thread, "select:messages": { data: { id: INBOUND_ID }, error: null } });
  await syncMailbox(ctx);
  restore();
  expect("run again, the stored reply is taken up from there", wrote(calls, "upsert", "suppressions"));
  expect("the sequence they answered ends", wrote(calls, "update", "enrollments"));
  expect("it is not stored twice", !wrote(calls, "insert", "messages"));
  expect("and now it is marked as acted on", wrote(calls, "insert", "message_events"));
}
{
  const { ctx, calls, restore } = syncContext([incoming(OPT_OUT)], {
    ...thread,
    "select:messages": { data: { id: INBOUND_ID }, error: null },
    "select:message_events": { data: { id: "ev" }, error: null },
  });
  await syncMailbox(ctx);
  restore();
  expect("one already acted on is left alone", !wrote(calls, "upsert", "suppressions") && !wrote(calls, "insert", "message_events"));
}
{
  const { ctx, calls, restore } = syncContext([incoming(OPT_OUT)], { ...thread, "update:enrollments": down });
  await expectThrows("a sequence that could not be ended fails the job too", () => syncMailbox(ctx), /sequence they answered/);
  restore();
  expect("with the opt-out already kept", wrote(calls, "upsert", "suppressions"));
}

console.log("\nA customer the CRM knows, and a hold that could not be saved");
{
  const original = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ results: [{ id: "77", properties: { domain: "acme.test", lifecyclestage: "customer" } }] }), {
      status: 200,
      headers: { "content-type": "application/json" },
    })) as typeof fetch;
  const run = async (extra: Record<string, unknown>) => {
    const w = fakeClient({
      "select:hubspot_connections": { data: { access_token: encryptSecret("pat-na1-test"), hub_id: "42", is_enabled: true }, error: null },
      "select:companies": { data: { canonical_domain: "acme.test" }, error: null },
      ...extra,
    });
    setAdminClientForTests(w.client);
    const answer = await checkCrmStanding(new OrgScope(ORG_A, w.client), { enrolledAt: new Date().toISOString(), opportunityId: "o1", companyId: "co1" }).catch((e: Error) => e);
    return { answer, calls: w.calls };
  };
  try {
    const failed = await run({ "update:enrollments": down });
    expect("the check does not say the sequence is held", failed.answer instanceof Error, failed.answer);
    expect("nor leave the note that lets the next run write to them", !wrote(failed.calls, "upsert", "evidence"));
    const noted = await run({ "upsert:evidence": down });
    expect("held, with only the note missing, it is still held", (noted.answer as { state?: string }).state === "held", noted.answer);
  } finally {
    globalThis.fetch = original;
    setAdminClientForTests(null);
  }
}

console.log("\nA sequence whose place could not be saved");
{
  const w = fakeClient({
    "rpc:due_enrollments_fair": { data: [{ id: "e", org_id: ORG_A }], error: null },
    "select:enrollments": {
      data: {
        id: "e", status: "active", campaign_id: "c", opportunity_id: "o", current_step: 0, mailbox_id: null,
        campaigns: { id: "c", name: "C", status: "active", autonomy_level: 0, product_id: null },
        opportunities: { id: "o", company_id: "co", primary_person_id: null, status: "qualified" },
      },
      error: null,
    },
    "select:sequence_steps": { data: { id: "s", position: 1, kind: "wait", delay_hours: 48, template: {} }, error: null },
    "update:enrollments": down,
  });
  setAdminClientForTests(w.client);
  const result = (await advanceEnrollments({ scope: new OrgScope(ORG_A, w.client), payload: {}, job: { id: "j", org_id: null } as never, now: new Date() })) as { result?: { waited?: number; problems?: string[] } };
  setAdminClientForTests(null);
  expect("stays due and says why", /couldn’t save/.test(String(result.result?.problems)), JSON.stringify(result));
  expect("and is not parked for a person", !w.calls.some((c) => c.table === "enrollments" && (c.payload as { status?: string })?.status === "parked"));
}

console.log("\nA rule found to do harm");
{
  const started = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const run = async (extra: Record<string, unknown>) => {
    const w = fakeClient({
      "select:learning_experiments": {
        data: [{ id: "x1", org_id: ORG_A, subject_type: "scoring_rule", subject_id: "r1", subject_key: null, metric: "reply", predicted_direction: "up", design: "ab", holdout_pct: 50, min_per_arm: 50, max_days: 90, status: "running", started_at: started }],
        error: null,
      },
      "select:organizations": { data: { settings: { learning: { autoRevert: true, guardrails: true } } }, error: null },
      "rpc:experiment_counts": { data: [{ arm: "treatment", exposed: 1000, converted: 10, pending: 0 }, { arm: "control", exposed: 1000, converted: 200, pending: 0 }], error: null },
      "rpc:experiment_guardrails": { data: [], error: null },
      ...extra,
    });
    setAdminClientForTests(w.client);
    await evaluateExperiments({ scope: new OrgScope(ORG_A, w.client), payload: {}, job: { id: "j", org_id: null } as never, now: new Date() });
    setAdminClientForTests(null);
    const statuses = w.calls.filter((c) => c.verb === "update" && c.table === "learning_experiments").map((c) => (c.payload as { status?: string }).status);
    return { statuses, off: wrote(w.calls, "update", "scoring_rules") };
  };
  const worked = await run({});
  expect("is switched off, and its test closed", worked.off && worked.statuses.at(-1) === "reverted", worked);
  const failed = await run({ "update:scoring_rules": down });
  expect("still on because the save failed, its test is opened again", failed.statuses.at(-1) === "running", failed);
  const blind = await run({ "rpc:experiment_guardrails": down });
  expect("with bounces and complaints unread, nothing is decided", blind.statuses.length === 0 && !blind.off, blind);
}
