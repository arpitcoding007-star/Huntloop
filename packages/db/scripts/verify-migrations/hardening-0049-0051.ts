/** Removal and merge, queue history, mailbox safety and the records a member cannot undo (0049, 0051). */
import { db, ok, fail, expectReject, expectRejectTx, ORG_A } from "./harness.ts";

// ── 0049: soft deletes reach outreach; merges keep evidence ────────────────
console.log("\nRemoval and merge — SEC-101 / FLOW-102 (0049)");
{
  const ORG = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  await db.exec(`
    insert into companies (id, org_id, canonical_domain, name) values
      ('c0000000-0000-0000-0000-0000000049a1', '${ORG}', 'removed-49.test', 'Removed Co'),
      ('c0000000-0000-0000-0000-0000000049a2', '${ORG}', 'winner-49.test', 'Winner Co'),
      ('c0000000-0000-0000-0000-0000000049a3', '${ORG}', 'loser-49.test', 'Loser Co');
    insert into opportunities (id, org_id, company_id, priority, priority_reason) values
      ('0bbbbbbb-0000-0000-0000-0000000049a1', '${ORG}', 'c0000000-0000-0000-0000-0000000049a1', 'hot', 'r');
    insert into campaigns (id, org_id, name, status) values
      ('ca000000-0000-0000-0000-0000000049a1', '${ORG}', 'Seq 49', 'active');
    insert into enrollments (id, org_id, campaign_id, opportunity_id, status) values
      ('e0000000-0000-0000-0000-0000000049a1', '${ORG}', 'ca000000-0000-0000-0000-0000000049a1',
       '0bbbbbbb-0000-0000-0000-0000000049a1', 'active');
    insert into messages (id, org_id, direction, to_email, subject, enrollment_id, opportunity_id, scheduled_at) values
      ('d0000000-0000-0000-0000-0000000049a1', '${ORG}', 'outbound', 'dana@removed-49.test', 'Hi',
       'e0000000-0000-0000-0000-0000000049a1', '0bbbbbbb-0000-0000-0000-0000000049a1', now());
  `);

  await db.query(`update companies set deleted_at = now() where id = 'c0000000-0000-0000-0000-0000000049a1'`);
  const opp = await db.query<{ gone: boolean }>(
    `select deleted_at is not null as gone from opportunities where id = '0bbbbbbb-0000-0000-0000-0000000049a1'`,
  );
  if (opp.rows[0]?.gone) ok("removing a company removes its opportunities");
  else fail("removing a company removes its opportunities", opp.rows[0]);
  const enr = await db.query<{ status: string }>(
    `select status from enrollments where id = 'e0000000-0000-0000-0000-0000000049a1'`,
  );
  if (enr.rows[0]?.status === "stopped") ok("and stops their sequences");
  else fail("and stops their sequences", enr.rows[0]);
  const msg = await db.query<{ scheduled: boolean }>(
    `select scheduled_at is not null as scheduled from messages where id = 'd0000000-0000-0000-0000-0000000049a1'`,
  );
  if (msg.rows[0] && !msg.rows[0].scheduled) ok("and unschedules their approved, unsent emails");
  else fail("and unschedules their approved, unsent emails", msg.rows[0]);

  const W = "c0000000-0000-0000-0000-0000000049a2";
  const L = "c0000000-0000-0000-0000-0000000049a3";
  await db.exec(`
    insert into evidence (org_id, subject_type, subject_id, claim, kind, source_url, field) values
      ('${ORG}', 'company', '${W}', '120 employees', 'fact', 'https://p.test/a', 'employee_count'),
      ('${ORG}', 'company', '${L}', '120 employees', 'fact', 'https://p.test/a', 'employee_count'),
      ('${ORG}', 'company', '${L}', 'Hiring an AE', 'fact', 'https://jobs.test/1', 'hiring_signal:x:1'),
      ('${ORG}', 'company', '${L}', 'Opening a London office', 'fact', 'https://news.test/1', null);
  `);
  await db.query(`update companies set merged_into_id = $1, deleted_at = now() where id = $2`, [W, L]);
  const moved = await db.query<{ n: number }>(
    `select count(*)::int as n from evidence where subject_id = $1 and deleted_at is null`,
    [W],
  );
  if (moved.rows[0]?.n === 3) ok("a merge moves the loser's evidence to the survivor, without duplicating a shared source");
  else fail("a merge moves the loser's evidence to the survivor", moved.rows[0]);
  const left = await db.query<{ n: number }>(
    `select count(*)::int as n from evidence where subject_id = $1 and deleted_at is null`,
    [L],
  );
  if (left.rows[0]?.n === 0) ok("and nothing live is left on the merged-away row");
  else fail("and nothing live is left on the merged-away row", left.rows[0]);
}

