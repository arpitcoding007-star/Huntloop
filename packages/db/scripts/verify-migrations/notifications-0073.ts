/** The notification feed and its writers (0073, design/navigation/PLAN.md §5.6). */
import { db, ok, fail, expectRejectTx } from "./harness.ts";

console.log("\n0073 — notifications");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const VIEWER_A = "22222222-2222-2222-2222-222222222222";
  const OWNER_B = "33333333-3333-3333-3333-333333333333";
  const ASKER = "44444444-4444-4444-4444-444444444073";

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
  const count = (where: string, params: unknown[] = []) =>
    scalar<number>(`select count(*)::int as v from notifications where ${where}`, params);
  const check = (name: string, got: unknown, want: unknown) =>
    got === want ? ok(name) : fail(name, `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);

  // Join requests: the owner hears, the viewer does not; deciding reads it.
  await db.exec("begin");
  await engine();
  await db.query(`insert into auth.users (id, email) values ($1, 'asker@x.test')`, [ASKER]);
  const jr = await scalar<string>(`insert into join_requests (org_id, user_id, email) values ($1, $2, 'asker@x.test') returning id as v`, [A, ASKER]);
  check("a join request notifies the owner, as needing action", await count(`kind = 'join_requested' and user_id = $1 and priority = 'action' and href = '/org-a/team'`, [OWNER_A]), 1);
  check("and not a viewer", await count(`kind = 'join_requested' and user_id = $1`, [VIEWER_A]), 0);
  await db.query(`update join_requests set status = 'approved', decided_by = $2, decided_at = now() where id = $1`, [jr, OWNER_A]);
  check("deciding the request reads its notification", await count(`subject_id = $1 and read_at is null`, [jr]), 0);
  await db.exec("rollback");

  // Replies: the opportunity's owner hears; with nobody owning it, the admins do.
  await db.exec("begin");
  await engine();
  const oppId = "0bbbbbbb-0000-0000-0000-00000000000a";
  await db.query(`update opportunities set priority = 'warm', owner_id = null where id = $1`, [oppId]);
  const thread = await scalar<string>(`insert into threads (org_id, opportunity_id, subject) values ($1, $2, 'Re: hello') returning id as v`, [A, oppId]);
  const msg = await scalar<string>(`insert into messages (org_id, thread_id, direction, subject) values ($1, $2, 'inbound', 'Re: hello') returning id as v`, [A, thread]);
  check("an inbound reply on an unowned opportunity notifies the owners and admins", await count(`kind = 'reply_received' and dedupe_key like $1`, [`reply:${msg}:%`]), 1);
  check("titled with the company", await scalar<string>(`select title as v from notifications where kind = 'reply_received' and dedupe_key like $1`, [`reply:${msg}:%`]), "New reply from Alphio AI");
  await db.query(`insert into messages (org_id, thread_id, direction, subject, provider_message_id, sent_at) values ($1, $2, 'outbound', 'Re: hello', 'p1', now())`, [A, thread]);
  check("an outbound message notifies nobody", await count(`kind = 'reply_received' and subject_id = $1`, [thread]), 1);
  await db.exec("rollback");

  // Hot and assigned.
  await db.exec("begin");
  await engine();
  const warm = "0bbbbbbb-0000-0000-0000-00000000000a";
  await db.query(`update opportunities set priority = 'warm' where id = $1`, [warm]);
  await db.query(`delete from notifications where kind = 'hot_opportunity'`);
  await db.query(`update opportunities set priority = 'hot' where id = $1`, [warm]);
  check("an opportunity turning Hot notifies the admins when nobody owns it", await count(`kind = 'hot_opportunity' and subject_id = $1 and user_id = $2`, [warm, OWNER_A]), 1);
  await db.query(`update opportunities set priority = 'hot', priority_reason = 'again' where id = $1`, [warm]);
  check("staying Hot is not news", await count(`kind = 'hot_opportunity' and subject_id = $1`, [warm]), 1);
  await as(OWNER_A);
  await db.query(`update opportunities set owner_id = $2 where id = $1`, [warm, VIEWER_A]);
  await engine();
  check("assigning an opportunity notifies the new owner", await count(`kind = 'assigned' and user_id = $1 and actor_id = $2`, [VIEWER_A, OWNER_A]), 1);
  await as(OWNER_A);
  await db.query(`update opportunities set owner_id = $2 where id = $1`, [warm, OWNER_A]);
  await engine();
  check("but not someone who assigned it to themselves", await count(`kind = 'assigned' and user_id = $1`, [OWNER_A]), 0);
  await db.exec("rollback");

  // Quota thresholds.
  await db.exec("begin");
  await engine();
  const uc = await scalar<string>(`insert into usage_counters (org_id, period, metric, used, "limit") values ($1, '2099-01', 'emails', 0, 10) returning id as v`, [A]);
  await db.query(`update usage_counters set used = 7 where id = $1`, [uc]);
  check("70% says nothing", await count(`subject_id = $1`, [uc]), 0);
  await db.query(`update usage_counters set used = 8 where id = $1`, [uc]);
  check("crossing four fifths warns the admins", await count(`subject_id = $1 and kind = 'quota_warning' and priority = 'important'`, [uc]), 1);
  await db.query(`update usage_counters set used = 9 where id = $1`, [uc]);
  check("once", await count(`subject_id = $1`, [uc]), 1);
  await db.query(`update usage_counters set used = 10 where id = $1`, [uc]);
  check("reaching the limit needs action", await count(`subject_id = $1 and kind = 'quota_reached' and priority = 'action'`, [uc]), 1);
  await db.exec("rollback");

  // Muting, reading, archiving, and who can see what.
  await db.exec("begin");
  await engine();
  await db.query(`insert into notification_preferences (org_id, user_id, muted_categories) values ($1, $2, '{team}')
                  on conflict (org_id, user_id) do update set muted_categories = '{team}'`, [A, OWNER_A]);
  await db.query(`insert into auth.users (id, email) values ($1, 'asker@x.test')`, [ASKER]);
  await db.query(`insert into join_requests (org_id, user_id, email) values ($1, $2, 'asker@x.test')`, [A, ASKER]);
  check("a muted category is not written", await count(`kind = 'join_requested' and user_id = $1`, [OWNER_A]), 0);
  await db.query(`update notification_preferences set muted_categories = '{}' where org_id = $1 and user_id = $2`, [A, OWNER_A]);
  await db.query(`select public.notify($1, $2, 'member_joined', 'team', 'fyi', 'x joined', null, '/org-a/team', null, null, null, 'v:1', null)`, [A, OWNER_A]);
  await db.query(`select public.notify($1, $2, 'member_joined', 'team', 'fyi', 'x joined', null, '/org-a/team', null, null, null, 'v:1', null)`, [A, OWNER_A]);
  check("the same event is written once", await count(`dedupe_key = 'v:1'`), 1);
  await db.query(`select public.notify($1, $2, 'member_joined', 'team', 'fyi', 'b joined', null, '/org-b/team', null, null, null, 'v:b', null)`, [B, OWNER_B]);

  await as(VIEWER_A);
  check("nobody reads another person's notifications", await count(`user_id = $1`, [OWNER_A]), 0);
  await expectRejectTx(db, "nor writes one", `insert into notifications (org_id, user_id, kind, category, priority, title, href, dedupe_key) values ($1, $2, 'assigned', 'for_you', 'fyi', 'x', '/x', 'forged')`, [A, VIEWER_A]);
  await as(VIEWER_A);
  await expectRejectTx(db, "nor calls the writer", `select public.notify($1, $2, 'assigned', 'for_you', 'fyi', 'x', null, '/x', null, null, null, 'forged2', null)`, [A, VIEWER_A]);
  await as(OWNER_A);
  check("an owner sees their own", (await count(`dedupe_key = 'v:1'`)) ?? 0, 1);
  check("and nothing from another workspace", await count(`org_id = $1`, [B]), 0);
  const id = await scalar<string>(`select id as v from notifications where dedupe_key = 'v:1'`);
  check("marking read returns what changed", await scalar<number>(`select public.notifications_mark_read($1, array[$2]::uuid[]) as v`, [A, id]), 1);
  check("archiving hides it from the unread count", await scalar<number>(`select public.notifications_archive($1, array[$2]::uuid[]) as v`, [A, id]), 1);
  await expectRejectTx(db, "a person cannot mark read in a workspace they are not in", `select public.notifications_mark_read($1)`, [B]);
  await as(OWNER_A);
  await expectRejectTx(db, "and muting refuses an unknown category", `select public.notifications_set_muted($1, '{bogus}')`, [A]);
  await engine();
  await db.exec("rollback");
}

console.log("\n0074 — read one Exchange notification");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const VIEWER_A = "22222222-2222-2222-2222-222222222222";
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
  const row = (user: string, key: string) =>
    scalar<string>(
      `insert into exchange_notifications (org_id, user_id, kind, title, href, channel, dedupe_key)
       values ($1, $2, 'new_message', 'A message', '/org-a/exchange/intros', 'none', $3) returning id as v`,
      [A, user, key],
    );
  const unread = (id: string) => scalar<boolean>(`select read_at is null as v from exchange_notifications where id = $1`, [id]);

  await db.exec("begin");
  await engine();
  const one = (await row(OWNER_A, "t74:1"))!;
  const two = (await row(OWNER_A, "t74:2"))!;
  const theirs = (await row(VIEWER_A, "t74:3"))!;
  await as(OWNER_A);
  const changed = await scalar<number>(`select public.exchange_mark_notification_read($1, array[$2]::uuid[]) as v`, [A, one]);
  await engine();
  if (changed === 1 && (await unread(one)) === false && (await unread(two)) === true) ok("reading one Exchange notification leaves the rest unread");
  else fail("reading one Exchange notification leaves the rest unread", { changed, one: await unread(one), two: await unread(two) });
  await as(OWNER_A);
  const stolen = await scalar<number>(`select public.exchange_mark_notification_read($1, array[$2]::uuid[]) as v`, [A, theirs]);
  await engine();
  if (stolen === 0 && (await unread(theirs)) === true) ok("and nobody can read someone else's");
  else fail("and nobody can read someone else's", { stolen });
  await as(OWNER_A);
  await expectRejectTx(db, "nor in a workspace they are not in", `select public.exchange_mark_notification_read($1, array[$2]::uuid[])`, [B, two]);
  await engine();
  await db.exec("rollback");
}
