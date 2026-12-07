/** Web-reading phase 4/5: web.render is a capability with its own plan allowance; company.signals is recordable (0097). */
import { db, ok, fail, expectRejectTx } from "./harness.ts";

console.log("\n0097 — web.render and company.signals in provider_accounts; a render allowance per plan");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const row = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0] ?? null;

  await db.exec("begin");
  await db.exec("reset role");
  await db.query(`select set_config('request.jwt.claim.sub', '', true)`);

  for (const capability of ["company.signals", "web.render", "web.search"]) {
    try {
      await db.query(
        `insert into provider_accounts (org_id, capability, provider, credential_status) values ($1, $2, 'vendor', 'valid')
         on conflict (org_id, capability) do update set credential_status = 'valid'`,
        [A, capability],
      );
      ok(`a credential status can be recorded for ${capability}`);
    } catch (e) {
      fail(`a credential status can be recorded for ${capability}`, e);
    }
  }
  await expectRejectTx(db, "a capability that does not exist is still refused",
    `insert into provider_accounts (org_id, capability, provider) values ('${A}', 'web.crawl', 'vendor')`);

  const plans = await db.query<{ id: string; render: number | null }>(`select id, (limits ->> 'render')::int as render from plans order by id`);
  const byId = new Map(plans.rows.map((p) => [p.id, p.render]));
  if (byId.get("free") === 50 && byId.get("growth") === 2000 && byId.get("scale") === 20000) ok("every seeded plan has a rendered-page allowance");
  else fail("every seeded plan has a rendered-page allowance", JSON.stringify(plans.rows));
  const searches = await db.query<{ id: string; search: number | null }>(`select id, (limits ->> 'search')::int as search from plans order by id`);
  const searchById = new Map(searches.rows.map((p) => [p.id, p.search]));
  if (searchById.get("free") === 50 && searchById.get("growth") === 1000 && searchById.get("scale") === 10000) ok("and a web-search allowance");
  else fail("and a web-search allowance", JSON.stringify(searches.rows));

  /* Free plan: render allowance 50, enrich 25. The renderer is capped by render. */
  await db.query(`update organizations set plan_id = 'free' where id = $1`, [A]);
  await db.query(`delete from usage_counters where org_id = $1 and metric like 'provider_credits:%'`, [A]);
  const render = await row<{ limit: string; allowed: boolean }>(`select "limit", allowed from public.provider_budget_state($1, 'renderer', 'render')`, [A]);
  const enrich = await row<{ limit: string }>(`select "limit" from public.provider_budget_state($1, 'renderer')`, [A]);
  if (Number(render?.limit) === 50 && Number(enrich?.limit) === 25) ok("a renderer is capped by the plan's render allowance; the two-argument form still means enrich");
  else fail("a renderer is capped by the render allowance", JSON.stringify({ render, enrich }));

  const first = await row<{ allowed: boolean; used: string }>(`select allowed, used from public.reserve_provider_credit($1, 'renderer', 1, 'render')`, [A]);
  const counted = await row<{ used: string }>(`select used from usage_counters where org_id = $1 and metric = 'provider_credits:renderer'`, [A]);
  if (first?.allowed === true && Number(counted?.used) === 1) ok("the four-argument reservation holds the credit on the provider's counter");
  else fail("the four-argument reservation holds the credit", JSON.stringify({ first, counted }));

  await db.query(`update usage_counters set used = 50 where org_id = $1 and metric = 'provider_credits:renderer'`, [A]);
  const over = await row<{ allowed: boolean }>(`select allowed from public.reserve_provider_credit($1, 'renderer', 1, 'render')`, [A]);
  if (over?.allowed === false) ok("at the allowance, the next render is refused");
  else fail("at the allowance, the next render is refused", JSON.stringify(over));

  await db.query(`insert into provider_accounts (org_id, capability, provider, monthly_credit_limit) values ($1, 'web.render', 'renderer', 10)
                  on conflict (org_id, capability) do update set provider = 'renderer', monthly_credit_limit = 10`, [A]);
  const lowered = await row<{ limit: string }>(`select "limit" from public.provider_budget_state($1, 'renderer', 'render')`, [A]);
  if (Number(lowered?.limit) === 10) ok("an admin's account limit still only lowers the plan's ceiling (0047)");
  else fail("an admin's account limit lowers the ceiling", JSON.stringify(lowered));

  if ((await row<{ v: boolean }>(`select public.migration_0097_applied() as v`))?.v === true) ok("migration_0097_applied()");
  else fail("migration_0097_applied()", "missing");
  await db.exec("rollback");
}
