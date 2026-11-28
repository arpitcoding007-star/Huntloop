/** Pass 21 and 22 integrity fixes and bounded profile pictures (0070–0072). */
import { db, ok, fail, expectRejectTx, expectAccept } from "./harness.ts";

console.log("\n0070 — pass 21 integrity");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const SECOND = "22222222-2222-2222-2222-222222222222";
  const OWNER_B = "33333333-3333-3333-3333-333333333333";
  const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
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

  // DB-004: the last live owner stays.
  await db.exec("begin");
  await as(OWNER_A);
  await expectRejectTx(db, "the sole owner cannot leave their workspace", `update memberships set deleted_at = now() where org_id = $1 and user_id = $2`, [A, OWNER_A]);
  await expectRejectTx(db, "nor demote themselves", `update memberships set role = 'admin' where org_id = $1 and user_id = $2`, [A, OWNER_A]);
  await engine();
  await db.query(`update memberships set role = 'admin' where org_id = $1 and user_id = $2`, [A, SECOND]);
  await as(SECOND);
  await expectRejectTx(db, "an admin cannot make themselves an owner", `update memberships set role = 'owner' where org_id = $1 and user_id = $2`, [A, SECOND]);
  await as(OWNER_A);
  await expectAccept(db, "an owner can make another owner", `update memberships set role = 'owner' where org_id = $1 and user_id = $2`, [A, SECOND]);
  await expectAccept(db, "and then step down", `update memberships set role = 'admin' where org_id = $1 and user_id = $2`, [A, OWNER_A]);
  await db.exec("rollback");

  // DB-008 / OUT-204: the mailbox cap.
  await db.exec("begin");
  await engine();
  const mailbox = await scalar<string>(`insert into mailboxes (org_id, provider, email) values ($1, 'gmail', 'send@a.test') returning id as v`, [A]);
  await expectRejectTx(db, "a daily limit above 500 is refused", `update mailboxes set daily_limit = 100000 where id = $1`, [mailbox]);
  await db.query(`update memberships set role = 'member' where org_id = $1 and user_id = $2`, [A, SECOND]);
  await as(SECOND);
  await expectRejectTx(db, "a member cannot change a mailbox's daily limit", `update mailboxes set daily_limit = 200 where id = $1`, [mailbox]);
  await expectAccept(db, "a member can still rename it", `update mailboxes set display_name = 'Sales' where id = $1`, [mailbox]);
  await db.query(`delete from mailboxes where id = $1`, [mailbox]);
  await engine();
  if ((await scalar<number>(`select count(*)::int as v from mailboxes where id = $1`, [mailbox])) === 1) ok("a member cannot hard-delete a mailbox");
  else fail("a member cannot hard-delete a mailbox", "deleted");
  await db.exec("rollback");

  // DB-005: erasure reaches every identifier.
  await db.exec("begin");
  await engine();
  const person = await scalar<string>(`insert into people (org_id, company_id, first_name, title) values ($1, 'c0000000-0000-0000-0000-00000000000a', 'Pat', 'CFO') returning id as v`, [A]);
  await db.query(`insert into contact_points (org_id, person_id, kind, value) values ($1, $2, 'email', 'pat@x.test'), ($1, $2, 'phone', '+15550100'), ($1, $2, 'linkedin', 'https://linkedin.com/in/pat')`, [A, person]);
  const thread = await scalar<string>(`insert into threads (org_id, subject, participants) values ($1, 'Hello Pat', array['pat@x.test', 'me@a.test']) returning id as v`, [A]);
  await db.query(`select public.erase_contact($1, 'Pat@x.test')`, [A]);
  if ((await scalar<number>(`select count(*)::int as v from contact_points where person_id = $1`, [person])) === 0) ok("erasure removes the phone and LinkedIn too");
  else fail("erasure removes every contact point", "some remain");
  const t = (await db.query<{ subject: string; participants: string[] }>(`select subject, participants from threads where id = $1`, [thread])).rows[0];
  if (t?.subject === "[erased]" && !t.participants.includes("pat@x.test") && t.participants.includes("me@a.test")) ok("and the address leaves the thread, nobody else does");
  else fail("thread redacted", JSON.stringify(t));
  if ((await scalar<string | null>(`select title as v from people where id = $1`, [person])) === null) ok("and the title is cleared");
  else fail("title cleared", "kept");
  await db.exec("rollback");

  // TRUST-001 / TRUST-002: a profile's domain.
  await db.exec("begin");
  await as(OWNER_B);
  await expectRejectTx(db, "a workspace cannot claim a domain nobody there has an address at", `insert into exchange_provider_profiles (org_id, name, domain, claimed_at) values ($1, 'B supply', 'a.test', now())`, [B]);
  await as(OWNER_A);
  await expectAccept(db, "its own domain can be claimed", `insert into exchange_provider_profiles (org_id, name, domain, claimed_at) values ($1, 'A supply', 'a.test', now())`, [A]);
  await engine();
  await db.query(`update exchange_provider_profiles set verified_at = now() where org_id = $1`, [A]);
  await as(OWNER_A);
  await db.query(`update exchange_provider_profiles set name = 'Someone else' where org_id = $1`, [A]);
  if ((await scalar<string | null>(`select verified_at as v from exchange_provider_profiles where org_id = $1`, [A])) === null) ok("renaming a verified profile clears Verified");
  else fail("renaming a verified profile clears Verified", "kept");
  await db.exec("rollback");

  // DB-001 / DB-002: a deleted workspace.
  await db.exec("begin");
  await engine();
  const cat = await scalar<string>(`select id as v from exchange_categories limit 1`);
  const profile = await scalar<string>(`insert into exchange_provider_profiles (org_id, name, claimed_at) values ($1, 'A supply', now()) returning id as v`, [A]);
  if (cat) await db.query(`insert into exchange_offerings (provider_id, category_id, title, status) values ($1, $2, 'Cards', 'active')`, [profile, cat]);
  await db.query(`insert into exchange_needs (org_id, summary, visibility) values ($1, 'Cards', 2)`, [A]);
  await as(OWNER_A);
  await db.query(`select public.delete_organization($1)`, [A]);
  if ((await scalar<boolean>(`select public.has_org_role($1, 'owner') as v`, [A])) === false) ok("a deleted workspace confers no role");
  else fail("a deleted workspace confers no role", "still owner");
  await expectRejectTx(db, "so its members can no longer file requests", `insert into exchange_needs (org_id, summary, visibility) values ($1, 'More', 2)`, [A]);
  await engine();
  if ((await scalar<number>(`select count(*)::int as v from exchange_offerings where org_id = $1 and status = 'active'`, [A])) === 0) ok("its offerings are paused");
  else fail("its offerings are paused", "still active");
  if ((await scalar<number>(`select count(*)::int as v from exchange_needs where org_id = $1 and status = 'open'`, [A])) === 0) ok("its open requests are withdrawn");
  else fail("its open requests are withdrawn", "still open");
  if ((await scalar<number>(`select count(*)::int as v from exchange_provider_profiles where org_id = $1 and deleted_at is null`, [A])) === 0) ok("its supplier profile leaves the catalogue");
  else fail("its supplier profile leaves the catalogue", "still listed");
  await expectAccept(db, "and a workspace that claimed a profile can be removed for good", `delete from organizations where id = $1`, [A]);
  await db.exec("rollback");

  // DB-011 / DB-010.
  await db.exec("begin");
  await engine();
  const NEWCOMER = "70707070-0070-0070-0070-000000000001";
  await db.query(`insert into auth.users (id, email, email_confirmed_at) values ($1, 'newcomer-0070@a.test', null)`, [NEWCOMER]);
  await db.query(`update organizations set primary_domain = 'a.test', is_discoverable = true where id = $1`, [A]);
  await as(NEWCOMER);
  if ((await scalar<number>(`select count(*)::int as v from public.discoverable_workspaces()`)) === 0) ok("an unconfirmed address discovers no workspace");
  else fail("an unconfirmed address discovers no workspace", "listed");
  await engine();
  await db.query(`update auth.users set email_confirmed_at = now() where id = $1`, [NEWCOMER]);
  await as(NEWCOMER);
  if ((await scalar<number>(`select count(*)::int as v from public.discoverable_workspaces()`)) === 1) ok("once confirmed, it does");
  else fail("once confirmed, it does", "not listed");
  await as(OWNER_A);
  const exported = await scalar<Record<string, unknown>>(`select public.export_organization($1) as v`, [A]);
  if (exported && ["campaigns", "sequences", "sequenceSteps", "exchangeRequests", "exchangeOfferings"].every((k) => Array.isArray(exported[k]))) ok("the export carries campaigns, sequences and Exchange listings");
  else fail("the export carries campaigns, sequences and Exchange listings", JSON.stringify(Object.keys(exported ?? {})));
  const probe = await scalar<boolean>(`select public.migration_0070_applied() as v`);
  if (probe === true) ok("migration_0070_applied() exists for db:doctor");
  else fail("migration_0070_applied() exists", String(probe));
  await db.exec("rollback");
}

