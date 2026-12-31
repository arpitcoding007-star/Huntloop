/**
 * A whole marketplace, simulated: real migrations, real row security, the real
 * supabase-js client and the real job handlers, with synthetic people and no
 * network (see `packages/db/testing/local-backend.ts` for the isolation).
 *
 *   npm run test:simulation -w @huntloop/jobs   (part of `npm test`)
 */
import { createClient } from "@supabase/supabase-js";
import { ANON_KEY, LocalBackend, SERVICE_KEY } from "../../db/testing/local-backend.ts";

const realFetch = globalThis.fetch;
const backend = await LocalBackend.start();
const url = await backend.listen();
/* The Exchange as it behaves switched on (0100 keeps it off by default). */
await backend.sql(`update exchange_policy set enabled = true`);

/* Nothing in this process may leave the machine, whatever the shell exports. */
for (const k of ["ANTHROPIC_API_KEY", "INNGEST_EVENT_KEY", "APOLLO_API_KEY", "HUNTER_API_KEY", "ZEROBOUNCE_API_KEY"]) delete process.env[k];
process.env.NEXT_PUBLIC_SUPABASE_URL = url;
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = ANON_KEY;
process.env.SUPABASE_SECRET_KEY = SERVICE_KEY;
process.env.HUNTLOOP_EXCHANGE = "on";
process.env.NEXT_PUBLIC_SITE_URL = "https://huntloop.example";
process.env.RESEND_API_KEY = "re_synthetic";
process.env.EMAIL_FROM = "Huntloop <mail@huntloop.example>";
process.env.MAILBOX_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");

const mail: { to: string; subject: string; text: string }[] = [];
const escaped: string[] = [];
/** Set only while a check needs a model; everything else runs without one. */
let modelAnswer: unknown = null;
const modelReply = (answer: unknown) => {
  const message = { id: "msg_sim", type: "message", role: "assistant", model: "claude-opus-5-5", stop_reason: null, stop_sequence: null, content: [], usage: { input_tokens: 10, output_tokens: 10, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } };
  const events: [string, object][] = [
    ["message_start", { message }],
    ["content_block_start", { index: 0, content_block: { type: "text", text: "" } }],
    ["content_block_delta", { index: 0, delta: { type: "text_delta", text: JSON.stringify(answer) } }],
    ["content_block_stop", { index: 0 }],
    ["message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 10 } }],
    ["message_stop", {}],
  ];
  return new Response(events.map(([type, data]) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`).join(""), { status: 200, headers: { "content-type": "text/event-stream" } });
};
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const to = String(input instanceof Request ? input.url : input);
  if (to.startsWith(url)) return realFetch(input, init);
  if (to.startsWith("https://api.resend.com/")) {
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    mail.push({ to: String(Array.isArray(body.to) ? body.to[0] : body.to), subject: String(body.subject), text: JSON.stringify(body) });
    return new Response(JSON.stringify({ id: `synthetic-${mail.length}` }), { status: 200, headers: { "content-type": "application/json" } });
  }
  if (to.startsWith("https://api.anthropic.com/") && modelAnswer) return modelReply(modelAnswer);
  escaped.push(to);
  throw new TypeError("fetch failed (simulation: no network)");
}) as typeof fetch;

const { sweep, tick } = await import("../src/runner.ts");
const { OrgScope } = await import("../src/scope.ts");
const { bounceHealth, repliedSinceLastSend } = await import("../src/handlers/send-message.ts");
const { HANDLERS } = await import("../src/registry.ts");
const { loadSourcePerformance } = await import("../src/handlers/analyze-performance.ts");
const { SCORE_DIMENSIONS } = await import("@huntloop/ai");

let failures = 0;
let checks = 0;
const check = (name: string, good: boolean, detail: unknown = "") => {
  checks += 1;
  if (!good) failures += 1;
  console.log(`  ${good ? "✓" : "✗"} ${name}${good ? "" : `\n      ${typeof detail === "string" ? detail : JSON.stringify(detail)}`}`);
};
const eq = (name: string, got: unknown, want: unknown) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);

/**
 * Two ticks' worth: queue every sweeper and work until the queue is dry, twice,
 * because what one sweeper makes (a match) the next tick's reports (an alert).
 */
async function engine(passes = 2) {
  for (let p = 0; p < passes; p++) {
    await backend.sql(`delete from job_executions where status = 'succeeded'`);
    await sweep();
    for (let i = 0; i < 60; i++) {
      const r = await tick({ limit: 20, reserveMs: 0, deadline: new Date(Date.now() + 120_000) });
      if (r.claimed === 0) break;
    }
  }
}
const failedJobs = () => backend.sql<{ job_name: string; error: string }>(`select distinct job_name, coalesce(error::text, '') as error from job_executions where status not in ('queued', 'running', 'succeeded')`);
const as = (u: { token: string }) => createClient(url, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${u.token}` } } });
/* ── People and workspaces ───────────────────────────────────────────────── */
const person = async (name: string, org: string) => {
  const u = await backend.addUser(`${name}@${org}.test`);
  const db = as(u);
  const { data, error } = await db.rpc("create_organization", { p_name: `${org} Ltd`, p_slug: org, p_domain: `${org}.test` });
  if (error) throw new Error(`create_organization ${org}: ${error.message}`);
  return { ...u, db, orgId: String(data), org };
};
console.log("\nEvery sweep on an empty database");
await engine();
eq("succeeds", await failedJobs(), []);

console.log("\nA market");
const buyer = await person("bea", "buyer-co");
const seller = await person("sam", "seller-co");
const rival = await person("rae", "rival-co");
const stranger = await person("sid", "stranger-co");
const cat = (await backend.sql<{ id: string }>(`select id from exchange_categories where slug = 'gpus-accelerators'`))[0]!.id;
await backend.sql(`update exchange_categories set matching_enabled = true where id = $1`, [cat]);

