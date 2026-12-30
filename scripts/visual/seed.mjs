/**
 * An invented workspace with four months of history, for looking at screens.
 * Every company and person is fictional and every domain ends in `.example`.
 * Deterministic for a given day: the same run draws the same workspace, so a
 * "before" and an "after" picture differ only by the design.
 *
 * The rows exercise what the screens must tell apart, not only what looks
 * full: deals with no value, scores with an unmeasured dimension, groups too
 * small to compare, a quiet fortnight, and a second workspace with nothing.
 */
import process from "node:process";

process.env.LIVE_PORT_SHIFT ??= "400";
const { DOOR } = await import("../../e2e-live/ports.mjs");

const door = async (body) => {
  const r = await fetch(DOOR, { method: "POST", body: JSON.stringify(body) });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
};
export const sql = (text, args = []) => door({ op: "sql", text, args });
export const person = (email) => door({ op: "user", email });

/* mulberry32: small, seeded, good enough for scattering dates. */
let state = 20261231;
const rnd = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (list) => list[Math.floor(rnd() * list.length)];
const between = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const HOUR = 3600_000;
const NOW = Date.now();
const ago = (days, hour = 9 + rnd() * 9) => {
  const d = new Date(NOW - days * 24 * HOUR);
  d.setUTCHours(Math.floor(hour), Math.floor(rnd() * 60), 0, 0);
  return new Date(Math.min(d.getTime(), NOW - 5 * 60_000)).toISOString();
};

/** One insert of many rows. */
async function insert(table, rows, returning = "id") {
  const out = [];
  for (let i = 0; i < rows.length; i += 100) {
    const part = rows.slice(i, i + 100);
    const cols = Object.keys(part[0]);
    const args = [];
    const values = part.map((r) => `(${cols.map((c) => {
      args.push(r[c] === undefined ? null : r[c]);
      return `$${args.length}`;
    }).join(",")})`);
    try {
      out.push(...(await sql(`insert into ${table} (${cols.join(",")}) values ${values.join(",")} returning ${returning}`, args)));
    } catch (e) {
      throw new Error(`${table}: ${e.message}`);
    }
  }
  return out;
}

const FIRST = ["Northwind", "Vertex", "Halcyon", "Pioneer", "Summit", "Brightwater", "Cinder", "Larkfield", "Meridel", "Oakline", "Paperjet", "Quillon", "Redshore", "Stonebridge", "Tidewell", "Umbra", "Vantage", "Westmark", "Yarrow", "Zephyr", "Alder", "Beacon", "Copperleaf", "Driftwood", "Emberly", "Fernhill", "Glasswing", "Harborview", "Inkwell", "Juniper", "Kestrel", "Lumen"];
const SECOND = ["Systems", "Labs", "Cloud", "Health", "Analytics", "Freight", "Robotics", "Payments", "Security", "Energy"];
const INDUSTRY = { Systems: "Infrastructure software", Labs: "Developer tools", Cloud: "Cloud infrastructure", Health: "Healthcare software", Analytics: "Analytics", Freight: "Freight and logistics", Robotics: "Robotics", Payments: "Fintech", Security: "Security software", Energy: "Climate and energy" };
const PEOPLE = ["Dana Okonkwo", "Marta Kovacs", "Devan Rao", "Priya Nair", "Tom Lindqvist", "Elena Rossi", "Sam Whitfield", "Aisha Bello", "Jonas Weber", "Mei Tanaka", "Carlos Ibarra", "Ruth Adler"];
const TITLES = ["VP Finance", "Chief Financial Officer", "Head of Finance", "Controller", "Chief Operating Officer", "Finance Director"];
const TRIGGERS = [["hiring", "Posted a Senior Accountant role"], ["funding", "Closed a Series B round"], ["expansion", "Opened an office in a second country"], ["leadership_change", "Replaced its CFO"], ["product_launch", "Launched a usage-based plan"]];
const CLAIMS = ["Month-end close still depends on one person.", "Two finance roles have been open for more than 30 days.", "The company now bills in three currencies.", "The new CFO previously outsourced the close."];

