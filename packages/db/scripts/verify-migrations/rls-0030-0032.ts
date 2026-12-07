/** Every tenant table has RLS, create_organization, tenant write hardening and evidence keys (0030–0032). */
import { db, ok, fail, expectReject } from "./harness.ts";

// ── Every tenant table actually has RLS on ─────────────────────────────────
// A table added later without `enable row level security` is readable by any
// authenticated user in any tenant. That is the leak D2 exists to prevent, so
// it is asserted structurally rather than trusted to review.
console.log("\nStructural — no tenant table is left without RLS");
{
  const r = await db.query<{ tablename: string }>(`
    select c.relname as tablename
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    join information_schema.columns col
      on col.table_name = c.relname and col.table_schema = 'public'
    where n.nspname = 'public'
      and c.relkind = 'r'
      and col.column_name = 'org_id'
      and c.relrowsecurity = false
    group by c.relname
  `);
  if (r.rows.length === 0) ok("every table with an org_id has RLS enabled");
  else fail("every table with an org_id has RLS enabled", r.rows.map((x) => x.tablename).join(", "));
}
{
  const r = await db.query<{ tablename: string }>(`
    select c.relname as tablename
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    join information_schema.columns col
      on col.table_name = c.relname and col.table_schema = 'public'
    where n.nspname = 'public' and c.relkind = 'r' and col.column_name = 'org_id'
      and not exists (select 1 from pg_policies p
                      where p.schemaname = 'public' and p.tablename = c.relname)
    group by c.relname
  `);
  if (r.rows.length === 0) ok("every table with an org_id has at least one policy");
  else fail("every table with an org_id has at least one policy", r.rows.map((x) => x.tablename).join(", "));
}

// ── 0030 — create_organization ──────────────────────────────────────────────
// Onboarding could never create a workspace through the tenant client: no
// insert policy on organizations, and membership_write needs an admin of an
// org that does not exist yet. The function is the only way in.
console.log("\n0030 — creating a workspace");
{
  const NEWCOMER = "30303030-0030-0030-0030-000000000030";
  await db.query(`insert into auth.users (id, email) values ($1, 'founder-0030@c.test')`, [NEWCOMER]);

  const asUser = async (user: string, sql: string, params: unknown[] = []) => {
    await db.exec("begin");
    try {
      await db.exec("set local role authenticated");
      await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user]);
      const r = await db.query<Record<string, unknown>>(sql, params);
      await db.exec("commit");
      return { rows: r.rows, error: null as string | null };
    } catch (e) {
      await db.exec("rollback");
      return { rows: [], error: (e as Error).message };
    }
  };

  const direct = await asUser(
    NEWCOMER,
    `insert into organizations (name, slug) values ('Direct', 'direct-0030')`,
  );
  if (direct.error) ok("a direct insert is still refused by RLS");
  else fail("a direct insert is still refused by RLS", "insert succeeded");

  const created = await asUser(
    NEWCOMER,
    `select public.create_organization('Kima', 'kima-0030', 'Kima.Finance') as id`,
  );
  const orgId = created.rows[0]?.id as string | undefined;
  if (orgId) ok("an authenticated caller creates a workspace");
  else fail("an authenticated caller creates a workspace", created.error);

  const role = await db.query<{ role: string }>(
    `select role from memberships where org_id = $1 and user_id = $2`,
    [orgId, NEWCOMER],
  );
  if (role.rows[0]?.role === "owner") ok("and is made its owner in the same call");
  else fail("and is made its owner in the same call", role.rows);

  const domain = await db.query<{ primary_domain: string }>(
    `select primary_domain from organizations where id = $1`,
    [orgId],
  );
  if (domain.rows[0]?.primary_domain === "kima.finance") ok("the domain is stored lower-cased");
  else fail("the domain is stored lower-cased", domain.rows);

  const visible = await asUser(NEWCOMER, `select id from organizations where id = $1`, [orgId]);
  if (visible.rows.length === 1) ok("the creator can read it back through RLS");
  else fail("the creator can read it back through RLS", visible.error ?? "no row");

  const taken = await asUser(
    NEWCOMER,
    `select public.create_organization('Org A again', 'org-a', null)`,
  );
  if (taken.error && /duplicate|unique/i.test(taken.error)) ok("a taken slug raises unique_violation");
  else fail("a taken slug raises unique_violation", taken.error ?? "created");

  const badSlug = await asUser(
    NEWCOMER,
    `select public.create_organization('Bad', 'Not A Slug', null)`,
  );
  if (badSlug.error) ok("a malformed slug is refused");
  else fail("a malformed slug is refused", "created");

  // No session: auth.uid() is null, exactly as for an anonymous request.
  const anonymous = await asUser("", `select public.create_organization('Anon', 'anon-0030', null)`);
  if (anonymous.error) ok("a caller with no session cannot create one");
  else fail("a caller with no session cannot create one", "created");
}

