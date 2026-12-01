/** Usage-limit notices by email (0076, ML-38): the marker only the engine sets. */
import { db, ok, fail } from "./harness.ts";

console.log("\n0076 — notifications.emailed_at");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const scalar = async <T>(sql: string, params: unknown[] = []) =>
    ((await db.query<{ v: T }>(sql, params)).rows[0]?.v ?? null) as T | null;

  await db.exec("begin");
  await db.exec("reset role");
  const id = await scalar<string>(
    `insert into notifications (org_id, user_id, kind, category, priority, title, href, dedupe_key)
     values ($1, $2, 'quota_warning', 'system', 'important', 'Model runs: four fifths used', '/org-a/settings#usage', 't76:1')
     returning id as v`,
    [A, OWNER_A],
  );
  if ((await scalar<boolean>(`select emailed_at is null as v from notifications where id = $1`, [id])) === true) {
    ok("a new notice starts not yet emailed");
  } else fail("a new notice starts not yet emailed", "emailed_at was set");

  const def = await scalar<string>(
    `select indexdef as v from pg_indexes where schemaname = 'public' and indexname = 'notifications_quota_unemailed_idx'`,
  );
  if (def && /emailed_at IS NULL/i.test(def) && /quota_warning/.test(def)) ok("the sweep has a partial index over unemailed usage notices");
  else fail("the sweep has a partial index over unemailed usage notices", def);

  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_A]);
  const r = await db.query(`update notifications set emailed_at = now() where id = $1 returning id`, [id]).catch((e) => e);
  await db.exec("reset role");
  const changed = Array.isArray((r as { rows?: unknown[] }).rows) ? (r as { rows: unknown[] }).rows.length : 0;
  if (changed === 0 && (await scalar<boolean>(`select emailed_at is null as v from notifications where id = $1`, [id])) === true) {
    ok("a signed-in person cannot mark their own notice emailed");
  } else fail("a signed-in person cannot mark their own notice emailed", "the update went through");
  await db.exec("rollback");
}
