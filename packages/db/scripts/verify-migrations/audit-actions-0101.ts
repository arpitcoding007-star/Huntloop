/** The audit trail takes only the app's own entries, and administrative ones from an admin (0101, DB-006). */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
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
const accepts = async (name: string, sql: string, params: unknown[]) => {
  await db.exec("savepoint accepts");
  try {
    await db.query(sql, params);
    ok(name);
  } catch (e) {
    fail(name, e);
  }
  await db.exec("release savepoint accepts");
};

console.log("\n0101 — the audit trail takes only the app's entries, and admin entries from an admin (DB-006)");
{
  /* The app's closed union and the database's list are the same set. */
  const here = path.dirname(fileURLToPath(import.meta.url));
  const ts = await readFile(path.join(here, "..", "..", "..", "..", "apps", "web", "lib", "data", "audit.ts"), "utf8");
  const union = ts.slice(ts.indexOf("export type AuditAction"), ts.indexOf(";", ts.indexOf("export type AuditAction")));
  const appActions = [...union.matchAll(/"([a-z_]+\.[a-z_]+)"/g)].map((m) => m[1]!).sort();
  const dbActions = (await db.query<{ a: string[] }>(`select public.audit_actions() as a`)).rows[0]!.a.slice().sort();
  const missing = appActions.filter((a) => !dbActions.includes(a));
  const extra = dbActions.filter((a) => !appActions.includes(a));
  if (appActions.length > 40 && !missing.length && !extra.length) ok(`the database lists the app's ${appActions.length} actions exactly`);
  else fail("the database lists the app's actions exactly", `missing ${missing.join(", ") || "none"}; extra ${extra.join(", ") || "none"}`);
  const admin = (await db.query<{ a: string[] }>(`select public.audit_admin_actions() as a`)).rows[0]!.a;
  const strays = admin.filter((a) => !dbActions.includes(a));
  if (!strays.length) ok("every admin action is a recorded action");
  else fail("every admin action is a recorded action", strays.join(", "));

  await db.exec("begin");
  await as(VIEWER_A);
  await expectRejectTx(db, "a member cannot invent an action", `select public.write_audit_log($1, 'forged.entry')`, [A]);
  await expectRejectTx(db, "a viewer cannot record that a member was removed", `select public.write_audit_log($1, 'member.removed')`, [A]);
  await expectRejectTx(db, "nor that data was exported", `select public.write_audit_log($1, 'data.exported')`, [A]);
  await accepts("a viewer still records their own sign-out elsewhere", `select public.write_audit_log($1, 'security.signed_out_elsewhere')`, [A]);

  await as(OWNER_A);
  await accepts("an owner records a member's removal", `select public.write_audit_log($1, 'member.removed')`, [A]);
  await expectRejectTx(db, "and cannot invent an action either", `select public.write_audit_log($1, 'forged.entry')`, [A]);
  await db.exec("rollback");
}
