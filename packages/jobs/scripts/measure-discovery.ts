/**
 * What a search costs, measured: the real schema, queue and handlers, with a
 * stand-in data provider and a stand-in model that count every call.
 *
 *   npm run measure:discovery -w @huntloop/jobs
 *   npm run measure:discovery -w @huntloop/jobs -- --depth standard --days 8
 *
 * The scenario is a plain list: suppliers of one product in one city, 1,000 of
 * them at the provider, a third of the results off target. Counts are exact.
 * Dollars are the counts times the per-call estimates below, which come from
 * prompt sizes (audit/pass-24/07_COSTS.md) and not from a bill.
 */
import { ANON_KEY, LocalBackend, SERVICE_KEY } from "../../db/testing/local-backend.ts";

const flag = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? (process.argv[i + 1] ?? fallback) : fallback;
};
const DAYS = Number(flag("days", "5"));
const DEPTH = flag("depth", "");
const MARKET = 1000;
const USD = { research_company: 0.4, qualify_opportunity: 0.24, credit: 0.02 };

const realFetch = globalThis.fetch;
const backend = await LocalBackend.start();
const url = await backend.listen();
for (const k of ["INNGEST_EVENT_KEY", "ENRICHMENT_API_KEY", "EMAIL_VERIFICATION_API_KEY", "FIRECRAWL_API_KEY", "EXA_API_KEY", "HUNTLOOP_KN_INGEST", "HUNTLOOP_RESEARCH_READS_SITE"]) delete process.env[k];
process.env.NEXT_PUBLIC_SUPABASE_URL = url;
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = ANON_KEY;
process.env.SUPABASE_SECRET_KEY = SERVICE_KEY;
process.env.ANTHROPIC_API_KEY = "sk-synthetic";
process.env.APOLLO_API_KEY = "synthetic";

/** Every third result is a hotel, as keyword search returns them. */
const listed = (i: number) => {
  const off = i % 3 === 0;
  return {
    id: `org-${i}`,
    name: off ? `Hotel ${i}` : `Seafood Traders ${i}`,
    primary_domain: `c${i}.test`,
    website_url: `https://c${i}.test`,
    industry: off ? "hospitality" : "seafood wholesale",
    estimated_num_employees: 25,
    country: "India",
    state: "Delhi",
    city: "New Delhi",
    short_description: off ? "A hotel with a restaurant." : "Supplies lobster and other seafood to restaurants and retailers.",
  };
};

const calls = { search: 0, otherProvider: 0, research_company: 0, qualify_opportunity: 0, otherModel: 0 };
const sse = (answer: unknown) => {
  const message = { id: "msg", type: "message", role: "assistant", model: "claude-opus-5-5", stop_reason: null, stop_sequence: null, content: [], usage: { input_tokens: 10, output_tokens: 10, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } };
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
const { SCORE_DIMENSIONS } = await import("@huntloop/ai");
const BRIEF_FIELDS = ["identifiedProblem", "currentApproach", "potentialGap", "potentialUseCase"];
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const to = String(input instanceof Request ? input.url : input);
  if (to.startsWith(url)) return realFetch(input, init);
  if (to.startsWith("https://api.apollo.io/")) {
    const body = JSON.parse(String(init?.body ?? "{}")) as { page?: number; per_page?: number };
    if (!to.includes("mixed_companies/search")) {
      calls.otherProvider++;
      if (to.includes("organizations/enrich")) return json({ organization: { id: "org-x", name: "Synthetic", primary_domain: "c1.test" } });
      return json({ organizations: [], people: [], organization: null, organization_job_postings: [], pagination: { total_entries: 0, total_pages: 0 } });
    }
    calls.search++;
    const page = body.page ?? 1;
    const size = body.per_page ?? 25;
    const from = (page - 1) * size;
    const organizations = Array.from({ length: Math.max(0, Math.min(size, MARKET - from)) }, (_, k) => listed(from + k));
    return json({ organizations, pagination: { page, total_entries: MARKET, total_pages: Math.ceil(MARKET / size) } });
  }
  if (to.startsWith("https://api.anthropic.com/")) {
    const text = String(init?.body ?? "");
    /* The truth does not depend on what the prompt happened to mention. */
    const off = Number(/\bc(\d+)\.test/.exec(text)?.[1] ?? 0) % 3 === 0;
    if (text.includes('"priorityReason"')) {
      calls.qualify_opportunity++;
      return sse({
        companyName: "Synthetic", priority: off ? "ignore" : "warm", priorityReason: "synthetic", score: off ? 10 : 65, scoreConfidence: "medium", explanation: "synthetic",
        dimensions: SCORE_DIMENSIONS.map((label) => ({ label, value: label === "ICP fit" ? (off ? 10 : 80) : "unknown", note: null })),
        summary: "synthetic", recommendation: "synthetic",
        brief: Object.fromEntries(BRIEF_FIELDS.map((f) => [f, null])),
        evidence: [{ claim: "Nothing was established.", kind: "unknown", confidence: null, sourceUrl: null, excerpt: null }],
      });
    }
    if (text.includes('"findings"')) {
      calls.research_company++;
      return sse({ companyName: "Synthetic", findings: ["sells", "buyers", "business_model", "problem", "trigger"].map((field) => ({ field, kind: "unknown", value: "Not established.", sourceUrl: null, confidence: null })) });
    }
    calls.otherModel++;
    return sse({});
  }
  throw new TypeError("fetch failed (measurement: no network)");
}) as typeof fetch;