console.log("\nQueue history — JOB-011 (0049)");
{
  await db.exec(`
    insert into job_executions (job_name, status, finished_at, updated_at) values
      ('prune_probe', 'succeeded', now() - interval '40 days', now() - interval '40 days'),
      ('prune_probe', 'succeeded', now() - interval '2 days', now() - interval '2 days'),
      ('prune_probe', 'queued', null, now() - interval '40 days');
  `);
  const pruned = await db.query<{ n: number }>(`select public.prune_job_executions() as n`);
  if (pruned.rows[0]?.n === 1) ok("finished jobs older than 30 days are pruned, and nothing else");
  else fail("finished jobs older than 30 days are pruned", pruned.rows[0]);
  const queued = await db.query<{ n: number }>(
    `select count(*)::int as n from job_executions where status = 'queued' and job_name = 'prune_probe'`,
  );
  if ((queued.rows[0]?.n ?? 0) >= 1) ok("a queued job is never pruned, however old");
  else fail("a queued job is never pruned", queued.rows[0]);
  // Leave the queue as the claim tests further down expect to find it.
  await db.exec(`delete from job_executions where job_name = 'prune_probe'`);
}

console.log("\nMailbox safety columns — SEC-103 (0049)");
{
  const MB = "11110000-0000-0000-0000-000000000002";
  await db.exec("begin");
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, ["11111111-1111-1111-1111-111111111111"]);
  await expectReject(db, "a signed-in owner cannot reset the warm-up ramp", `update mailboxes set warmup_started_at = now() - interval '60 days' where id = '${MB}'`);
  await db.exec("rollback");
  await db.exec("begin");
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, ["11111111-1111-1111-1111-111111111111"]);
  await expectReject(db, "or mark a failing domain as passing", `update mailboxes set domain_status = 'pass' where id = '${MB}'`);
  await db.exec("rollback");
  const engine = await db.query(`update mailboxes set domain_status = 'warn' where id = '${MB}' returning id`);
  if (engine.rows.length === 1) ok("the engine still can");
  else fail("the engine still can", engine.rows);
}

console.log("\nMailbox connect after 0049 — DB-203");
{
  /* The harness grants `authenticated` SELECT on every table after the
     migrations run, which silently undoes 0049's column-level revoke on the
     token columns. That is how the upsert the connect callback used to send
     passed here and would have failed on Supabase. So 0049's grant is put
     back for this block, exactly as the migration writes it. */
  const OWNER = "11111111-1111-1111-1111-111111111111";
  const cols = await db.query<{ list: string }>(`
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position) as list
      from information_schema.columns
     where table_schema = 'public' and table_name = 'mailboxes'
       and column_name not in ('oauth_token_enc', 'refresh_token_enc')`);
  await db.exec("begin");
  await db.exec(`revoke select on public.mailboxes from authenticated`);
  await db.exec(`grant select (${cols.rows[0]!.list}) on public.mailboxes to authenticated`);
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER]);

  await expectRejectTx(
    db,
    "a session cannot read a mailbox's token ciphertext (SEC-102)",
    `select oauth_token_enc from mailboxes limit 1`,
  );
  await expectRejectTx(
    db,
    "an upsert is refused: ON CONFLICT reads excluded token columns (why the callback no longer sends one)",
    `insert into mailboxes (org_id, provider, email, oauth_token_enc, status)
     values ($1, 'gmail', 'upsert-203@huntloop.test', 'enc', 'connected')
     on conflict (org_id, email) do update set oauth_token_enc = excluded.oauth_token_enc`,
    [ORG_A],
  );

  /* The callback's three statements, as `saveMailbox` sends them: look up by
     granted columns, then a plain insert or update with nothing returned. */
  const email = "connect-203@huntloop.test";
  try {
    const before = await db.query(`select id from mailboxes where org_id = $1 and email = $2 limit 1`, [ORG_A, email]);
    await db.query(
      `insert into mailboxes (org_id, provider, email, oauth_token_enc, refresh_token_enc, token_expires_at, status, last_error, deleted_at)
       values ($1, 'gmail', $2, 'enc-access', 'enc-refresh', now() + interval '1 hour', 'connected', null, null)`,
      [ORG_A, email],
    );
    const found = await db.query<{ id: string }>(`select id from mailboxes where org_id = $1 and email = $2 limit 1`, [ORG_A, email]);
    if (before.rows.length === 0 && found.rows.length === 1) ok("a first connect stores the mailbox as authenticated");
    else fail("a first connect stores the mailbox as authenticated", { before: before.rows, found: found.rows });

    await db.query(
      `update mailboxes set oauth_token_enc = 'enc-access-2', token_expires_at = now() + interval '1 hour',
              status = 'connected', last_error = null, deleted_at = null
        where id = $1 and org_id = $2`,
      [found.rows[0]!.id, ORG_A],
    );
    ok("a reconnect refreshes the tokens as authenticated");
  } catch (e) {
    fail("the callback's write shape succeeds as authenticated after 0049", e instanceof Error ? e.message : e);
  }
  await db.exec("rollback");

  const leaked = await db.query(`select count(*)::int as n from mailboxes where email like '%-203@huntloop.test'`);
  if ((leaked.rows[0] as { n: number }).n === 0) ok("and the block leaves nothing behind");
  else fail("and the block leaves nothing behind", leaked.rows);
}

