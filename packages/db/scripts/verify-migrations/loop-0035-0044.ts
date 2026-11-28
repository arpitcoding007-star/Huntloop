/** One message per step, the daily loop, paid discovery's cap, learning scope and private memories (0035–0044). */
import { db, ok, fail, expectReject, expectRejectTx, expectAccept } from "./harness.ts";

// ── 0035 — one outbound message per enrollment step ─────────────────────────
// OUT-002: a run killed between drafting a step and advancing the enrollment
// drafted the step again next time. The index makes that impossible.
console.log("\n0035 — one message per enrollment step");
{
  const index = await db.query<{ indexdef: string }>(
    `select indexdef from pg_indexes where indexname = 'messages_one_per_enrollment_step'`,
  );
  const def = index.rows[0]?.indexdef ?? "";
  if (/UNIQUE/i.test(def) && /enrollment_id, step_id/.test(def) && /outbound/.test(def))
    ok("outbound messages are unique per (enrollment, step)");
  else fail("outbound messages are unique per (enrollment, step)", def || "no index");
}

// ── 0037 — the daily loop ───────────────────────────────────────────────────
// The activity ledger is fed by triggers, so its two promises are tested
// directly: it records what happened, and it can never stop the thing that
// happened from happening.
console.log("\n0037 — the activity ledger and the daily loop");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const OWNER = "11111111-1111-1111-1111-111111111111";
  const VIEWER = "22222222-2222-2222-2222-222222222222";
  const OWNER_B = "33333333-3333-3333-3333-333333333333";
  const OPP = "37373737-0037-0037-0037-000000000001";
  const CO = "37373737-0037-0037-0037-0000000000c0";
  const MSG = "37373737-0037-0037-0037-0000000000a1";
  const MSG2 = "37373737-0037-0037-0037-0000000000a2";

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
  const count = async (sql: string, params: unknown[] = []) =>
    Number((await db.query<{ n: number }>(sql, params)).rows[0]?.n ?? 0);

  for (const t of ["activities", "attention_snoozes"]) {
    const r = await db.query<{ on: boolean }>(
      `select relrowsecurity as on from pg_class where relname = $1`,
      [t],
    );
    if (r.rows[0]?.on) ok(`RLS is on for ${t}`);
    else fail(`RLS is on for ${t}`, "off");
  }

  await db.query(
    `insert into companies (id, org_id, canonical_domain, name) values ($1, $2, 'ledger-0037.test', 'Ledger Co')`,
    [CO, A],
  );
  await db.query(
    `insert into opportunities (id, org_id, company_id, priority, priority_reason, first_seen_at)
     values ($1, $2, $3, 'warm', 'Hiring for the problem.', now() - interval '3 days')`,
    [OPP, A, CO],
  );
  if (
    (await count(
      `select count(*)::int as n from activities where opportunity_id = $1 and kind = 'discovered'`,
      [OPP],
    )) === 1
  )
    ok("a new opportunity records that it was found");
  else fail("a new opportunity records that it was found", "no row");

  // A draft becomes history only when it is sent.
  await db.query(
    `insert into messages (id, org_id, opportunity_id, direction, subject, body_text, ai_generated, to_email)
     values ($1, $2, $3, 'outbound', 'Hello', 'Body', true, 'buyer@alphio.ai')`,
    [MSG, A, OPP],
  );
  if (
    (await count(`select count(*)::int as n from activities where ref_id = $1`, [MSG])) === 0
  )
    ok("an unsent draft is not history");
  else fail("an unsent draft is not history", "projected");

  await db.query(
    `update messages set sent_at = now(), provider_message_id = 'p-1' where id = $1`,
    [MSG],
  );
  const sent = await db.query<{ kind: string; summary: string }>(
    `select kind, summary from activities where ref_id = $1`,
    [MSG],
  );
  if (sent.rows.length === 1 && sent.rows[0]!.kind === "email_sent")
    ok("sending it records an email_sent activity");
  else fail("sending it records an email_sent activity", JSON.stringify(sent.rows));
  if (!/Hello|Body/.test(sent.rows[0]?.summary ?? ""))
    ok("and the ledger copies no subject or body");
  else fail("and the ledger copies no subject or body", sent.rows[0]?.summary);

  // The promise that matters most: a broken projection cannot stop a send.
  await db.exec(`alter table activities add constraint boom_0037 check (false) not valid`);
  await db.query(
    `insert into messages (id, org_id, opportunity_id, direction, subject, body_text, ai_generated, to_email)
     values ($1, $2, $3, 'outbound', 'Second', 'Body', true, 'buyer@alphio.ai')`,
    [MSG2, A, OPP],
  );
  try {
    await db.query(
      `update messages set sent_at = now(), provider_message_id = 'p-2' where id = $1`,
      [MSG2],
    );
    const r = await db.query<{ sent_at: string | null }>(
      `select sent_at from messages where id = $1`,
      [MSG2],
    );
    if (r.rows[0]?.sent_at) ok("a failing projection does not abort the send it describes");
    else fail("a failing projection does not abort the send it describes", "sent_at not stored");
  } catch (e) {
    fail("a failing projection does not abort the send it describes", e);
  }
  await db.exec(`alter table activities drop constraint boom_0037`);

  // ...and the backfill repairs the gap, idempotently.
  await db.query(`select public.backfill_activities($1)`, [A]);
  const afterFirst = await count(`select count(*)::int as n from activities where org_id = $1`, [A]);
  await db.query(`select public.backfill_activities($1)`, [A]);
  const afterSecond = await count(`select count(*)::int as n from activities where org_id = $1`, [A]);
  if (
    (await count(`select count(*)::int as n from activities where ref_id = $1`, [MSG2])) === 1
  )
    ok("the backfill repairs a gap the failing projection left");
  else fail("the backfill repairs a gap the failing projection left", "still missing");
  if (afterFirst === afterSecond) ok("running the backfill twice adds nothing");
  else fail("running the backfill twice adds nothing", `${afterFirst} → ${afterSecond}`);

  // Bands: the engine's moves are history; a rescore inside a band is not.
  const bands = () =>
    count(
      `select count(*)::int as n from activities where opportunity_id = $1 and kind = 'priority_changed'`,
      [OPP],
    );
  const b0 = await bands();
  await db.query(`update opportunities set priority = 'warm' where id = $1`, [OPP]);
  if ((await bands()) === b0) ok("a rescore that keeps the band records nothing");
  else fail("a rescore that keeps the band records nothing", "recorded");
  await db.query(`update opportunities set priority = 'hot' where id = $1`, [OPP]);
  if ((await bands()) === b0 + 1) ok("the engine moving the band is recorded");
  else fail("the engine moving the band is recorded", "missing");

  // Stage changes carry their actor.
  const moved = await asUser(
    OWNER,
    `update opportunities set status = 'contacted' where id = $1 returning id`,
    [OPP],
  );
  const stage = await db.query<{ actor_type: string; actor_id: string | null }>(
    `select actor_type, actor_id from activities
      where opportunity_id = $1 and kind = 'stage_changed' order by created_at desc limit 1`,
    [OPP],
  );
  if (!moved.error && stage.rows[0]?.actor_type === "user" && stage.rows[0]?.actor_id === OWNER)
    ok("a person's stage change is recorded as theirs");
  else fail("a person's stage change is recorded as theirs", moved.error ?? JSON.stringify(stage.rows));

  // What a session may write.
  const forged = await asUser(
    OWNER,
    `insert into activities (org_id, opportunity_id, kind, channel, direction, actor_type, actor_id,
       occurred_at, summary, origin)
     values ($1, $2, 'email_sent', 'email', 'outbound', 'user', $3, now(), 'Email sent', 'manual')`,
    [A, OPP, OWNER],
  );
  if (forged.error) ok("a session cannot forge a system activity");
  else fail("a session cannot forge a system activity", "insert accepted");

  const asSomeoneElse = await asUser(
    OWNER,
    `insert into activities (org_id, opportunity_id, kind, channel, direction, actor_type, actor_id,
       occurred_at, summary, origin)
     values ($1, $2, 'note', 'other', 'internal', 'user', $3, now(), 'A note', 'manual')`,
    [A, OPP, VIEWER],
  );
  if (asSomeoneElse.error) ok("a session cannot log an activity as somebody else");
  else fail("a session cannot log an activity as somebody else", "insert accepted");

  const note = await asUser(
    OWNER,
    `insert into activities (org_id, opportunity_id, kind, channel, direction, actor_type, actor_id,
       occurred_at, summary, body, origin)
     values ($1, $2, 'message', 'linkedin', 'outbound', 'user', $3, now(),
       'LinkedIn message', 'Asked about their custody setup.', 'manual') returning id`,
    [A, OPP, OWNER],
  );
  if (!note.error) ok("a member logs a LinkedIn message as themselves");
  else fail("a member logs a LinkedIn message as themselves", note.error);

  const viewerNote = await asUser(
    VIEWER,
    `insert into activities (org_id, opportunity_id, kind, channel, direction, actor_type, actor_id,
       occurred_at, summary, origin)
     values ($1, $2, 'note', 'other', 'internal', 'user', $3, now(), 'Viewer note', 'manual')`,
    [A, OPP, VIEWER],
  );
  if (viewerNote.error) ok("a viewer cannot log activity");
  else fail("a viewer cannot log activity", "insert accepted");

  const hardDelete = await asUser(OWNER, `delete from activities where org_id = $1 returning id`, [A]);
  if (hardDelete.rows.length === 0) ok("the ledger cannot be hard-deleted by a session");
  else fail("the ledger cannot be hard-deleted by a session", `${hardDelete.rows.length} rows`);

  const otherTenant = await asUser(
    OWNER_B,
    `select count(*)::int as n from activities where org_id = $1`,
    [A],
  );
  if (Number(otherTenant.rows[0]?.n ?? -1) === 0) ok("another tenant reads none of it");
  else fail("another tenant reads none of it", JSON.stringify(otherTenant.rows));

  // Snoozes are personal.
  await asUser(
    OWNER,
    `insert into attention_snoozes (org_id, user_id, item_key, snoozed_until)
     values ($1, $2, 'quiet:x', now() + interval '1 day')`,
    [A, OWNER],
  );
  const viewerSees = await asUser(
    VIEWER,
    `select count(*)::int as n from attention_snoozes where org_id = $1`,
    [A],
  );
  if (Number(viewerSees.rows[0]?.n ?? -1) === 0) ok("nobody reads another person's snoozes");
  else fail("nobody reads another person's snoozes", JSON.stringify(viewerSees.rows));
  const snoozeForOther = await asUser(
    VIEWER,
    `insert into attention_snoozes (org_id, user_id, item_key, snoozed_until)
     values ($1, $2, 'quiet:y', now() + interval '1 day')`,
    [A, OWNER],
  );
  if (snoozeForOther.error) ok("nor writes them");
  else fail("nor writes them", "insert accepted");

  // Outcomes with a why become history; reasons are bounded.
  await db.query(
    `insert into outcomes (org_id, opportunity_id, kind, reason_category, reason, recorded_by)
     values ($1, $2, 'disqualified', 'not_a_fit', 'They build in-house.', $3)`,
    [A, OPP, OWNER],
  );
  if (
    (await count(
      `select count(*)::int as n from activities where opportunity_id = $1 and kind = 'outcome_recorded'`,
      [OPP],
    )) === 1
  )
    ok("a disqualification with its reason is on the timeline");
  else fail("a disqualification with its reason is on the timeline", "missing");
  await expectReject(
    db,
    "an unknown loss reason category is refused",
    `insert into outcomes (org_id, opportunity_id, kind, reason_category) values ($1, $2, 'lost', 'vibes')`,
    [A, OPP],
  );

  // Erasure reaches hand-written activity about the person.
  const PERSON = "37373737-0037-0037-0037-0000000000b1";
  await db.query(
    `insert into people (id, org_id, company_id, first_name) values ($1, $2, $3, 'Erin')`,
    [PERSON, A, CO],
  );
  await db.query(
    `insert into contact_points (org_id, person_id, kind, value) values ($1, $2, 'email', 'erin-0037@alphio.ai')`,
    [A, PERSON],
  );
  await db.query(
    `insert into activities (org_id, opportunity_id, person_id, kind, channel, direction, actor_type,
       actor_id, occurred_at, summary, body, origin)
     values ($1, $2, $3, 'call', 'phone', 'outbound', 'user', $4, now(), 'Call with Erin',
       'Erin said budget is frozen until Q3.', 'manual')`,
    [A, OPP, PERSON, OWNER],
  );
  await db.query(
    `insert into messages (org_id, opportunity_id, direction, subject, body_text, from_email)
     values ($1, $2, 'inbound', 'Re: Hello', 'Not now, thanks.', 'erin-0037@alphio.ai')`,
    [A, OPP],
  );
  await db.query(`select public.erase_contact($1, 'erin-0037@alphio.ai', null)`, [A]);
  const erased = await db.query<{ body: string | null; summary: string }>(
    `select body, summary from activities where person_id = $1`,
    [PERSON],
  );
  if (erased.rows.length > 0 && erased.rows.every((r) => r.body === null && r.summary === "[erased]"))
    ok("erasing a contact redacts what people wrote about them");
  else fail("erasing a contact redacts what people wrote about them", JSON.stringify(erased.rows));
  if (
    (await count(
      `select count(*)::int as n from messages where org_id = $1 and body_text = 'Not now, thanks.'`,
      [A],
    )) === 0
  )
    ok("and their own replies, not only mail sent to them");
  else fail("and their own replies, not only mail sent to them", "inbound body survived");

  // Draft review columns exist, and a rejected draft becomes history.
  await db.query(
    `update messages set rejected_at = now(), rejected_by = $2, rejection_reason = 'Wrong angle',
       deleted_at = now() where id = (
         select id from messages where org_id = $1 and direction = 'outbound'
         and sent_at is null limit 1)`,
    [A, OWNER],
  );
  await db.query(
    `insert into messages (org_id, opportunity_id, direction, subject, body_text, ai_generated, to_email)
     values ($1, $2, 'outbound', 'Draft', 'Draft body', true, 'buyer@alphio.ai')`,
    [A, OPP],
  );
  await db.query(
    `update messages set rejected_at = now(), rejected_by = $2, rejection_reason = 'Too pushy',
       deleted_at = now() where org_id = $1 and subject = 'Draft'`,
    [A, OWNER],
  );
  if (
    (await count(
      `select count(*)::int as n from activities where opportunity_id = $1 and kind = 'draft_rejected'`,
      [OPP],
    )) >= 1
  )
    ok("a rejected draft is recorded, with who rejected it");
  else fail("a rejected draft is recorded, with who rejected it", "missing");

  const callable = await db.query<{ can: boolean }>(
    `select has_function_privilege('authenticated', 'public.backfill_activities(uuid)', 'execute') as can`,
  );
  if (!callable.rows[0]!.can) ok("sessions cannot run the backfill");
  else fail("sessions cannot run the backfill", "execute granted");
}

