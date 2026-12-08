/** 0105: the consent engine, classified addresses, discovery, Reveal Work Email, owner contributions. */
import { db, ok, fail, expectRejectTx } from "./harness.ts";

const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const OWNER_A = "11111111-1111-1111-1111-111111111111";
const VIEWER_A = "22222222-2222-2222-2222-222222222222";
const OWNER_B = "33333333-3333-3333-3333-333333333333";

const as = async (sub: string) => {
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`, [
    sub,
    JSON.stringify({ sub, role: "authenticated", aal: "aal1" }),
  ]);
};
const asService = async () => {
  await db.exec("reset role");
  await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
};
const row = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0] ?? null;
const count = async (sql: string, params: unknown[] = []) => Number((await row<{ n: number }>(sql, params))?.n ?? -1);

console.log("\n0105 — consent, addresses, discovery and Reveal Work Email");
{
  const tables = ["consent_purposes", "consent_grants", "consent_events", "contact_addresses", "contact_address_codes", "contact_reveals", "kn_contributions"];
  const open = await db.query<{ relname: string }>(`select relname from pg_class where relname = any($1) and relkind = 'r' and not relrowsecurity`, [tables]);
  if (open.rows.length === 0) ok("every 0105 table has row-level security on");
  else fail("0105 RLS", JSON.stringify(open.rows));

  const purposes = await count(`select count(*)::int as n from consent_purposes`);
  const grants = await count(`select count(*)::int as n from consent_grants`);
  if (purposes >= 15 && grants === 0) ok(`${purposes} optional purposes registered; nobody has granted anything by default`);
  else fail("no preselected consent", JSON.stringify({ purposes, grants }));

  // Common setup: Org A owns a.test (owner@a.test is confirmed), Org B prospects it.
  await db.exec("begin");
  await asService();
  await db.query(`update organizations set primary_domain = 'a.test', industry = 'software', business_type = 'saas', company_size = '11-50' where id = $1`, [A]);
  await db.query(`update profiles set full_name = 'Ada Lovelace', job_title = 'Head of Sales', department = 'sales', seniority = 'head' where id = $1`, [OWNER_A]);
  await db.query(`insert into companies (id, org_id, canonical_domain, name) values ('c0000000-0000-0000-0000-0000000105b1', $1, 'a.test', 'Org A Inc')`, [B]);
  await db.query(`insert into people (id, org_id, company_id, first_name, last_name, origin) values ('e0000000-0000-0000-0000-0000000105b1', $1, 'c0000000-0000-0000-0000-0000000105b1', 'Ada', 'Lovelace', 'engine')`, [B]);
  // A third-party contact Org A imported, with an address, and the same person in Org B.
  await db.query(`insert into people (id, org_id, company_id, first_name, last_name, origin) values ('e0000000-0000-0000-0000-0000000105a1', $1, 'c0000000-0000-0000-0000-00000000000a', 'Grace', 'Hopper', 'import')`, [A]);
  await db.query(`insert into contact_points (org_id, person_id, kind, value, verification_status, source_class) values ($1, 'e0000000-0000-0000-0000-0000000105a1', 'email', 'grace@alphio.ai', 'deliverable', 'import')`, [A]);
  await db.query(`insert into companies (id, org_id, canonical_domain, name) values ('c0000000-0000-0000-0000-0000000105b2', $1, 'alphio.ai', 'Alphio')`, [B]);
  await db.query(`insert into people (id, org_id, company_id, first_name, last_name, origin) values ('e0000000-0000-0000-0000-0000000105b2', $1, 'c0000000-0000-0000-0000-0000000105b2', 'Grace', 'Hopper', 'engine')`, [B]);

  // ── Grants ──
  await as(OWNER_A);
  const g1 = await row<{ granted: boolean; scope: string; fields: string[] }>(
    `select granted, scope, fields from public.consent_set('profile_discoverable', true, 'network', array['name','job_title','company'], 'settings', null)`);
  if (g1?.granted && g1.scope === "network" && g1.fields.length === 3) ok("a person grants discoverability to the network for the fields they chose");
  else fail("grant discoverability", JSON.stringify(g1));
  await expectRejectTx(db, "a non-disclosure purpose refuses a network audience", `select public.consent_set('matchmaking', true, 'network', null, 'settings', null)`);
  await expectRejectTx(db, "a purpose refuses fields it does not cover", `select public.consent_set('profile_discoverable', true, 'network', array['email'], 'settings', null)`);
  await expectRejectTx(db, "a person cannot set a company purpose", `select public.consent_set('business_discoverable', true, 'network', null, 'settings', null)`);
  await expectRejectTx(db, "an unknown surface is refused", `select public.consent_set('marketing_email', true, null, null, 'banner', null)`);
  await expectRejectTx(db, "work-email sharing needs a verified work address first", `select public.consent_set('work_email_shareable', true, 'network', null, 'settings', null)`);
  await expectRejectTx(db, "a session cannot write grants directly", `insert into consent_grants (purpose, user_id, granted, purpose_version, surface, granted_at) values ('marketing_email', '${OWNER_A}', true, 1, 'settings', now())`);
  await db.query(`select public.consent_set('matchmaking', true, null, null, 'settings', null)`);
  const mirrored = await row<{ network_consent: boolean }>(`select network_consent from profiles where id = $1`, [OWNER_A]);
  if (mirrored?.network_consent === true) ok("matchmaking keeps 0102's network_consent in step");
  else fail("matchmaking mirror", JSON.stringify(mirrored));

  // ── Addresses ──
  await expectRejectTx(db, "a free-mail address cannot be a work address", `select public.contact_address_add('email', 'ada@gmail.com', 'work', '${A}')`);
  await expectRejectTx(db, "a member cannot add a company address", `select 1 from (select public.contact_address_add('email', 'sales@a.test', 'company_email', '${B}')) x`);
  const work = await row<{ id: string; ownership_method: string; affiliation_verified_at: string | null }>(
    `select id, ownership_method, affiliation_verified_at from public.contact_address_add('email', 'Owner@A.test', 'work', '${A}')`);
  if (work?.ownership_method === "sign_in" && work.affiliation_verified_at) ok("the sign-in address added as work email is owned by sign-in and affiliated with the company domain");
  else fail("work address from sign-in", JSON.stringify(work));
  const gmail = await row<{ id: string; ownership_verified_at: string | null }>(
    `select id, ownership_verified_at from public.contact_address_add('email', 'ada.business@gmail.com', 'business_designated', '${A}')`);
  if (gmail?.id && gmail.ownership_verified_at === null) ok("a business-designated Gmail is accepted but unverified until a code is entered");
  else fail("business-designated address", JSON.stringify(gmail));
  const phone = await row<{ id: string }>(`select id from public.contact_address_add('phone', '+44 20 7946 0000', 'personal_phone', null)`);
  await expectRejectTx(db, "a session cannot issue its own code", `select public.contact_address_issue_code('${OWNER_A}', '${gmail!.id}')`);
  await asService();
  const unasked = await row<{ c: string | null }>(`select public.contact_address_issue_code($1, $2) as c`, [OWNER_A, gmail!.id]);
  await as(OWNER_A);
  const asked = await row<{ v: boolean }>(`select public.contact_address_request_code($1) as v`, [gmail!.id]);
  if (unasked?.c === null && asked?.v === true) ok("a code is issued only after the person asks for one");
  else fail("code request", JSON.stringify({ unasked, asked }));
  await asService();
  const code = (await row<{ c: string }>(`select public.contact_address_issue_code($1, $2) as c`, [OWNER_A, gmail!.id]))!.c;
  const stranger = await row<{ c: string | null }>(`select public.contact_address_issue_code($1, $2) as c`, [OWNER_B, gmail!.id]);
  await as(OWNER_A);
  const wrong = await row<{ v: boolean }>(`select public.contact_address_verify($1, '000000x') as v`, [gmail!.id]);
  const right = await row<{ v: boolean }>(`select public.contact_address_verify($1, $2) as v`, [gmail!.id, code]);
  if (/^\d{6}$/.test(code) && stranger?.c === null && wrong?.v === false && right?.v === true) ok("a six-digit code proves ownership; a wrong code or another person's address does not");
  else fail("address verification", JSON.stringify({ code, stranger, wrong, right }));

  /* tenancy.ts grants every table to authenticated, as Supabase's defaults do;
     what must hold is that RLS still lets a session change nothing directly. */
  const upd = await db.query(`update consent_events set action = 'changed' where user_id = '${OWNER_A}'`);
  const del = await db.query(`delete from consent_grants where user_id = '${OWNER_A}'`);
  const unver = await db.query(`update contact_addresses set ownership_verified_at = now(), ownership_method = 'code' where user_id = '${OWNER_A}'`);
  if ((upd.affectedRows ?? 0) === 0 && (del.affectedRows ?? 0) === 0 && (unver.affectedRows ?? 0) === 0)
    ok("a session cannot rewrite history, delete grants or mark its own address verified directly");
  else fail("direct writes blocked by RLS", JSON.stringify({ upd: upd.affectedRows, del: del.affectedRows, unver: unver.affectedRows }));
  await expectRejectTx(db, "a session cannot insert an address directly", `insert into contact_addresses (user_id, kind, value, class) values ('${OWNER_A}', 'email', 'x@a.test', 'work')`);

  // ── Discovery ──
  const preview = await row<{ card: Record<string, unknown> }>(`select public.network_profile_preview() as card`);
  if (preview?.card?.name === "Ada Lovelace" && preview.card.job_title === "Head of Sales" && !("department" in preview.card) && !JSON.stringify(preview.card).includes("@"))
    ok("the preview shows only the granted fields and no address");
  else fail("profile preview", JSON.stringify(preview));
  await as(OWNER_B);
  const found = await db.query<{ card: Record<string, unknown> }>(`select card from public.network_professionals('ada', 10)`);
  if (found.rows.length === 1 && found.rows[0]!.card.company === "Org A" && found.rows[0]!.card.work_email_available === false)
    ok("another workspace finds the discoverable profile, with the verified company and no email yet");
  else fail("network_professionals", JSON.stringify(found.rows));
  const leaked = await count(`select count(*)::int as n from contact_addresses where user_id = $1`, [OWNER_A]);
  if (leaked === 0) ok("RLS hides another person's addresses");
  else fail("address isolation", String(leaked));

  // ── Reveal: nothing shared yet → pending; a third-party import never leaks ──
  const r0 = await row<{ r: Record<string, unknown> }>(`select public.reveal_work_email($1, 'e0000000-0000-0000-0000-0000000105b1') as r`, [B]);
  const rGrace = await row<{ r: Record<string, unknown> }>(`select public.reveal_work_email($1, 'e0000000-0000-0000-0000-0000000105b2') as r`, [B]);
  if (r0?.r.outcome === "pending" && rGrace?.r.outcome === "pending" && !JSON.stringify(rGrace.r).includes("grace@"))
    ok("without a member's consent the reveal is a pending request; another workspace's imported contact is never used");
  else fail("reveal before consent", JSON.stringify({ r0, rGrace }));
  const again = await row<{ r: Record<string, unknown> }>(`select public.reveal_work_email($1, 'e0000000-0000-0000-0000-0000000105b1') as r`, [B]);
  if (again?.r.already_requested === true) ok("asking again the same day does not queue a second paid request");
  else fail("pending dedupe", JSON.stringify(again));

  // ── The member shares; the reveal answers from the network, free ──
  await as(OWNER_A);
  await db.query(`select public.consent_set('work_email_shareable', true, 'network', null, 'settings', null)`);
  await as(OWNER_B);
  const r1 = await row<{ r: Record<string, unknown> }>(`select public.reveal_work_email($1, 'e0000000-0000-0000-0000-0000000105b1') as r`, [B]);
  const stored = await row<{ source_class: string; ownership_verified_at: string | null; verification_status: string }>(
    `select source_class, ownership_verified_at, verification_status from contact_points where org_id = $1 and value = 'owner@a.test'`, [B]);
  if (r1?.r.outcome === "member" && r1.r.email === "owner@a.test" && r1.r.cost_cents === 0 && stored?.source_class === "member_shared" && stored.ownership_verified_at && stored.verification_status === "unverified")
    ok("a member's shared, verified work email is revealed at no cost, recorded as member-shared and owner-confirmed, not as deliverable");
  else fail("member reveal", JSON.stringify({ r1, stored }));
  const r2 = await row<{ r: Record<string, unknown> }>(`select public.reveal_work_email($1, 'e0000000-0000-0000-0000-0000000105b1') as r`, [B]);
  if (r2?.r.outcome === "workspace") ok("the next reveal answers from the workspace's own copy");
  else fail("workspace reveal", JSON.stringify(r2));

  await as(OWNER_A);
  const counts = await row<{ total: number }>(`select total::int from public.my_reveal_counts() where address_id = $1`, [work!.id]);
  if (counts?.total === 1) ok("the member sees how often their address was given out, not who asked");
  else fail("reveal counts", JSON.stringify(counts));

  // ── Withdrawal propagates ──
  await db.query(`select public.consent_set('work_email_shareable', false, null, null, 'settings', null)`);
  await asService();
  const gone = await row<{ deleted: boolean }>(`select deleted_at is not null as deleted from contact_points where org_id = $1 and value = 'owner@a.test'`, [B]);
  const history = await db.query<{ action: string }>(`select action from consent_events where user_id = $1 and purpose = 'work_email_shareable' order by at, action`, [OWNER_A]);
  if (gone?.deleted === true && history.rows.map((r) => r.action).join(",") === "granted,withdrawn")
    ok("withdrawing removes the copy the other workspace received, and the history keeps both events");
  else fail("withdrawal propagation", JSON.stringify({ gone, history: history.rows }));
  await asService();
  await db.query(`update contact_reveals set created_at = now() - interval '2 days' where org_id = $1`, [B]);
  await as(OWNER_B);
  const r3 = await row<{ r: Record<string, unknown> }>(`select public.reveal_work_email($1, 'e0000000-0000-0000-0000-0000000105b1') as r`, [B]);
  if (r3?.r.outcome === "pending") ok("after withdrawal the address is not revealed again");
  else fail("reveal after withdrawal", JSON.stringify(r3));

  // ── Removal with suppression wins over re-adding ──
  await as(OWNER_A);
  await db.query(`select public.contact_address_remove($1, true)`, [work!.id]);
  await db.query(`select public.contact_address_add('email', 'owner@a.test', 'work', '${A}')`);
  const off = await row<{ granted: boolean }>(`select granted from consent_grants where user_id = $1 and purpose = 'work_email_shareable'`, [OWNER_A]);
  await asService();
  const stone = await count(`select count(*)::int as n from kn_tombstones where scheme = 'email' and value_hash = public.kn_hash('owner@a.test')`);
  await as(OWNER_A);
  await db.query(`select public.consent_set('work_email_shareable', true, 'network', null, 'settings', null)`);
  await as(OWNER_B);
  await asService();
  await db.query(`update contact_reveals set created_at = now() - interval '2 days' where org_id = $1`, [B]);
  await as(OWNER_B);
  const r4 = await row<{ r: Record<string, unknown> }>(`select public.reveal_work_email($1, 'e0000000-0000-0000-0000-0000000105b1') as r`, [B]);
  if (stone === 1 && off?.granted === false && r4?.r.outcome === "member" && r4.r.email === "ada.business@gmail.com")
    ok("a suppressed address stays suppressed when re-added and re-shared; the reveal falls back to the verified business-designated address the member still shares");
  else fail("suppression wins", JSON.stringify({ stone, off, r4 }));
  void phone;

  // ── Company purposes ──
  await as(VIEWER_A);
  await expectRejectTx(db, "a viewer cannot set a company purpose", `select public.consent_set('business_discoverable', true, 'network', null, 'company', '${A}')`);
  await as(OWNER_A);
  await db.query(`select public.consent_set('business_discoverable', true, 'network', array['name','industry'], 'company', '${A}')`);
  await expectRejectTx(db, "periodic updates need website reading first", `select public.consent_set('periodic_updates', true, null, null, 'company', '${A}')`);
  await db.query(`select public.consent_set('org_kn_contribution', true, null, null, 'company', '${A}')`);
  await as(OWNER_B);
  const co = await row<{ card: Record<string, unknown> }>(`select card from public.network_companies('org a', 5)`);
  if (co?.card.name === "Org A" && co.card.industry === "software" && !("company_size" in co.card)) ok("a discoverable company shows only the fields its admin chose");
  else fail("network_companies", JSON.stringify(co));
  await asService();
  const facts = await count(`select count(*)::int as n from kn_current_facts f join kn_entities e on e.id = f.entity_id where e.primary_domain = 'a.test' and f.created_by = 'owner' and f.licence = 'owner_published'`);
  await as(OWNER_A);
  await db.query(`select public.consent_set('org_kn_contribution', false, null, null, 'company', '${A}')`);
  await asService();
  const after = await count(`select count(*)::int as n from kn_current_facts f join kn_entities e on e.id = f.entity_id where e.primary_domain = 'a.test' and f.created_by = 'owner'`);
  if (facts === 3 && after === 0) ok("a held domain's confirmed facts enter the shared record as owner-published, and withdrawal expires them at once");
  else fail("owner contribution", JSON.stringify({ facts, after }));

  // ── Exchange contacts are never revealed ──
  await db.exec("savepoint ex");
  try {
    await db.query(`insert into people (id, org_id, company_id, first_name, last_name, origin) values ('e0000000-0000-0000-0000-0000000105b3', $1, 'c0000000-0000-0000-0000-0000000105b1', 'Ex', 'Change', 'exchange')`, [B]);
    await db.exec("release savepoint ex");
  } catch {
    await db.exec("rollback to savepoint ex");
  }
  const ex = await count(`select count(*)::int as n from people where id = 'e0000000-0000-0000-0000-0000000105b3'`);
  if (ex === 1) {
    await as(OWNER_B);
    const rx = await row<{ r: Record<string, unknown> }>(`select public.reveal_work_email($1, 'e0000000-0000-0000-0000-0000000105b3') as r`, [B]);
    if (rx?.r.outcome === "refused") ok("an Exchange contact is refused, never enriched");
    else fail("exchange refusal", JSON.stringify(rx));
  } else ok("an Exchange contact cannot be created outside the Exchange path (0059 firewall)");

  await db.exec("rollback");

  // Anonymous callers get nothing.
  await db.exec("begin");
  await db.exec("set local role anon");
  await expectRejectTx(db, "anon cannot call reveal_work_email", `select public.reveal_work_email('${A}', '${A}')`);
  await expectRejectTx(db, "anon cannot search professionals", `select public.network_professionals('ada', 5)`);
  await db.exec("rollback");

  if ((await row<{ v: boolean }>(`select public.migration_0105_applied() as v`))?.v === true) ok("migration_0105_applied()");
  else fail("migration_0105_applied()", "missing");
}
