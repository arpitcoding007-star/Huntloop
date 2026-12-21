/** 0108: what may be told to a webhook or Slack. */
import { db, ok, fail, expectRejectTx } from "./harness.ts";

const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const OWNER_A = "11111111-1111-1111-1111-111111111111";
const VIEWER_A = "22222222-2222-2222-2222-222222222222";
const OPP_A = "0bbbbbbb-0000-0000-0000-00000000000a";

const as = async (sub: string) => {
  await db.exec("reset role; set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`, [
    sub, JSON.stringify({ sub, role: "authenticated", aal: "aal1" }),
  ]);
};
const asRoot = async () => {
  await db.exec("reset role");
  await db.query(`select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)`);
};
const rows = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const val = async <T>(sql: string, params: unknown[] = []) => ((await db.query<{ v: T }>(sql, params)).rows[0]?.v ?? null) as T | null;
const is = (name: string, good: unknown, detail?: unknown) => (good ? ok(name) : fail(name, JSON.stringify(detail ?? null)));


/* ── 0108 ────────────────────────────────────────────────────────────────── */

console.log("\n0108 — what may be told to a webhook or Slack");
await db.exec("begin");
{
  await asRoot();
  await db.query(`update opportunities set priority = 'hot' where id = $1`, [OPP_A]); // before any channel exists
  const add = `insert into outbound_endpoints (org_id, kind, target_enc, target_host, secret_enc, events) values ($1, $2, $3, 'hooks.slack.com', $4, $5) returning id as v`;
  await as(OWNER_A);
  await expectRejectTx(db, "an address in the clear is refused", add, [A, "slack", "https://hooks.slack.com/x", null, ["opportunity.hot"]]);
  await expectRejectTx(db, "a webhook without a signing secret too", add, [A, "webhook", "v1.a.b.c", null, ["opportunity.hot"]]);
  await expectRejectTx(db, "and an event that does not exist", add, [A, "slack", "v1.a.b.c", null, ["everything"]]);
  const slack = await val<string>(add, [A, "slack", "v1.a.b.c", null, ["opportunity.hot"]]);
  await expectRejectTx(db, "one Slack channel per workspace", add, [A, "slack", "v1.a.b.c", null, ["opportunity.hot"]]);
  const hook = await val<string>(add, [A, "webhook", "v1.a.b.c", "v1.d.e.f", ["digest.daily"]]);
  await as(VIEWER_A);
  is("a viewer sees no address", (await rows(`select 1 from outbound_endpoints`)).length === 0);

  await asRoot();
  const queued = (opp = OPP_A) => rows<{ id: string; endpoint_id: string; status: string }>(`select id, endpoint_id, status from outbound_deliveries where opportunity_id = $1`, [opp]);
  const set = (priority: string, opp = OPP_A) => db.query(`update opportunities set priority = $2::opportunity_priority where id = $1`, [opp, priority]);
  await db.query(`update opportunities set status = 'qualified' where id = $1`, [OPP_A]);
  await set("hot");
  is("already hot is not news", (await queued()).length === 0);
  await set("warm");
  await as(OWNER_A);
  await set("hot");
  await asRoot();
  const first = await queued();
  is("turning hot tells the channel that asked, and only that one", first.length === 1 && first[0]?.endpoint_id === slack, first);
  is("the delivery holds no words about anyone", Object.keys((await rows<object>(`select * from outbound_deliveries limit 1`))[0] ?? {}).every((k) => !/payload|body|message|name/.test(k)));
  await set("warm");
  await set("hot");
  is("a score that wavers is told once", (await queued()).length === 1);
  await expectRejectTx(db, "a digest is not about one opportunity", `insert into outbound_deliveries (org_id, endpoint_id, event, opportunity_id, dedupe_key) values ($1, $2, 'digest.daily', $3, 'x')`, [A, hook, OPP_A]);

  /* Private work stays private, when it happens and when it is sent. */
  const secret = await val<string>(`insert into projects (org_id, name, visibility, created_by) values ($1, 'Quiet', 'members', $2) returning id as v`, [A, OWNER_A]);
  const make = async (n: string, project: string | null) => {
    const c = await val<string>(`insert into companies (org_id, canonical_domain, name) values ($1, $2, $2) returning id as v`, [A, `${n}.test`]);
    return (await val<string>(`insert into opportunities (org_id, company_id, priority, priority_reason, status, project_id) values ($1, $2, 'hot', 'x', 'qualified', coalesce($3::uuid, default_project_id($1))) returning id as v`, [A, c, project]))!;
  };
  is("an opportunity in a members-only project is never told", (await queued(await make("quiet", secret))).length === 0);
  const open = await make("open", null);
  is("one born hot in an open project is", (await queued(open)).length === 1);
  await db.query(`update opportunities set project_id = $2 where id = $1`, [open, secret]);

  await as(OWNER_A);
  await expectRejectTx(db, "no person can claim deliveries", `select * from claim_outbound_deliveries(10)`);
  await expectRejectTx(db, "or write one", `insert into outbound_deliveries (org_id, endpoint_id, event, dedupe_key) values ($1, $2, 'digest.daily', 'y')`, [A, hook]);
  await asRoot();
  const claimed = await rows<{ id: string; opportunity_id: string; attempts: number; target_enc: string }>(`select * from claim_outbound_deliveries(10)`);
  is("moved to a private project while waiting, it is not sent", claimed.length === 1 && claimed[0]?.opportunity_id === OPP_A, claimed);
  is("claimed once, it is not handed out again", (await rows(`select * from claim_outbound_deliveries(10)`)).length === 0);

  const id = claimed[0]!.id;
  const finish = (good: boolean) => val<string>(`select finish_outbound_delivery($1, $2, 500, 'refused') as v`, [id, good]);
  is("a failure waits for its next turn", (await finish(false)) === "pending");
  await db.query(`update outbound_deliveries set attempts = 6 where id = $1`, [id]);
  await db.query(`update outbound_endpoints set consecutive_failures = 4 where id = $1`, [slack]);
  is("the sixth is the last", (await finish(false)) === "failed");
  const off = (await rows<{ is_enabled: boolean; disabled_reason: string | null }>(`select is_enabled, disabled_reason from outbound_endpoints where id = $1`, [slack]))[0];
  is("five lost in a row switch the channel off, and say so", off?.is_enabled === false && Boolean(off.disabled_reason), off);
  is("a finished delivery is not finished twice", (await finish(true)) === null);

  await db.query(`insert into outbound_deliveries (org_id, endpoint_id, event, dedupe_key, created_at) values ($1, $2, 'digest.daily', 'old', now() - interval '3 days')`, [A, hook]);
  is("an alert two days late is not sent", (await rows(`select * from claim_outbound_deliveries(10)`)).length === 0);
  await db.query(`update outbound_deliveries set created_at = now() - interval '31 days' where dedupe_key = 'old'`);
  is("and the record is cleared after a month", (await val<number>(`select prune_outbound_deliveries() as v`)) === 1);
}
await db.exec("reset role");