// ── 0038 — paid discovery respects the backlog cap ──────────────────────────
console.log("\n0038 — discovery pauses for a saturated backlog, without losing its turn");
{
  const ORG = "38383838-0038-0038-0038-000000000038";
  await db.query(
    `insert into organizations (id, name, slug, settings) values ($1, 'Backlog Co', 'backlog-0038', '{"engine":{"backlogCap":1}}'::jsonb)`,
    [ORG],
  );
  await db.query(
    `insert into companies (id, org_id, canonical_domain, name)
     values ('38383838-0038-0038-0038-0000000000c1', $1, 'full-0038.test', 'Full')`,
    [ORG],
  );
  await db.query(
    `insert into opportunities (org_id, company_id, priority, priority_reason, status)
     values ($1, '38383838-0038-0038-0038-0000000000c1', 'warm', 'Waiting for review.', 'qualified')`,
    [ORG],
  );
  await db.query(
    `insert into discovery_queries (org_id, name, filters, filters_hash, is_enabled, next_run_at)
     values ($1, 'q-0038', '{}'::jsonb, 'h-0038', true, now() - interval '1 minute')`,
    [ORG],
  );

  const first = await db.query<{ org_id: string }>(`select org_id from public.claim_due_discovery_queries(100)`);
  if (!first.rows.some((r) => r.org_id === ORG)) ok("a workspace at its backlog cap is not claimed");
  else fail("a workspace at its backlog cap is not claimed", "claimed");

  const still = await db.query<{ due: boolean }>(
    `select next_run_at <= now() as due from discovery_queries where org_id = $1`,
    [ORG],
  );
  if (still.rows[0]?.due) ok("and its query stays due rather than losing a turn");
  else fail("and its query stays due rather than losing a turn", "advanced");

  await db.query(`update organizations set settings = '{"engine":{"backlogCap":0}}'::jsonb where id = $1`, [ORG]);
  const second = await db.query<{ org_id: string }>(`select org_id from public.claim_due_discovery_queries(100)`);
  if (second.rows.some((r) => r.org_id === ORG)) ok("with the cap lifted (0 = unlimited) it is claimed");
  else fail("with the cap lifted (0 = unlimited) it is claimed", "not claimed");
}

