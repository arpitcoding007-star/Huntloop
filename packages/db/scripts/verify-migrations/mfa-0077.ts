/** Two-step sign-in, enforced by the database (0077, ML-2b option a). */
import { db, ok, fail, expectRejectTx } from "./harness.ts";

console.log("\n0077 — a first-step session of an enrolled person reaches nothing");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const OWNER_A = "11111111-1111-1111-1111-111111111111"; // enrolled below
  const VIEWER_A = "22222222-2222-2222-2222-222222222222"; // a half-enrolled factor only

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
  const scalar = async <T>(sql: string, params: unknown[] = []) =>
    ((await db.query<{ v: T }>(sql, params)).rows[0]?.v ?? null) as T | null;
  const check = (name: string, got: unknown, want: unknown) =>
    got === want ? ok(name) : fail(name, `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  const companies = () => scalar<number>(`select count(*)::int as v from companies`);

  await db.exec("begin");
  await engine();
  await db.query(`insert into auth.mfa_factors (user_id, status) values ($1, 'verified'), ($2, 'unverified')`, [OWNER_A, VIEWER_A]);

  await as(OWNER_A, "aal1");
  check("an enrolled person's first-step token reads no companies", await companies(), 0);
  check("nor opportunities", await scalar<number>(`select count(*)::int as v from opportunities`), 0);
  check("and passes no role gate (has_org_role)", await scalar<boolean>(`select public.has_org_role($1, 'viewer') as v`, [A]), false);
  check("user_org_ids is empty", await scalar<number>(`select count(*)::int as v from public.user_org_ids()`), 0);
  await expectRejectTx(
    db,
    "a write is refused too",
    `insert into companies (org_id, canonical_domain, name) values ($1, 'aal1.test', 'First step')`,
    [A],
  );
  check("but they can still read their own profile (the step-up screen may)", await scalar<number>(`select count(*)::int as v from profiles where id = $1`, [OWNER_A]), 1);

  await as(OWNER_A, "aal2");
  check("after the second step everything is back", (await companies())! > 0, true);
  check("including the role gate", await scalar<boolean>(`select public.has_org_role($1, 'owner') as v`, [A]), true);

  await as(VIEWER_A, "aal1");
  check("a half-enrolled factor asks for nothing: the viewer still reads", (await companies())! > 0, true);
  check("mfa_satisfied says so", await scalar<boolean>(`select public.mfa_satisfied() as v`), true);

  await engine();
  check("the engine (no session) is unaffected", (await companies())! > 0, true);
  await db.exec("rollback");
}