console.log("\n0071 — pass 22 gaps");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const OWNER_B = "33333333-3333-3333-3333-333333333333";
  const engine = async () => {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  };
  const as = async (u: string) => {
    await db.exec("set local role authenticated");
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [u]);
  };
  const refusal = async (sql: string, args: unknown[] = []) => {
    await db.exec("savepoint r71");
    const said = await db.query(sql, args).then(() => "", (e: Error) => e.message);
    await db.exec("rollback to savepoint r71");
    return said;
  };
  const scalar = async <T>(sql: string, params: unknown[] = []) =>
    ((await db.query<{ v: T }>(sql, params)).rows[0]?.v ?? null) as T | null;
  const is = (name: string, got: unknown, want: unknown) =>
    JSON.stringify(got) === JSON.stringify(want) ? ok(name) : fail(name, `got ${JSON.stringify(got)}`);
  await db.exec("begin");
  await engine();

  await as(OWNER_A);
  is("assignment email is on by default", await scalar(`select public.assignment_email_wanted($1, $2) as v`, [A, OWNER_A]), true);
  await engine();
  await db.query(`insert into notification_preferences (org_id, user_id, assignment_emails) values ($1, $2, false) on conflict (org_id, user_id) do update set assignment_emails = false`, [A, OWNER_A]);
  await as(OWNER_A);
  is("and off when they say so", await scalar(`select public.assignment_email_wanted($1, $2) as v`, [A, OWNER_A]), false);
  is("never for somebody outside the workspace", await scalar(`select public.assignment_email_wanted($1, $2) as v`, [A, OWNER_B]), false);
  await engine();
  await as(OWNER_B);
  is("and another workspace cannot ask", /not a member/.test(await refusal(`select public.assignment_email_wanted($1, $2)`, [A, OWNER_A])), true);

  await engine();
  await as(OWNER_A);
  is("a session cannot rewrite its profile email", /changed through sign-in/.test(await refusal(`update profiles set email = 'x@evil.test' where id = $1`, [OWNER_A])), true);
  is("but may change its name", await refusal(`update profiles set full_name = 'Typed Name' where id = $1`, [OWNER_A]), "");
  await db.query(`update profiles set full_name = 'Typed Name' where id = $1`, [OWNER_A]);
  await engine();
  await db.query(`update auth.users set email = 'owner-71@acme.test', email_confirmed_at = now() where id = $1`, [OWNER_A]);
  is("Auth changes the email, and a typed name survives", (await db.query(`select email, full_name from profiles where id = $1`, [OWNER_A])).rows[0], { email: "owner-71@acme.test", full_name: "Typed Name" });

  const leaf = await scalar<string>(`select c.id as v from exchange_categories c left join exchange_categories p on p.id = c.parent_id where c.parent_id is not null and not c.regulated and not coalesce(p.regulated, false) limit 1`);
  const regulated = await scalar<string>(`select id as v from exchange_categories where parent_id is not null and regulated limit 1`);
  await as(OWNER_A);
  const insert = `insert into exchange_needs (org_id, created_by, category_id, summary, visibility) values ($1, $2, $3, 'n', $4)`;
  is("with both rules off, nothing changes", [await refusal(insert, [A, OWNER_A, regulated, 2]), await refusal(insert, [A, OWNER_A, leaf, 3])], ["", ""]);
  is("a session cannot switch them", /permission denied/.test(await refusal(`update exchange_policy set require_company_address = true`)) || (await scalar(`select count(*)::int as v from exchange_policy`)) === 0, true);
  await engine();
  await db.query(`update exchange_policy set require_company_address = true, regulated_hides_anonymous_cards = true`);
  await as(OWNER_A);
  is("a workspace with a confirmed company address may open a request", await refusal(insert, [A, OWNER_A, leaf, 3]), "");
  is("a regulated category has no anonymous card", /regulated category/.test(await refusal(insert, [A, OWNER_A, regulated, 2])), true);
  is("but may be counted, or opened by a verified buyer", [await refusal(insert, [A, OWNER_A, regulated, 1]), await refusal(insert, [A, OWNER_A, regulated, 3])], ["", ""]);
  await engine();
  await db.query(`update auth.users set email = 'someone@gmail.com' where id in (select user_id from memberships where org_id = $1)`, [A]).catch(() => undefined);
  await db.exec("rollback");

  await db.exec("begin");
  await engine();
  let n = 0;
  for (const r of (await db.query<{ user_id: string }>(`select user_id from memberships where org_id = $1 and deleted_at is null`, [A])).rows)
    await db.query(`update auth.users set email = $2, email_confirmed_at = now() where id = $1`, [r.user_id, `free${n++}@gmail.com`]);
  await db.query(`update exchange_policy set require_company_address = true, regulated_hides_anonymous_cards = true`);
  await as(OWNER_A);
  is("free mail may file an anonymous card", await refusal(insert, [A, OWNER_A, leaf, 2]), "");
  is("but not open a request", /confirmed company email/.test(await refusal(insert, [A, OWNER_A, leaf, 3])), true);
  const id = (await db.query<{ id: string }>(`${insert} returning id`, [A, OWNER_A, leaf, 2])).rows[0]!.id;
  is("nor raise one later", /confirmed company email/.test(await refusal(`update exchange_needs set visibility = 3 where id = $1`, [id])), true);
  is("nor move an anonymous card into a regulated category", /regulated category/.test(await refusal(`update exchange_needs set category_id = $2 where id = $1`, [id, regulated])), true);
  is("an unrelated edit is allowed", await refusal(`update exchange_needs set summary = 'edited' where id = $1`, [id]), "");
  await engine();
  await db.query(`update exchange_categories set regulated = true where id = $1`, [leaf]);
  is("a category that becomes regulated takes its anonymous cards down", await scalar(`select visibility::int as v from exchange_needs where id = $1`, [id]), 1);

  is("a purge under 30 days is refused", /at least 30/.test(await refusal(`select public.purge_deleted_organizations(7)`)), true);
  await db.query(`update organizations set deleted_at = now() - interval '29 days' where id = $1`, [A]);
  is("a workspace inside its recovery period stays", await scalar(`select public.purge_deleted_organizations(30) as v`), 0);
  await db.query(`update organizations set deleted_at = now() - interval '31 days' where id = $1`, [A]);
  const others = await scalar<number>(`select count(*)::int as v from organizations where deleted_at is null`);
  is("past it, a full workspace is removed with everything in it", [await scalar(`select public.purge_deleted_organizations(30) as v`), await scalar(`select count(*)::int as v from companies where org_id = $1`, [A])], [1, 0]);
  is("and no live workspace is", await scalar(`select count(*)::int as v from organizations where deleted_at is null`), others);
  await as(OWNER_B);
  is("a session cannot purge", /permission denied|for the engine/.test(await refusal(`select public.purge_deleted_organizations(30)`)), true);
  await engine();
  is("migration_0071_applied() exists for db:doctor", await scalar(`select public.migration_0071_applied() as v`), true);
  await db.exec("rollback");
}

