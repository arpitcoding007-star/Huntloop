/** 0106: outside AI assistants. What one can reach, what it cannot, and every way a connection ends. */
import { createHash, randomBytes } from "node:crypto";
import { db, ok, fail, expectRejectTx } from "./harness.ts";

const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const OWNER_A = "11111111-1111-1111-1111-111111111111";
const VIEWER_A = "22222222-2222-2222-2222-222222222222";
const OWNER_B = "33333333-3333-3333-3333-333333333333";
const MEMBER_A = "44444444-0106-4444-8444-444444444444";
const OPP_A = "0bbbbbbb-0000-0000-0000-00000000000a";
const OPP_B = "0bbbbbbb-0000-0000-0000-00000000000b";
const COMPANY_A = "c0000000-0000-0000-0000-00000000000a";
const COMPANY_B = "c0000000-0000-0000-0000-00000000000b";

const CLIENT = "client-one";
const REDIRECT = "https://claude.example/callback";

const as = async (sub: string, aal = "aal1") => {
  await db.exec("reset role; set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`, [
    sub,
    JSON.stringify({ sub, role: "authenticated", aal }),
  ]);
};
const asAnon = async () => {
  await db.exec("reset role; set local role anon");
  await db.query(`select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)`);
};
const asRoot = async () => {
  await db.exec("reset role");
  await db.query(`select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)`);
};
const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0] as T;
const is = (name: string, good: unknown, detail?: unknown) => (good ? ok(name) : fail(name, JSON.stringify(detail ?? null)));

/* eslint-disable @typescript-eslint/no-explicit-any -- jsonb results */
type Json = any;
const call = async (token: string, tool: string, args: object = {}): Promise<Json> => {
  await asAnon();
  const r = (await one<{ r: Json }>(`select public.agent_call($1, $2, $3::jsonb) as r`, [token, tool, JSON.stringify(args)])).r;
  await asRoot();
  return r;
};
const pkce = () => {
  const verifier = randomBytes(32).toString("base64url");
  return { verifier, challenge: createHash("sha256").update(verifier).digest("base64url") };
};
const approve = async (user: string, org: string, scopes: string[], challenge: string, aal = "aal1") => {
  await as(user, aal);
  const r = await one<{ code: string }>(`select public.agent_approve($1, $2, 'Claude', $3, 'claude.example', $4, $5) as code`, [
    org, CLIENT, REDIRECT, scopes, challenge,
  ]);
  await asRoot();
  return r.code;
};
const exchange = async (code: string, verifier: string, client = CLIENT, redirect = REDIRECT): Promise<Json> => {
  await asAnon();
  const r = (await one<{ r: Json }>(`select public.agent_exchange_code($1, $2, $3, $4) as r`, [code, verifier, client, redirect])).r;
  await asRoot();
  return r;
};
const refresh = async (token: string, client = CLIENT): Promise<Json> => {
  await asAnon();
  const r = (await one<{ r: Json }>(`select public.agent_refresh($1, $2) as r`, [token, client])).r;
  await asRoot();
  return r;
};
const connect = async (user: string, org: string, scopes: string[], aal = "aal1"): Promise<Json> => {
  const p = pkce();
  return exchange(await approve(user, org, scopes, p.challenge, aal), p.verifier);
};
const setAccess = async (user: string, enabled: boolean, writes: boolean) => {
  await as(user);
  const r = await one<{ n: number }>(`select public.agent_set_access($1, $2, $3) as n`, [A, enabled, writes]);
  await asRoot();
  return r.n;
};