// ── 0043 — learning extended to competitors and demand ─────────────────────
console.log("\n0043 — findings about competitors and demand cite them by id");
{
  const ORG = "43434343-0043-0043-0043-000000000043";
  const RUN = "43434343-0043-0043-0043-0000000000a1";
  await db.query(`insert into organizations (id, name, slug) values ($1, 'Learn Co', 'learn-0043')`, [ORG]);
  await db.query(
    `insert into learning_runs (id, org_id, window_start, window_end)
     values ($1, $2, now() - interval '90 days', now())`,
    [RUN, ORG],
  );
  for (const kind of ["competitive_positioning", "product_demand"]) {
    await expectAccept(
      db,
      `a ${kind} finding is accepted, with its citations`,
      `insert into learning_findings
         (org_id, run_id, kind, headline, detail, recommendation, cited_competitor_ids, cited_theme_ids)
       values ($1, $2, $3, 'h', 'd', 'r',
               array['43434343-0043-0043-0043-0000000000c1']::uuid[],
               array['43434343-0043-0043-0043-0000000000d1']::uuid[])`,
      [ORG, RUN, kind],
    );
  }
  await expectAccept(
    db,
    "the kinds from 0018 are still accepted",
    `insert into learning_findings (org_id, run_id, kind, headline, detail, recommendation)
     values ($1, $2, 'outreach_angle', 'h', 'd', 'r')`,
    [ORG, RUN],
  );
  const defaults = await db.query<{ c: string[]; t: string[] }>(
    `select cited_competitor_ids as c, cited_theme_ids as t from learning_findings
      where org_id = $1 and kind = 'outreach_angle'`,
    [ORG],
  );
  const row = defaults.rows[0];
  if (row && row.c.length === 0 && row.t.length === 0) ok("and an older finding cites no competitor or theme");
  else fail("and an older finding cites no competitor or theme", JSON.stringify(row));
}

