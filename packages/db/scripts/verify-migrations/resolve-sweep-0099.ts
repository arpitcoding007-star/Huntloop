/** FLOW-003: every company carries a duplicate-check stamp the sweeper reads (0099). */
import { db, ok, fail } from "./harness.ts";

console.log("\n0099 — companies have a duplicate-check stamp, and an index for the ones still due");
{
  const column = await db.query<{ data_type: string; is_nullable: string }>(
    `select data_type, is_nullable from information_schema.columns where table_schema = 'public' and table_name = 'companies' and column_name = 'resolve_checked_at'`,
  );
  if (column.rows[0]?.data_type === "timestamp with time zone" && column.rows[0]?.is_nullable === "YES") ok("resolve_checked_at is a nullable timestamp: null means never checked");
  else fail("resolve_checked_at exists", JSON.stringify(column.rows));

  const index = await db.query<{ indexdef: string }>(`select indexdef from pg_indexes where indexname = 'companies_resolve_due_idx'`);
  if (/resolve_checked_at IS NULL/i.test(index.rows[0]?.indexdef ?? "")) ok("a partial index finds the companies still due, oldest first");
  else fail("the due index exists", JSON.stringify(index.rows));

  const probe = await db.query<{ v: boolean }>(`select public.migration_0099_applied() as v`);
  if (probe.rows[0]?.v === true) ok("migration_0099_applied()");
  else fail("migration_0099_applied()", "missing");
}