export async function seed() {
  const stamp = Date.now().toString(36);
  const slug = `ledgerline-${stamp}`;
  const people = {};
  for (const [key, name, role] of [["owner", "Alex Rivera", "founder"], ["admin", "Morgan Chen", "revops"], ["member", "Jordan Blake", "sdr"], ["viewer", "Casey Quinn", "founder"]]) {
    people[key] = await person(`${name.split(" ")[0].toLowerCase()}-${stamp}@ledgerline.example`);
    await sql(`update profiles set full_name=$1, role=$2, onboarded_at=now() where id=$3`, [name, role, people[key].id]).catch((e) => console.warn("profile", e.message));
  }
  await sql(`update plans set limits = limits || '{"seats": 50}'::jsonb`);
  const [org] = await sql(`insert into organizations (name, slug, onboarding_step, onboarding_completed_at, created_at, plan_id, settings) values ('Ledgerline', $1, 'done', now() - interval '125 days', now() - interval '125 days', 'growth', '{"goals":{"touchesPerWeek":25,"meetingsPerMonth":8}}') returning id`, [slug]);
  for (const [role, p] of Object.entries(people)) await sql(`insert into memberships (org_id, user_id, role) values ($1, $2, $3::org_role)`, [org.id, p.id, role]);
  const org_id = org.id;
  const [prod] = await sql(`insert into products (org_id, name, website, description, audience, positioning) values ($1, 'Ledgerline Books', 'https://ledgerline.example', 'Bookkeeping and month-end close for software companies', 'Finance leads at funded software companies', 'The close, done for you') returning id, project_id`, [org_id]);
  const [icp] = await sql(`insert into icps (org_id, product_id, name, is_active, criteria) values ($1, $2, 'Funded software companies', true, '{"industries":["Software","Fintech"],"regions":["United States","United Kingdom"],"employeeRange":{"min":20,"max":500},"painPoints":["Month-end close depends on one person"],"buyingSignals":["Hiring in finance","Funding round"]}') returning id`, [org_id, prod.id]);
  await insert("sources", [["news", "Industry news", "ok"], ["jobs", "Job boards", "ok"], ["funding", "Funding announcements", "ok"], ["blog", "Company blogs", "degraded"]].map(([kind, name, status]) => ({ org_id, icp_id: icp.id, kind, name, url: `https://${kind}.example/feed`, is_enabled: true, status, last_scanned_at: ago(0, 6), last_success_at: ago(status === "ok" ? 0 : 3, 6), failure_count: status === "ok" ? 0 : 4, last_error: status === "ok" ? null : "The feed answered with an error page" })), "id, kind");
  const sources = await sql(`select id, kind from sources where org_id = $1`, [org_id]);
  const [mbx] = await insert("mailboxes", [["alex@ledgerline.example", 40, 27, 96], ["jordan@ledgerline.example", 30, 30, 88]].map(([email, daily_limit, sent_today, health_score]) => ({ org_id, provider: "gmail", email, display_name: email.split("@")[0], daily_limit, sent_today, sent_today_on: new Date().toISOString().slice(0, 10), health_score, status: "connected", last_sync_at: ago(0) })));

  /* Companies arrive over 120 days, faster lately, with a quiet fortnight. */
  const N = 210;
  const companies = [];
  const used = new Set();
  while (companies.length < N) {
    const second = pick(SECOND);
    const name = `${pick(FIRST)} ${second}`;
    if (used.has(name)) continue;
    used.add(name);
    let day = Math.floor(120 * rnd() ** 1.35);
    if (day > 44 && day < 56) day += 14;
    const via = pick(["scan", "scan", "scan", "import", "manual", "provider:apollo"]);
    companies.push({ org_id, canonical_domain: `${name.toLowerCase().replace(" ", "")}.example`, name, website: `https://${name.toLowerCase().replace(" ", "")}.example`, industry: INDUSTRY[second], country: pick(["United States", "United States", "United Kingdom", "Germany", "Netherlands"]), region: null, employee_count: between(18, 460), description: `${INDUSTRY[second]} for mid-sized teams.`, last_researched_at: ago(Math.max(0, day - 1)), discovered_via: via, _day: day });
  }
  const days = companies.map((c) => c._day);
  const compIds = await insert("companies", companies.map(({ _day, ...c }) => c));
  const trig = compIds.map((c, i) => ({ c, i, t: pick(TRIGGERS), day: Math.max(0, days[i] - between(0, 5)) }));
  const ev1 = await insert("evidence", trig.map(({ c, i, t, day }) => ({ org_id, subject_type: "company", subject_id: c.id, claim: `${t[1]}.`, kind: "fact", confidence: "high", source_id: pick(sources).id, source_url: `https://${companies[i].canonical_domain}/news`, event_date: ago(day + 1), observed_at: ago(day) })));
  await insert("company_triggers", trig.map(({ c, t, day }, i) => ({ org_id, company_id: c.id, trigger_type: t[0], event_date: ago(day), created_at: ago(day), strength: between(45, 95), evidence_id: ev1[i].id })));
  const staff = await insert("people", compIds.map((c, i) => { const [first_name, last_name] = pick(PEOPLE).split(" "); return { org_id, company_id: c.id, first_name, last_name, title: pick(TITLES), seniority: "vp", is_decision_maker: true, source: "website", created_at: ago(days[i]) }; }));
  await insert("contact_points", staff.filter((_, i) => i % 5 !== 0).map((p, i) => ({ org_id, person_id: p.id, kind: "email", value: `contact${i}@prospect${i}.example`, verification_status: pick(["provider_verified", "deliverable", "risky"]), confidence: "high", source_class: "engine" })));

  /* How far each one got. Hiring and funding answer more often than the rest,
     so a real difference is there for the insight test to find. */
  const plan = compIds.map((c, i) => {
    const score = Math.min(97, Math.max(18, Math.round(62 + (rnd() + rnd() + rnd() - 1.5) * 44)));
    const priority = score >= 78 ? "hot" : score >= 60 ? "warm" : score >= 42 ? "watch" : "ignore";
    const day = days[i];
    const contacted = day > 1 && priority !== "ignore" && rnd() < (priority === "hot" ? 0.92 : priority === "warm" ? 0.7 : 0.25);
    const first = contacted ? Math.max(0, day - between(1, 6)) : null;
    const chance = { hiring: 0.52, funding: 0.44, expansion: 0.2, leadership_change: 0.24, product_launch: 0.14 }[trig[i].t[0]];
    const replied = contacted && first > 1 && rnd() < chance;
    const reply = replied ? Math.max(0, first - between(1, 6)) : null;
    const positive = replied && rnd() < 0.62;
    const meeting = positive && reply > 3 && rnd() < 0.72;
    const met = meeting ? Math.max(0, reply - between(2, 8)) : null;
    const proposal = meeting && met > 5 && rnd() < 0.6;
    const closed = (proposal && met > 14 && rnd() < 0.75) || (contacted && !positive && first > 25 && rnd() < 0.35);
    const won = closed && proposal && rnd() < 0.55;
    const end = closed ? Math.max(0, (met ?? first) - between(8, 18)) : null;
    const status = won ? "won" : closed ? "lost" : proposal ? "proposal" : meeting ? "meeting" : replied ? "replied" : contacted ? "contacted" : pick(["discovered", "researching", "qualified"]);
    return { i, c, score, priority, day, contacted, first, replied, reply, positive, meeting, met, proposal, closed, won, end, status, owner: pick([people.owner.id, people.member.id, people.member.id, null]) };
  });
  const why = (p) => `${trig[p.i].t[1]} ${trig[p.i].day < 2 ? "this week" : `${trig[p.i].day} days ago`}, while month-end close still depends on one person.`;
  const opps = await insert("opportunities", plan.map((p) => ({ org_id, company_id: p.c.id, icp_id: icp.id, primary_person_id: staff[p.i].id, priority: p.priority, priority_reason: `${p.priority === "hot" ? "Strong" : "Partial"} fit on sector and size, with a dated trigger.`, status: p.status, owner_id: p.owner, why_this_company: `${companies[p.i].name} matches the profile on sector, size and stage.`, identified_problem: pick(CLAIMS), why_now: why(p), why_now_written_at: ago(p.day), outreach_angle: "Offer to take over the close while the finance hire is in progress.", confidence: pick(["high", "medium"]), first_seen_at: ago(p.day), discovered_via: companies[p.i].discovered_via, last_scored_at: ago(p.day), estimated_value_cents: ["meeting", "proposal", "won"].includes(p.status) && rnd() < 0.8 ? between(8, 60) * 100_000 : null, next_step: p.status === "proposal" ? "Send the revised proposal" : null, next_step_due_at: p.status === "proposal" ? ago(-between(-1, 6)) : null })));
  const id = (p) => opps[p.i].id;
  const near = (n) => Math.min(99, Math.max(5, n + between(-18, 14)));
  await insert("opportunity_scores", plan.map((p) => ({ org_id, opportunity_id: id(p), model_version: "v1", score: p.score, icp_fit: near(p.score + 6), problem_severity: near(p.score), evidence_strength: near(p.score), trigger_strength: near(p.score), trigger_freshness: near(p.score + 4), buying_likelihood: rnd() < 0.5 ? null : near(p.score - 8), product_relevance: near(p.score + 5), decision_maker_accessibility: rnd() < 0.3 ? null : near(p.score), confidence: "medium", explanation: "Fits on sector and stage, and the trigger is recent.", computed_at: ago(p.day) })));
  await insert("evidence", plan.flatMap((p) => [
    { org_id, subject_type: "opportunity", subject_id: id(p), claim: `${trig[p.i].t[1]}.`, kind: "fact", confidence: "high", source_id: pick(sources).id, source_url: `https://${companies[p.i].canonical_domain}/news`, event_date: ago(trig[p.i].day + 1), observed_at: ago(p.day) },
    { org_id, subject_type: "opportunity", subject_id: id(p), claim: pick(CLAIMS), kind: "inference", confidence: "medium", source_id: null, source_url: null, event_date: null, observed_at: ago(p.day) },
  ]));

  /* The ledger the reports read: touches, then outcomes. */
  const channel = () => pick(["email", "email", "email", "linkedin", "phone"]);
  const touch = (p, kind, ch, direction, day, summary) => ({ org_id, opportunity_id: id(p), company_id: p.c.id, kind, channel: ch, direction, actor_type: direction === "inbound" ? "contact" : "user", actor_id: direction === "inbound" ? null : (p.owner ?? people.owner.id), occurred_at: ago(day), summary, origin: "backfill" });
  const touches = [];
  for (const p of plan) {
    if (!p.contacted) continue;
    const ch = channel();
    const kind = { email: "email_sent", linkedin: "message", phone: "call" }[ch];
    touches.push(touch(p, kind, ch, "outbound", p.first, "First message sent"));
    if (!p.replied && p.first > 4) touches.push(touch(p, kind, ch, "outbound", p.first - 4, "Follow-up sent"));
    if (p.replied) touches.push(touch(p, ch === "email" ? "email_received" : "message", ch === "phone" ? "email" : ch, "inbound", p.reply, "Replied"));
    if (p.meeting) touches.push(touch(p, "meeting", "meeting", "outbound", p.met, "Intro call held"));
  }
  await insert("activities", touches);
  const rival = await insert("competitors", [["Ashford Ledger", "direct"], ["Tallysmith", "adjacent"]].map(([name, tier]) => ({ org_id, name, domain: `${name.toLowerCase().replace(" ", "")}.example`, tier, status: "active", our_advantage: "The buyer wants the close done for them.", their_advantage: "The buyer already has an in-house accountant." })));
  const outcome = (p, kind, day, more = {}) => ({ org_id, opportunity_id: id(p), kind, occurred_at: ago(day), reason_category: null, reason: null, competitor_id: null, value_cents: null, recorded_by: people.owner.id, ...more });
  const outcomes = [];
  for (const p of plan) {
    if (p.positive) outcomes.push(outcome(p, "positive", p.reply));
    if (p.meeting) outcomes.push(outcome(p, "meeting", p.met));
    if (p.proposal) outcomes.push(outcome(p, "proposal", Math.max(0, p.met - 3)));
    if (p.won) outcomes.push(outcome(p, "won", p.end));
    else if (p.closed) {
      const reason_category = pick(["timing", "timing", "timing", "no_response", "no_budget", "chose_competitor"]);
      outcomes.push(outcome(p, "lost", p.end, { reason_category, competitor_id: reason_category === "chose_competitor" ? pick(rival).id : null }));
    }
  }
  await insert("outcomes", outcomes);

  /* Conversations and drafts. */
  const [camp] = await insert("campaigns", [["Finance hiring", "active"], ["Series B follow-up", "active"], ["New CFO", "draft"]].map(([name, status]) => ({ org_id, name, status, autonomy_level: 1, icp_id: icp.id, product_id: prod.id, started_at: status === "active" ? ago(60) : null })));
  await insert("enrollments", plan.filter((p) => p.contacted && !p.closed).slice(0, 24).map((p) => ({ org_id, campaign_id: camp.id, opportunity_id: id(p), status: "active", current_step: 1, next_action_at: ago(-2), mailbox_id: mbx.id }))).catch((e) => console.warn(e.message));
  const answered = plan.filter((p) => p.replied).sort((a, b) => a.reply - b.reply).slice(0, 16);
  const threads = await insert("threads", answered.map((p, n) => ({ org_id, opportunity_id: id(p), mailbox_id: mbx.id, subject: "Month-end close at " + companies[p.i].name, status: n > 11 ? "closed" : "open", classification: p.positive ? "positive" : pick(["neutral", "negative"]), last_message_at: ago(p.reply), assignee_id: p.owner })));
  await insert("messages", answered.flatMap((p, n) => {
    const base = { org_id, thread_id: threads[n].id, mailbox_id: mbx.id, opportunity_id: id(p), subject: "Month-end close at " + companies[p.i].name };
    return [
      { ...base, direction: "outbound", body_text: `Hi,\n\nI saw ${companies[p.i].name} ${trig[p.i].t[1].toLowerCase()}. Ledgerline can run the month-end close while you hire.\n\nWould a short call help?`, ai_generated: true, sent_at: ago(p.first), provider_message_id: `m-${stamp}-${n}`, created_at: ago(p.first), from_email: "alex@ledgerline.example", to_email: "contact@prospect.example" },
      { ...base, direction: "inbound", body_text: p.positive ? "Good timing. Could you send pricing and a couple of times next week?" : "Thanks, not something we are looking at this quarter.", ai_generated: false, sent_at: null, provider_message_id: `r-${stamp}-${n}`, created_at: ago(p.reply), from_email: "contact@prospect.example", to_email: "alex@ledgerline.example" },
    ];
  }));
  const evs = await sql(`select id, subject_id from evidence where org_id = $1 and subject_type = 'opportunity' and kind = 'fact'`, [org_id]);
  const evOf = new Map(evs.map((e) => [e.subject_id, e.id]));
  await insert("messages", plan.filter((p) => !p.contacted && p.priority === "hot").slice(0, 7).map((p) => ({ org_id, opportunity_id: id(p), direction: "outbound", subject: `The finance hire at ${companies[p.i].name}`, body_text: `Hi,\n\nI saw ${companies[p.i].name} ${trig[p.i].t[1].toLowerCase()}. Ledgerline can run the month-end close while you recruit.\n\nWould a short call next week help?`, ai_generated: true, to_email: "contact@prospect.example", evidence_ids: `{${evOf.get(id(p))}}`, created_at: ago(Math.min(p.day, 2)) }))).catch((e) => console.warn(e.message));

  /* What it cost: model runs and provider credits, over 60 days. */
  const TASKS = [["research_company", 7.4, 30], ["qualify_opportunity", 2.1, 12], ["explain_why_now", 1.2, 6], ["personalize_message", 3.3, 9], ["classify_reply", 0.4, 2], ["workspace_assistant", 1.8, 7], ["summarize_competitor", 2.6, 11]];
  const runs = [];
  for (let day = 64; day >= 0; day--) {
    const weekend = [0, 6].includes(new Date(NOW - day * 24 * HOUR).getUTCDay());
    for (let n = 0; n < (weekend ? between(0, 3) : between(6, 17)); n++) {
      const [task, cents, secs] = pick(TASKS);
      const roll = rnd();
      runs.push({ org_id, task, model: task === "classify_reply" ? "claude-haiku-5-5" : task === "research_company" ? "claude-opus-5-6" : "claude-sonnet-5-6", prompt_version: "v1", status: roll < 0.03 ? "failed" : roll < 0.036 ? "started" : "succeeded", cost_cents: +(cents * (0.5 + rnd())).toFixed(3), input_tokens: between(900, 6000), output_tokens: between(200, 2400), cache_read_tokens: between(9000, 42000), latency_ms: Math.round(secs * 1000 * (0.6 + rnd())), created_at: ago(day) });
    }
  }
  await insert("ai_runs", runs);
  await insert("provider_calls", Array.from({ length: 260 }, () => ({ org_id, capability: "enrich", provider: pick(["apollo", "firecrawl", "firecrawl", "zerobounce"]), request_hash: String(rnd()), credits: between(1, 3), outcome: "ok", latency_ms: between(200, 2400), attempts: 1, created_at: ago(Math.floor(rnd() * 60)) })));
  const period = new Date().toISOString().slice(0, 7);
  await insert("usage_counters", [["opportunities", 172, 1000], ["emails", 231, 5000], ["enrich", 854, 1000], ["search", 412, 1000], ["ai_runs", 1240, 3000]].map(([metric, used_, limit]) => ({ org_id, period, metric, used: used_, limit })).map((r) => ({ org_id: r.org_id, period: r.period, metric: r.metric, used: r.used, "\"limit\"": r.limit }))).catch((e) => console.warn(e.message));

  /* What prospects ask for, notes, and what the engine did. */
  const themes = await insert("demand_themes", [["Multi-currency close", "request", "open"], ["Direct payroll sync", "request", "planned"], ["Worried about switching mid-year", "objection", "open"], ["Needs SOC 2 before signing", "blocker", "proposed"]].map(([title, kind, status]) => ({ org_id, title, kind, status, origin: "model", decided_at: status === "proposed" ? null : ago(5) }))).catch((e) => (console.warn(e.message), []));
  if (themes.length) await insert("demand_signals", answered.concat(plan.filter((p) => p.closed)).slice(0, 34).map((p, n) => ({ org_id, kind: ["request", "request", "objection", "blocker"][n % 4], statement: ["Can you close in euros and pounds as well?", "We would need payroll to come across on its own.", "Changing systems before year end is a hard sell here.", "Our board will ask for a SOC 2 report."][n % 4], source_type: "reply", source_id: id(p), opportunity_id: id(p), company_id: p.c.id, theme_id: themes[n % 4].id, clustered_at: ago(2), occurred_at: ago(p.reply ?? p.end ?? 3) }))).catch((e) => console.warn(e.message));
  await insert("memories", [["We never contact companies under 20 people.", "targeting"], ["Keep first emails under 90 words and end with one question.", "writing_style"], ["Our strongest proof is the 4-day close at a 200-person software company.", "context"]].map(([content, category]) => ({ org_id, scope: "organization", kind: "durable", content, source: "user", origin: "stated", category, status: "active", created_by: people.owner.id }))).catch((e) => console.warn(e.message));
  const jobs = ["scan_source", "research_company", "score_opportunity", "sync_mailbox", "find_contacts"];
  await insert("job_executions", Array.from({ length: 320 }, () => { const at = ago(Math.floor(rnd() * 14)); const r = rnd(); const job_name = pick(jobs); return { org_id, job_name, status: r < 0.04 ? "failed" : r < 0.06 ? "queued" : "succeeded", attempts: r < 0.04 ? 3 : 1, max_attempts: 3, error: r < 0.04 ? "The website did not answer in time" : null, started_at: at, finished_at: r < 0.04 || r >= 0.06 ? new Date(Date.parse(at) + between(1, 40) * 1000).toISOString() : null, created_at: at, run_at: at }; })).catch((e) => console.warn(e.message));

  /* A workspace on its first day. */
  const starter = await person(`new-${stamp}@quietstart.example`);
  await sql(`update profiles set full_name='Robin Hale', onboarded_at=now() where id=$1`, [starter.id]);
  const [empty] = await sql(`insert into organizations (name, slug, onboarding_step, onboarding_completed_at) values ('Quietstart', $1, 'done', now()) returning id`, [`quietstart-${stamp}`]);
  await sql(`insert into memberships (org_id, user_id, role) values ($1, $2, 'owner')`, [empty.id, starter.id]);

  const first = (f) => opps[plan.find(f)?.i ?? 0].id;
  return {
    slug, empty: `quietstart-${stamp}`, people: { ...people, starter },
    ids: { opportunity: first((p) => p.status === "proposal"), company: compIds[plan.find((p) => p.status === "proposal")?.i ?? 0].id, person: staff[0].id, competitor: rival[0].id },
  };
}
