/**
 * The operator's data-request lookup (scripts/data-request.ts) against the
 * real schema: it finds an address wherever it lives, names who to tell, and
 * still finds the person after erasure — through the hashed suppression,
 * which is the case that matters most (an erased person asking again).
 *
 * The script runs through psql with `:'email'` variables inside a read-only
 * transaction; here the same SELECT runs with `$1`, the transaction lines
 * removed, because PGlite takes parameters only for a single statement.
 */
import { FIND_SQL } from "../data-request.ts";
import { db, fail, ok, ORG_A } from "./harness.ts";

console.log("\nData requests (scripts/data-request.ts)");

const select = FIND_SQL.replace(/^\s*(begin transaction read only|commit);\s*$/gm, "").replace(/:'email'/g, "$1");
const find = async (email: string) =>
  (await db.query<{ json_build_object: Record<string, unknown> }>(select, [email])).rows.map((r) => r.json_build_object);

const PERSON = "da7a0000-0000-0000-0000-0000000000a1";
await db.query(`insert into people (id, org_id, company_id, first_name) values ($1, $2, 'c0000000-0000-0000-0000-00000000000a', 'Dara')`, [PERSON, ORG_A]);
await db.query(`insert into contact_points (org_id, person_id, kind, value) values ($1, $2, 'email', 'Dara@Alphio.ai')`, [ORG_A, PERSON]);

{
  const rows = await find("  dara@alphio.AI ");
  const a = rows[0] as { org_id?: string; found_in?: string[]; admins?: string[] } | undefined;
  if (rows.length === 1 && a?.org_id === ORG_A && a.found_in?.includes("contact") && a.admins?.includes("owner@a.test") && !a.admins?.includes("viewer@a.test")) {
    ok("find: matches case- and space-insensitively, in the right workspace, naming owners and admins only");
  } else fail("find: contact lookup", rows);
}

{
  const rows = await find("nobody@nowhere.test");
  if (rows.length === 0) ok("find: an unknown address returns nothing");
  else fail("find: unknown address", rows);
}

await db.query(`select public.erase_contact($1, 'dara@alphio.ai', null)`, [ORG_A]);
{
  const rows = await find("dara@alphio.ai");
  const a = rows[0] as { found_in?: string[] } | undefined;
  if (rows.length === 1 && a?.found_in?.length === 1 && a.found_in[0] === "suppressed") {
    ok("find: after erasure the person is found only through the hashed suppression");
  } else fail("find: after erasure", rows);
}
