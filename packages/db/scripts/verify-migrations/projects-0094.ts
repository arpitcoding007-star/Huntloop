/** DB-001, SEC-001, SEC-002: creating a project works, members-only means members only (0094). */
import { db, ok, fail, expectRejectTx, ORG_A } from "./harness.ts";

console.log("\n0094 — project create, creator access, and private child rows");
{
  const OWNER = "11111111-1111-1111-1111-111111111111";
  const CREATOR = "94000000-0000-0000-0000-0000000000c1";
  const OUTSIDER = "94000000-0000-0000-0000-0000000000c2";
  const PROJECT = "9e000000-0000-0000-0000-000000000094";
  const OPP = "0bbbbbbb-0000-0000-0000-000000000094";
  const COMPANY = "c0000000-0000-0000-0000-000000000094";
  const scalar = async <T>(sql: string, params: unknown[] = []) =>
    ((await db.query<{ v: T }>(sql, params)).rows[0]?.v ?? null) as T | null;
  const as = async (user: string) => {
    await db.exec("set local role authenticated");
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user]);
  };
  const count = (sql: string, params: unknown[] = []) => scalar<number>(`select count(*)::int as v from ${sql}`, params);

  await db.exec("begin");
  await db.exec("reset role");
  await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  await db.query(`insert into auth.users (id, email) values ($1, 'creator@a.test'), ($2, 'outsider@a.test')`, [CREATOR, OUTSIDER]);
  await db.query(`insert into memberships (org_id, user_id, role) values ($1, $2, 'member'), ($1, $3, 'member')`, [ORG_A, CREATOR, OUTSIDER]);
  await db.query(`insert into companies (id, org_id, canonical_domain, name) values ($1, $2, 'secret-0094.test', 'Secret Co')`, [COMPANY, ORG_A]);
  /* A members-only project its creator made, with nobody in project_members. */
  await db.query(`insert into projects (id, org_id, name, visibility, created_by) values ($1, $2, 'Secret', 'members', $3)`, [PROJECT, ORG_A, CREATOR]);
  await db.query(`insert into opportunities (id, org_id, company_id, project_id, priority, priority_reason) values ($1, $2, $3, $4, 'hot', 'Private.')`, [OPP, ORG_A, COMPANY, PROJECT]);
  await db.query(
    `insert into activities (org_id, opportunity_id, company_id, kind, channel, direction, actor_type, actor_id, occurred_at, summary, origin)
     values ($1, $2, $3, 'note', 'other', 'internal', 'user', $4, now(), 'private note', 'manual'),
            ($1, null, $3, 'note', 'other', 'internal', 'user', $4, now(), 'company note', 'manual')`,
    [ORG_A, OPP, COMPANY, OWNER],
  );
  await db.query(`insert into messages (org_id, opportunity_id, direction, subject, body_text) values ($1, $2, 'inbound', 'Re: pricing', 'private body')`, [ORG_A, OPP]);
  await db.query(`insert into memories (org_id, scope, scope_id, content) values ($1, 'opportunity', $2, 'private memory')`, [ORG_A, OPP]);

  /* DB-001: INSERT … RETURNING, as PostgREST runs `.insert().select()`. */
  await as(CREATOR);
  try {
    const row = (await db.query<{ id: string }>(
      `insert into projects (org_id, name, visibility, created_by) values ($1, 'Fresh', 'members', $2) returning id`,
      [ORG_A, CREATOR],
    )).rows[0];
    if (row?.id) ok("a member creates a project with insert … returning");
    else fail("a member creates a project with insert … returning", "no row returned");
  } catch (e) {
    fail("a member creates a project with insert … returning", e);
  }

  /* SEC-002: the creator sees their own members-only project and its work. */
  if ((await count(`projects where id = $1`, [PROJECT])) === 1) ok("the creator sees their members-only project");
  else fail("the creator sees their members-only project", "hidden");
  if ((await scalar<boolean>(`select $1::uuid in (select public.accessible_project_ids()) as v`, [PROJECT])) === true)
    ok("and accessible_project_ids() includes it");
  else fail("and accessible_project_ids() includes it", "missing");
  if ((await count(`activities where opportunity_id = $1 and summary = 'private note'`, [OPP])) === 1) ok("the creator sees the project's activity");
  else fail("the creator sees the project's activity", "hidden");

  /* SEC-001: a workspace member outside the project sees none of its work. */
  await as(OUTSIDER);
  if ((await count(`projects where id = $1`, [PROJECT])) === 0) ok("an outsider does not see the project");
  else fail("an outsider does not see the project", "visible");
  if ((await count(`opportunities where id = $1`, [OPP])) === 0) ok("nor its opportunity");
  else fail("nor its opportunity", "visible");
  if ((await count(`activities where opportunity_id = $1 and summary = 'private note'`, [OPP])) === 0) ok("nor the opportunity's activities");
  else fail("nor the opportunity's activities", "visible");
  if ((await count(`messages where opportunity_id = $1`, [OPP])) === 0) ok("nor its email");
  else fail("nor its email", "visible");
  if ((await count(`memories where scope_id = $1`, [OPP])) === 0) ok("nor its AI memories");
  else fail("nor its AI memories", "visible");
  if ((await count(`activities where opportunity_id is null and summary = 'company note'`)) === 1)
    ok("a company-level activity stays visible to the workspace");
  else fail("a company-level activity stays visible to the workspace", "hidden");
  await expectRejectTx(
    db,
    "an outsider cannot attach a note to the project's opportunity",
    `insert into activities (org_id, opportunity_id, kind, channel, direction, actor_type, actor_id, occurred_at, summary, origin)
     values ($1, $2, 'note', 'other', 'internal', 'user', $3, now(), 'sneaky', 'manual')`,
    [ORG_A, OPP, OUTSIDER],
  );

  /* An admin sees everything, as before. */
  await as(OWNER);
  if ((await count(`messages where opportunity_id = $1`, [OPP])) === 1) ok("an owner still sees the project's email");
  else fail("an owner still sees the project's email", "hidden");

  /* Added as a member, the outsider sees it all. */
  await db.exec("reset role");
  await db.query(`insert into project_members (project_id, user_id, org_id) values ($1, $2, $3)`, [PROJECT, OUTSIDER, ORG_A]);
  await as(OUTSIDER);
  if ((await count(`messages where opportunity_id = $1`, [OPP])) === 1 && (await count(`memories where scope_id = $1`, [OPP])) === 1)
    ok("a project member sees its email and memories");
  else fail("a project member sees its email and memories", "hidden");

  /* A workspace-visible project is unchanged: everyone in the workspace sees it. */
  await db.exec("reset role");
  await db.query(`delete from project_members where project_id = $1`, [PROJECT]);
  await db.query(`update projects set visibility = 'workspace' where id = $1`, [PROJECT]);
  await as(OUTSIDER);
  if ((await count(`activities where opportunity_id = $1 and summary = 'private note'`, [OPP])) === 1) ok("a workspace project's work is visible to the workspace");
  else fail("a workspace project's work is visible to the workspace", "hidden");

  await db.exec("reset role");
  if ((await scalar<boolean>(`select public.migration_0094_applied() as v`)) === true) ok("migration_0094_applied()");
  else fail("migration_0094_applied()", "missing");
  await db.exec("rollback");
}
