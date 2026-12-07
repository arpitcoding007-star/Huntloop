/** The professional profile: title, derived fields, consent, company facts (0102). */
import { db, ok, fail, expectRejectTx } from "./harness.ts";

const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const OWNER_A = "11111111-1111-1111-1111-111111111111";
const VIEWER_A = "22222222-2222-2222-2222-222222222222";

const as = async (sub: string) => {
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`, [
    sub,
    JSON.stringify({ sub, role: "authenticated", aal: "aal1" }),
  ]);
};
const row = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0] ?? null;

console.log("\n0102 — the professional profile and the company facts");
{
  await db.exec("begin");
  await as(VIEWER_A);
  try {
    await db.query(
      `update public.profiles set role = 'procurement', job_title = 'Head of Procurement', department = 'procurement',
         seniority = 'head', employment_type = 'full_time', specializations = array['hardware wallets'],
         network_consent = true, network_consent_at = now()
       where id = $1`,
      [VIEWER_A],
    );
    const saved = await row<{ role: string; job_title: string; network_consent: boolean }>(
      `select role, job_title, network_consent from public.profiles where id = $1`,
      [VIEWER_A],
    );
    if (saved?.role === "procurement" && saved.job_title === "Head of Procurement" && saved.network_consent)
      ok("a person, even a viewer, can set their own title, a new layout and consent");
    else fail("a person can set their own title", JSON.stringify(saved));
  } catch (e) {
    fail("a person can set their own title", e);
  }

  await db.query(`update public.profiles set job_title = 'Forged' where id = $1`, [OWNER_A]);
  const other = await row<{ job_title: string | null }>(`select job_title from public.profiles where id = $1`, [OWNER_A]);
  if (other?.job_title !== "Forged") ok("but not another person's");
  else fail("a person cannot set another person's title", JSON.stringify(other));
  await db.exec("rollback");

  for (const [label, sql] of [
    ["a layout outside the set is refused", `update public.profiles set role = 'wizard' where id = '${VIEWER_A}'`],
    ["a department outside the set is refused", `update public.profiles set department = 'vibes' where id = '${VIEWER_A}'`],
    ["a seniority outside the set is refused", `update public.profiles set seniority = 'emperor' where id = '${VIEWER_A}'`],
    ["an empty title is refused (null means not said)", `update public.profiles set job_title = '' where id = '${VIEWER_A}'`],
    ["a title over 120 characters is refused", `update public.profiles set job_title = repeat('x', 121) where id = '${VIEWER_A}'`],
    ["more than eight specialisations are refused", `update public.profiles set specializations = array['a','b','c','d','e','f','g','h','i'] where id = '${VIEWER_A}'`],
    ["an industry outside the set is refused", `update public.organizations set industry = 'alchemy' where id = '${A}'`],
    ["a company size outside the set is refused", `update public.organizations set company_size = '7' where id = '${A}'`],
    ["a business type outside the set is refused", `update public.organizations set business_type = 'cartel' where id = '${A}'`],
  ] as const) {
    await db.exec("begin");
    await db.exec("reset role");
    await expectRejectTx(db, label, sql);
    await db.exec("rollback");
  }

  await db.exec("begin");
  const fresh = await row<{ consent: boolean; specs: string[] }>(
    `select network_consent as consent, specializations as specs from public.profiles where id = $1`,
    [OWNER_A],
  );
  if (fresh?.consent === false && Array.isArray(fresh.specs) && fresh.specs.length === 0) ok("consent is off and specialisations empty by default");
  else fail("consent is off by default", JSON.stringify(fresh));

  await as(VIEWER_A);
  await db.query(`update public.organizations set industry = 'crypto' where id = $1`, [A]);
  await db.exec("reset role");
  const facts = await row<{ industry: string | null }>(`select industry from public.organizations where id = $1`, [A]);
  if (facts?.industry !== "crypto") ok("a viewer cannot set the company facts");
  else fail("a viewer cannot set the company facts", JSON.stringify(facts));

  await as(OWNER_A);
  try {
    await db.query(`update public.organizations set industry = 'crypto', company_size = '11-50', business_type = 'hardware' where id = $1`, [A]);
    await db.exec("reset role");
    const set = await row<{ industry: string; company_size: string; business_type: string }>(
      `select industry, company_size, business_type from public.organizations where id = $1`,
      [A],
    );
    if (set?.industry === "crypto" && set.company_size === "11-50" && set.business_type === "hardware") ok("an owner can set the company facts");
    else fail("an owner can set the company facts", JSON.stringify(set));
  } catch (e) {
    fail("an owner can set the company facts", e);
  }

  if ((await row<{ v: boolean }>(`select public.migration_0102_applied() as v`))?.v === true) ok("migration_0102_applied()");
  else fail("migration_0102_applied()", "missing");
  await db.exec("rollback");
}
