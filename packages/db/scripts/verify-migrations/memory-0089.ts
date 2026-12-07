/** DB-003 (audit pass 24): 0089's memory settings — the workspace limit is admin-only, a person's row is their own. */
import { db, ok, fail, expectRejectTx, ORG_A } from "./harness.ts";

/** A statement that must succeed, inside the open transaction. */
async function expectAcceptTx(database: typeof db, name: string, sql: string) {
  await database.exec("savepoint expect_accept");
  try {
    await database.query(sql);
    ok(name);
    await database.exec("release savepoint expect_accept");
  } catch (e) {
    fail(name, e);
    await database.exec("rollback to savepoint expect_accept");
  }
}

console.log("\n0089 — AI memory settings: who may read and write which row");
{
  const OWNER = "11111111-1111-1111-1111-111111111111";
  const MEMBER = "89000000-0000-0000-0000-0000000000a1";
  const COLLEAGUE = "89000000-0000-0000-0000-0000000000a2";
  const OUTSIDER = "33333333-3333-3333-3333-333333333333";
  const as = async (user: string) => {
    await db.exec("set local role authenticated");
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user]);
  };
  const asSuper = async () => {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  };
  const rows = async (sql: string, params: unknown[] = []) => (await db.query<Record<string, unknown>>(sql, params)).rows;

  await db.exec("begin");
  await asSuper();
  await db.query(`insert into auth.users (id, email) values ($1, 'member@0089.test'), ($2, 'colleague@0089.test')`, [MEMBER, COLLEAGUE]);
  await db.query(`insert into memberships (org_id, user_id, role) values ($1, $2, 'member'), ($1, $3, 'member')`, [ORG_A, MEMBER, COLLEAGUE]);
  await db.query(
    `insert into ai_memory_settings (org_id, user_id, policy) values ($1, null, '{"mode":"workspace"}'), ($1, $2, '{"mode":"off"}')`,
    [ORG_A, COLLEAGUE],
  );

  /* Reads */
  await as(MEMBER);
  const seen = await rows(`select user_id from ai_memory_settings order by user_id nulls first`);
  if (seen.length === 1 && seen[0]!.user_id === null) ok("a member reads the workspace limit, not a colleague's choice");
  else fail("a member reads the workspace limit, not a colleague's choice", JSON.stringify(seen));

  await as(OUTSIDER);
  const foreign = await rows(`select 1 from ai_memory_settings where org_id = $1`, [ORG_A]);
  if (foreign.length === 0) ok("another workspace's member reads none of it");
  else fail("another workspace's member reads none of it", `${foreign.length} rows`);

  /* Writes: the workspace row */
  await as(MEMBER);
  {
    const changed = await rows(`update ai_memory_settings set policy = '{"mode":"conversation"}' where org_id = $1 and user_id is null returning id`, [ORG_A]);
    if (changed.length === 0) ok("a member cannot change the workspace limit: the update matches no row");
    else fail("a member cannot change the workspace limit: the update matches no row", `${changed.length} rows changed`);
  }
  await expectRejectTx(db, "a member cannot add a second workspace row", `insert into ai_memory_settings (org_id, user_id, policy) values ('${ORG_A}', null, '{}')`);

  await as(OWNER);
  {
    const changed = await rows(`update ai_memory_settings set policy = '{"mode":"product"}' where org_id = $1 and user_id is null returning id`, [ORG_A]);
    if (changed.length === 1) ok("an owner changes the workspace limit");
    else fail("an owner changes the workspace limit", `${changed.length} rows changed`);
  }

  /* Writes: a person's own row */
  await as(MEMBER);
  {
    await db.exec("savepoint own_row");
    try {
      await db.query(`insert into ai_memory_settings (org_id, user_id, policy) values ($1, $2, '{"mode":"off"}')`, [ORG_A, MEMBER]);
      ok("a member writes their own choice");
      await db.exec("release savepoint own_row");
    } catch (e) {
      fail("a member writes their own choice", e);
      await db.exec("rollback to savepoint own_row");
    }
  }
  await expectRejectTx(db, "a member cannot write a choice for a colleague", `insert into ai_memory_settings (org_id, user_id, policy) values ('${ORG_A}', '${OWNER}', '{}')`);
  {
    const changed = await rows(`update ai_memory_settings set policy = '{}' where user_id = $1 returning id`, [COLLEAGUE]);
    if (changed.length === 0) ok("…nor change a colleague's existing choice");
    else fail("…nor change a colleague's existing choice", `${changed.length} rows changed`);
  }
  await as(OUTSIDER);
  await expectRejectTx(db, "a non-member cannot write a row into the workspace", `insert into ai_memory_settings (org_id, user_id, policy) values ('${ORG_A}', '${OUTSIDER}', '{}')`);

  /* Shape */
  await asSuper();
  await expectRejectTx(db, "the policy must be an object", `insert into ai_memory_settings (org_id, user_id, policy) values ('${ORG_A}', '${OWNER}', '[]')`);
  await expectRejectTx(
    db,
    "the policy is capped at 2 KB",
    `insert into ai_memory_settings (org_id, user_id, policy) values ('${ORG_A}', '${OWNER}', jsonb_build_object('pad', repeat('x', 4000)))`,
  );
  await expectRejectTx(db, "one workspace row per workspace", `insert into ai_memory_settings (org_id, user_id, policy) values ('${ORG_A}', null, '{}')`);
  await expectAcceptTx(db, "an AI run records a known memory mode", `insert into ai_runs (org_id, task, model, prompt_version, memory_mode) values ('${ORG_A}', 't', 'm', 'v1', 'workspace')`);
  await expectRejectTx(db, "…and refuses an unknown one", `insert into ai_runs (org_id, task, model, prompt_version, memory_mode) values ('${ORG_A}', 't', 'm', 'v1', 'everything')`);

  await db.exec("rollback");
}