console.log("\nSafety records a member cannot undo — DB-201 (0051)");
{
  const OWNER = "11111111-1111-1111-1111-111111111111"; // owner of org A: every member right
  const OTHER = "33333333-3333-3333-3333-333333333333"; // a user in org B
  const UNSENT = "d0000000-0000-0000-0000-0000000051a1";
  const SENT = "d0000000-0000-0000-0000-0000000051a2";
  const APPROVED = "d0000000-0000-0000-0000-0000000051a3"; // approved by someone else, not sent yet
  await db.exec(`
    insert into suppressions (org_id, kind, value, reason) values
      ('${ORG_A}', 'email', 'optout-51@alphio.ai', 'asked');
    insert into people (id, org_id, company_id, first_name) values
      ('9e000000-0000-0000-0000-0000000051a1', '${ORG_A}', 'c0000000-0000-0000-0000-00000000000a', 'Pat 51');
    insert into campaigns (id, org_id, name, status) values
      ('ca000000-0000-0000-0000-0000000051a1', '${ORG_A}', 'Seq 51', 'active');
    insert into enrollments (id, org_id, campaign_id, opportunity_id, status) values
      ('e0000000-0000-0000-0000-0000000051a1', '${ORG_A}', 'ca000000-0000-0000-0000-0000000051a1',
       '0bbbbbbb-0000-0000-0000-00000000000a', 'active');
    insert into messages (id, org_id, direction, to_email, subject, enrollment_id) values
      ('${UNSENT}', '${ORG_A}', 'outbound', 'dana@alphio.ai', 'Hi', 'e0000000-0000-0000-0000-0000000051a1');
    insert into messages (id, org_id, direction, to_email, subject, enrollment_id, scheduled_at, approved_by) values
      ('${APPROVED}', '${ORG_A}', 'outbound', 'dana@alphio.ai', 'Approved words', 'e0000000-0000-0000-0000-0000000051a1', now(), '${OTHER}');
    insert into messages (id, org_id, direction, to_email, subject, sent_at, provider_message_id, approved_by) values
      ('${SENT}', '${ORG_A}', 'outbound', 'dana@alphio.ai', 'Sent', now(), 'gmail-51', '${OWNER}');
  `);

  await db.exec("begin");
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER]);

  const count = async (sql: string) => ((await db.query<{ n: number }>(sql)).rows[0]!.n);

  await db.query(`delete from suppressions where value = 'optout-51@alphio.ai'`);
  await db.query(`update suppressions set value = 'someone-else@alphio.ai' where value = 'optout-51@alphio.ai'`);
  if ((await count(`select count(*)::int as n from suppressions where value = 'optout-51@alphio.ai'`)) === 1)
    ok("a member cannot delete or rewrite a suppression, so an unsubscribe stays honoured");
  else fail("a member cannot delete or rewrite a suppression", "the row changed");
  try {
    await db.query(`insert into suppressions (org_id, kind, value, reason) values ($1, 'email', 'added-51@alphio.ai', 'manual')`, [ORG_A]);
    ok("a member can still add one");
  } catch (e) {
    fail("a member can still add one", e instanceof Error ? e.message : e);
  }

  for (const [table, where] of [
    ["opportunities", `id = '0bbbbbbb-0000-0000-0000-00000000000a'`],
    ["enrollments", `id = 'e0000000-0000-0000-0000-0000000051a1'`],
    ["messages", `id = '${UNSENT}'`],
    ["people", `id = '9e000000-0000-0000-0000-0000000051a1'`],
  ] as const) {
    await db.query(`delete from ${table} where ${where}`);
    if ((await count(`select count(*)::int as n from ${table} where ${where}`)) === 1)
      ok(`a member cannot hard-delete ${table} (soft delete only)`);
    else fail(`a member cannot hard-delete ${table}`, "the row is gone");
  }

  await expectRejectTx(db, "approved_by cannot name somebody else", `update messages set approved_by = '${OTHER}' where id = '${UNSENT}'`);
  await expectRejectTx(db, "a session cannot mark a message sent", `update messages set sent_at = now(), provider_message_id = 'forged' where id = '${UNSENT}'`);
  await expectRejectTx(db, "or clear/set the at-most-once send claim", `update messages set send_attempted_at = now() where id = '${UNSENT}'`);
  await expectRejectTx(db, "a sent message is a record a session cannot change", `update messages set subject = 'Edited after the fact' where id = '${SENT}'`);
  await expectRejectTx(db, "including its approver", `update messages set approved_by = null where id = '${SENT}'`);
  await expectRejectTx(db, "a session cannot insert an inbound 'reply'", `insert into messages (org_id, direction, to_email, subject) values ('${ORG_A}', 'inbound', 'dana@alphio.ai', 'Re: Hi')`);
  await expectRejectTx(db, "or a message already marked sent", `insert into messages (org_id, direction, to_email, subject, sent_at, provider_message_id) values ('${ORG_A}', 'outbound', 'x@alphio.ai', 'Hi', now(), 'forged')`);
  await expectRejectTx(db, "or one approved in somebody else's name", `insert into messages (org_id, direction, to_email, subject, approved_by) values ('${ORG_A}', 'outbound', 'x@alphio.ai', 'Hi', '${OTHER}')`);
  await expectRejectTx(db, "an enrollment status must be one the engine knows", `update enrollments set status = 'bogus' where id = 'e0000000-0000-0000-0000-0000000051a1'`);

  /* SEC-301 (pass 17): the approval itself, not only the approver column. */
  await expectRejectTx(db, "a draft cannot be scheduled with nobody named as approver", `update messages set scheduled_at = now() where id = '${UNSENT}'`);
  await expectRejectTx(db, "nor scheduled in somebody else's name", `update messages set scheduled_at = now(), approved_by = '${OTHER}' where id = '${UNSENT}'`);
  await expectRejectTx(db, "a message cannot be inserted ready to send without approving it as yourself", `insert into messages (org_id, direction, to_email, subject, scheduled_at) values ('${ORG_A}', 'outbound', 'x@alphio.ai', 'Hi', now())`);
  await expectRejectTx(db, "an approved message's words cannot be rewritten under that approval", `update messages set body_text = 'Different words' where id = '${APPROVED}'`);
  await expectRejectTx(db, "nor its recipient", `update messages set to_email = 'someone-else@elsewhere.test' where id = '${APPROVED}'`);
  await expectRejectTx(db, "nor rewritten while re-approving it as yourself in one step", `update messages set subject = 'New', approved_by = '${OWNER}' where id = '${APPROVED}'`);
  try {
    await db.query(`update messages set subject = 'Rewritten', scheduled_at = null, approved_by = null, edited_by = $1 where id = '${APPROVED}'`, [OWNER]);
    await db.query(`update messages set scheduled_at = now(), approved_by = $1 where id = '${APPROVED}'`, [OWNER]);
    ok("rewriting it works by withdrawing the approval, then approving again as yourself");
  } catch (e) {
    fail("rewriting it works by withdrawing the approval, then approving again", e instanceof Error ? e.message : e);
  }

  try {
    /* In the order the app does them: edit the unapproved draft, then approve it. */
    await db.query(`update messages set edited_by = $1, subject = 'Edited' where id = '${UNSENT}'`, [OWNER]);
    await db.query(`update messages set approved_by = $1, scheduled_at = now(), error = null where id = '${UNSENT}'`, [OWNER]);
    await db.query(`update messages set error = 'Not sent: the sequence was stopped.' where id = '${UNSENT}'`);
    await db.query(`update messages set deleted_at = now() where id = '${UNSENT}'`);
    await db.query(
      `insert into messages (org_id, direction, to_email, subject, scheduled_at, approved_by) values ($1, 'outbound', 'reply-51@alphio.ai', 'Re: Hi', now(), $2)`,
      [ORG_A, OWNER],
    );
    await db.query(`update enrollments set status = 'stopped' where id = 'e0000000-0000-0000-0000-0000000051a1'`);
    ok("the app's own writes still pass: approve, edit, withdraw, soft delete, reply, stop");
  } catch (e) {
    fail("the app's own writes still pass", e instanceof Error ? e.message : e);
  }
  await db.exec("rollback");

  const engine = await db.query(
    `update messages set send_attempted_at = now() where id = '${UNSENT}' returning id`,
  );
  if (engine.rows.length === 1) ok("the engine can still claim and record a send");
  else fail("the engine can still claim and record a send", engine.rows);
  await expectReject(db, "and even the engine cannot invent an enrollment status", `update enrollments set status = 'bogus' where id = 'e0000000-0000-0000-0000-0000000051a1'`);
}