const must = async <T>(what: string, p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> => {
  const { data, error } = await p;
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};
const list = async (p: typeof seller, title: string, extra: Record<string, unknown> = {}) => {
  let profile = (await must("profile", p.db.from("exchange_provider_profiles").select("id").eq("org_id", p.orgId).maybeSingle())) as { id: string } | null;
  profile ??= (await must("profile", p.db.from("exchange_provider_profiles").insert({ org_id: p.orgId, name: `${p.org} supply`, source: "claimed", claimed_at: new Date().toISOString() }).select("id").single())) as { id: string };
  return (await must("offering", p.db.from("exchange_offerings").insert({ provider_id: profile.id, category_id: cat, title, status: "active", serves_global: true, ...extra }).select("id").single())) as { id: string };
};
const file = async (p: typeof buyer, summary: string, extra: Record<string, unknown> = {}) =>
  ((await must("need", p.db.from("exchange_needs").insert({ org_id: p.orgId, category_id: cat, summary, requirement: {}, visibility: 2, status: "open", ...extra }).select("id").single())) as { id: string }).id;

await list(seller, "H100 accelerator cards", { moq: 10, price_from: 20000, price_to: 30000, currency: "EUR" });
await list(rival, "Refurbished accelerators", { serves_global: false, serves_countries: ["US"] });
const full = await file(buyer, "200 H100 cards for a Munich data centre", { quantity: 200, unit: "cards", budget_max: 5000000, currency: "EUR", country: "DE", timeline: "this_month" });
const vague = await file(buyer, "some accelerators");
const hidden = await file(buyer, "quietly looking", { visibility: 0 });
eq("purpose follows what people do", (await backend.sql<{ slug: string; purpose: string }>(`select slug, purpose from organizations where slug in ('buyer-co','seller-co') order by slug`)), [{ slug: "buyer-co", purpose: "both" }, { slug: "seller-co", purpose: "seller" }]);

await engine();
eq("no job failed", await failedJobs(), []);
const matches = await backend.sql<{ need: string; seller: boolean; rival: boolean }>(`select need_id as need, bool_or(provider_org_id = $1) as seller, bool_or(provider_org_id = $2) as rival from exchange_matches group by need_id`, [seller.orgId, rival.orgId]);
eq("the request in Germany reaches the global supplier and not the US-only one", matches.find((m) => m.need === full), { need: full, seller: true, rival: false });
check("a vague request is matched rather than lost", matches.some((m) => m.need === vague), matches);
const cards = (await must("cards", seller.db.rpc("exchange_matched_cards", { p_org: seller.orgId }))) as Record<string, unknown>[];
eq("the supplier sees the two visible requests, never the private one", [cards.length, cards.some((c) => c.need_id === hidden)], [2, false]);
check("as bands, with none of the buyer's words", !/Munich|buyer-co|5000000/.test(JSON.stringify(cards)), cards);
eq("one alert: the match with too little to score is a card, not an alert", (await backend.sql(`select need_id from exchange_notifications where org_id = $1 and kind = 'match_alert'`, [seller.orgId])), [{ need_id: full }]);
eq("the stranger has no card", await must("cards", stranger.db.rpc("exchange_matched_cards", { p_org: stranger.orgId })), []);

console.log("\nIntroduction to outcome");
const card = cards.find((c) => c.need_id === full)!;
const intro = String(await must("request intro", seller.db.rpc("exchange_request_intro", { p_match: card.match_id, p_message: "We can ship in two weeks." })));
await engine();
check("the buyer is emailed within a tick, naming the supplier", mail.some((m) => m.to === buyer.email && /would like to talk/.test(m.subject + m.text)), mail.map((m) => [m.to, m.subject]));
check("and no email to the supplier names the buyer", !mail.some((m) => m.to === seller.email && /buyer-co/i.test(m.text)), mail.filter((m) => m.to === seller.email));
const refusedBefore = backend.errors.length;
const early = await seller.db.rpc("exchange_send_message", { p_intro: intro, p_body: "hello?" });
check("no message before acceptance", !!early.error);
const nosy = await stranger.db.rpc("exchange_decide_intro", { p_intro: intro, p_accept: true });
check("nobody else can accept it", !!nosy.error || nosy.data === null);
backend.errors.splice(refusedBefore);
await must("accept", buyer.db.rpc("exchange_decide_intro", { p_intro: intro, p_accept: true }));
await must("message", buyer.db.rpc("exchange_send_message", { p_intro: intro, p_body: "Send a quote, please." }));
await engine();
eq("no job failed", await failedJobs(), []);
check("the supplier hears it was accepted, and who it is", mail.some((m) => m.to === seller.email && /buyer-co/i.test(m.text)), mail.map((m) => [m.to, m.subject]));
const opp = await backend.sql<{ id: string; origin: string }>(`select id, origin from opportunities where org_id = $1`, [seller.orgId]);
eq("it becomes an Exchange opportunity in the supplier's workspace", opp.map((o) => o.origin), ["exchange"]);
await must("share", buyer.db.rpc("exchange_share_contact", { p_intro: intro }));
const detail = JSON.stringify(await must("detail", seller.db.rpc("exchange_intro_detail", { p_intro: intro })));
check("the buyer's email appears once shared", detail.includes(buyer.email), detail);
await must("outcome", buyer.db.rpc("exchange_report_outcome", { p_intro: intro, p_outcome: "won", p_reason: null }));
await must("outcome", seller.db.rpc("exchange_report_outcome", { p_intro: intro, p_outcome: "lost", p_reason: "price" }));
eq("both sides' outcomes are kept when they disagree", (await backend.sql(`select side, outcome from exchange_outcomes where intro_id = $1 order by side`, [intro])), [{ side: "buyer", outcome: "won" }, { side: "provider", outcome: "lost" }]);
await engine();
eq("no job failed afterwards", await failedJobs(), []);
eq("the firewall holds: nothing was enriched, sequenced or drafted from it", (await backend.sql<{ n: number }>(`select (select count(*) from enrollments e where e.org_id = $1)::int + (select count(*) from messages m where m.org_id = $1 and m.direction = 'outbound')::int + (select count(*) from enrichment_records r where r.org_id = $1)::int as n`, [seller.orgId]))[0]!.n, 0);

console.log("\nPreferences, suspension, expiry and removal");
await must("prefs", seller.db.from("notification_preferences").upsert({ org_id: seller.orgId, user_id: seller.id, exchange_alerts: "off", exchange_emails: false }, { onConflict: "org_id,user_id" }));
const sentBefore = mail.filter((m) => m.to === seller.email).length;
await file(buyer, "another hundred H100 cards", { quantity: 100, country: "DE", timeline: "this_month", budget_max: 100000, currency: "EUR" });
await engine();
eq("alerts off means no alert", mail.filter((m) => m.to === seller.email).length, sentBefore);
const report = await must("report", seller.db.rpc("exchange_report", { p_subject_type: "intro", p_subject_id: intro, p_reason: "spam", p_detail: null }));
check("a party can report an introduction", report !== undefined);
const reportId = (await backend.sql<{ id: string }>(`select id from exchange_reports limit 1`))[0]!.id;
await backend.sql(`select exchange_resolve_report($1, 'suspend', 'synthetic')`, [reportId]);
eq("a suspended workspace's requests leave every card", ((await must("cards", seller.db.rpc("exchange_matched_cards", { p_org: seller.orgId }))) as unknown[]).length, 0);
await backend.sql(`select exchange_lift_suspension($1)`, [buyer.orgId]);
check("and return when it is lifted", ((await must("cards", seller.db.rpc("exchange_matched_cards", { p_org: seller.orgId }))) as unknown[]).length > 0);
await backend.sql(`update exchange_needs set decide_by = current_date - 30, created_at = now() - interval '90 days', last_confirmed_at = now() - interval '80 days' where id = $1`, [vague]);
await engine();
eq("a request past its date, unconfirmed, lapses", (await backend.sql<{ status: string }>(`select status from exchange_needs where id = $1`, [vague]))[0]!.status, "expired");
await must("remove", buyer.db.from("exchange_needs").update({ deleted_at: new Date().toISOString() }).eq("id", full));
await backend.sql(`update exchange_needs set deleted_at = now() - interval '31 days' where id = $1`, [full]);
await engine();
eq("a removed request is erased after 30 days", await backend.sql(`select 1 from exchange_needs where id = $1`, [full]), []);
eq("no job failed", await failedJobs(), []);

console.log("\nA crowd (more ids than one URL holds)");
await backend.sql(`insert into auth.users (email) select 'crowd' || i || '@crowd.test' from generate_series(1, 700) i`);
await backend.sql(`insert into organizations (id, name, slug) select gen_random_uuid(), 'Crowd ' || i, 'crowd-' || i from generate_series(1, 700) i`);
await backend.sql(`insert into memberships (org_id, user_id, role) select o.id, u.id, 'owner' from organizations o join auth.users u on u.email = replace(o.slug, '-', '') || '@crowd.test' where o.slug like 'crowd-%'`);
await backend.sql(`insert into exchange_provider_profiles (org_id, name, claimed_at) select id, name, now() from organizations where slug like 'crowd-%'`);
await backend.sql(`insert into exchange_offerings (provider_id, category_id, title, status, serves_global) select id, $1, 'H100 cards from ' || name, 'active', true from exchange_provider_profiles where name like 'Crowd %'`, [cat]);
await file(buyer, "H100 cards again", { quantity: 50, country: "FR", timeline: "this_month", budget_max: 900000, currency: "EUR" });
await backend.sql(`insert into notification_preferences (org_id, user_id, exchange_alerts, digest_hour, timezone) select m.org_id, m.user_id, 'digest', 0, 'UTC' from memberships m join organizations o on o.id = m.org_id where o.slug like 'crowd-%'`);
await engine();
eq("no job failed", await failedJobs(), []);
await backend.sql(`insert into exchange_notifications (org_id, user_id, kind, title, href, channel, dedupe_key) select m.org_id, m.user_id, 'match_alert', 'A buyer is looking', '/x', 'digest', 'crowd:' || m.user_id from memberships m join organizations o on o.id = m.org_id where o.slug like 'crowd-%' on conflict do nothing`);
for (let i = 0; i < 20; i++) {
  const r = await HANDLERS.send_exchange_notifications!({ scope: OrgScope.global() as never, payload: {}, job: {} as never, now: new Date() });
  if (!r.ok) check("the sender keeps going", false, r);
}
/* Each crowd workspace also reaches its plan's offering limit, and since
   ML-38 its owner is emailed that notice too; those are counted apart. */
const isQuota = (m: { text: string }) => /"kind":"quota_(warning|reached)"/.test(m.text);
const crowdMail = mail.filter((m) => m.to.endsWith("@crowd.test") && !isQuota(m));
const crowdQuota = mail.filter((m) => m.to.endsWith("@crowd.test") && isQuota(m));
check("and a usage-limit email goes out once per notice", new Set(crowdQuota.map((m) => m.to + "|" + m.subject)).size === crowdQuota.length, `${crowdQuota.length} limit emails`);
check("700 people with something waiting each get one email", crowdMail.length === 700 && new Set(crowdMail.map((m) => m.to)).size === crowdMail.length, `${crowdMail.length} emails, ${new Set(crowdMail.map((m) => m.to)).size} people`);

console.log(String.fromCharCode(10) + "Cold outreach: the checks before a send fail closed");
const C = (await backend.sql<{ id: string }>(`insert into companies (org_id, canonical_domain, name) values ($1, 'prospect.test', 'Prospect') returning id`, [rival.orgId]))[0]!.id;
check("a prospect is an ordinary company", !!C);
const box = (await backend.sql<{ id: string }>(`insert into mailboxes (org_id, email, provider, status) values ($1, 'rae@rival-co.test', 'gmail', 'connected') returning id`, [rival.orgId]))[0]!.id;
await backend.sql(`insert into messages (org_id, mailbox_id, direction, from_email, to_email, subject, body_text, sent_at, provider_message_id) select $1, $2, 'outbound', 'rae@rival-co.test', 'p' || i || '@prospect.test', 's', 'b', now(), 'out-' || i from generate_series(1, 120) i`, [rival.orgId, box]);
await backend.sql(`with m as (insert into messages (org_id, mailbox_id, direction, from_email, to_email, subject, body_text, sent_at, provider_message_id) select $1, $2, 'inbound', 'p' || i || '@prospect.test', 'rae@rival-co.test', 's', 'b', now(), 'in-' || i from generate_series(1, 600) i returning id), k as (select id, row_number() over () as n from m) insert into message_events (org_id, message_id, kind) select $1, id, 'bounced' from k where n <= 60`, [rival.orgId, box]);
const scope = new OrgScope(rival.orgId);
eq("a busy mailbox that bounces half its mail is paused", await bounceHealth({ scope } as never, box), { paused: true, sends: 120, bounces: 60 });
eq("a reply is seen", await repliedSinceLastSend({ scope } as never, "p400@prospect.test"), true);
eq("silence is silence", await repliedSinceLastSend({ scope } as never, "quiet@prospect.test"), false);

console.log("\nScoring and learning against the real schema (pass 22, V-04 and V-05)");
{
  const org = rival.orgId;
  const icpId = (await backend.sql<{ id: string }>(`insert into icps (org_id, name, is_active, criteria) values ($1, 'Profile', true, '{"segments":["Software"]}') returning id`, [org]))[0]!.id;
  const verdict = (priority: string, score: number) => ({
    companyName: "Prospect", priority, priorityReason: `Read as ${priority}.`, score, scoreConfidence: "medium",
    explanation: "Fits.", summary: `Summary ${score}.`, recommendation: "Write to them.", evidence: [{ claim: "Sells software", kind: "inference", confidence: "medium", sourceUrl: null, excerpt: null }],
    brief: { identifiedProblem: score > 90 ? null : `Problem ${score}.`, currentApproach: "Spreadsheets.", potentialGap: " ", potentialUseCase: null },
    dimensions: SCORE_DIMENSIONS.map((label) => ({ label, value: 80, note: null })),
  });
  process.env.ANTHROPIC_API_KEY = "synthetic";
  const score = async (priority: string, n: number) => {
    modelAnswer = verdict(priority, n);
    /* "manual": a person pressing Rescore, which the new-evidence debounce (AI-106) does not hold back. */
    return HANDLERS.score_opportunity!({ scope: new OrgScope(org), payload: { companyId: C, icpId, reason: "manual" }, job: {} as never, now: new Date() } as never);
  };
  const row = async () => (await backend.sql<{ id: string; priority: string; priority_reason: string; why: string; via: string }>(`select id, priority, priority_reason, why_this_company as why, discovered_via as via from opportunities where org_id = $1 and company_id = $2`, [org, C]));
  const first = await score("warm", 60);
  check("a new opportunity is scored", first.ok && (await row())[0]?.priority === "warm", [first, await row()]);
  await backend.sql(`update opportunities set discovered_via = 'import' where org_id = $1 and company_id = $2`, [org, C]);
  check("a rescore moves a priority the model set", (await score("hot", 80)).ok && (await row())[0]?.priority === "hot", await row());
  await backend.sql(`update opportunities set priority = 'watch', priority_reason = 'Too small', priority_set_by = 'user' where org_id = $1 and company_id = $2`, [org, C]);
  const kept = await score("hot", 91);
  check("a rescore succeeds after a person set the priority", kept.ok, kept);
  const [after, ...extra] = await row();
  eq("their priority and reason stay, the new read is stored, the origin is kept, and nothing is duplicated", [after?.priority, after?.priority_reason, after?.why, after?.via, extra.length], ["watch", "Too small", "Summary 91.", "import", 0]);
  eq("and every score is in the history", (await backend.sql<{ n: number }>(`select count(*)::int as n from opportunity_scores where opportunity_id = $1`, [after!.id]))[0]!.n, 3);
  eq("the brief is stored; null and blank leave what was there", (await backend.sql(`select identified_problem, current_approach, potential_gap, potential_use_case from opportunities where id = $1`, [after!.id]))[0], { identified_problem: "Problem 80.", current_approach: "Spreadsheets.", potential_gap: null, potential_use_case: null });
  /* ML-51: only a verdict that qualifies moves an opportunity to Qualified. */
  const C2 = (await backend.sql<{ id: string }>(`insert into companies (org_id, canonical_domain, name) values ($1, 'poorfit.test', 'Poor fit') returning id`, [org]))[0]!.id;
  const status = async () => (await backend.sql<{ status: string }>(`select status from opportunities where org_id = $1 and company_id = $2`, [org, C2]))[0]?.status;
  const scoreC2 = async (priority: string, n: number) => {
    modelAnswer = verdict(priority, n);
    return HANDLERS.score_opportunity!({ scope: new OrgScope(org), payload: { companyId: C2, icpId, reason: "manual" }, job: {} as never, now: new Date() } as never);
  };
  await scoreC2("ignore", 12);
  eq("a company read as ignore stays discovered, out of the Qualified column", await status(), "discovered");
  await scoreC2("watch", 40);
  eq("so does one read as watch", await status(), "discovered");
  await scoreC2("warm", 65);
  eq("and one read as warm is qualified", await status(), "qualified");

  /* AI-106: new evidence within a day of the last qualification waits for the day to pass, as one run. */
  const C3 = (await backend.sql<{ id: string }>(`insert into companies (org_id, canonical_domain, name) values ($1, 'debounced.test', 'Debounced') returning id`, [org]))[0]!.id;
  const scoreC3 = async () => {
    modelAnswer = verdict("warm", 70);
    return HANDLERS.score_opportunity!({ scope: new OrgScope(org), payload: { companyId: C3, icpId }, job: {} as never, now: new Date() } as never);
  };
  const firstC3 = await scoreC3();
  const again = await scoreC3();
  const scoresC3 = async () => (await backend.sql<{ n: number }>(`select count(*)::int as n from opportunity_scores s join opportunities o on o.id = s.opportunity_id where o.company_id = $1`, [C3]))[0]!.n;
  check("AI-106: the first qualification from new evidence runs", firstC3.ok && (await scoresC3()) === 1, firstC3);
  check("a second within the day is deferred, not run", again.ok && "deferred_until" in (again.result ?? {}) && (await scoresC3()) === 1, again);
  const queuedC3 = await backend.sql<{ n: number }>(`select count(*)::int as n from job_executions where org_id = $1 and job_name = 'score_opportunity' and status = 'queued' and payload->>'companyId' = $2 and run_at > now() + interval '23 hours'`, [org, C3]);
  eq("and one run is queued for when the day is up", queuedC3[0]!.n, 1);
  await scoreC3();
  /* The idempotency index refusing the duplicate is how it joins: expected, and the queue reports it as success. */
  for (let i = backend.errors.length - 1; i >= 0; i--) {
    if (backend.errors[i]!.path.includes("job_executions") && backend.errors[i]!.message.includes("job_executions_idempotency_idx")) backend.errors.splice(i, 1);
  }
  eq("further evidence joins that run rather than queueing another", (await backend.sql<{ n: number }>(`select count(*)::int as n from job_executions where org_id = $1 and job_name = 'score_opportunity' and status = 'queued' and payload->>'companyId' = $2`, [org, C3]))[0]!.n, 1);

  /* AI-106: a rule change re-applies the rules to the stored verdict, with no model at all. */
  modelAnswer = null;
  delete process.env.ANTHROPIC_API_KEY;
  await backend.sql(`insert into scoring_rules (org_id, name, effect, weight, expression, origin, is_active) values ($1, 'Debounce test boost', 'adjust', 7, '{"field":"company.name","op":"equals","value":"Debounced"}', 'user', true)`, [org]);
  const ruleRun = await HANDLERS.score_opportunity!({ scope: new OrgScope(org), payload: { companyId: C3, icpId, reason: "rule_change" }, job: {} as never, now: new Date() } as never);
  const latestC3 = (await backend.sql<{ score: number; model_score: number; reason: string }>(`select s.score, s.model_score, s.computed_reason as reason from opportunity_scores s join opportunities o on o.id = s.opportunity_id where o.company_id = $1 order by s.computed_at desc limit 1`, [C3]))[0];
  check("a rule change rescoring runs with no model configured", ruleRun.ok && (ruleRun.result as { model_calls?: number }).model_calls === 0, ruleRun);
  eq("and the stored verdict gets the new rule", [latestC3?.score, latestC3?.model_score, latestC3?.reason], [77, 70, "rule_change"]);
  process.env.ANTHROPIC_API_KEY = "synthetic";
  modelAnswer = null;
  delete process.env.ANTHROPIC_API_KEY;

  const [src] = await backend.sql<{ id: string }>(`insert into sources (org_id, name, kind) values ($1, 'A feed', 'news') returning id`, [org]);
  await backend.sql(`insert into sources (org_id, name, kind) values ($1, 'A quiet feed', 'news')`, [org]);
  const [doc] = await backend.sql<{ id: string }>(`insert into source_documents (org_id, source_id, url, url_hash, content_hash) values ($1, $2, 'https://feed.test/a', 'h-sim', 'c-sim') returning id`, [org, src!.id]);
  await backend.sql(`insert into source_events (org_id, source_document_id, company_id, event_type, description) values ($1, $2, $3, 'funding', 'Raised')`, [org, doc!.id, C]);
  await backend.sql(`insert into outcomes (org_id, opportunity_id, kind, occurred_at) values ($1, $2, 'won', now())`, [org, after!.id]);
  const perf = await loadSourcePerformance({ scope: new OrgScope(org) });
  eq("a source is credited with what it found and won", perf.filter((p) => p.name === "A feed").map((p) => [p.companiesFound, p.opportunitiesCreated, p.outcomes, p.wins]), [[1, 1, 1, 1]]);
  eq("and a quiet one with nothing", perf.filter((p) => p.name === "A quiet feed").map((p) => [p.companiesFound, p.wins]), [[0, 0]]);
}

console.log("\nThe learning loop, end to end (0081)");
{
  /* One workspace, two learned rules, real scoring, real exposures, real
     outcomes, the real evaluator: a rule the data supports waits for a person,
     and a rule the data contradicts is switched off by itself. Then the next
     analysis is told both, and cannot propose the failed one again. */
  const ws = stranger;
  const org = ws.orgId;
  const icpId = (await backend.sql<{ id: string }>(`insert into icps (org_id, name, is_active, criteria) values ($1, 'Profile', true, '{"segments":["Software"]}') returning id`, [org]))[0]!.id;
  /* 120 opportunities: past the free plan's 50, which would skip the rest. */
  await backend.sql(`update organizations set plan_id = 'scale' where id = $1`, [org]);
  /* Arms are a hash of (experiment id, company id), so both are fixed here.
     With random ids the held-back share of each 40 drifted from run to run,
     and an unlucky split left p just above 0.01. These ids hold back 24
     fintech and 22 retail companies, which puts both verdicts near p = 0.001. */
  const fixedId = (group: number, n: number) => `00000081-0000-4000-8000-${String(group).padStart(4, "0")}${String(n).padStart(8, "0")}`;
  const companies: Record<string, string[]> = { fintech: [], retail: [], other: [] };
  for (const [g, [industry, n]] of ([["fintech", 40], ["retail", 40], ["other", 40]] as const).entries()) {
    for (let i = 0; i < n; i++) {
      const [c] = await backend.sql<{ id: string }>(`insert into companies (id, org_id, canonical_domain, name, industry) values ($1, $2, $3, $4, $5) returning id`, [fixedId(g + 1, i), org, `${industry}-${i}.test`, `${industry} ${i}`, industry]);
      companies[industry]!.push(c!.id);
    }
  }

  // A member approves two findings: each becomes an inactive learned rule with a pending experiment.
  const learnedRule = async (expId: string, name: string, industry: string, weight: number) => {
    const rule = await must("rule", ws.db.from("scoring_rules").insert({
      org_id: org, name, expression: { field: "company.industry", op: "equals", value: industry },
      effect: "adjust", weight, origin: "learned", is_active: false,
    }).select("id").single()) as { id: string };
    const exp = await must("experiment", ws.db.from("learning_experiments").insert({
      id: expId, org_id: org, subject_type: "scoring_rule", subject_id: rule.id,
      subject_snapshot: { name, effect: "adjust", weight, expression: { field: "company.industry", op: "equals", value: industry } },
      design: "segment", hypothesis: `${industry} converts ${weight > 0 ? "better" : "worse"}.`, metric: "positive",
      predicted_direction: weight > 0 ? "up" : "down", holdout_pct: 50, min_per_arm: 10, observation_days: 30, max_days: 120,
    }).select("id, status").single()) as { id: string; status: string };
    return { rule: rule.id, exp: exp.id, pending: exp.status };
  };
  const boost = await learnedRule("00000081-0000-4000-a000-000000000001", "Boost fintech", "fintech", 10);
  const penalty = await learnedRule("00000081-0000-4000-a000-000000000002", "Penalise retail", "retail", -10);
  eq("an approved change waits, untested, until its rule is switched on", [boost.pending, penalty.pending], ["pending", "pending"]);
  for (const r of [boost, penalty]) await must("activate", ws.db.from("scoring_rules").update({ is_active: true }).eq("id", r.rule).select("id"));
  const status = async (id: string) => (await backend.sql<{ status: string }>(`select status from learning_experiments where id = $1`, [id]))[0]!.status;
  eq("switching it on starts the experiment", [await status(boost.exp), await status(penalty.exp)], ["running", "running"]);

  // Score every company through the real handler.
  process.env.ANTHROPIC_API_KEY = "synthetic";
  modelAnswer = {
    companyName: "Prospect", priority: "warm", priorityReason: "Read as warm.", score: 50, scoreConfidence: "medium",
    explanation: "Fits.", summary: "Summary.", recommendation: "Write to them.",
    evidence: [{ claim: "Sells software", kind: "inference", confidence: "medium", sourceUrl: null, excerpt: null }],
    brief: { identifiedProblem: null, currentApproach: null, potentialGap: null, potentialUseCase: null },
    dimensions: SCORE_DIMENSIONS.map((label) => ({ label, value: 80, note: null })),
  };
  let scored = 0;
  for (const id of Object.values(companies).flat()) {
    const r = await HANDLERS.score_opportunity!({ scope: new OrgScope(org), payload: { companyId: id, icpId }, job: {} as never, now: new Date() } as never);
    if (r.ok) scored++;
  }
  modelAnswer = null;
  delete process.env.ANTHROPIC_API_KEY;
  eq("every company is scored", scored, 120);

  const arms = async (exp: string) => Object.fromEntries((await backend.sql<{ arm: string; n: number }>(`select arm, count(*)::int as n from experiment_exposures where experiment_id = $1 group by arm`, [exp])).map((r) => [r.arm, r.n]));
  const boostArms = await arms(boost.exp);
  check("matching companies are split between the change and the holdout", boostArms.treatment! > 8 && boostArms.control! > 8 && boostArms.treatment! + boostArms.control! === 40, boostArms);
  eq("and everyone else is the baseline", boostArms.baseline, 80);
  const scores = await backend.sql<{ arm: string; score: number }>(
    `select x.arm, s.score from experiment_exposures x join opportunity_scores s on s.opportunity_id = x.opportunity_id
      where x.experiment_id = $1 and x.arm in ('treatment','control')`, [boost.exp]);
  check("a treated company carries the rule and a held-back one does not", scores.every((s) => s.score === (s.arm === "treatment" ? 60 : 50)), scores.slice(0, 4));
  const trace = (await backend.sql<{ t: { heldOut?: boolean; experimentId?: string }[] }>(
    `select s.rule_trace as t from experiment_exposures x join opportunity_scores s on s.opportunity_id = x.opportunity_id
      where x.experiment_id = $1 and x.arm = 'control' limit 1`, [boost.exp]))[0]!.t;
  check("and its score says so: held out, under this experiment", trace.some((e) => e.heldOut && e.experimentId === boost.exp), trace);

  // Time passes. Fintech (held back) converts at 60%, retail (held back) at 60%, everyone else at 10%.
  await backend.sql(`update learning_experiments set started_at = now() - interval '60 days' where id in ($1, $2)`, [boost.exp, penalty.exp]);
  await backend.sql(`update experiment_exposures set first_exposed_at = now() - interval '40 days' where experiment_id in ($1, $2)`, [boost.exp, penalty.exp]);
  const convert = async (exp: string, arm: string, share: number) => {
    const opps = await backend.sql<{ id: string }>(`select opportunity_id as id from experiment_exposures where experiment_id = $1 and arm = $2 order by opportunity_id`, [exp, arm]);
    for (const o of opps.slice(0, Math.round(opps.length * share))) {
      await backend.sql(`insert into outcomes (org_id, opportunity_id, kind, occurred_at) values ($1, $2, 'positive', now() - interval '30 days')`, [org, o.id]);
    }
  };
  await convert(boost.exp, "control", 0.6);
  await convert(penalty.exp, "control", 0.6);
  const others = (await backend.sql<{ id: string }>(`select o.id from opportunities o join companies c on c.id = o.company_id where o.org_id = $1 and c.industry = 'other' order by o.id`, [org]));
  for (const o of others.slice(0, 4)) await backend.sql(`insert into outcomes (org_id, opportunity_id, kind, occurred_at) values ($1, $2, 'positive', now() - interval '30 days')`, [org, o.id]);

  const evaluated = await HANDLERS.evaluate_experiments!({ scope: OrgScope.global() as never, payload: {}, job: {} as never, now: new Date() } as never);
  check("the evaluator runs", evaluated.ok, evaluated);
  eq("the change the data supports waits for a person", await status(boost.exp), "supported");
  eq("the change the data contradicts is reverted by itself", await status(penalty.exp), "reverted");
  eq("and its rule is off", (await backend.sql<{ a: boolean }>(`select is_active as a from scoring_rules where id = $1`, [penalty.rule]))[0]!.a, false);
  const supportedResult = (await backend.sql<{ r: { reason: string; p: number } }>(`select result as r from learning_experiments where id = $1`, [boost.exp]))[0]!.r;
  check("the verdict states its rates and its p-value", /supports it: \d+\.\d% \(\d+ of \d+\) against \d+\.\d% \(\d+ of \d+\), p = 0\.0/.test(supportedResult.reason) && supportedResult.p < 0.01, supportedResult);
  const told = await backend.sql<{ title: string }>(`select title from notifications where org_id = $1 and kind = 'experiment_verdict' order by title`, [org]);
  eq("the owner is told about both", told.map((t) => t.title), [
    "Boost fintech: the data supports it. Keep it?",
    "Penalise retail was reverted automatically: it made results worse.",
  ]);

  // A person keeps the supported one: the holdout ends.
  await must("keep", ws.db.from("learning_experiments").update({ status: "kept", decided_at: new Date().toISOString(), decided_by: ws.id }).eq("id", boost.exp).select("id"));
  process.env.ANTHROPIC_API_KEY = "synthetic";
  modelAnswer = {
    companyName: "Prospect", priority: "warm", priorityReason: "Read as warm.", score: 50, scoreConfidence: "medium",
    explanation: "Fits.", summary: "Summary.", recommendation: "Write to them.", evidence: [],
    brief: { identifiedProblem: null, currentApproach: null, potentialGap: null, potentialUseCase: null },
    dimensions: SCORE_DIMENSIONS.map((label) => ({ label, value: 80, note: null })),
  };
  const heldBack = (await backend.sql<{ c: string }>(`select o.company_id as c from experiment_exposures x join opportunities o on o.id = x.opportunity_id where x.experiment_id = $1 and x.arm = 'control' limit 1`, [boost.exp]))[0]!.c;
  /* Keeping an experiment is a rule change: re-applied to the stored verdict (AI-106). */
  await HANDLERS.score_opportunity!({ scope: new OrgScope(org), payload: { companyId: heldBack, icpId, reason: "rule_change" }, job: {} as never, now: new Date() } as never);
  modelAnswer = null;
  delete process.env.ANTHROPIC_API_KEY;
  eq("once kept, a company that was held back gets the rule", (await backend.sql<{ s: number }>(`select s.score as s from opportunity_scores s join opportunities o on o.id = s.opportunity_id where o.company_id = $1 order by s.computed_at desc limit 1`, [heldBack]))[0]!.s, 60);

  // The next analysis reads the ledger.
  const { loadLedger } = await import("../src/handlers/analyze-performance.ts");
  const ledger = await loadLedger({ scope: new OrgScope(org) });
  check("the ledger tells the next analysis what was validated and what failed",
    ledger.lines.some((l) => /^VALIDATED: "Boost fintech"/.test(l)) && ledger.lines.some((l) => /^FAILED and reverted: "Penalise retail".*contradicts it: \d+\.\d%/.test(l)), ledger.lines);
  check("and blocks the failed rule by name and by condition", ledger.blocked.ruleNames.includes("Penalise retail") && ledger.blocked.expressions.length === 1, ledger.blocked);
}

console.log("\nThe learning loop, finished: guardrails, hand-written rules, habits, drift (0082)");
{
  /* The same workspace as above. A rule a person wrote is put under test and
     raises bounces, so the guardrail reverts it whatever its reply rate says.
     Two habits are learned from one person's edits and tested pooled: one
     helps and is kept without asking anybody, one hurts and is paused and
     never learned again. Then scores are made to stop predicting replies, and
     the weekly check notices and tells the owner and the next analysis. */
  const ws = stranger;
  const org = ws.orgId;
  const icpId = (await backend.sql<{ id: string }>(`select id from icps where org_id = $1 and is_active limit 1`, [org]))[0]!.id;
  await backend.sql(`update organizations set settings = coalesce(settings, '{}'::jsonb) || '{"learning":{"holdoutPct":50,"minPerArm":10}}'::jsonb where id = $1`, [org]);
  const status = async (id: string) => (await backend.sql<{ status: string }>(`select status from learning_experiments where id = $1`, [id]))[0]!.status;

  // 1 · A person tests a rule they wrote, the way Settings → Scoring does: through their own session, with no finding.
  const rule = await must("rule", ws.db.from("scoring_rules").insert({
    org_id: org, name: "Boost other", expression: { field: "company.industry", op: "equals", value: "other" },
    effect: "adjust", weight: 10, origin: "user", is_active: true,
  }).select("id").single()) as { id: string };
  const test = await must("test", ws.db.from("learning_experiments").insert({
    org_id: org, finding_id: null, subject_type: "scoring_rule", subject_id: rule.id,
    subject_snapshot: { name: "Boost other", effect: "adjust", weight: 10 },
    design: "segment", hypothesis: "Other converts better.", metric: "positive", predicted_direction: "up",
    holdout_pct: 50, min_per_arm: 10, observation_days: 30, max_days: 120, status: "running", started_at: new Date().toISOString(),
  }).select("id").single()) as { id: string };

  process.env.ANTHROPIC_API_KEY = "synthetic";
  modelAnswer = {
    companyName: "Prospect", priority: "warm", priorityReason: "Read as warm.", score: 50, scoreConfidence: "medium",
    explanation: "Fits.", summary: "Summary.", recommendation: "Write to them.", evidence: [],
    brief: { identifiedProblem: null, currentApproach: null, potentialGap: null, potentialUseCase: null },
    dimensions: SCORE_DIMENSIONS.map((label) => ({ label, value: 80, note: null })),
  };
  const otherCompanies = await backend.sql<{ id: string }>(`select id from companies where org_id = $1 and industry = 'other' order by id`, [org]);
  for (const c of otherCompanies) {
    await HANDLERS.score_opportunity!({ scope: new OrgScope(org), payload: { companyId: c.id, icpId, reason: "rule_change" }, job: {} as never, now: new Date() } as never);
  }
  modelAnswer = null;
  delete process.env.ANTHROPIC_API_KEY;
  const testArms = Object.fromEntries((await backend.sql<{ arm: string; n: number }>(`select arm, count(*)::int as n from experiment_exposures where experiment_id = $1 group by arm`, [test.id])).map((r) => [r.arm, r.n]));
  check("a hand-written rule under test is held back from part of its segment like a learned one", testArms.treatment! >= 10 && testArms.control! >= 10, testArms);

  // Every exposed company is written to; half of the treated ones bounce, none of the held-back ones do.
  await backend.sql(`update learning_experiments set started_at = now() - interval '60 days' where id = $1`, [test.id]);
  await backend.sql(`update experiment_exposures set first_exposed_at = now() - interval '40 days' where experiment_id = $1`, [test.id]);
  const exposed = await backend.sql<{ id: string; arm: string }>(`select opportunity_id as id, arm from experiment_exposures where experiment_id = $1 order by opportunity_id`, [test.id]);
  let treated = 0;
  for (const x of exposed) {
    const [m] = await backend.sql<{ id: string }>(
      `insert into messages (org_id, opportunity_id, direction, sent_at, provider_message_id) values ($1, $2, 'outbound', now() - interval '38 days', gen_random_uuid()::text) returning id`,
      [org, x.id],
    );
    if (x.arm === "treatment" && treated++ % 2 === 0) {
      await backend.sql(`insert into message_events (org_id, message_id, kind, occurred_at) values ($1, $2, 'bounced', now() - interval '37 days')`, [org, m!.id]);
    }
  }

  // 2 · One person's edits: drafts cut in half and signed off by hand, three times over.
  const signal = (wordsBefore: number, wordsAfter: number) =>
    backend.sql(
      `insert into preference_signals (org_id, user_id, kind, subject_type, subject_id, features)
       values ($1, $2, 'draft_edited', 'message', gen_random_uuid(), $3::jsonb)`,
      [org, ws.id, JSON.stringify({ wordsBefore, wordsAfter, signoffBefore: "Best regards", signoffAfter: "Cheers, Sid" })],
    );
  for (let i = 0; i < 4; i++) await signal(120, 50);
  const learned = await HANDLERS.learn_preferences!({ scope: new OrgScope(org), payload: { userId: ws.id }, job: {} as never, now: new Date() } as never);
  check("the person's edits become habits", learned.ok && Number((learned as unknown as { result: { created: number } }).result.created) >= 2, learned);
  const habits = await backend.sql<{ id: string; key: string; subject_key: string; status: string }>(
    `select e.id, e.subject_key as key, e.subject_key, e.status from learning_experiments e where e.org_id = $1 and e.subject_type = 'habit' order by e.subject_key`, [org]);
  eq("each new habit starts a pooled test", habits.map((h) => [h.key, h.status]), [["email.length", "running"], ["email.signoff", "running"]]);
  const lengthExp = habits.find((h) => h.key === "email.length")!.id;
  const signoffExp = habits.find((h) => h.key === "email.signoff")!.id;

  // Drafting reads the person's habits; the engine decides, per opportunity, which are held back.
  const { memoryHoldout } = await import("../src/experiments.ts");
  const mine = await backend.sql<{ id: string; key: string }>(`select id, key from memories where org_id = $1 and scope = 'user' and scope_id = $2 and origin = 'learned'`, [org, ws.id]);
  const items = mine.map((m) => ({ id: m.id, key: m.key, origin: "learned", scope: "user" }));
  const opps = await backend.sql<{ id: string }>(`select id from opportunities where org_id = $1 order by id`, [org]);
  let withheld = 0;
  for (const o of opps) withheld += (await memoryHoldout(new OrgScope(org), o.id, items, ws.id)).size;
  check("some drafts are written without a habit under test", withheld > 20, withheld);

  /* A colleague learned the same length habit from their own edits, and
     drafts 40 opportunities of their own with it. It is one pooled test. */
  const colleague = await backend.addUser(`cleo@${ws.org}.test`);
  await backend.sql(`insert into memberships (org_id, user_id, role) values ($1, $2, 'member')`, [org, colleague.id]);
  const [theirCopy] = await backend.sql<{ id: string }>(
    `insert into memories (org_id, scope, scope_id, key, content, source, origin, status, category)
     values ($1, 'user', $2, 'email.length', 'Keep emails to about 50 words or fewer.', 'derived', 'learned', 'active', 'writing_style') returning id`,
    [org, colleague.id],
  );
  /* Fifteen drafts in each arm, exactly. Arms come from a hash of random
     ids, so forty drafts used to split anywhere from about 13/27 to 27/13,
     and the colleague's own test then fell under the minimum per arm or
     short of significance on some runs (3 in 12 on 6 Dec). An opportunity
     whose arm is already full is made but never drafted. */
  const { armFor } = await import("../../db/src/experiments.ts");
  const theirOpps: { id: string }[] = [];
  const perArm = { treatment: 0, control: 0 };
  for (let i = 0; perArm.treatment < 15 || perArm.control < 15; i++) {
    const [c] = await backend.sql<{ id: string }>(`insert into companies (org_id, canonical_domain, name) values ($1, $2, $3) returning id`, [org, `cleo-${i}.test`, `Cleo ${i}`]);
    const [o] = await backend.sql<{ id: string }>(`insert into opportunities (org_id, company_id, priority_reason, owner_id) values ($1, $2, 'Theirs.', $3) returning id`, [org, c!.id, colleague.id]);
    const arm = armFor(lengthExp, o!.id, 50);
    if (perArm[arm] >= 15) continue;
    perArm[arm]++;
    theirOpps.push(o!);
    await memoryHoldout(new OrgScope(org), o!.id, [{ id: theirCopy!.id, key: "email.length", origin: "learned", scope: "user" }], colleague.id);
  }

  // Replies: drafts with the length habit and without the sign-off habit reply; nothing else does.
  await backend.sql(`update learning_experiments set started_at = now() - interval '110 days' where id in ($1, $2)`, [lengthExp, signoffExp]);
  await backend.sql(`update experiment_exposures set first_exposed_at = now() - interval '100 days' where experiment_id in ($1, $2)`, [lengthExp, signoffExp]);
  const armOf = async (exp: string) => new Map((await backend.sql<{ id: string; arm: string }>(`select opportunity_id as id, arm from experiment_exposures where experiment_id = $1`, [exp])).map((r) => [r.id, r.arm]));
  const [lengthArms, signoffArms] = [await armOf(lengthExp), await armOf(signoffExp)];
  for (const o of opps) {
    if (lengthArms.get(o.id) === "treatment" && signoffArms.get(o.id) === "control") {
      await backend.sql(`insert into outcomes (org_id, opportunity_id, kind, occurred_at) values ($1, $2, 'reply', now() - interval '90 days')`, [org, o.id]);
    }
  }
  /* For the colleague it is the other way round: seven of their fifteen
     drafts without the habit reply, none with it. A clear harm for them
     alone (p ≈ 0.003), and few enough that they cannot turn the pool. */
  let theirHeld = 0;
  for (const o of theirOpps) {
    if (lengthArms.get(o.id) === "control" && theirHeld++ < 7) {
      await backend.sql(`insert into outcomes (org_id, opportunity_id, kind, occurred_at) values ($1, $2, 'reply', now() - interval '90 days')`, [org, o.id]);
    }
  }

  const evaluated = await HANDLERS.evaluate_experiments!({ scope: OrgScope.global() as never, payload: {}, job: {} as never, now: new Date() } as never);
  check("the evaluator runs", evaluated.ok, evaluated);

  eq("the rule that raises bounces is reverted by the guardrail", await status(test.id), "reverted");
  eq("and switched off", (await backend.sql<{ a: boolean }>(`select is_active as a from scoring_rules where id = $1`, [rule.id]))[0]!.a, false);
  const guard = (await backend.sql<{ r: { guardrail: { breached: boolean; arms: unknown[] } }; n: string }>(`select result as r, decision_note as n from learning_experiments where id = $1`, [test.id]))[0]!;
  check("the ledger says which guardrail, with the counts", guard.r.guardrail.breached && /raises bounces, unsubscribes or spam complaints/.test(guard.n) && guard.r.guardrail.arms.length === 2, guard);

  eq("the habit that helps is kept without asking anyone", await status(lengthExp), "kept");
  eq("the habit that hurts is reverted", await status(signoffExp), "reverted");
  const habitState = Object.fromEntries((await backend.sql<{ key: string; status: string }>(`select key, status from memories where org_id = $1 and scope_id = $2 and origin = 'learned'`, [org, ws.id])).map((r) => [r.key, r.status]));
  eq("so it is paused for the person, and the helpful one stays on", [habitState["email.length"], habitState["email.signoff"]], ["active", "paused"]);
  eq("but the colleague it did not help has their own copy paused",
    (await backend.sql<{ s: string }>(`select status as s from memories where id = $1`, [theirCopy!.id]))[0]!.s, "paused");
  const exceptions = (await backend.sql<{ x: { userId: string }[] }>(`select result->'exceptions' as x from learning_experiments where id = $1`, [lengthExp]))[0]!.x;
  eq("the ledger names that one exception", exceptions.map((x) => x.userId), [colleague.id]);
  eq("and tells them, at their Memory screen",
    (await backend.sql<{ title: string; href: string }>(`select title, href from notifications where user_id = $1 and subject_id = $2`, [colleague.id, lengthExp])).map((n) => [n.title, n.href]),
    [["\"Keep emails to about 50 words or fewer.\" helps most people but not you, so it is paused for you.", `/${ws.org}/memory`]]);

  const told = await backend.sql<{ title: string; href: string }>(
    `select title, href from notifications where org_id = $1 and kind = 'experiment_verdict' and subject_id in ($2, $3, $4) and user_id = $5 order by title`, [org, test.id, lengthExp, signoffExp, ws.id]);
  eq("the owner hears about the rule; the person hears about their own habit; nobody hears about the kept one", told.map((t) => [t.title.replace(/^.*?(reverted automatically: [^.]*)\..*$/, "$1"), t.href]), [
    ["reverted automatically: it raised bounces, unsubscribes or spam complaints", `/${ws.org}/learn#experiments`],
    ["reverted automatically: it made results worse", `/${ws.org}/memory`],
  ]);

  // The same edits again: the failed habit is not learned back.
  for (let i = 0; i < 4; i++) await signal(110, 45);
  const again = await HANDLERS.learn_preferences!({ scope: new OrgScope(org), payload: { userId: ws.id }, job: {} as never, now: new Date() } as never);
  check("a habit that failed its test is blocked from being learned again", again.ok && Number((again as unknown as { result: { blocked: number } }).result.blocked) >= 1, again);
  eq("it stays paused, and no second test starts",
    [(await backend.sql<{ s: string }>(`select status as s from memories where org_id = $1 and scope_id = $2 and key = 'email.signoff'`, [org, ws.id]))[0]!.s,
     (await backend.sql<{ n: number }>(`select count(*)::int as n from learning_experiments where org_id = $1 and subject_key = 'email.signoff'`, [org]))[0]!.n],
    ["paused", 1]);

  // 3 · Scores stop predicting replies: the companies that replied are the ones scored lowest.
  await backend.sql(
    `update opportunity_scores s set computed_at = now() - interval '50 days',
       score = case when exists (select 1 from outcomes o where o.opportunity_id = s.opportunity_id and o.kind = 'positive') then 20 else 80 end
     where s.org_id = $1`, [org]);
  /* The daily sweep already checked this workspace before the scores were
     changed; a week passes. */
  await backend.sql(`delete from score_health where org_id = $1`, [org]);
  /* Two old "not enough data yet" checks from before there was anything to read. */
  await backend.sql(`insert into score_health (org_id, status, checked_at) values ($1, 'insufficient', now() - interval '30 days'), ($1, 'insufficient', now() - interval '23 days')`, [org]);
  /* At most 200 workspaces a day, so the job runs on following days until this one's turn. */
  let drift: { ok: boolean } = { ok: false };
  let days = 0;
  for (; days < 10; days++) {
    drift = await HANDLERS.check_score_drift!({ scope: OrgScope.global() as never, payload: {}, job: {} as never, now: new Date() } as never);
    if (!drift.ok || (await backend.sql(`select 1 from score_health where org_id = $1 and checked_at > now() - interval '1 day'`, [org])).length) break;
  }
  check("the drift check runs, and reaches every workspace within days", drift.ok && days < 10, { drift, days });
  const health = (await backend.sql<{ status: string; auc_recent: number }>(`select status, auc_recent::float as auc_recent from score_health where org_id = $1 order by checked_at desc limit 1`, [org]))[0];
  eq("old \"not enough data\" checks are pruned once a real one exists",
    (await backend.sql<{ n: number }>(`select count(*)::int as n from score_health where org_id = $1 and status = 'insufficient'`, [org]))[0]!.n, 0);
  check("and finds scores upside down", health?.status === "inverted" && health.auc_recent < 0.1, health);
  eq("the owner is told, at the score check",
    (await backend.sql<{ href: string }>(`select href from notifications where org_id = $1 and kind = 'score_drift'`, [org])).map((n) => n.href), [`/${ws.org}/learn#score-health`]);
  const { loadLedger } = await import("../src/handlers/analyze-performance.ts");
  const ledger = await loadLedger({ scope: new OrgScope(org) });
  check("the next analysis is told, first", /^SCORE DRIFT: Higher scores now convert less/.test(ledger.lines[0] ?? ""), ledger.lines[0]);
  check("and is not told about personal habits", !ledger.lines.some((l) => /email\.|Cheers/.test(l)), ledger.lines);
  const rerun = await HANDLERS.check_score_drift!({ scope: OrgScope.global() as never, payload: {}, job: {} as never, now: new Date() } as never);
  eq("a second check the same week does nothing", (await backend.sql<{ n: number }>(`select count(*)::int as n from score_health where org_id = $1`, [org]))[0]!.n, 1);
  check("and says it skipped", rerun.ok, rerun);
}

console.log("\nA company's own announcements, against the real schema");
{
  const { setPostReaderForTests } = await import("../src/handlers/read-company-posts.ts");
  const org = rival.orgId;
  const announcer = (await backend.sql<{ id: string }>(`insert into companies (org_id, canonical_domain, name) values ($1, 'announcer.test', 'Announcer') returning id`, [org]))[0]!.id;
  const at = new Date(Date.now() - 5 * 86_400_000).toISOString();
  const post = { url: "https://announcer.test/blog/new-custody", title: "Changing our custody provider", publishedAt: at, text: "Announcer is replacing its custody provider after a security review. Announcer raised $42M in May." };
  const known: string[][] = [];
  setPostReaderForTests(async (_domain, o) => {
    known.push([...(o.known ?? [])]);
    return { posts: o.known?.has("announcer.test/blog/new-custody") ? [] : [post], opened: 1, undated: 0 };
  });
  const read = () => HANDLERS.read_company_posts!({ scope: new OrgScope(org), payload: { companyId: announcer }, job: { attempts: 1, max_attempts: 3 } as never, now: new Date() } as never);
  process.env.ANTHROPIC_API_KEY = "synthetic";
  modelAnswer = {
    events: [
      { eventType: "partnership", description: "Announcer is replacing its custody provider after a security review.", companyName: "Announcer", companyDomain: null, eventDate: null, kind: "fact", confidence: "high", excerpt: "Announcer is replacing its custody provider after a security review." },
      { eventType: "funding", description: "Announcer raised $42M.", companyName: "Announcer", companyDomain: null, eventDate: "2026-05-01", kind: "fact", confidence: "high", excerpt: "Announcer raised $42M in May." },
    ],
  };
  const first = await read();
  modelAnswer = null;
  delete process.env.ANTHROPIC_API_KEY;
  check("both events are filed", first.ok && (first.result as { events?: number }).events === 2, first);
  const filed = await backend.sql<{ d: string; url: string; kind: string; reliability: string }>(`select to_char(event_date at time zone 'utc', 'YYYY-MM-DD') as d, source_url as url, kind, reliability from evidence where org_id = $1 and subject_id = $2 order by event_date desc`, [org, announcer]);
  eq("each with its own date: the announcement's, and the older event's", filed.map((f) => f.d), [at.slice(0, 10), "2026-05-01"]);
  eq("as first-party facts citing the post", filed.map((f) => [f.kind, f.reliability, f.url]), [["fact", "first_party", post.url], ["fact", "first_party", post.url]]);
  eq("each is a dated trigger tied to its evidence", (await backend.sql<{ n: number }>(`select count(*)::int as n from company_triggers t join evidence e on e.id = t.evidence_id where t.org_id = $1 and t.company_id = $2`, [org, announcer]))[0]!.n, 2);
  eq("and an event the rules can read", (await backend.sql<{ t: string }>(`select event_type as t from source_events where org_id = $1 and company_id = $2 order by 1`, [org, announcer])).map((r) => r.t), ["funding", "partnership"]);
  const second = await read();
  eq("the next look knows the post and files nothing twice", [second.ok, known[1], (await backend.sql(`select 1 from evidence where subject_id = $1`, [announcer])).length], [true, ["announcer.test/blog/new-custody"], 2]);
  setPostReaderForTests(null);
}

console.log("\nDeleted workspaces");
{
  await backend.sql(`insert into organizations (name, slug, deleted_at) values ('Gone', 'gone-sim', now() - interval '90 days')`);
  const run = async () => ((await HANDLERS.enforce_retention!({ scope: OrgScope.global() as never, payload: {}, job: {} as never, now: new Date() } as never)) as unknown as { result: { workspaces_purged: unknown } }).result.workspaces_purged;
  eq("nothing is purged unless the deployment says so", [await run(), (await backend.sql(`select 1 from organizations where slug = 'gone-sim'`)).length], [null, 1]);
  process.env.WORKSPACE_PURGE_DAYS = "7";
  eq("nor for a period under 30 days", [await run(), (await backend.sql(`select 1 from organizations where slug = 'gone-sim'`)).length], [null, 1]);
  process.env.WORKSPACE_PURGE_DAYS = "60";
  eq("past the period, it is", [await run(), (await backend.sql(`select 1 from organizations where slug = 'gone-sim'`)).length], [1, 0]);
  delete process.env.WORKSPACE_PURGE_DAYS;
}

console.log("\nNothing unexpected happened on the way");
eq("no request left the machine", escaped, []);
check("the database refused nothing it was not expected to", backend.errors.length === 0, backend.errors.slice(0, 10).map((e) => `${e.method} ${e.path.slice(0, 160)} → ${e.status} ${e.message.slice(0, 200)}`).join("\n      "));
console.log(failures ? `\nFAIL — ${failures} of ${checks}` : `\nPASS — ${checks}/${checks}`);
await backend.stop();
process.exit(failures ? 1 : 0);