console.log("\n0072 — profile pictures are bounded (V-18)");
{
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const engine = async () => {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  };
  const as = async (u: string) => {
    await db.exec("set local role authenticated");
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [u]);
  };
  const refusal = async (sql: string, args: unknown[] = []) => {
    await db.exec("savepoint r72");
    const said = await db.query(sql, args).then(() => "", (e: Error) => e.message);
    await db.exec("rollback to savepoint r72");
    return said;
  };
  const scalar = async <T>(sql: string, params: unknown[] = []) =>
    ((await db.query<{ v: T }>(sql, params)).rows[0]?.v ?? null) as T | null;
  const is = (name: string, got: unknown, want: unknown) =>
    JSON.stringify(got) === JSON.stringify(want) ? ok(name) : fail(name, `got ${JSON.stringify(got)}`);
  const set = (url: string | null) => refusal(`update profiles set avatar_url = $2 where id = $1`, [OWNER_A, url]);
  const upload = "data:image/jpeg;base64," + "A".repeat(1000);

  await db.exec("begin");
  await as(OWNER_A);
  is("a session may store an uploaded JPEG", await set(upload), "");
  is("or the provider's https URL", await set("https://lh3.googleusercontent.com/a/x"), "");
  is("or clear it", await set(null), "");
  const unsafe = [
    "http://example.com/me.jpg",
    "javascript:alert(1)",
    "data:image/svg+xml;base64,PHN2Zz4=",
    "data:image/png;base64,iVBORw0KGgo=",
    "data:image/jpeg;base64,abc$def",
    "data:image/jpeg;base64," + "A".repeat(48000),
  ];
  const refused: string[] = [];
  for (const u of unsafe) if (/profiles_avatar_url_bounded/.test(await set(u))) refused.push(u.slice(0, 20));
  is("and nothing else: http, javascript:, svg, png, a broken payload, an oversized upload", refused.length, unsafe.length);
  is("a name edit still works", await refusal(`update profiles set full_name = 'Pictured' where id = $1`, [OWNER_A]), "");

  await engine();
  /* The sign-up path: metadata an email sign-up controls must not be able to
     fail the profile insert, and so the sign-up. The stub has no metadata
     column; handle_new_user reads it through to_jsonb, so adding one here
     exercises the real path. */
  await db.query(`alter table auth.users add column if not exists raw_user_meta_data jsonb`);
  const NEWBIE = "72727272-0072-0072-0072-000000000072";
  is(
    "a sign-up with an unsafe picture in its metadata still succeeds",
    await refusal(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'pic@a.test', '{"avatar_url":"javascript:alert(1)","full_name":"Pic"}')`, [NEWBIE]),
    "",
  );
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'pic@a.test', '{"avatar_url":"javascript:alert(1)","full_name":"Pic"}')`, [NEWBIE]);
  is("with the picture dropped and the name kept", (await db.query(`select avatar_url, full_name from profiles where id = $1`, [NEWBIE])).rows[0], { avatar_url: null, full_name: "Pic" });
  const GOOGLE = "72727272-0072-0072-0072-000000000073";
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'g@a.test', '{"picture":"https://lh3.googleusercontent.com/a/y"}')`, [GOOGLE]);
  is("a provider's https picture is still copied", await scalar(`select avatar_url as v from profiles where id = $1`, [GOOGLE]), "https://lh3.googleusercontent.com/a/y");
  is("migration_0072_applied() exists for db:doctor", await scalar(`select public.migration_0072_applied() as v`), true);
  await db.exec("rollback");
}

console.log("\n0050 — one send per address in flight (OUT-013)");