// ── 0031 — tenant write hardening ───────────────────────────────────────────
// Pass 14 found member-writable engine tables, a global idempotency index, an
// admin → owner escalation, and a deleted workspace that kept running. Each
// check below fails against the schema before 0031.
console.log("\n0031 — tenant write hardening");
{
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const ADMIN_A = "31313131-0031-0031-0031-000000000031";
  const INVITEE = "31313131-0031-0031-0031-000000000032";
  const ORG_A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const ORG_B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

  await db.query(
    `insert into auth.users (id, email) values ($1, 'admin-0031@a.test'), ($2, 'invitee-0031@a.test')`,
    [ADMIN_A, INVITEE],
  );
  await db.query(`insert into memberships (org_id, user_id, role) values ($1, $2, 'admin')`, [
    ORG_A,
    ADMIN_A,
  ]);

  const asUser = async (user: string, sql: string, params: unknown[] = []) => {
    await db.exec("begin");
    try {
      await db.exec("set local role authenticated");
      await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user]);
      const r = await db.query<Record<string, unknown>>(sql, params);
      await db.exec("commit");
      return { rows: r.rows, count: r.affectedRows ?? r.rows.length, error: null as string | null };
    } catch (e) {
      await db.exec("rollback");
      return { rows: [], count: 0, error: (e as Error).message };
    }
  };

  // SEC-001: the queue is read-only to sessions.
  const enqueue = await asUser(
    OWNER_A,
    `insert into job_executions (org_id, job_name) values ($1, 'purge_contact_data')`,
    [ORG_A],
  );
  if (enqueue.error) ok("a member cannot enqueue a job directly");
  else fail("a member cannot enqueue a job directly", "insert accepted");

  const readQueue = await asUser(OWNER_A, `select count(*)::int as n from job_executions`);
  if (!readQueue.error) ok("and can still read the org's queue");
  else fail("and can still read the org's queue", readQueue.error);

  // SEC-001: one tenant's key no longer collides with another tenant's.
  try {
    await db.query(
      `insert into job_executions (org_id, job_name, idempotency_key) values
         ($1, 'scan_source', 'k-0031'), ($2, 'scan_source', 'k-0031')`,
      [ORG_A, ORG_B],
    );
    ok("the same idempotency key in two orgs does not collide");
  } catch (e) {
    fail("the same idempotency key in two orgs does not collide", e);
  }
  try {
    await db.query(
      `insert into job_executions (org_id, job_name, idempotency_key) values
         (null, 'schedule_scans', 'sweep-0031'), (null, 'schedule_scans', 'sweep-0031')`,
    );
    fail("a global sweeper key still collapses", "second row accepted");
  } catch {
    ok("a global sweeper key still collapses");
  }

  // SEC-007: engine ledgers are read-only.
  for (const table of ["provider_calls", "provider_cache", "provider_breakers", "evidence_citations"]) {
    const del = await asUser(OWNER_A, `delete from ${table} where org_id = $1`, [ORG_A]);
    const policies = await db.query<{ n: number }>(
      `select count(*)::int as n from pg_policies
        where tablename = $1 and permissive = 'PERMISSIVE' and cmd in ('ALL', 'INSERT', 'UPDATE', 'DELETE')`,
      [table],
    );
    if (policies.rows[0]!.n === 0 && !del.error && del.count === 0)
      ok(`${table} has no session write policy`);
    else fail(`${table} has no session write policy`, `${policies.rows[0]!.n} write policies`);
  }

  // SEC-007: companies are soft-deleted only.
  const before = await db.query<{ n: number }>(
    `select count(*)::int as n from companies where org_id = $1`,
    [ORG_A],
  );
  await asUser(OWNER_A, `delete from companies where org_id = $1`, [ORG_A]);
  const after = await db.query<{ n: number }>(
    `select count(*)::int as n from companies where org_id = $1`,
    [ORG_A],
  );
  if (before.rows[0]!.n > 0 && after.rows[0]!.n === before.rows[0]!.n)
    ok("an owner cannot hard-delete companies");
  else fail("an owner cannot hard-delete companies", `${before.rows[0]!.n} → ${after.rows[0]!.n}`);

  // SEC-005 / SEC-006: definer functions are not callable by sessions.
  for (const fn of [
    "public.merge_duplicate_evidence(uuid, text, uuid)",
    "public.prune_rate_limits(interval)",
    /* 0046: returned any workspace's plan limits to any caller. */
    "public.usage_limit(uuid, text)",
  ]) {
    const r = await db.query<{ can: boolean }>(
      `select has_function_privilege('authenticated', $1, 'execute') as can`,
      [fn],
    );
    if (!r.rows[0]!.can) ok(`authenticated cannot execute ${fn}`);
    else fail(`authenticated cannot execute ${fn}`, "execute granted");
  }

  // 0046: the quota a member can read still resolves its limit through
  // `usage_limit`, now that sessions cannot call that function themselves.
  const quota = await asUser(OWNER_A, `select * from public.check_quota($1, 'opportunities')`, [ORG_A]);
  if (!quota.error && quota.rows.length === 1) ok("a member's check_quota still resolves after 0046");
  else fail("a member's check_quota still resolves after 0046", quota.error ?? "no row");

  // SEC-002: an admin cannot take or strip the owner role.
  const selfPromote = await asUser(
    ADMIN_A,
    `update memberships set role = 'owner' where org_id = $1 and user_id = $2`,
    [ORG_A, ADMIN_A],
  );
  if (selfPromote.error) ok("an admin cannot make themselves owner");
  else fail("an admin cannot make themselves owner", "update accepted");

  const demote = await asUser(
    ADMIN_A,
    `update memberships set role = 'member' where org_id = $1 and user_id = $2`,
    [ORG_A, OWNER_A],
  );
  if (demote.error) ok("an admin cannot demote an owner");
  else fail("an admin cannot demote an owner", "update accepted");

  const ownerInvite = await asUser(
    ADMIN_A,
    `insert into invitations (org_id, email, role) values ($1, 'x-0031@a.test', 'owner')`,
    [ORG_A],
  );
  if (ownerInvite.error) ok("an admin cannot invite an owner");
  else fail("an admin cannot invite an owner", "insert accepted");

  const adminRename = await asUser(
    ADMIN_A,
    `update memberships set role = 'viewer' where org_id = $1 and user_id = $2`,
    [ORG_A, "22222222-2222-2222-2222-222222222222"],
  );
  if (!adminRename.error) ok("an admin can still change a non-owner's role");
  else fail("an admin can still change a non-owner's role", adminRename.error);

  // An owner invitation from an owner can be accepted by its invitee.
  const invited = await asUser(
    OWNER_A,
    `insert into invitations (org_id, email, role) values ($1, 'invitee-0031@a.test', 'owner')
     returning token`,
    [ORG_A],
  );
  const accepted = await asUser(INVITEE, `select * from public.accept_invitation($1)`, [
    invited.rows[0]?.token,
  ]);
  if (accepted.rows[0]?.joined_role === "owner") ok("an owner's owner invitation is accepted");
  else fail("an owner's owner invitation is accepted", accepted.error ?? accepted.rows);

  // SEC-015: accepting a lower invitation keeps the stronger role.
  const lower = await asUser(
    OWNER_A,
    `insert into invitations (org_id, email, role) values ($1, 'owner@a.test', 'member')
     returning token`,
    [ORG_A],
  );
  const kept = await asUser(OWNER_A, `select * from public.accept_invitation($1)`, [
    lower.rows[0]?.token,
  ]);
  if (kept.rows[0]?.joined_role === "owner") ok("accepting a member invite does not demote an owner");
  else fail("accepting a member invite does not demote an owner", kept.error ?? kept.rows);

  // SEC-009: a deleted workspace disappears and stops discovering.
  const DOOMED = "d0d0d0d0-0031-0031-0031-000000000031";
  await db.query(`insert into organizations (id, name, slug) values ($1, 'Doomed', 'doomed-0031')`, [
    DOOMED,
  ]);
  await db.query(`insert into memberships (org_id, user_id, role) values ($1, $2, 'owner')`, [
    DOOMED,
    OWNER_A,
  ]);
  await db.query(
    `insert into discovery_queries (org_id, name, filters, filters_hash, is_enabled, next_run_at)
     values ($1, 'q-0031', '{}'::jsonb, 'h-0031', true, now() - interval '1 minute')`,
    [DOOMED],
  ).catch((e) => fail("seed a discovery query", e));
  const dropped = await asUser(OWNER_A, `select public.delete_organization($1)`, [DOOMED]);
  if (!dropped.error) ok("the owner deletes the workspace");
  else fail("the owner deletes the workspace", dropped.error);

  const seen = await asUser(OWNER_A, `select id from organizations where id = $1`, [DOOMED]);
  if (seen.rows.length === 0) ok("a deleted workspace is invisible to its members");
  else fail("a deleted workspace is invisible to its members", "still visible");

  const q = await db.query<{ is_enabled: boolean }>(
    `select is_enabled from discovery_queries where org_id = $1`,
    [DOOMED],
  );
  if (q.rows.length > 0 && q.rows.every((r) => !r.is_enabled))
    ok("and its discovery queries are disabled");
  else fail("and its discovery queries are disabled", JSON.stringify(q.rows));

  const claimed = await db.query<{ org_id: string }>(
    `select org_id from public.claim_due_discovery_queries(50)`,
  );
  if (!claimed.rows.some((r) => r.org_id === DOOMED)) ok("and the claimer skips it");
  else fail("and the claimer skips it", "claimed");
}

