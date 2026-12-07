/** Roles, tenant isolation, rate limits, profiles, invitations, the audit log and usage metering. */
import { db, ok, fail, expectReject, expectRejectTx, expectAccept, ORG_A } from "./harness.ts";

// ── Authorization helper: the enum-ordinal comparison ──────────────────────
console.log("\nhas_org_role — enum ordinal direction");
{
  const asUser = async (uid: string, sql: string, params: unknown[] = []) => {
    await db.exec(`set local role none`).catch(() => {});
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
    return db.query(sql, params);
  };
  // Run inside one transaction so `set_config(..., true)` (local) persists
  // across the statements below.
  await db.exec("begin");
  const owner = "11111111-1111-1111-1111-111111111111";
  const viewer = "22222222-2222-2222-2222-222222222222";

  const r1 = await asUser(owner, `select public.has_org_role($1, 'member') as v`, [ORG_A]);
  if ((r1.rows[0] as { v: boolean }).v) ok("owner satisfies min_role=member");
  else fail("owner satisfies min_role=member", "returned false");

  const r2 = await asUser(viewer, `select public.has_org_role($1, 'member') as v`, [ORG_A]);
  if (!(r2.rows[0] as { v: boolean }).v) ok("viewer does NOT satisfy min_role=member");
  else fail("viewer does NOT satisfy min_role=member", "returned true");

  const r3 = await asUser(viewer, `select public.has_org_role($1, 'viewer') as v`, [ORG_A]);
  if ((r3.rows[0] as { v: boolean }).v) ok("viewer satisfies min_role=viewer");
  else fail("viewer satisfies min_role=viewer", "returned false");

  const r4 = await asUser(owner, `select count(*)::int as n from public.user_org_ids()`, []);
  if ((r4.rows[0] as { n: number }).n === 1) ok("user_org_ids returns exactly the caller's orgs");
  else fail("user_org_ids returns exactly the caller's orgs", `got ${(r4.rows[0] as { n: number }).n}`);

  await db.exec("rollback");
}

// ── Cross-tenant isolation, exercised as a non-superuser ───────────────────
// PGlite connects as a superuser, and RLS does not apply to superusers or to
// a table's owner. Without this role switch the isolation test below would
// pass vacuously — which is the single most dangerous false green in the
// whole suite (plan D2 calls the isolation test non-negotiable).
console.log("\nTenant isolation — org A cannot read org B");
await db.exec(`
  -- The role exists already: supabase-stubs.ts makes it before the
  -- migrations, as Supabase does (DB-002).
  grant usage on schema public to authenticated;
  grant select, insert, update, delete on all tables in schema public to authenticated;
  -- Deliberately NO blanket grant on functions. Supabase's default
  -- privileges (supabase-stubs.ts) already granted EXECUTE on each one as it
  -- was created, before the migration's own REVOKE ran; a grant here would
  -- undo those REVOKEs and make 0008's job-queue lockdown untestable while
  -- appearing to hold.
  grant usage on schema auth to authenticated;
  grant select on auth.users to authenticated;
`);
{
  await db.exec("begin");
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [
    "11111111-1111-1111-1111-111111111111",
  ]);

  const seen = await db.query<{ slug: string }>(`select slug from organizations`);
  const slugs = seen.rows.map((r) => r.slug);
  if (slugs.length === 1 && slugs[0] === "org-a") ok("org A member sees only org A");
  else fail("org A member sees only org A", `saw ${JSON.stringify(slugs)}`);

  const comps = await db.query<{ name: string }>(`select name from companies`);
  if (comps.rows.length === 1 && comps.rows[0]!.name === "Alphio AI")
    ok("org A member sees only org A's companies");
  else fail("org A member sees only org A's companies", JSON.stringify(comps.rows));

  const opps = await db.query<{ id: string }>(`select id from opportunities`);
  if (opps.rows.length === 1) ok("org A member sees only org A's opportunities");
  else fail("org A member sees only org A's opportunities", `saw ${opps.rows.length}`);

  // The write path: RLS must also stop a member writing INTO another tenant.
  try {
    await db.query(
      `insert into companies (org_id, canonical_domain, name)
       values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'evil.test', 'Evil')`,
    );
    fail("org A member cannot insert into org B", "insert was ACCEPTED");
  } catch {
    ok("org A member cannot insert into org B");
  }

  await db.exec("rollback");
}

