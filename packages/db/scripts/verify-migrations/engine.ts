/** Source health, the job queue and deduplication. */
import { db, ok, fail, expectReject } from "./harness.ts";

// ── Source health (0008) ───────────────────────────────────────────────────
console.log("\nSource health — §58's degrade-and-retry, in the database");
{
  await db.exec(`
    insert into sources (id, org_id, kind, name, scan_interval_minutes) values
      ('55550000-0000-0000-0000-000000000001',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'news', 'Flaky feed', 60);
  `);
  const SRC = "55550000-0000-0000-0000-000000000001";

  for (let i = 0; i < 3; i++) {
    await db.query(`select public.record_source_failure($1, 'timeout')`, [SRC]);
  }
  const degraded = await db.query<{ status: string; failure_count: number; next_scan_at: string }>(
    `select status, failure_count, next_scan_at from sources where id = $1`,
    [SRC],
  );
  if (degraded.rows[0]!.status === "degraded" && degraded.rows[0]!.failure_count === 3)
    ok("three consecutive failures degrade a source rather than dropping it");
  else fail("three failures degrade a source", JSON.stringify(degraded.rows[0]));

  for (let i = 0; i < 7; i++) {
    await db.query(`select public.record_source_failure($1, 'timeout')`, [SRC]);
  }
  const dead = await db.query<{ status: string; next_scan_at: string | null }>(
    `select status, next_scan_at from sources where id = $1`,
    [SRC],
  );
  if (dead.rows[0]!.status === "unavailable" && dead.rows[0]!.next_scan_at !== null)
    ok("ten failures mark it unavailable — and it stays scheduled, so it can recover");
  else fail("ten failures mark it unavailable and keep it scheduled", JSON.stringify(dead.rows[0]));

  await db.query(`select public.record_source_success($1)`, [SRC]);
  const healed = await db.query<{ status: string; failure_count: number; last_error: string | null }>(
    `select status, failure_count, last_error from sources where id = $1`,
    [SRC],
  );
  if (
    healed.rows[0]!.status === "ok" &&
    healed.rows[0]!.failure_count === 0 &&
    healed.rows[0]!.last_error === null
  )
    ok("one success clears the failure state completely");
  else fail("one success clears the failure state", JSON.stringify(healed.rows[0]));
}

// ── The job queue (0008) ───────────────────────────────────────────────────
// The bug this is written against is a job claimed twice. PGlite is a single
// connection, so genuine concurrency is not reproducible here — what *is*
// testable is the invariant that makes concurrency safe: a claimed row is no
// longer claimable, and an abandoned one comes back.
console.log("\nJob queue — claim once, and recover from a dead worker");
{
  /* The fixture companies above queued their follow-ups (0050, FLOW-106);
     these checks count the queue, so they start from an empty one. */
  await db.exec(`
    delete from job_executions;
    insert into job_executions (id, org_id, job_name, payload) values
      ('99990000-0000-0000-0000-000000000001',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'scan_source', '{"n":1}'::jsonb),
      ('99990000-0000-0000-0000-000000000002',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'scan_source', '{"n":2}'::jsonb);
  `);

  const first = await db.query<{ id: string }>(
    `select id from public.claim_job_executions(1, 'worker-a')`,
  );
  const second = await db.query<{ id: string }>(
    `select id from public.claim_job_executions(5, 'worker-b')`,
  );
  const claimedTwice =
    first.rows.length === 1 &&
    second.rows.some((r) => r.id === first.rows[0]!.id);
  if (!claimedTwice && second.rows.length === 1)
    ok("a claimed job is not handed to a second worker");
  else
    fail(
      "a claimed job is not handed to a second worker",
      JSON.stringify([first.rows, second.rows]),
    );

  const empty = await db.query(`select id from public.claim_job_executions(5, 'worker-c')`);
  if (empty.rows.length === 0) ok("an empty queue returns nothing rather than blocking");
  else fail("an empty queue returns nothing", JSON.stringify(empty.rows));

  // A worker that died holding a job. Attempt 1 of 3, so it comes back.
  await db.query(
    `update job_executions set locked_at = now() - interval '1 hour' where status = 'running'`,
  );
  const revived = await db.query<{ requeue_stalled_jobs: number }>(
    `select public.requeue_stalled_jobs() as requeue_stalled_jobs`,
  );
  const requeued = await db.query<{ count: number }>(
    `select count(*)::int as count from job_executions where status = 'queued'`,
  );
  if (revived.rows[0]!.requeue_stalled_jobs === 2 && requeued.rows[0]!.count === 2)
    ok("a job whose worker vanished is queued again");
  else
    fail(
      "a job whose worker vanished is queued again",
      JSON.stringify([revived.rows[0], requeued.rows[0]]),
    );

  // …but not forever. Past max_attempts it fails with a stated reason rather
  // than cycling silently, which is how a poison payload takes down a queue.
  await db.query(
    `update job_executions set status = 'running', attempts = max_attempts,
       locked_at = now() - interval '1 hour'`,
  );
  await db.query(`select public.requeue_stalled_jobs()`);
  const dead = await db.query<{ count: number }>(
    `select count(*)::int as count from job_executions
      where status = 'failed' and error is not null`,
  );
  if (dead.rows[0]!.count === 2) ok("past max_attempts it fails with a reason, not a retry loop");
  else fail("past max_attempts it fails with a reason", JSON.stringify(dead.rows[0]));

  // And a tenant session must not be able to reach into the queue at all.
  await db.exec("begin");
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [
    "11111111-1111-1111-1111-111111111111",
  ]);
  await expectReject(
    db,
    "a tenant cannot claim jobs",
    `select * from public.claim_job_executions(5, 'attacker')`,
  );
  await db.exec("rollback");
}

// ── Document deduplication (0008) ──────────────────────────────────────────
console.log("\nDeduplication — §60, on both of the keys a page has");
{
  await db.exec(`
    insert into sources (id, org_id, kind, name) values
      ('55550000-0000-0000-0000-000000000002',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'news', 'Feed');
    insert into source_documents (org_id, source_id, url, canonical_url, content_hash, url_hash)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '55550000-0000-0000-0000-000000000002',
            'https://x.test/a?utm=1', 'https://x.test/a', 'hash-a', md5('https://x.test/a'));
  `);

  await expectReject(
    db,
    "the same content reached twice is one document",
    `insert into source_documents (org_id, source_id, url, content_hash, url_hash)
       values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '55550000-0000-0000-0000-000000000002',
               'https://other.test/mirror', 'hash-a', md5('https://other.test/mirror'))`,
  );
  await expectReject(
    db,
    "the same page re-fetched with different bytes is still one document",
    `insert into source_documents (org_id, source_id, url, canonical_url, content_hash, url_hash)
       values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '55550000-0000-0000-0000-000000000002',
               'https://x.test/a?utm=2', 'https://x.test/a', 'hash-b', md5('https://x.test/a'))`,
  );
}