console.log("\n0106 — outside AI assistants");
{
  const tables = ["agent_settings", "agent_grants", "agent_auth_codes", "agent_tokens", "agent_requests"];
  const open = await db.query<{ relname: string }>(`select relname from pg_class where relname = any($1) and relkind = 'r' and not relrowsecurity`, [tables]);
  is("every 0106 table has row-level security on", open.rows.length === 0, open.rows);

  const reachable = (await db.query<{ proname: string }>(
    `select distinct proname from pg_proc where pronamespace = 'public'::regnamespace and proname like 'agent\\_%'
       and has_function_privilege('anon', oid, 'execute') order by 1`)).rows.map((r) => r.proname);
  is("without a session only the five assistant functions can be called",
    reachable.join() === "agent_call,agent_exchange_code,agent_refresh,agent_revoke_token,agent_session", reachable);

  await db.exec("begin");
  await asRoot();
  await db.query(`insert into auth.users (id, email) values ($1, 'member@a.test')`, [MEMBER_A]);
  await db.query(`insert into memberships (org_id, user_id, role) values ($1, $2, 'member')`, [A, MEMBER_A]);
  await db.query(`insert into people (id, org_id, company_id, first_name, last_name, title, is_decision_maker) values
    ('e0000000-0000-0000-0000-000000010601', $1, $2, 'Grace', 'Hopper', 'CTO', true)`, [A, COMPANY_A]);
  await db.query(`insert into contact_points (org_id, person_id, kind, value, verification_status) values
    ($1, 'e0000000-0000-0000-0000-000000010601', 'email', 'grace@alphio.ai', 'deliverable'),
    ($1, 'e0000000-0000-0000-0000-000000010601', 'phone', '+1 555 010 6060', 'unverified')`, [A]);
  await db.query(`update opportunities set priority = 'hot', status = 'discovered', first_seen_at = now() where id = $1`, [OPP_A]);
  await db.query(`delete from activities where opportunity_id = $1`, [OPP_A]);
  await db.query(`delete from enrollments where opportunity_id = $1`, [OPP_A]);
  await db.query(`update opportunities set primary_person_id = 'e0000000-0000-0000-0000-000000010601', why_now = 'Raised a round. Write to ceo@alphio.ai today.' where id = $1`, [OPP_A]);
  await db.query(`insert into evidence (id, org_id, subject_type, subject_id, claim, kind, confidence, source_url, excerpt, event_date) values
    ('ed000000-0000-0000-0000-000000010601', $1, 'company', $2, 'Alphio raised a Series A', 'fact', 'high', 'https://news.example/alphio', 'Contact press@alphio.ai for more', now() - interval '3 days'),
    ('ed000000-0000-0000-0000-000000010602', $3, 'company', $4, 'Northwind secret plan', 'inference', 'low', null, null, now())`, [A, COMPANY_A, B, COMPANY_B]);

  // ── Off until somebody turns it on ──
  const p0 = pkce();
  await as(OWNER_A);
  await expectRejectTx(db, "nobody can connect an assistant while the workspace has it off",
    `select public.agent_approve('${A}', '${CLIENT}', 'Claude', '${REDIRECT}', 'claude.example', array['read'], '${p0.challenge}')`);
  await as(MEMBER_A);
  await expectRejectTx(db, "a member cannot turn it on", `select public.agent_set_access('${A}', true, true)`);
  await as(OWNER_B);
  await expectRejectTx(db, "another workspace's owner cannot turn it on", `select public.agent_set_access('${A}', true, true)`);
  await as(OWNER_A);
  await expectRejectTx(db, "the switch cannot be written directly", `insert into agent_settings (org_id, enabled) values ('${A}', true)`);
  await setAccess(OWNER_A, true, true);

  // ── Connecting ──
  await as(OWNER_B);
  await expectRejectTx(db, "an outsider cannot approve a connection to this workspace",
    `select public.agent_approve('${A}', '${CLIENT}', 'Claude', '${REDIRECT}', 'claude.example', array['read'], '${p0.challenge}')`);
  await as(OWNER_A);
  await expectRejectTx(db, "a connection without PKCE is refused",
    `select public.agent_approve('${A}', '${CLIENT}', 'Claude', '${REDIRECT}', 'claude.example', array['read'], '')`);

  const p1 = pkce();
  const code = await approve(OWNER_A, A, ["read", "write"], p1.challenge);
  is("a wrong verifier gets no token", (await exchange(code, pkce().verifier)).error === "invalid_grant");
  is("another client gets no token", (await exchange(code, p1.verifier, "client-two")).error === "invalid_grant");
  is("another return address gets no token", (await exchange(code, p1.verifier, CLIENT, "https://evil.example/cb")).error === "invalid_grant");
  const first = await exchange(code, p1.verifier);
  is("the right verifier does", first.ok && /^hla_[0-9a-f]{64}$/.test(first.access_token) && first.scope === "read write", first);
  const stored = await one<{ n: number }>(`select count(*)::int as n from agent_tokens where access_hash = $1 or refresh_hash = $1 or access_hash = $2 or refresh_hash = $2`, [first.access_token, first.refresh_token]);
  is("tokens are stored as hashes only", stored.n === 0);
  /* The tenancy block granted every table to authenticated, so this is the
     row-level half; anon-definer.ts checks the migration's own revoke. */
  await as(OWNER_A);
  is("a session sees no token hash and no sign-in code, its own included",
    (await one<{ n: number }>(`select (select count(*) from agent_tokens)::int + (select count(*) from agent_auth_codes)::int as n`)).n === 0);
  await asRoot();
  const audit = await one<{ n: number }>(`select count(*)::int as n from audit_logs where org_id = $1 and action = 'assistant.connected'`, [A]);
  is("the connection is in the activity log", audit.n === 1, audit);

  // ── Reading ──
  const token = first.access_token as string;
  const opp = await call(token, "get_opportunity", { opportunity_id: OPP_A });
  is("an assistant reads an opportunity with its evidence",
    opp.ok && opp.data.company === "Alphio AI" && opp.data.company_evidence.some((e: Json) => e.kind === "fact" && e.source_url === "https://news.example/alphio" && e.happened_on), opp);
  const everything = JSON.stringify([opp, await call(token, "get_company", { company_id: COMPANY_A }), await call(token, "list_opportunities"), await call(token, "search_companies", { query: "alph" })]);
  /* The fixture's own number, however it is spaced. A bare "555" also turns up
     in one run in thirty by chance, in a random id or a timestamp. */
  const personal = /@alphio|555\D{0,3}010\D{0,3}6060/;
  is("no email address or phone number is in any answer", personal.test("+1 555 010 6060") && !personal.test(everything) && everything.includes("[address hidden]"), everything.match(personal)?.[0] ?? everything.slice(0, 400));
  is("but it says a verified email exists", opp.data.contact.has_verified_email === true && opp.data.contact.name === "Grace Hopper");

  is("another workspace's opportunity is not found", (await call(token, "get_opportunity", { opportunity_id: OPP_B })).code === "not_found");
  is("nor its company by id", (await call(token, "get_company", { company_id: COMPANY_B })).code === "not_found");
  is("nor by domain", (await call(token, "get_company", { domain: "northwind.co" })).code === "not_found");
  is("nor in a search", !JSON.stringify(await call(token, "search_companies", { query: "northwind" })).includes("secret"));

  const me = await call(token, "needs_me", { whose: "everyone" });
  is("what needs somebody includes the untouched hot opportunity", me.ok && me.data.items.some((i: Json) => i.kind === "hot_untouched" && i.opportunity_id === OPP_A), me);

  // ── The closed list ──
  for (const tool of ["send_message", "approve_message", "enroll", "update_settings", "delete_company", "agent_prune", ""]) {
    const r = await call(token, tool, { opportunity_id: OPP_A });
    if (r.code !== "refused") fail(`${tool || "an empty name"} is not a tool`, JSON.stringify(r));
  }
  ok("sending, approving, enrolling, settings and deleting are not tools");
  is("a malformed argument is refused, not an error", (await call(token, "list_opportunities", { limit: "many" })).code === "invalid");
  is("an injected id is just not found", (await call(token, "get_opportunity", { opportunity_id: "x' or 1=1 --" })).code === "not_found");

  // ── Writing ──
  const draft = await call(token, "draft_message", { opportunity_id: OPP_A, subject: "Your Series A", body: "Congratulations on the round.", evidence_ids: ["ed000000-0000-0000-0000-000000010601"] });
  const saved = draft.ok && (await one<Json>(`select scheduled_at, approved_by, sent_at, ai_generated, to_email, cardinality(evidence_ids) as cited from messages where id = $1`, [draft.data.draft_id]));
  is("a draft waits for a person: not approved, not scheduled, marked as written by AI",
    saved && saved.scheduled_at === null && saved.approved_by === null && saved.sent_at === null && saved.ai_generated && saved.to_email === "grace@alphio.ai" && saved.cited === 1, { draft, saved });
  is("the assistant is not told the address", !JSON.stringify(draft).includes("@"));
  is("a draft cannot cite another workspace's evidence",
    (await call(token, "draft_message", { opportunity_id: OPP_A, subject: "x", body: "y", evidence_ids: ["ed000000-0000-0000-0000-000000010602"] })).code === "invalid");
  is("a draft for another workspace's opportunity is not found",
    (await call(token, "draft_message", { opportunity_id: OPP_B, subject: "x", body: "y" })).code === "not_found");
  await db.query(`insert into suppressions (org_id, kind, value, reason) values ($1, 'email', 'grace@alphio.ai', 'asked')`, [A]);
  is("nobody on the do-not-contact list is drafted to", (await call(token, "draft_message", { opportunity_id: OPP_A, subject: "x", body: "y" })).code === "refused");

  const note = await call(token, "add_note", { opportunity_id: OPP_A, text: "Spoke at a conference." });
  const noted = note.ok && (await one<Json>(`select actor_id, origin, kind, payload from activities where id = $1`, [note.data.note_id]));
  is("a note is the person's, and says which assistant wrote it", noted && noted.actor_id === OWNER_A && noted.kind === "note" && noted.payload.assistant === "Claude", noted);
  const step = await call(token, "set_next_step", { opportunity_id: OPP_A, text: "Call on Monday", due_on: new Date(Date.now() + 3 * 86400e3).toISOString().slice(0, 10) });
  is("a next step is saved", step.ok && (await one<Json>(`select next_step from opportunities where id = $1`, [OPP_A])).next_step === "Call on Monday", step);

  // ── The record ──
  const log = (await db.query<Json>(`select tool, outcome, to_jsonb(r)::text as whole from agent_requests r where org_id = $1`, [A])).rows;
  is("every call is recorded, refusals included", log.some((r) => r.outcome === "refused") && log.some((r) => r.tool === "draft_message" && r.outcome === "ok") && log.some((r) => r.outcome === "not_found"));
  is("never with what was asked", !log.some((r) => /Series A|Congratulations|1=1|send_message/.test(r.whole)));
  await as(VIEWER_A);
  is("a colleague cannot see somebody else's calls", (await one<{ n: number }>(`select count(*)::int as n from agent_requests`)).n === 0);
  is("or their connections", (await one<{ n: number }>(`select count(*)::int as n from agent_grants`)).n === 0);
  await as(OWNER_B);
  is("nor can another workspace", (await one<{ n: number }>(`select count(*)::int as n from agent_requests`)).n === 0);
  await asRoot();

  // ── Roles and private projects ──
  const viewer = await connect(VIEWER_A, A, ["read", "write"]);
  is("a viewer's assistant is read-only whatever it asked for", viewer.scope === "read" && (await call(viewer.access_token, "add_note", { opportunity_id: OPP_A, text: "x" })).code === "refused");
  const member = await connect(MEMBER_A, A, ["read", "write"]);
  is("a member's assistant can write", (await call(member.access_token, "add_note", { opportunity_id: OPP_A, text: "x" })).ok);
  await db.query(`update memberships set role = 'viewer' where org_id = $1 and user_id = $2`, [A, MEMBER_A]);
  is("until the member becomes a viewer, with nothing reconnected", (await call(member.access_token, "add_note", { opportunity_id: OPP_A, text: "x" })).code === "refused");
  await db.query(`update memberships set role = 'member' where org_id = $1 and user_id = $2`, [A, MEMBER_A]);

  await db.query(`insert into projects (id, org_id, name, visibility, created_by) values ('f0000000-0000-0000-0000-000000010601', $1, 'Quiet', 'members', $2)`, [A, OWNER_A]);
  await db.query(`update opportunities set project_id = 'f0000000-0000-0000-0000-000000010601' where id = $1`, [OPP_A]);
  const hidden = [
    await call(member.access_token, "get_opportunity", { opportunity_id: OPP_A }),
    await call(member.access_token, "add_note", { opportunity_id: OPP_A, text: "x" }),
    await call(member.access_token, "set_next_step", { opportunity_id: OPP_A, text: "x" }),
    await call(member.access_token, "draft_message", { opportunity_id: OPP_A, subject: "x", body: "y" }),
  ];
  is("a private project is not found, by any tool, for somebody not in it", hidden.every((r) => r.code === "not_found"), hidden);
  const lists = JSON.stringify([await call(member.access_token, "list_opportunities"), await call(member.access_token, "needs_me", { whose: "everyone" }), await call(member.access_token, "get_company", { company_id: COMPANY_A })]);
  is("and is in none of their lists", !lists.includes(OPP_A), lists);
  is("its owner still sees it", (await call(token, "get_opportunity", { opportunity_id: OPP_A })).ok);

  // ── Writes off, two-step sign-in ──
  await setAccess(OWNER_A, true, false);
  is("turning writing off applies to connections already made", (await call(token, "add_note", { opportunity_id: OPP_A, text: "x" })).code === "refused" && (await call(token, "list_opportunities")).ok);
  await setAccess(OWNER_A, true, true);
  await db.query(`insert into auth.mfa_factors (user_id, status) values ($1, 'verified')`, [MEMBER_A]);
  is("adding two-step sign-in ends a connection made without it", (await call(member.access_token, "list_opportunities")).code === "invalid_token");
  const strong = await connect(MEMBER_A, A, ["read"], "aal2");
  is("connecting again after the second step works", (await call(strong.access_token, "list_opportunities")).ok, strong);

  // ── Refreshing ──
  is("a refresh needs the same client", (await refresh(first.refresh_token, "client-two")).error === "invalid_grant");
  const second = await refresh(first.refresh_token);
  is("a refresh gives new tokens", second.ok && second.access_token !== token && (await call(second.access_token, "list_opportunities")).ok);
  is("the old refresh token is refused", (await refresh(first.refresh_token)).ok === false);
  is("and a race within seconds does not disconnect anybody", (await call(second.access_token, "list_opportunities")).ok);
  await db.query(`update agent_tokens set rotated_at = now() - interval '5 minutes' where rotated_at is not null`);
  await refresh(first.refresh_token);
  is("using it again later disconnects the assistant", (await call(second.access_token, "list_opportunities")).code === "invalid_token");
  is("and its newest refresh token with it", (await refresh(second.refresh_token)).ok === false);

  const p2 = pkce();
  const twice = await approve(OWNER_A, A, ["read"], p2.challenge);
  const once = await exchange(twice, p2.verifier);
  await exchange(twice, p2.verifier);
  is("a sign-in code used twice withdraws what it made", (await call(once.access_token, "list_opportunities")).code === "invalid_token");
  const p3 = pkce();
  const late = await approve(OWNER_A, A, ["read"], p3.challenge);
  await db.query(`update agent_auth_codes set expires_at = now() - interval '1 second' where used_at is null`);
  is("a sign-in code expires", (await exchange(late, p3.verifier)).ok === false);

  // ── Ending ──
  const mine = await connect(OWNER_A, A, ["read"]);
  const grants = (await db.query<{ id: string }>(`select id from agent_grants where user_id = $1 and revoked_at is null`, [OWNER_A])).rows;
  await as(MEMBER_A, "aal2");
  is("a member cannot disconnect somebody else's assistant", (await one<{ r: boolean }>(`select public.agent_disconnect($1, $2) as r`, [A, grants[0]!.id])).r === false);
  await as(OWNER_A);
  is("a person can disconnect their own", (await one<{ r: boolean }>(`select public.agent_disconnect($1, $2) as r`, [A, grants[0]!.id])).r === true);
  await asRoot();
  is("and it stops at once", (await call(mine.access_token, "list_opportunities")).code === "invalid_token");

  await db.query(`update agent_tokens set access_expires_at = now() - interval '1 second' where access_hash = encode(sha256(convert_to($1, 'utf8')), 'hex')`, [viewer.access_token]);
  is("an expired access token is refused", (await call(viewer.access_token, "list_opportunities")).code === "invalid_token");
  const viewer2 = await refresh(viewer.refresh_token);
  is("its refresh token still works", (await call(viewer2.access_token, "list_opportunities")).ok);
  await asAnon();
  await db.query(`select public.agent_revoke_token($1)`, [viewer2.refresh_token]);
  await asRoot();
  is("an assistant can disconnect itself", (await call(viewer2.access_token, "list_opportunities")).code === "invalid_token");

  await db.query(`update memberships set deleted_at = now() where org_id = $1 and user_id = $2`, [A, MEMBER_A]);
  is("leaving the workspace disconnects the person's assistants", (await call(strong.access_token, "list_opportunities")).code === "invalid_token");
  await db.query(`update memberships set deleted_at = null where org_id = $1 and user_id = $2`, [A, MEMBER_A]);
  is("and being invited back does not reconnect them", (await call(strong.access_token, "list_opportunities")).code === "invalid_token");

  const last = await connect(OWNER_A, A, ["read"]);
  const revoked = await setAccess(OWNER_A, false, true);
  is("turning assistants off disconnects every one", revoked >= 1 && (await call(last.access_token, "list_opportunities")).code === "invalid_token", revoked);
  await setAccess(OWNER_A, true, true);
  is("and turning them back on does not reconnect any", (await call(last.access_token, "list_opportunities")).code === "invalid_token");

  // ── Limits ──
  const busy = await connect(OWNER_A, A, ["read"]);
  await db.query(`delete from rate_limits where action like 'agent_%'`);
  let limited = 0;
  for (let i = 0; i < 70; i++) if ((await call(busy.access_token, "list_opportunities", { limit: 1 })).code === "limited") limited++;
  is("the 61st call in a minute is refused", limited >= 9, limited);
  is("and being slowed down is one line in the record", (await one<{ n: number }>(`select count(*)::int as n from agent_requests where outcome = 'limited'`)).n === 1);

  await db.query(`update agent_requests set created_at = now() - interval '91 days'`);
  const pruned = await one<{ n: number }>(`select public.agent_prune() as n`);
  is("call records go after 90 days", pruned.n > 0 && (await one<{ n: number }>(`select count(*)::int as n from agent_requests`)).n === 0);
  is("a call leaves no identity behind it", (await one<{ u: string | null }>(`select auth.uid() as u`)).u === null);

  await db.exec("rollback");
}
