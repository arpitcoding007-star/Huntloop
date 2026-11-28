/** Suppression, unsubscribe, the mailbox allowance and warm-up. */
import { db, ok, fail, expectReject } from "./harness.ts";

// ── Suppression and unsubscribe (0008) ─────────────────────────────────────
// 0004's comment on `suppressions` says "checked before EVERY send". That is
// only true if the check understands both kinds — a per-address list cannot
// express "never anyone at this company", which is the request customers
// actually make.
console.log("\nSuppression — the check a send is not allowed to skip");
{
  const ORG_A_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  await db.exec(`
    insert into suppressions (org_id, kind, value, reason) values
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'email', 'no@alphio.ai', 'asked'),
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'domain', 'blocked.test', 'legal');
  `);

  const cases: [string, boolean][] = [
    ["no@alphio.ai", true],
    ["NO@ALPHIO.AI", true],
    ["yes@alphio.ai", false],
    ["anyone@blocked.test", true],
    ["anyone@allowed.test", false],
  ];
  let allRight = true;
  for (const [email, expected] of cases) {
    const r = await db.query<{ is_suppressed: boolean }>(
      `select public.is_suppressed($1, $2) as is_suppressed`,
      [ORG_A_ID, email],
    );
    if (r.rows[0]!.is_suppressed !== expected) {
      allRight = false;
      fail(`is_suppressed('${email}') is ${expected}`, JSON.stringify(r.rows[0]));
    }
  }
  if (allRight) ok("is_suppressed matches address and domain, case-folded");

  // A suppression is per-org. One customer's do-not-contact list is not
  // another's, and leaking it the other way would be worse than useless.
  const other = await db.query<{ is_suppressed: boolean }>(
    `select public.is_suppressed($1, 'no@alphio.ai') as is_suppressed`,
    ["bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"],
  );
  if (other.rows[0]!.is_suppressed === false) ok("suppressions do not cross tenants");
  else fail("suppressions do not cross tenants", JSON.stringify(other.rows[0]));
}

console.log("\nUnsubscribe — a link that works without being signed in");
{
  const ORG_A_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  await db.exec(`
    insert into messages (id, org_id, direction, to_email, subject)
    values ('d0000000-0000-0000-0000-000000000001',
            'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'outbound', 'Reader@alphio.ai',
            'Hello');
  `);
  // 0047: every outbound message gets a token in a table no session can read.
  const issued = await db.query<{ n: number }>(
    `select count(*)::int as n from message_unsubscribe_tokens
      where message_id = 'd0000000-0000-0000-0000-000000000001'`,
  );
  if (issued.rows[0]!.n === 1) ok("an outbound message is issued an unsubscribe token");
  else fail("an outbound message is issued an unsubscribe token", JSON.stringify(issued.rows[0]));
  await db.exec(`
    update message_unsubscribe_tokens set token = 'a0000000-0000-0000-0000-0000000000ff'
     where message_id = 'd0000000-0000-0000-0000-000000000001';
  `);

  // No role set, no auth.uid(): exactly the context a click from an email has.
  const r = await db.query<{ suppressed_email: string }>(
    `select * from public.record_unsubscribe('a0000000-0000-0000-0000-0000000000ff', 'too many')`,
  );
  const suppressed = await db.query<{ is_suppressed: boolean }>(
    `select public.is_suppressed($1, 'reader@alphio.ai') as is_suppressed`,
    [ORG_A_ID],
  );
  const evented = await db.query<{ count: number }>(
    `select count(*)::int as count from message_events
      where message_id = 'd0000000-0000-0000-0000-000000000001' and kind = 'unsubscribed'`,
  );
  if (
    r.rows[0]!.suppressed_email === "reader@alphio.ai" &&
    suppressed.rows[0]!.is_suppressed &&
    evented.rows[0]!.count === 1
  )
    ok("an unsubscribe suppresses the address and records the event");
  else
    fail(
      "an unsubscribe suppresses the address and records the event",
      JSON.stringify([r.rows[0], suppressed.rows[0], evented.rows[0]]),
    );

  await db.query(`select * from public.record_unsubscribe('a0000000-0000-0000-0000-0000000000ff')`);
  const replayed = await db.query<{ count: number }>(
    `select count(*)::int as count from message_events
      where message_id = 'd0000000-0000-0000-0000-000000000001' and kind = 'unsubscribed'`,
  );
  if (replayed.rows[0]!.count === 1) ok("following the link again records no second event");
  else fail("following the link again records no second event", JSON.stringify(replayed.rows[0]));

  await expectReject(
    db,
    "an invented unsubscribe token does nothing",
    `select * from public.record_unsubscribe('a0000000-0000-0000-0000-00000000dead')`,
  );
}

