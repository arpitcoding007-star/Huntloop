/** The definer gates 0077 did not reach (0088, pass 23 A3). */
import { db, ok, fail, expectRejectTx } from "./harness.ts";

console.log("\n0088 — account deletion, onboarding and the audit trail need the second step too");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const OWNER_A = "11111111-1111-1111-1111-111111111111"; // enrolled below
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
  const users = async (id: string) =>
    (await db.query<{ n: number }>(`select count(*)::int as n from auth.users where id = $1`, [id])).rows[0]?.n;

  await db.exec("begin");
  await engine();
  await db.query(`insert into auth.mfa_factors (user_id, status) values ($1, 'verified')`, [OWNER_A]);

  await as(OWNER_A, "aal1");
  await expectRejectTx(db, "a first-step token cannot delete the account", `select public.delete_own_account()`);
  await expectRejectTx(db, "nor move the workspace's onboarding step", `select public.advance_onboarding($1, 'done')`, [A]);
  await expectRejectTx(db, "nor write into its audit trail", `select public.write_audit_log($1, 'security.two_step_enabled')`, [A]);
  await engine();
  if ((await users(OWNER_A)) === 1) ok("the account is still there");
  else fail("the account is still there", "it was deleted");

  await as(OWNER_A, "aal2");
  try {
    await db.query(`select public.write_audit_log($1, 'security.two_step_enabled')`, [A]);
    ok("after the second step the audit trail takes entries again");
  } catch (e) {
    fail("after the second step the audit trail takes entries again", e);
  }

  /* Somebody with no authenticator is asked for nothing: the viewer leaves. */
  await as(VIEWER_A, "aal1");
  try {
    await db.query(`select public.delete_own_account()`);
    ok("a person with no authenticator still deletes their own account at aal1");
  } catch (e) {
    fail("a person with no authenticator still deletes their own account at aal1", e);
  }
  await engine();
  if ((await users(VIEWER_A)) === 0) ok("and it is gone");
  else fail("and it is gone", "still there");
  await db.exec("rollback");
}
