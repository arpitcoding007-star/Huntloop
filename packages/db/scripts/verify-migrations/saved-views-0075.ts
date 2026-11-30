/** Saved views (0075, ML-25): a person's own named filters, and nobody else's. */
import { db, ok, fail, expectRejectTx } from "./harness.ts";

console.log("\n0075 — saved views");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const VIEWER_A = "22222222-2222-2222-2222-222222222222";
  const OWNER_B = "33333333-3333-3333-3333-333333333333";

  const engine = async () => {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  };
  const as = async (u: string) => {
    await db.exec("set local role authenticated");
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [u]);
  };
  const scalar = async <T>(sql: string, params: unknown[] = []) =>
    ((await db.query<{ v: T }>(sql, params)).rows[0]?.v ?? null) as T | null;
  const check = (name: string, got: unknown, want: unknown) =>
    got === want ? ok(name) : fail(name, `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  const save = (org: string, user: string, name: string, page = "opportunities") =>
    db.query(
      `insert into saved_views (org_id, user_id, page, name, state) values ($1, $2, $3, $4, '{"priority":"hot"}')`,
      [org, user, page, name],
    );

  await db.exec("begin");
  await as(OWNER_A);
  await save(A, OWNER_A, "Hot");
  check("a member saves a view of their own", await scalar<number>(`select count(*)::int as v from saved_views`), 1);

  await as(VIEWER_A);
  await save(A, VIEWER_A, "Mine");
  check("a read-only member may keep views too", await scalar<number>(`select count(*)::int as v from saved_views`), 1);
  check(
    "and sees only their own, not a teammate's",
    await scalar<string>(`select string_agg(name, ',') as v from saved_views`),
    "Mine",
  );
  await db.query(`delete from saved_views where name = 'Hot'`);
  await engine();
  check("nobody can delete a teammate's view", await scalar<number>(`select count(*)::int as v from saved_views where name = 'Hot'`), 1);

  await as(OWNER_A);
  await expectRejectTx(db, "nor save one in someone else's name", `insert into saved_views (org_id, user_id, page, name) values ($1, $2, 'opportunities', 'x')`, [A, VIEWER_A]);
  await expectRejectTx(db, "nor in a workspace they are not in", `insert into saved_views (org_id, user_id, page, name) values ($1, $2, 'opportunities', 'x')`, [B, OWNER_A]);
  await expectRejectTx(db, "two views on one screen cannot share a name", `insert into saved_views (org_id, user_id, page, name) values ($1, $2, 'opportunities', 'Hot')`, [A, OWNER_A]);
  await expectRejectTx(db, "a screen that does not exist is refused", `insert into saved_views (org_id, user_id, page, name) values ($1, $2, 'inbox', 'x')`, [A, OWNER_A]);
  await expectRejectTx(db, "a blank name is refused", `insert into saved_views (org_id, user_id, page, name) values ($1, $2, 'companies', '   ')`, [A, OWNER_A]);
  await expectRejectTx(db, "state must be an object", `insert into saved_views (org_id, user_id, page, name, state) values ($1, $2, 'companies', 'arr', '[1]')`, [A, OWNER_A]);
  await expectRejectTx(
    db,
    "and small",
    `insert into saved_views (org_id, user_id, page, name, state) values ($1, $2, 'companies', 'big', jsonb_build_object('q', repeat(md5(random()::text), 200)))`,
    [A, OWNER_A],
  );

  for (let i = 1; i < 20; i++) await save(A, OWNER_A, `v${i}`);
  check("twenty views fit on one screen", await scalar<number>(`select count(*)::int as v from saved_views where page = 'opportunities'`), 20);
  await expectRejectTx(db, "the twenty-first is refused", `insert into saved_views (org_id, user_id, page, name) values ($1, $2, 'opportunities', 'v21')`, [A, OWNER_A]);
  await save(A, OWNER_A, "Elsewhere", "companies");
  ok("the cap is per screen");

  await as(OWNER_B);
  check("another workspace sees none of them", await scalar<number>(`select count(*)::int as v from saved_views`), 0);
  await engine();
  await db.exec("rollback");
}
