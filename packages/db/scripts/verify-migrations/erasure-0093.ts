/** ML-61: erasure also removes a plaintext suppression row (0093). */
import { db, ok, fail } from "./harness.ts";

console.log("\n0093 — erasure leaves no plaintext suppression behind");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
  const scalar = async <T>(sql: string, params: unknown[] = []) =>
    ((await db.query<{ v: T }>(sql, params)).rows[0]?.v ?? null) as T | null;

  await db.exec("begin");
  await db.exec("reset role");
  await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  /* An earlier unsubscribe wrote the address in plain text; B suppressed it too. */
  await db.query(`insert into suppressions (org_id, kind, value, reason, source) values ($1, 'email', 'gone@x.test', 'unsubscribed', 'link'), ($2, 'email', 'gone@x.test', 'unsubscribed', 'link')`, [A, B]);
  await db.query(`insert into suppressions (org_id, kind, value, reason, source) values ($1, 'domain', 'x.test', 'complaint', 'manual')`, [A]);

  const result = await scalar<Record<string, number>>(`select public.erase_contact($1, 'Gone@X.test') as v`, [A]);

  if ((await scalar<number>(`select count(*)::int as v from suppressions where org_id = $1 and lower(value) = 'gone@x.test'`, [A])) === 0)
    ok("the plaintext row is gone");
  else fail("the plaintext row is gone", "still there");
  if (result?.plaintext_suppressions === 1) ok("and the result counts it");
  else fail("and the result counts it", JSON.stringify(result));

  const verdict = (await db.query<{ allowed: boolean; reason: string }>(`select allowed, reason from public.can_contact($1, 'gone@x.test')`, [A])).rows[0];
  if (verdict && !verdict.allowed && verdict.reason === "suppressed") ok("the person is still never written to");
  else fail("the person is still never written to", JSON.stringify(verdict));

  if ((await scalar<number>(`select count(*)::int as v from suppressions where org_id = $1 and value = 'x.test'`, [A])) === 1)
    ok("a domain suppression is not an address and stays");
  else fail("a domain suppression stays", "removed");
  if ((await scalar<number>(`select count(*)::int as v from suppressions where org_id = $1 and value = 'gone@x.test'`, [B])) === 1)
    ok("another workspace's suppression is untouched");
  else fail("another workspace's suppression is untouched", "removed");
  await db.exec("rollback");
}