// ── 0032 — evidence keys and provenance ─────────────────────────────────────
// TRUST-001: PostgREST names an on_conflict target as plain columns. The 0020
// index was an expression + partial index, which no plain list can infer, so
// every provider evidence upsert failed. These run the exact statement shape
// the handlers now send.
console.log("\n0032 — evidence keys and provenance");
{
  const ORG_A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const SUBJECT = "32323232-0032-0032-0032-000000000032";
  const upsert = (claim: string) =>
    db.query(
      `insert into evidence (org_id, subject_type, subject_id, claim, kind, source_url, field)
       values ($1, 'company', $2, $3, 'fact', 'https://app.apollo.io/x', 'employee_count')
       on conflict (org_id, subject_type, subject_id, field, live_source_key)
       do update set claim = excluded.claim`,
      [ORG_A, SUBJECT, claim],
    );

  try {
    await upsert("180 employees");
    await upsert("190 employees");
    const r = await db.query<{ n: number; claim: string }>(
      `select count(*)::int as n, max(claim) as claim from evidence
        where subject_id = $1 and deleted_at is null`,
      [SUBJECT],
    );
    if (r.rows[0]!.n === 1 && r.rows[0]!.claim === "190 employees")
      ok("a provider evidence upsert updates its row instead of failing");
    else fail("a provider evidence upsert updates its row instead of failing", JSON.stringify(r.rows));
  } catch (e) {
    fail("a provider evidence upsert updates its row instead of failing", e);
  }

  try {
    await db.query(`update evidence set deleted_at = now() where subject_id = $1`, [SUBJECT]);
    await upsert("200 employees");
    const r = await db.query<{ n: number }>(
      `select count(*)::int as n from evidence where subject_id = $1`,
      [SUBJECT],
    );
    if (r.rows[0]!.n === 2) ok("a soft-deleted row never blocks a fresh claim");
    else fail("a soft-deleted row never blocks a fresh claim", `${r.rows[0]!.n} rows`);
  } catch (e) {
    fail("a soft-deleted row never blocks a fresh claim", e);
  }

  // TRUST-004.
  const PERSON = "32323232-0032-0032-0032-0000000000aa";
  await db.query(
    `insert into people (id, org_id, company_id, first_name)
     select $1, $2, id, '0032' from companies where org_id = $2 limit 1`,
    [PERSON, ORG_A],
  );
  await expectReject(
    db,
    "an unknown verification status is refused",
    `insert into contact_points (org_id, person_id, kind, value, verification_status)
     values ($1, $2, 'email', 'x-0032@a.test', 'verified')`,
    [ORG_A, PERSON],
  );

  // FLOW-004 / FLOW-003.
  const cols = await db.query<{ column_name: string }>(
    `select column_name from information_schema.columns
      where (table_name = 'opportunities' and column_name = 'priority_set_by')
         or (table_name = 'companies' and column_name = 'last_enriched_at')`,
  );
  if (cols.rows.length === 2) ok("priority_set_by and last_enriched_at exist");
  else fail("priority_set_by and last_enriched_at exist", JSON.stringify(cols.rows));

  await expectReject(
    db,
    "priority_set_by is system or user",
    `update opportunities set priority_set_by = 'robot'`,
  );
}