// ── Mailbox sending limits (0008) ──────────────────────────────────────────
// The failure this prevents is over-sending, which costs a domain's
// reputation and cannot be undone. So the claim happens before the send: a
// crash between the two over-counts, which is the direction to fail in.
console.log("\nMailbox limits — the allowance is claimed before the send, not after");
{
  await db.exec(`
    insert into mailboxes (id, org_id, provider, email, daily_limit) values
      ('11110000-0000-0000-0000-000000000001',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'gmail', 'sender@a.test', 2);
  `);
  const MB = "11110000-0000-0000-0000-000000000001";

  const claims: boolean[] = [];
  for (let i = 0; i < 3; i++) {
    const r = await db.query<{ claim_mailbox_send: boolean }>(
      `select public.claim_mailbox_send($1) as claim_mailbox_send`,
      [MB],
    );
    claims.push(r.rows[0]!.claim_mailbox_send);
  }
  if (claims[0] && claims[1] && claims[2] === false)
    ok("the third claim against a limit of 2 is refused");
  else fail("the third claim against a limit of 2 is refused", JSON.stringify(claims));

  const remaining = await db.query<{ n: number }>(
    `select public.mailbox_remaining_today($1) as n`,
    [MB],
  );
  if (remaining.rows[0]!.n === 0) ok("remaining reports zero rather than going negative");
  else fail("remaining reports zero", JSON.stringify(remaining.rows[0]));

  // Yesterday's count must not consume today's allowance. Written as a stale
  // date rather than by waiting a day, which is the whole reason the column
  // exists instead of a scheduled reset.
  await db.query(`update mailboxes set sent_today_on = current_date - 1 where id = $1`, [MB]);
  const fresh = await db.query<{ n: number }>(
    `select public.mailbox_remaining_today($1) as n`,
    [MB],
  );
  if (fresh.rows[0]!.n === 2) ok("a stale counter reads as zero sent, without a reset job");
  else fail("a stale counter reads as zero sent", JSON.stringify(fresh.rows[0]));

  await db.query(`update mailboxes set status = 'disconnected' where id = $1`, [MB]);
  const refused = await db.query<{ claim_mailbox_send: boolean }>(
    `select public.claim_mailbox_send($1) as claim_mailbox_send`,
    [MB],
  );
  if (refused.rows[0]!.claim_mailbox_send === false)
    ok("a disconnected mailbox cannot be claimed at all");
  else fail("a disconnected mailbox cannot be claimed", JSON.stringify(refused.rows[0]));
}

// ── Warm-up (0048) ─────────────────────────────────────────────────────────
// A mailbox connected today may not send its full limit today.
console.log("\nWarm-up — a new mailbox ramps up instead of sending its full limit on day one");
{
  await db.exec(`
    insert into mailboxes (id, org_id, provider, email, daily_limit) values
      ('11110000-0000-0000-0000-000000000002',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'gmail', 'new@a.test', 50);
  `);
  const MB = "11110000-0000-0000-0000-000000000002";
  const cap = async () =>
    (await db.query<{ n: number }>(`select public.mailbox_daily_cap($1) as n`, [MB])).rows[0]!.n;

  if ((await cap()) === 10) ok("a mailbox connected today may send 10, not its limit of 50");
  else fail("a mailbox connected today may send 10", await cap());

  await db.query(`update mailboxes set warmup_started_at = now() - interval '3 days' where id = $1`, [MB]);
  if ((await cap()) === 25) ok("three days in, the cap is 25");
  else fail("three days in, the cap is 25", await cap());

  await db.query(`update mailboxes set warmup_started_at = now() - interval '30 days' where id = $1`, [MB]);
  if ((await cap()) === 50) ok("once ramped, the configured limit applies");
  else fail("once ramped, the configured limit applies", await cap());

  await db.query(`update mailboxes set warmup_target = 30 where id = $1`, [MB]);
  if ((await cap()) === 30) ok("a warm-up target lower than the limit holds");
  else fail("a warm-up target lower than the limit holds", await cap());

  await db.query(
    `update mailboxes set warmup_target = null, warmup_started_at = now(), sent_today = 0, sent_today_on = null where id = $1`,
    [MB],
  );
  const claims: boolean[] = [];
  for (let i = 0; i < 11; i++) {
    const r = await db.query<{ ok: boolean }>(`select public.claim_mailbox_send($1) as ok`, [MB]);
    claims.push(r.rows[0]!.ok);
  }
  if (claims.slice(0, 10).every(Boolean) && claims[10] === false)
    ok("the 11th claim on day one is refused");
  else fail("the 11th claim on day one is refused", JSON.stringify(claims));

  const remaining = await db.query<{ n: number }>(`select public.mailbox_remaining_today($1) as n`, [MB]);
  if (remaining.rows[0]!.n === 0) ok("and remaining agrees with the ramp");
  else fail("and remaining agrees with the ramp", JSON.stringify(remaining.rows[0]));

  await db.query(`update mailboxes set warmup_started_at = null where id = $1`, [MB]);
  if ((await cap()) === 50) ok("a mailbox with no warm-up date is treated as warm");
  else fail("a mailbox with no warm-up date is treated as warm", await cap());

  await expectReject(
    db,
    "domain_status accepts only pass, warn or fail",
    `update mailboxes set domain_status = 'maybe' where id = '${MB}'`,
  );
}

