/**
 * DB-003 (audit pass 24): 0090's projects and 0091's product profiles had no
 * database tests, which is how DB-001, SEC-001 and SEC-002 reached production.
 * 0094's own block covers create-with-RETURNING and members-only child rows;
 * this one covers the default project, the inference trigger, the
 * cross-workspace guard, `delete_project` and the product profile limits.
 */
import { db, ok, fail, expectRejectTx, ORG_A } from "./harness.ts";

console.log("\n0090 — projects: the default, inference, workspace guard and delete");
{
  const OWNER = "11111111-1111-1111-1111-111111111111";
  const VIEWER = "22222222-2222-2222-2222-222222222222";
  const MEMBER = "90000000-0000-0000-0000-0000000000a1";
  const NEW_ORG = "90000000-0000-0000-0000-00000000000e";
  const ORG_B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
  const P_SIDE = "9a000000-0000-0000-0000-000000000001";
  const P_TARGET = "9a000000-0000-0000-0000-000000000002";
  const P_B = "9a000000-0000-0000-0000-00000000000b";
  const ICP = "9c000000-0000-0000-0000-000000000001";
  const scalar = async <T>(sql: string, params: unknown[] = []) =>
    ((await db.query<{ v: T }>(sql, params)).rows[0]?.v ?? null) as T | null;
  const as = async (user: string) => {
    await db.exec("set local role authenticated");
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user]);
  };
  const asSuper = async () => {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  };
  const check = (name: string, pass: boolean, detail: unknown) => (pass ? ok(name) : fail(name, detail));

  await db.exec("begin");
  await asSuper();
  await db.query(`insert into auth.users (id, email) values ($1, 'member@0090.test')`, [MEMBER]);
  await db.query(`insert into memberships (org_id, user_id, role) values ($1, $2, 'member')`, [ORG_A, MEMBER]);

  /* The default project */
  await db.query(`insert into organizations (id, name, slug) values ($1, 'New Org', 'new-org-0090')`, [NEW_ORG]);
  const defaults = await scalar<number>(`select count(*)::int as v from projects where org_id = $1 and is_default`, [NEW_ORG]);
  check("a new workspace gets exactly one default project", defaults === 1, defaults);
  await expectRejectTx(db, "a second default project is refused", `insert into projects (org_id, name, is_default) values ('${NEW_ORG}', 'Other', true)`);
  await expectRejectTx(
    db,
    "the default project cannot be members-only",
    `update projects set visibility = 'members' where org_id = '${NEW_ORG}' and is_default`,
  );
  await expectRejectTx(db, "a project name is 1 to 60 characters", `insert into projects (org_id, name) values ('${NEW_ORG}', '   ')`);
  await expectRejectTx(db, "a project colour comes from the palette", `insert into projects (org_id, name, color) values ('${NEW_ORG}', 'Pink', 'pink')`);
  await expectRejectTx(db, "a project cannot move workspace", `update projects set org_id = '${ORG_B}' where org_id = '${NEW_ORG}' and is_default`);

  await db.query(
    `insert into projects (id, org_id, name, created_by) values ($1, $2, 'Side', $4), ($3, $2, 'Target', $4)`,
    [P_SIDE, ORG_A, P_TARGET, OWNER],
  );
  await db.query(`insert into projects (id, org_id, name) values ($1, $2, 'B side')`, [P_B, ORG_B]);

  /* Inference */
  await db.query(`insert into icps (id, org_id, name, project_id) values ($1, $2, 'ICP in Side', $3)`, [ICP, ORG_A, P_SIDE]);
  const defaultA = await scalar<string>(`select id as v from projects where org_id = $1 and is_default`, [ORG_A]);
  await db.query(`insert into products (org_id, name) values ($1, 'No project given')`, [ORG_A]);
  check(
    "a row with no project lands in the workspace's default",
    (await scalar<string>(`select project_id as v from products where org_id = $1 and name = 'No project given'`, [ORG_A])) === defaultA,
    "not the default",
  );
  await db.query(
    `insert into opportunities (id, org_id, company_id, icp_id, priority, priority_reason)
       values ('0bbbbbbb-0000-0000-0000-000000000090', $1, 'c0000000-0000-0000-0000-00000000000a', $2, 'warm', 'Inferred.')`,
    [ORG_A, ICP],
  );
  check(
    "an opportunity takes its profile's project",
    (await scalar<string>(`select project_id as v from opportunities where id = '0bbbbbbb-0000-0000-0000-000000000090'`)) === P_SIDE,
    "not inherited",
  );
  await expectRejectTx(
    db,
    "a row cannot point at another workspace's project",
    `insert into products (org_id, name, project_id) values ('${ORG_A}', 'Smuggled', '${P_B}')`,
  );
  await expectRejectTx(db, "…nor be moved to one", `update icps set project_id = '${P_B}' where id = '${ICP}'`);

  /* delete_project */
  await as(MEMBER);
  await expectRejectTx(db, "a member cannot delete a project", `select delete_project('${P_SIDE}', '${P_TARGET}')`);
  await as(VIEWER);
  await expectRejectTx(db, "a viewer cannot delete a project", `select delete_project('${P_SIDE}', '${P_TARGET}')`);
  await as(OWNER);
  await expectRejectTx(db, "the default project cannot be deleted", `select delete_project('${defaultA}', '${P_TARGET}')`);
  await expectRejectTx(db, "work cannot be moved into the project being deleted", `select delete_project('${P_SIDE}', '${P_SIDE}')`);
  await expectRejectTx(db, "work cannot be moved into another workspace", `select delete_project('${P_SIDE}', '${P_B}')`);
  await db.exec("savepoint del");
  try {
    const moved = await scalar<string>(`select delete_project($1, $2) as v`, [P_SIDE, P_TARGET]);
    await asSuper();
    const gone = await scalar<number>(`select count(*)::int as v from projects where id = $1`, [P_SIDE]);
    const icpNow = await scalar<string>(`select project_id as v from icps where id = $1`, [ICP]);
    const oppNow = await scalar<string>(`select project_id as v from opportunities where id = '0bbbbbbb-0000-0000-0000-000000000090'`);
    check(
      "an owner deletes a project, and its work moves to the chosen project",
      moved === P_TARGET && gone === 0 && icpNow === P_TARGET && oppNow === P_TARGET,
      { moved, gone, icpNow, oppNow },
    );
    await db.exec("release savepoint del");
  } catch (e) {
    fail("an owner deletes a project, and its work moves to the chosen project", e);
    await db.exec("rollback to savepoint del");
  }

  /* project_members: the row-level check, so as an owner rather than the superuser. */
  await as(OWNER);
  await expectRejectTx(db, "a project member must belong to the workspace", `insert into project_members (project_id, user_id, org_id) values ('${P_TARGET}', '33333333-3333-3333-3333-333333333333', '${ORG_A}')`);

  await db.exec("rollback");
}

console.log("\n0091 — product profiles: bounded text, kept when archived");
{
  await db.exec("begin");
  await db.exec("reset role");
  await expectRejectTx(db, "audience is capped at 2,000 characters", `insert into products (org_id, name, audience) values ('${ORG_A}', 'Long', repeat('a', 2001))`);
  await expectRejectTx(db, "positioning is capped at 2,000 characters", `insert into products (org_id, name, positioning) values ('${ORG_A}', 'Long', repeat('a', 2001))`);
  await expectRejectTx(db, "AI notes are capped at 4,000 characters", `insert into products (org_id, name, ai_notes) values ('${ORG_A}', 'Long', repeat('a', 4001))`);
  try {
    await db.query(
      `insert into products (org_id, name, audience, positioning, ai_notes, archived_at) values ($1, 'Full', repeat('a', 2000), repeat('b', 2000), repeat('c', 4000), now())`,
      [ORG_A],
    );
    ok("a product at every limit, archived, is kept");
  } catch (e) {
    fail("a product at every limit, archived, is kept", e);
  }
  await db.exec("rollback");
}