// A viewer is read-only — the has_org_role half of the policy, not the
// user_org_ids half. These two failure modes look identical from the UI and
// completely different in the policy, so they are tested apart.
console.log("\nRole enforcement — viewer is read-only");
{
  await db.exec("begin");
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [
    "22222222-2222-2222-2222-222222222222",
  ]);

  const r = await db.query<{ n: number }>(`select count(*)::int as n from companies`);
  if (r.rows[0]!.n === 1) ok("viewer can read their org's companies");
  else fail("viewer can read their org's companies", `saw ${r.rows[0]!.n}`);

  try {
    await db.query(
      `insert into companies (org_id, canonical_domain, name) values ($1, 'x.test', 'X')`,
      [ORG_A],
    );
    fail("viewer cannot write", "insert was ACCEPTED");
  } catch {
    ok("viewer cannot write");
  }
  await db.exec("rollback");
}

// ── Rate limiting (0005) ───────────────────────────────────────────────────
// A rate limit is a security control, and an untested one is a guess. The
// three failures worth catching here are all silent: a counter that resets
// instead of accumulating, a limit another tenant can exhaust on your behalf,
// and a table the tenant can UPDATE — each of which leaves the function
// returning `allowed` forever while looking like it works.
console.log("\nRate limiting — consume_rate_limit");
{
  const OWNER = "11111111-1111-1111-1111-111111111111";

  type Consumed = { allowed: boolean; remaining: number; reset_at: string };
  // Who the caller is comes from the GUC set below, not from an argument —
  // the function reads auth.uid() exactly as PostgREST would.
  const consume = (org: string, action: string, limit: number, perUser = true) =>
    db.query<Consumed>(
      `select * from public.consume_rate_limit($1, $2, $3, 3600, $4)`,
      [org, action, limit, perUser],
    );

  // Per-user counter accumulates and then denies.
  await db.exec("begin");
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER]);

  const first = await consume(ORG_A, "qualify_opportunity", 2);
  const second = await consume(ORG_A, "qualify_opportunity", 2);
  const third = await consume(ORG_A, "qualify_opportunity", 2);

  if (first.rows[0]!.allowed && second.rows[0]!.allowed && !third.rows[0]!.allowed)
    ok("third call past a limit of 2 is denied");
  else
    fail(
      "third call past a limit of 2 is denied",
      JSON.stringify([first.rows[0], second.rows[0], third.rows[0]]),
    );

  if (first.rows[0]!.remaining === 1 && third.rows[0]!.remaining === 0)
    ok("remaining counts down and floors at zero");
  else fail("remaining counts down and floors at zero", JSON.stringify(third.rows[0]));

  // A denied call must still increment. Otherwise a caller who keeps hammering
  // sits permanently at limit+1 and the window never advances past them.
  const fourth = await consume(ORG_A, "qualify_opportunity", 2);
  const n = await db.query<{ count: number }>(
    `select count from public.rate_limits
      where org_id = $1 and action = 'qualify_opportunity' and user_id is not null`,
    [ORG_A],
  );
  if (!fourth.rows[0]!.allowed && n.rows[0]!.count === 4)
    ok("a denied call still increments the counter");
  else fail("a denied call still increments the counter", JSON.stringify(n.rows[0]));

  // Distinct actions do not share a budget.
  const other = await consume(ORG_A, "research_company", 2);
  if (other.rows[0]!.allowed) ok("a different action has its own window");
  else fail("a different action has its own window", JSON.stringify(other.rows[0]));

  // Org-wide mode uses the other partial index. This is the branch that was
  // wrong first time: a single INSERT naming the `user_id is not null` arbiter
  // never matched a NULL-user row, so every call inserted instead of
  // incrementing and the limit silently did not limit.
  const w1 = await consume(ORG_A, "org_wide_task", 1, false);
  const w2 = await consume(ORG_A, "org_wide_task", 1, false);
  if (w1.rows[0]!.allowed && !w2.rows[0]!.allowed)
    ok("org-wide mode accumulates rather than inserting afresh");
  else fail("org-wide mode accumulates rather than inserting afresh", JSON.stringify([w1.rows[0], w2.rows[0]]));

  await db.exec("rollback");
}
{
  // SECURITY DEFINER bypasses RLS, so the membership check inside the function
  // is the only thing standing between a stranger and another org's quota.
  await db.exec("begin");
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [
    "33333333-3333-3333-3333-333333333333",
  ]);
  try {
    await db.query(
      `select * from public.consume_rate_limit($1, 'qualify_opportunity', 5, 3600, true)`,
      [ORG_A],
    );
    fail("a non-member cannot consume another org's quota", "call was ACCEPTED");
  } catch {
    ok("a non-member cannot consume another org's quota");
  }
  await db.exec("rollback");
}
{
  // A counter the constrained party can edit is not a rate limit.
  await db.exec("begin");
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [
    "11111111-1111-1111-1111-111111111111",
  ]);
  try {
    await db.query(`update public.rate_limits set count = 0`);
    // UPDATE with no matching policy affects zero rows rather than raising,
    // so "did not throw" is not the same as "was allowed". Insert is the
    // unambiguous test.
    await db.query(
      `insert into public.rate_limits (org_id, action, window_start, count)
       values ($1, 'forged', now(), 0)`,
      [ORG_A],
    );
    fail("a member cannot write rate_limits directly", "insert was ACCEPTED");
  } catch {
    ok("a member cannot write rate_limits directly");
  }
  await db.exec("rollback");
}
{
  // The sweep (0005's prune_rate_limits, scheduled by 0006). Two failures
  // worth catching, and both leave a function that looks like it works: one
  // that deletes nothing — the table then grows forever, which is the bug
  // RL-02 was raised for — and one that deletes too much, taking live windows
  // with it and handing every caller a fresh quota.
  //
  // No `set local role`: these inserts are the housekeeping path, not the
  // tenant path, and 0005 deliberately gives tenants no write policy.
  await db.exec("begin");
  await db.query(
    `insert into public.rate_limits (org_id, user_id, action, window_start, count)
     values ($1, null, 'stale_window',  now() - interval '2 days', 7),
            ($1, null, 'live_window',   now(),                     3)`,
    [ORG_A],
  );

  const pruned = await db.query<{ prune_rate_limits: number }>(
    `select public.prune_rate_limits()`,
  );
  const survivors = await db.query<{ action: string }>(
    `select action from public.rate_limits where org_id = $1
      and action in ('stale_window', 'live_window')`,
    [ORG_A],
  );

  if (pruned.rows[0]!.prune_rate_limits === 1)
    ok("prune_rate_limits deletes windows past the retention interval");
  else
    fail(
      "prune_rate_limits deletes windows past the retention interval",
      `reported ${pruned.rows[0]!.prune_rate_limits} deleted, expected 1`,
    );

  if (survivors.rows.length === 1 && survivors.rows[0]!.action === "live_window")
    ok("prune_rate_limits leaves the current window alone");
  else
    fail(
      "prune_rate_limits leaves the current window alone",
      JSON.stringify(survivors.rows),
    );

  await db.exec("rollback");
}