// ── 0044 — personal memories are private; signals belong to their person ────
console.log("\n0044 — a personal memory is private to the person it is about");
{
  const ORG = "44444444-0044-0044-0044-000000000044";
  const ALICE = "44444444-0044-0044-0044-0000000000a1"; // owner
  const BOB = "44444444-0044-0044-0044-0000000000b1"; // member
  const VIC = "44444444-0044-0044-0044-0000000000c1"; // viewer
  await db.query(
    `insert into auth.users (id, email) values ($1, 'alice@0044.test'), ($2, 'bob@0044.test'), ($3, 'vic@0044.test')`,
    [ALICE, BOB, VIC],
  );
  await db.query(`insert into organizations (id, name, slug) values ($1, 'Personal Co', 'personal-0044')`, [ORG]);
  await db.query(
    `insert into memberships (org_id, user_id, role) values ($1, $2, 'owner'), ($1, $3, 'member'), ($1, $4, 'viewer')`,
    [ORG, ALICE, BOB, VIC],
  );
  await db.query(
    `insert into memories (id, org_id, scope, scope_id, content, origin)
     values ('44444444-0044-0044-0044-00000000e001', $1, 'user', $2, 'Bob keeps emails short', 'learned'),
            ('44444444-0044-0044-0044-00000000e002', $1, 'organization', null, 'House style', 'stated')`,
    [ORG, BOB],
  );

  const as = async (uid: string) => {
    await db.exec("set local role authenticated");
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
  };

  await db.exec("begin");
  await as(BOB);
  const own = await db.query<{ n: number }>(`select count(*)::int as n from memories where org_id = $1`, [ORG]);
  if (own.rows[0]!.n === 2) ok("the subject sees their personal memory and the workspace's");
  else fail("the subject sees their personal memory and the workspace's", `saw ${own.rows[0]!.n}`);
  await db.exec("rollback");

  await db.exec("begin");
  await as(ALICE);
  const admin = await db.query<{ n: number }>(
    `select count(*)::int as n from memories where org_id = $1 and scope = 'user'`,
    [ORG],
  );
  if (admin.rows[0]!.n === 0) ok("an owner cannot read a colleague's unshared personal memory");
  else fail("an owner cannot read a colleague's unshared personal memory", `saw ${admin.rows[0]!.n}`);
  const edited = await db.query(
    `update memories set content = 'changed' where id = '44444444-0044-0044-0044-00000000e001' returning id`,
  );
  if (edited.rows.length === 0) ok("nor edit it");
  else fail("nor edit it", "updated");
  await expectRejectTx(
    db,
    "nor write a personal memory for somebody else",
    `insert into memories (org_id, scope, scope_id, content) values ($1, 'user', $2, 'x')`,
    [ORG, BOB],
  );
  await db.exec("rollback");

  await db.exec("begin");
  await as(VIC);
  await expectAccept(
    db,
    "a viewer may keep personal preferences",
    `insert into memories (org_id, scope, scope_id, content) values ($1, 'user', $2, 'Bullets please')`,
    [ORG, VIC],
  );
  await expectRejectTx(
    db,
    "but still cannot write the workspace's",
    `insert into memories (org_id, scope, scope_id, content) values ($1, 'organization', null, 'x')`,
    [ORG],
  );
  await db.exec("rollback");

  await db.query(`update memories set shared_at = now() where id = '44444444-0044-0044-0044-00000000e001'`);
  await db.exec("begin");
  await as(ALICE);
  const shared = await db.query<{ n: number }>(
    `select count(*)::int as n from memories where org_id = $1 and scope = 'user'`,
    [ORG],
  );
  if (shared.rows[0]!.n === 1) ok("once shared, an admin can read it to promote it");
  else fail("once shared, an admin can read it to promote it", `saw ${shared.rows[0]!.n}`);
  await db.exec("rollback");

  await db.exec("begin");
  await as(VIC);
  const viewerShared = await db.query<{ n: number }>(
    `select count(*)::int as n from memories where org_id = $1 and scope = 'user' and scope_id <> $2`,
    [ORG, VIC],
  );
  if (viewerShared.rows[0]!.n === 0) ok("and a non-admin still cannot");
  else fail("and a non-admin still cannot", `saw ${viewerShared.rows[0]!.n}`);
  await db.exec("rollback");

  await expectReject(
    db,
    "only a personal memory can be shared",
    `update memories set shared_at = now() where id = '44444444-0044-0044-0044-00000000e002'`,
  );

  await db.query(
    `insert into preference_signals (id, org_id, user_id, kind, features)
     values ('44444444-0044-0044-0044-00000000f001', $1, $2, 'draft_edited', '{"wordDelta":-30}'::jsonb)`,
    [ORG, BOB],
  );
  await db.exec("begin");
  await as(ALICE);
  const theirs = await db.query<{ n: number }>(`select count(*)::int as n from preference_signals where org_id = $1`, [ORG]);
  if (theirs.rows[0]!.n === 0) ok("a colleague's signals are invisible, even to an owner");
  else fail("a colleague's signals are invisible, even to an owner", `saw ${theirs.rows[0]!.n}`);
  await expectRejectTx(
    db,
    "and nobody can record a signal for someone else",
    `insert into preference_signals (org_id, user_id, kind) values ($1, $2, 'draft_edited')`,
    [ORG, BOB],
  );
  const exported = await db.query<{ e: { memories: unknown[] } }>(`select public.export_organization($1) as e`, [ORG]);
  const leaked = (exported.rows[0]!.e.memories as { scope: string }[]).filter((m) => m.scope === "user");
  if (leaked.length === 0) ok("the workspace export leaves colleagues' personal memories out");
  else fail("the workspace export leaves colleagues' personal memories out", `${leaked.length} included`);
  await db.exec("rollback");

  await db.exec("begin");
  await as(BOB);
  const mine = await db.query<{ e: { memories: unknown[]; signals: unknown[] } }>(
    `select public.export_my_learning($1) as e`,
    [ORG],
  );
  const e = mine.rows[0]!.e;
  if (e.memories.length === 1 && e.signals.length === 1) ok("a person can export what Huntloop learned about them");
  else fail("a person can export what Huntloop learned about them", JSON.stringify(e).slice(0, 120));
  await expectRejectTx(
    db,
    "a question key is a dotted identifier",
    `insert into user_questions (org_id, user_id, question_key) values ($1, $2, 'Not A Key')`,
    [ORG, BOB],
  );
  await expectAccept(
    db,
    "and a person can be asked one",
    `insert into user_questions (org_id, user_id, question_key) values ($1, $2, 'outreach.signoff')`,
    [ORG, BOB],
  );
  await db.exec("rollback");

  const derived = await db.query<{ origin: string }>(
    `insert into memories (org_id, scope, content, source) values ($1, 'organization', 'Concluded', 'derived') returning origin`,
    [ORG],
  );
  if (derived.rows[0]?.origin === "learned") ok("a memory the product concluded is marked learned");
  else fail("a memory the product concluded is marked learned", derived.rows[0]?.origin);

  await expectReject(
    db,
    "a third personal goal is refused",
    `update profiles set goals = array['discover','qualify','learn'] where id = $1`,
    [BOB],
  );
  await expectReject(
    db,
    "and a workspace kind outside the set",
    `update organizations set workspace_kind = 'family' where id = $1`,
    [ORG],
  );

  /* 0045: several assistant conversations per person, still theirs alone. */
  await db.exec("begin");
  await as(BOB);
  await expectAccept(
    db,
    "a person can keep several assistant conversations",
    `insert into conversations (org_id, user_id, scope, title)
     values ($1, $2, 'workspace', 'Pipeline'), ($1, $2, 'workspace', 'Pricing')`,
    [ORG, BOB],
  );
  await as(ALICE);
  const others = await db.query<{ n: number }>(
    `select count(*)::int as n from conversations where org_id = $1 and user_id = $2`,
    [ORG, BOB],
  );
  if (others.rows[0]!.n === 0) ok("and a colleague still cannot read them");
  else fail("and a colleague still cannot read them", `saw ${others.rows[0]!.n}`);
  await db.exec("rollback");
}

