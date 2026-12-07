/** AI-105: a monthly ceiling on model spend in cents, held before a call and settled after it (0098). */
import { db, ok, fail } from "./harness.ts";

console.log("\n0098 — model spend has a money ceiling, reserved atomically and settled with the real cost");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const row = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0] ?? null;
  const used = async () =>
    Number((await row<{ used: string }>(`select used from usage_counters where org_id = $1 and metric = 'ai_cost_cents'`, [A]))?.used ?? 0);

  await db.exec("begin");
  await db.exec("reset role");
  await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  await db.query(`update organizations set plan_id = 'free' where id = $1`, [A]);

  const plans = await db.query<{ id: string; c: number | null }>(`select id, (limits ->> 'ai_cost_cents')::int as c from plans order by id`);
  const byId = new Map(plans.rows.map((p) => [p.id, p.c]));
  if (byId.get("free") === 500 && byId.get("growth") === 4000 && byId.get("scale") === 12000) ok("every seeded plan has a monthly model-spend ceiling");
  else fail("every seeded plan has a monthly model-spend ceiling", JSON.stringify(plans.rows));

  const first = await row<{ allowed: boolean; limit: string }>(`select allowed, "limit" from public.reserve_ai_spend_internal($1, 60)`, [A]);
  if (first?.allowed === true && Number(first.limit) === 500 && (await used()) === 60) ok("a hold under the ceiling is allowed and counted at once");
  else fail("a hold under the ceiling is allowed and counted", JSON.stringify({ first, used: await used() }));

  await db.query(`select public.settle_ai_spend_internal($1, -38)`, [A]);
  if ((await used()) === 22) ok("settling replaces the hold with the real cost (22 cents)");
  else fail("settling replaces the hold with the real cost", String(await used()));

  await db.query(`select public.settle_ai_spend_internal($1, -1000)`, [A]);
  if ((await used()) === 0) ok("and never takes the meter below zero");
  else fail("never below zero", String(await used()));

  await db.query(`update usage_counters set used = 470 where org_id = $1 and metric = 'ai_cost_cents'`, [A]);
  const over = await row<{ allowed: boolean }>(`select allowed from public.reserve_ai_spend_internal($1, 60)`, [A]);
  if (over?.allowed === false && (await used()) === 470) ok("a hold that would pass the ceiling is refused, and nothing is counted");
  else fail("a hold past the ceiling is refused", JSON.stringify({ over, used: await used() }));

  await db.query(`select public.settle_ai_spend_internal($1, 45)`, [A]);
  if ((await used()) === 515) ok("a billed failure is counted even past the ceiling: the money was spent");
  else fail("a billed failure is counted", String(await used()));

  await db.query(`update plans set limits = limits - 'ai_cost_cents' where id = 'free'`);
  const open = await row<{ allowed: boolean }>(`select allowed from public.reserve_ai_spend_internal($1, 60)`, [A]);
  if (open?.allowed === true) ok("a plan without the key has no money ceiling");
  else fail("a plan without the key has no money ceiling", JSON.stringify(open));

  const stranger = "00000000-0000-0000-0000-0000000000ff";
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [stranger]);
  const refused = await db.query(`select * from public.reserve_ai_spend($1, 60)`, [A]);
  if (refused.rows.length === 0) ok("the request-path version answers nothing for an org the caller is not in");
  else fail("the request-path version is membership-checked", JSON.stringify(refused.rows));
  await db.query(`select set_config('request.jwt.claim.sub', '', true)`);

  if ((await row<{ v: boolean }>(`select public.migration_0098_applied() as v`))?.v === true) ok("migration_0098_applied()");
  else fail("migration_0098_applied()", "missing");
  await db.exec("rollback");
}