// ── Profiles (0007) ────────────────────────────────────────────────────────
// The point of this table is that a uuid becomes a name *without* the
// service-role client. Two things have to hold for that: the trigger fills it
// in without anyone remembering to, and the read policy stops it becoming a
// directory of every user of the product.
console.log("\nProfiles — a user id resolves to a person, within your orgs");
{
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const OWNER_B = "33333333-3333-3333-3333-333333333333";

  const seeded = await db.query<{ count: number }>(
    `select count(*)::int as count from public.profiles`,
  );
  if (seeded.rows[0]!.count === 3) ok("the trigger wrote a profile for every user");
  else fail("the trigger wrote a profile for every user", JSON.stringify(seeded.rows[0]));

  await db.exec("begin");
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_A]);

  const visible = await db.query<{ email: string }>(
    `select email from public.profiles order by email`,
  );
  const emails = visible.rows.map((r) => r.email);
  // owner@a.test and viewer@a.test share org A; owner@b.test does not.
  if (emails.length === 2 && !emails.includes("owner@b.test"))
    ok("a member sees co-members' profiles and nobody else's");
  else fail("a member sees co-members' profiles and nobody else's", emails.join(", "));

  // An UPDATE filtered to zero rows by RLS does not raise, so "it threw" is
  // the wrong assertion — the right one is that the row did not change.
  await db.query(`update public.profiles set full_name = 'Renamed' where id = $1`, [
    OWNER_B,
  ]);
  // INSERT is the unambiguous half: there is no insert policy at all, so a
  // member forging a profile row is refused loudly rather than filtered.
  await expectReject(
    db,
    "a member cannot invent a profile row",
    `insert into public.profiles (id, full_name)
       values ('55555555-5555-5555-5555-555555555555', 'Forged')`,
  );
  await db.exec("rollback");

  const untouched = await db.query<{ full_name: string | null }>(
    `select full_name from public.profiles where id = $1`,
    [OWNER_B],
  );
  if (untouched.rows[0]!.full_name === null)
    ok("a member cannot rename another user — the update matched nothing");
  else fail("a member cannot rename another user", JSON.stringify(untouched.rows[0]));
}