const { setWebFetcherForTests } = await import("../src/web/read.ts");
setWebFetcherForTests((async () => { throw new Error("no network"); }) as never);
const { sweep, tick } = await import("../src/runner.ts");
const { ensureDiscoveryQuery } = await import("../src/first-run.ts");

const quiet = console.error;
console.error = () => undefined;

const owner = await backend.addUser("owner@seller.test");
await backend.sql(`update plans set limits = '{"opportunities": null, "ai_runs": null, "emails": null, "enrich": 1000000, "seats": null, "ai_cost_cents": null}'::jsonb`);
const orgId = (await backend.sql<{ id: string }>(`insert into organizations (name, slug, plan_id, settings) values ('Seller', 'seller', 'scale', $1) returning id`, [
  JSON.stringify({ engine: { backlogCap: 0 }, ...(DEPTH ? { engine: { backlogCap: 0, depth: DEPTH } } : {}) }),
]))[0]!.id;
await backend.sql(`insert into memberships (org_id, user_id, role) values ($1, $2, 'owner')`, [orgId, owner.id]);
await backend.sql(`insert into icps (org_id, name, is_active, criteria, negative_criteria) values ($1, 'Seafood suppliers in Delhi', true, $2, '{}')`, [
  orgId,
  JSON.stringify({ segments: ["Seafood", "Lobster"], industries: ["seafood wholesale"], regions: ["Delhi"] }),
]);
const IMPORT = Number(flag("import", "0"));
if (IMPORT) {
  /* The other way companies arrive: a spreadsheet, and no search at all. */
  for (let i = 0; i < IMPORT; i++) {
    const c = listed(i);
    await backend.sql(`insert into companies (org_id, canonical_domain, name, industry, country, region, description, employee_count) values ($1, $2, $3, $4, $5, $6, $7, $8)`, [orgId, c.primary_domain, c.name, c.industry, c.country, c.state, c.short_description, c.estimated_num_employees]);
  }
} else await ensureDiscoveryQuery(orgId);

const count = async (sql: string) => Number((await backend.sql<{ n: number }>(sql, [orgId]))[0]!.n);
const rows: Record<string, number | string>[] = [];
for (let day = 1; day <= DAYS; day++) {
  await backend.sql(`update discovery_queries set next_run_at = now() where org_id = $1`, [orgId]);
  await backend.sql(`delete from provider_cache`);
  await backend.sql(`update companies set research_requested_at = research_requested_at - interval '1 day' where org_id = $1 and research_requested_at is not null`, [orgId]);
  /* A day of ticks: until a whole sweep finds no model work left to do. */
  for (let pass = 0, idle = 0; pass < 250 && idle < 3; pass++) {
    const before = calls.research_company + calls.qualify_opportunity;
    await backend.sql(`delete from job_executions where status = 'succeeded'`);
    await sweep();
    for (let i = 0; i < 60; i++) if ((await tick({ limit: 20, reserveMs: 0, deadline: new Date(Date.now() + 120_000) })).claimed === 0) break;
    idle = calls.research_company + calls.qualify_opportunity === before ? idle + 1 : 0;
  }
  const credits = calls.search + calls.otherProvider;
  rows.push({
    day,
    companies: await count(`select count(*)::int n from companies where org_id = $1`),
    "on target": await count(`select count(*)::int n from companies where org_id = $1 and industry = 'seafood wholesale'`),
    verdicts: await count(`select count(*)::int n from opportunities where org_id = $1`),
    "warm or hot": await count(`select count(*)::int n from opportunities where org_id = $1 and priority in ('hot', 'warm')`),
    "AI research": calls.research_company,
    "AI qualify": calls.qualify_opportunity,
    "other AI": calls.otherModel,
    "search pages": calls.search,
    "other credits": calls.otherProvider,
    "est. $": (calls.research_company * USD.research_company + calls.qualify_opportunity * USD.qualify_opportunity + credits * USD.credit).toFixed(2),
  });
}
console.error = quiet;
console.table(rows);
if (process.argv.includes("--debug")) console.table(await backend.sql(`select status, stop_reason, page_cursor, pages_fetched, left(error, 90) err from discovery_runs order by created_at`));
const failed = await backend.sql(`select job_name, status, left(error::text, 200) as error, count(*)::int n from job_executions where error is not null group by 1, 2, 3`);
if (failed.length) console.table(failed);
await backend.stop?.();
process.exit(0);
