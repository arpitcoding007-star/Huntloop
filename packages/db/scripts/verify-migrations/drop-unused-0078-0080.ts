/** Unused views (0078), provider_budget_for_org (0079) and company_gaps (0080) are gone; what is still used stays. */
import { db, ok, fail } from "./harness.ts";

const count = async (sql: string, params: unknown[]) => (await db.query<{ n: number }>(sql, params)).rows[0]!.n;
const check = (name: string, pass: boolean, why: string) => (pass ? ok(name) : fail(name, why));

console.log("\n0078 — unused reporting views are dropped");
{
  const view = (name: string) =>
    count(`select count(*)::int as n from pg_views where schemaname = 'public' and viewname = $1`, [name]);
  for (const name of ["angle_performance", "persona_performance", "spend_by_period", "pipeline_throughput"]) {
    check(`${name} is dropped`, (await view(name)) === 0, "the view still exists");
  }
  check("discovery_performance is kept (the Sources page reads it)", (await view("discovery_performance")) === 1, "the view is missing");
}

console.log("\n0079 — provider_budget_for_org is dropped");
{
  const fn = (name: string) =>
    count(
      `select count(*)::int as n from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = $1`,
      [name],
    );
  check("provider_budget_for_org is dropped", (await fn("provider_budget_for_org")) === 0, "the function still exists");
  /* Two since 0097: the original (plan `enrich` allowance) and a three-argument overload that names the allowance. */
  check("provider_budget_state is kept (every provider call checks it)", (await fn("provider_budget_state")) === 2, "expected the two-argument and the 0097 three-argument forms");
}

console.log("\n0080 — company_gaps is dropped and merges still work");
{
  check(
    "company_gaps is dropped",
    (await count(`select count(*)::int as n from pg_tables where schemaname = 'public' and tablename = 'company_gaps'`, [])) === 0,
    "the table still exists",
  );
  const body = (await db.query<{ src: string }>(`select prosrc as src from pg_proc where proname = 'merge_companies'`)).rows[0]?.src ?? "";
  check("merge_companies no longer names company_gaps", body.length > 0 && !body.includes("company_gaps"), "the body still refers to it");
  check("merge_companies still moves company_problems", body.includes("company_problems"), "the body lost a step it should keep");
}
