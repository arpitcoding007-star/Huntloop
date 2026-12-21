/** 0109: a meeting, a proposal, a win and a loss happen to a deal once. */
import { db, ok, fail } from "./harness.ts";

const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const OPP_A = "0bbbbbbb-0000-0000-0000-00000000000a";

const val = async <T>(sql: string, params: unknown[] = []) => ((await db.query<{ v: T }>(sql, params)).rows[0]?.v ?? null) as T | null;
const is = (name: string, good: unknown, detail?: unknown) => (good ? ok(name) : fail(name, JSON.stringify(detail ?? null)));
const count = (kind: string) =>
  val<number>(`select count(*)::int as v from outcomes where org_id = $1 and opportunity_id = $2 and kind = $3`, [A, OPP_A, kind]);
const record = (kind: string, reason: string | null = null) =>
  db.query(`insert into outcomes (org_id, opportunity_id, kind, reason) values ($1, $2, $3, $4)`, [A, OPP_A, kind, reason]);

console.log("\n0109 — one win per deal");
await db.exec("begin");
{
  await db.exec("reset role");
  await db.query(`delete from outcomes where org_id = $1 and opportunity_id = $2`, [A, OPP_A]);

  await record("won", "Signed in March");
  await record("won");
  is("a second win is not recorded", (await count("won")) === 1, await count("won"));
  is("and the first keeps its reason", (await val(`select reason as v from outcomes where opportunity_id = $1 and kind = 'won'`, [OPP_A])) === "Signed in March");

  await record("meeting");
  await record("meeting");
  is("nor a second meeting", (await count("meeting")) === 1);

  await record("lost");
  is("a loss is still its own outcome", (await count("lost")) === 1);

  await record("reply");
  await record("reply");
  is("replies are not limited", (await count("reply")) === 2);

  await db.query(`insert into outcomes (org_id, kind) values ($1, 'won'), ($1, 'won')`, [A]);
  is(
    "an outcome with no opportunity is not limited",
    (await val<number>(`select count(*)::int as v from outcomes where org_id = $1 and opportunity_id is null and kind = 'won'`, [A])) === 2,
  );

  is(
    "the database holds the rule itself, for writes that race",
    (await val<number>(`select count(*)::int as v from pg_indexes where indexname = 'outcomes_once_per_deal' and indexdef ilike '%unique%'`)) === 1,
  );
}
await db.exec("rollback");
await db.exec("reset role");
