/** ML-31: the restore drill's read-only checks hold on a correctly migrated database, and catch a broken one. */
import { latestMigration, restoreChecks, runRestoreChecks } from "../restore-check.ts";
import { db, fail, ok } from "./harness.ts";

console.log("\nRestore drill (ML-31) — the checks pass on a correct schema and fail on a broken one");

const scalar = async (sql: string) => {
  const r = await db.query<Record<string, unknown>>(sql);
  return Number(Object.values(r.rows[0] ?? {})[0]);
};

{
  const results = await runRestoreChecks(scalar);
  const bad = results.filter((r) => !r.ok);
  if (bad.length === 0) ok(`all ${results.filter((r) => r.check.kind === "must").length} invariants hold after every migration`);
  else fail("all invariants hold after every migration", bad.map((r) => `${r.check.id}=${r.error ?? r.value}`).join(", "));
}

{
  await db.exec(`alter table public.companies disable row level security`);
  const [rls] = await runRestoreChecks(scalar, restoreChecks().filter((c) => c.id === "rls-on"));
  await db.exec(`alter table public.companies enable row level security`);
  if (rls && !rls.ok && rls.value === 1) ok("a tenant table restored without row-level security fails the drill");
  else fail("a tenant table restored without row-level security fails the drill", JSON.stringify(rls));
}

{
  const ahead = String(Number(latestMigration()) + 1).padStart(4, "0");
  const [schema] = await runRestoreChecks(scalar, restoreChecks(ahead).filter((c) => c.id === "schema-latest"));
  if (schema && !schema.ok) ok("a schema behind the newest migration fails the drill");
  else fail("a schema behind the newest migration fails the drill", JSON.stringify(schema));
}

{
  const [broken] = await runRestoreChecks(scalar, [{ id: "x", kind: "must", what: "a check that cannot run", sql: "select count(*) from public.no_such_table" }]);
  if (broken && !broken.ok && broken.error) ok("a check that cannot run is a failure, not a pass");
  else fail("a check that cannot run is a failure, not a pass", JSON.stringify(broken));
}