// ── Invitations (0007) ─────────────────────────────────────────────────────
// accept_invitation is SECURITY DEFINER and is the only path by which a
// non-member becomes a member. The address check inside it is the entire
// authorization; a leaked token that joins anybody to the org is the whole
// risk of having invitations at all.
console.log("\nInvitations — a token joins the invited address and nobody else");
{
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const OUTSIDER = "44444444-4444-4444-4444-444444444444";
  const ORG_B_ID = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

  await db.exec(`
    insert into auth.users (id, email)
      values ('44444444-4444-4444-4444-444444444444', 'newcomer@a.test');
    insert into invitations (id, org_id, email, role, token, expires_at) values
      ('e0000000-0000-0000-0000-000000000001',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'NewComer@a.test', 'member',
       'f0000000-0000-0000-0000-000000000001', now() + interval '1 day'),
      ('e0000000-0000-0000-0000-000000000002',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'someone.else@a.test', 'member',
       'f0000000-0000-0000-0000-000000000002', now() + interval '1 day'),
      -- A different address from the live one above: invitations_pending_idx
      -- treats "not accepted and not revoked" as pending regardless of expiry,
      -- because a partial index predicate cannot call now(). Re-inviting an
      -- address whose invitation lapsed therefore goes through revoke-then-
      -- insert in the application, not through a second live row here.
      ('e0000000-0000-0000-0000-000000000003',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'lapsed@a.test', 'admin',
       'f0000000-0000-0000-0000-000000000003', now() - interval '1 day');
  `);

  await db.exec("begin");
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OUTSIDER]);

  await expectRejectTx(
    db,
    "a token issued to another address is refused",
    `select * from public.accept_invitation('f0000000-0000-0000-0000-000000000002')`,
  );
  await expectRejectTx(
    db,
    "an expired token is refused",
    `select * from public.accept_invitation('f0000000-0000-0000-0000-000000000003')`,
  );

  const accepted = await db.query<{ joined_org_slug: string; joined_role: string }>(
    `select * from public.accept_invitation('f0000000-0000-0000-0000-000000000001')`,
  );
  if (accepted.rows[0]?.joined_org_slug === "org-a" && accepted.rows[0]?.joined_role === "member")
    ok("the invited address joins, matched case-insensitively");
  else
    fail(
      "the invited address joins, matched case-insensitively",
      JSON.stringify(accepted.rows[0]),
    );

  // And the membership is real, not just a return value: the new member can
  // now see the org's companies, which they could not a statement ago.
  const seen = await db.query<{ count: number }>(
    `select count(*)::int as count from public.companies`,
  );
  if (seen.rows[0]!.count === 1) ok("accepting actually grants read access");
  else fail("accepting actually grants read access", JSON.stringify(seen.rows[0]));

  await expectRejectTx(
    db,
    "a token cannot be redeemed twice",
    `select * from public.accept_invitation('f0000000-0000-0000-0000-000000000001')`,
  );

  // A member of one org must not be able to read another org's invitations —
  // the policy is admin-scoped, and an invitation list is a list of the
  // customer's colleagues' email addresses.
  const foreign = await db.query<{ count: number }>(
    `select count(*)::int as count from public.invitations where org_id = $1`,
    [ORG_B_ID],
  );
  if (foreign.rows[0]!.count === 0) ok("invitations are not readable across orgs");
  else fail("invitations are not readable across orgs", JSON.stringify(foreign.rows[0]));

  await db.exec("rollback");
  void OWNER_A;
}

