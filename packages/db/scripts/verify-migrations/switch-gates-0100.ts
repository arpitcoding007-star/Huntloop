/** The Exchange switch, the rest of the two-step sweep, and external ids by type (0100, pass 24). */
import { db, ok, fail, expectRejectTx } from "./harness.ts";

const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const OWNER_A = "11111111-1111-1111-1111-111111111111";
const VIEWER_A = "22222222-2222-2222-2222-222222222222"; // no authenticator

const as = async (sub: string, aal: "aal1" | "aal2") => {
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`, [
    sub,
    JSON.stringify({ sub, role: "authenticated", aal }),
  ]);
};
const engine = async () => {
  await db.exec("reset role");
  await db.query(`select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)`);
};
const rows = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows.length;
const check = (name: string, pass: boolean, detail: unknown) => (pass ? ok(name) : fail(name, detail));

console.log("\n0100 — the Exchange is off in the database until the operator turns it on (SEC-006)");
{
  const GUARDED = [
    "exchange_attention", "exchange_confirm_need", "exchange_decide_intro", "exchange_intro_detail",
    "exchange_intro_list", "exchange_mark_intro_read", "exchange_mark_notification_read",
    "exchange_mark_notifications_read", "exchange_market_demand", "exchange_matched_cards",
    "exchange_my_reports", "exchange_report", "exchange_report_outcome", "exchange_request_intro",
    "exchange_send_message", "exchange_set_match_state", "exchange_share_contact", "exchange_withdraw_intro",
  ];

  await db.exec("begin");
  await engine();
  await db.query(`update public.exchange_policy set enabled = false`);

  const unguarded = await db.query<{ proname: string }>(
    `select p.proname from pg_proc p
      where p.pronamespace = 'public'::regnamespace and p.proname = any($1)
        and position('exchange_require_open' in pg_get_functiondef(p.oid)) = 0`,
    [GUARDED],
  );
  check("every Exchange function a person calls carries the switch", unguarded.rows.length === 0, unguarded.rows.map((r) => r.proname).join(", "));

  /* Any session-callable Exchange function added later has to be guarded or
     named here as one that is not a person's entry point. */
  const NOT_ENTRY_POINTS = new Set([
    ...GUARDED, "exchange_my_suspension", "exchange_quotas", "exchange_open", "exchange_require_open",
    // engine-run, read-only or helpers inside other functions and policies
    "exchange_audit_intro", "exchange_budget_band", "exchange_buyer_verified", "exchange_card_k",
    "exchange_compact", "exchange_demand_k", "exchange_expire", "exchange_intro_side",
    "exchange_intro_weekly_cap", "exchange_is_intro_party", "exchange_lift_suspension",
    "exchange_magnitude_band", "exchange_metrics", "exchange_need_recipients", "exchange_needs_due",
    "exchange_prune", "exchange_prune_notifications", "exchange_queue_notifications",
    "exchange_quota_used", "exchange_recall_offerings", "exchange_region", "exchange_report_queue",
    "exchange_resolve_report", "exchange_score_intent", "exchange_suspended",
  ]);
  const listed = await db.query<{ proname: string }>(
    `select distinct p.proname from pg_proc p
      where p.pronamespace = 'public'::regnamespace and p.proname like 'exchange\\_%'
        and p.prorettype <> 'trigger'::regtype`,
  );
  const unknown = listed.rows.map((r) => r.proname).filter((n) => !NOT_ENTRY_POINTS.has(n));
  check("no Exchange function is left outside the switch's list", unknown.length === 0, unknown.join(", "));

  const tables = await db.query<{ relname: string }>(
    `select c.relname from pg_class c
      where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
        and c.relname like 'exchange\\_%' and c.relname <> 'exchange_policy'
        and (select count(*) from pg_policy p where p.polrelid = c.oid and p.polname like 'exchange_switch_%' and not p.polpermissive) < 3`,
  );
  check("every exchange_* table refuses session writes while off", tables.rows.length === 0, tables.rows.map((r) => r.relname).join(", "));

  await as(VIEWER_A, "aal1");
  await expectRejectTx(db, "a member cannot list introductions while it is off", `select * from public.exchange_intro_list($1)`, [A]);
  await expectRejectTx(db, "nor read the matched cards", `select * from public.exchange_matched_cards($1)`, [A]);
  await expectRejectTx(db, "nor file a report", `select public.exchange_report('need', $1, 'spam', null)`, [A]);
  await expectRejectTx(db, "nor post a need", `insert into public.exchange_needs (org_id, summary) values ($1, 'Off')`, [A]);
  check("the quotas read returns nothing", (await rows(`select * from public.exchange_quotas($1)`, [A])) === 0, "rows returned");

  await engine();
  try {
    await db.query(`select public.exchange_expire()`);
    ok("the engine's sweeps still run while it is off");
  } catch (e) {
    fail("the engine's sweeps still run while it is off", e);
  }

  await db.query(`update public.exchange_policy set enabled = true`);
  await as(VIEWER_A, "aal1");
  try {
    await db.query(`select * from public.exchange_intro_list($1)`, [A]);
    ok("switched on, a member lists introductions again");
  } catch (e) {
    fail("switched on, a member lists introductions again", e);
  }
  await db.exec("rollback");
}

console.log("\n0100 — profiles, quotas, seats and rate limits need the second step too (SEC-007)");
{
  await db.exec("begin");
  await engine();
  await db.query(`insert into auth.mfa_factors (user_id, status) values ($1, 'verified')`, [OWNER_A]);

  await as(OWNER_A, "aal1");
  check("a first-step token sees no co-workers", (await rows(`select * from public.co_member_ids()`)) === 0, "co-members listed");
  check("nor the workspace's quota", (await rows(`select * from public.check_quota($1, 'ai_runs')`, [A])) === 0, "quota read");
  check("nor its backlog", (await rows(`select * from public.backlog_state_for_org($1)`, [A])) === 0, "backlog read");
  check("nor its seats", (await rows(`select * from public.org_seats($1)`, [A])) === 0, "seats read");
  await expectRejectTx(db, "nor spend its rate limits", `select * from public.consume_rate_limit($1, 'probe', 5, 60, false)`, [A]);

  await as(OWNER_A, "aal2");
  check("after the second step co-workers are listed", (await rows(`select * from public.co_member_ids()`)) > 0, "none");
  check("and the seats read", (await rows(`select * from public.org_seats($1)`, [A])) === 1, "no row");
  try {
    await db.query(`select * from public.consume_rate_limit($1, 'probe', 5, 60, false)`, [A]);
    ok("and rate limits are spent");
  } catch (e) {
    fail("and rate limits are spent", e);
  }

  await as(VIEWER_A, "aal1");
  check("somebody with no authenticator is asked for nothing", (await rows(`select * from public.org_seats($1)`, [A])) === 1, "no row");
  await db.exec("rollback");
}

console.log("\n0100 — one provider id per object type (CRM-105)");
{
  await db.exec("begin");
  await engine();
  const company = (await db.query<{ id: string }>(`select id from public.companies where org_id = $1 limit 1`, [A])).rows[0]?.id;
  const person = (await db.query<{ id: string }>(`select id from public.people where org_id = $1 limit 1`, [A])).rows[0]?.id;
  if (!company || !person) {
    fail("fixtures have a company and a person", `company ${company}, person ${person}`);
  } else {
    await db.query(
      `insert into public.external_ids (org_id, entity_type, entity_id, provider, provider_id) values ($1, 'company', $2, 'hubspot', '123')`,
      [A, company],
    );
    try {
      await db.query(
        `insert into public.external_ids (org_id, entity_type, entity_id, provider, provider_id) values ($1, 'person', $2, 'hubspot', '123')`,
        [A, person],
      );
      ok("a company and a contact with the same HubSpot id are both kept");
    } catch (e) {
      fail("a company and a contact with the same HubSpot id are both kept", e);
    }
    await expectRejectTx(
      db,
      "two companies with one HubSpot id are still refused",
      `insert into public.external_ids (org_id, entity_type, entity_id, provider, provider_id) values ($1, 'company', $2, 'hubspot', '123')`,
      [A, company],
    );
    try {
      await db.query(
        `insert into public.external_ids (org_id, entity_type, entity_id, provider, provider_id) values ($1, 'company', $2, 'hubspot', '123')
         on conflict (org_id, provider, entity_type, provider_id) do update set last_seen_at = now()`,
        [A, company],
      );
      ok("the writers' conflict key names the new constraint");
    } catch (e) {
      fail("the writers' conflict key names the new constraint", e);
    }
  }
  await db.exec("rollback");
}