// ── The audit trail (0007) ─────────────────────────────────────────────────
// 0001 deliberately gave audit_logs no write policy. That is only a coherent
// position if there is a path that *can* write one — otherwise "append-only"
// means "empty". These three assertions are that position, stated.
console.log("\nAudit log — appendable by a member, editable by nobody");
{
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const OWNER_B = "33333333-3333-3333-3333-333333333333";
  const ORG_A_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

  await db.exec("begin");
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_A]);

  await expectAccept(
    db,
    "a member can append to their own org's audit log",
    `select public.write_audit_log($1, 'opportunity.assigned', 'opportunity',
       '0bbbbbbb-0000-0000-0000-00000000000a', '{"to":"someone"}'::jsonb)`,
    [ORG_A_ID],
  );

  // No write policy exists on audit_logs, so an UPDATE or DELETE matches zero
  // rows and returns quietly. Running them and then counting is the only way
  // to tell "refused" from "succeeded and changed nothing".
  await db.query(`update public.audit_logs set action = 'nothing.happened' where org_id = $1`, [
    ORG_A_ID,
  ]);
  await db.query(`delete from public.audit_logs where org_id = $1`, [ORG_A_ID]);
  const trail = await db.query<{ count: number; action: string }>(
    `select count(*)::int as count, min(action) as action
       from public.audit_logs where org_id = $1`,
    [ORG_A_ID],
  );
  if (trail.rows[0]!.count === 1 && trail.rows[0]!.action === "opportunity.assigned")
    ok("a member can neither edit nor delete what the trail already says");
  else fail("a member can neither edit nor delete the trail", JSON.stringify(trail.rows[0]));

  await expectRejectTx(
    db,
    "a member cannot forge an audit record by inserting directly",
    `insert into public.audit_logs (org_id, action) values ($1, 'forged.entry')`,
    [ORG_A_ID],
  );

  // Cross-tenant: the function is SECURITY DEFINER, so its own membership
  // check is the only thing standing between org B and org A's trail.
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_B]);
  await expectRejectTx(
    db,
    "a non-member cannot write into another org's audit log",
    `select public.write_audit_log($1, 'forged.entry')`,
    [ORG_A_ID],
  );

  await db.exec("rollback");
}

// ── Usage counters and quota (0007) ────────────────────────────────────────
console.log("\nUsage — metering accumulates, and reports rather than refuses");
{
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const OWNER_B = "33333333-3333-3333-3333-333333333333";
  const ORG_A_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

  await db.exec("begin");
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_A]);

  type Usage = { used: number; quota: number | null; allowed: boolean };
  // A session meters exactly one thing: one delivered AI run (countAiRun).
  // Org A is on the default plan, `free`, whose ai_runs limit is 100.
  const one = await db.query<Usage>(`select * from public.increment_usage($1, 'ai_runs', 1)`, [ORG_A_ID]);
  const two = await db.query<Usage>(`select * from public.increment_usage($1, 'ai_runs')`, [ORG_A_ID]);
  if (one.rows[0]!.used === 1 && two.rows[0]!.used === 2 && two.rows[0]!.quota === 100)
    ok("a member's AI runs accumulate within the period and resolve the plan's limit");
  else fail("a member's AI runs accumulate within the period", JSON.stringify([one.rows[0], two.rows[0]]));

  // 0047 (audit lead 2): one call used to be able to add any amount to any
  // metric, which locked the whole workspace out until the month ended.
  await expectRejectTx(
    db,
    "a session cannot meter more than one run at a time",
    `select * from public.increment_usage($1, 'ai_runs', 1000000000000)`,
    [ORG_A_ID],
  );
  await expectRejectTx(
    db,
    "a session cannot meter a metric the engine owns",
    `select * from public.increment_usage($1, 'emails', 1)`,
    [ORG_A_ID],
  );
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, ["22222222-2222-2222-2222-222222222222"]);
  await expectRejectTx(
    db,
    "a viewer cannot meter at all",
    `select * from public.increment_usage($1, 'ai_runs', 1)`,
    [ORG_A_ID],
  );

  // Everything else is the engine's, through the internal half.
  await db.exec("reset role");
  const three = await db.query<Usage>(
    `select * from public.increment_usage_internal($1, 'opportunities', 3)`,
    [ORG_A_ID],
  );
  const five = await db.query<Usage>(
    `select * from public.increment_usage_internal($1, 'opportunities', 2)`,
    [ORG_A_ID],
  );
  if (three.rows[0]!.used === 3 && five.rows[0]!.used === 5 && five.rows[0]!.quota === 50)
    ok("engine usage accumulates within the period and resolves the plan's limit");
  else fail("engine usage accumulates within the period", JSON.stringify([three.rows[0], five.rows[0]]));

  // `free`'s emails limit is 0, so this is over quota on its first unit —
  // the boundary worth testing.
  const overshoot = await db.query<Usage>(
    `select * from public.increment_usage_internal($1, 'emails', 1)`,
    [ORG_A_ID],
  );
  if (overshoot.rows[0]!.allowed === false && overshoot.rows[0]!.used === 1)
    ok("a metric past its plan limit still counts, and says it is over");
  else fail("a metric past its plan limit still counts", JSON.stringify(overshoot.rows[0]));

  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_A]);
  const peek = await db.query<Usage>(`select * from public.check_quota($1, 'opportunities')`, [
    ORG_A_ID,
  ]);
  const after = await db.query<Usage>(`select * from public.check_quota($1, 'opportunities')`, [
    ORG_A_ID,
  ]);
  if (peek.rows[0]!.used === 5 && after.rows[0]!.used === 5)
    ok("check_quota reads without consuming");
  else fail("check_quota reads without consuming", JSON.stringify([peek.rows[0], after.rows[0]]));

  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_B]);
  await expectRejectTx(
    db,
    "a non-member cannot spend another org's quota",
    `select * from public.increment_usage($1, 'ai_runs', 1)`,
    [ORG_A_ID],
  );
  const blind = await db.query(`select * from public.check_quota($1, 'opportunities')`, [
    ORG_A_ID,
  ]);
  if (blind.rows.length === 0) ok("check_quota returns nothing to a non-member");
  else fail("check_quota returns nothing to a non-member", JSON.stringify(blind.rows));

  await db.exec("rollback");
}

