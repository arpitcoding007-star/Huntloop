/**
 * Finding, scoring, learning and the CRM, when one read does not answer.
 *
 * Each case fails exactly one table. The job must stop and be asked again,
 * having paid for nothing and written nothing it would have to take back.
 */
import type { JobContext, JobOutcome } from "../../src/registry.ts";
import { OrgScope, setAdminClientForTests } from "../../src/scope.ts";
import { analyzePerformanceJob } from "../../src/handlers/analyze-performance.ts";
import { discoverCompanies } from "../../src/handlers/discover-companies.ts";
import { enrichCompanyJob } from "../../src/handlers/enrich-company.ts";
import { researchCompanyJob } from "../../src/handlers/research-company.ts";
import { resolveEntity } from "../../src/handlers/resolve-entity.ts";
import { scoreOpportunity } from "../../src/handlers/score-opportunity.ts";
import { syncHubspot } from "../../src/handlers/sync-hubspot.ts";
import { habitTests } from "../../src/experiments.ts";
import { expect, expectThrows, fakeClient, ORG_A, type Recorded } from "./harness.ts";
import { encryptSecret } from "./fixtures.ts";

const down = { data: null, error: { message: "connection reset", code: "08006" } };
const company = { id: "co1", name: "Acme", canonical_domain: "acme.test", website: "https://acme.test", industry: "SaaS", country: "DE", last_researched_at: null };
const profile = { id: "icp-1", current_version_id: "v1", criteria: { segments: ["Software"], regions: ["Europe"], triggers: ["Opened an office"] }, negative_criteria: {} };
const world: Record<string, unknown> = {
  "select:companies": { data: company, error: null },
  "select:icps": { data: profile, error: null },
  "select:organizations": { data: { slug: "acme", settings: {} }, error: null },
  "select:opportunities": { data: { id: "opp1", company_id: "co1", primary_person_id: "pp1", why_now: null, status: "qualified", priority: "warm", companies: company }, error: null },
  "select:discovery_queries": { data: { id: "q1", name: "Saved", icp_id: "icp-1", icp_version_id: "v1", filters: {}, credit_budget: 10, max_pages: 1, is_enabled: true }, error: null },
  "select:hubspot_connections": { data: { access_token: encryptSecret("pat-na1-test"), hub_id: "4242", is_enabled: true }, error: null },
  "select:people": { data: { id: "pp1", first_name: "Dana", last_name: "Reed", title: "VP Sales" }, error: null },
  "select:contact_points": { data: [{ value: "dana@acme.test", verification_status: "deliverable" }], error: null },
};

type Handler = (ctx: JobContext) => Promise<JobOutcome>;
async function run(handler: Handler, table: string, payload: Record<string, unknown>) {
  const { client, calls } = fakeClient({ ...world, [`select:${table}`]: down });
  setAdminClientForTests(client);
  const fetched: string[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string) => {
    fetched.push(String(url));
    return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  try {
    const job = { id: "j", org_id: ORG_A, job_name: "x" } as never;
    const outcome = await handler({ scope: new OrgScope(ORG_A, client), payload, job, now: new Date() }).catch((e: unknown) => ({ ok: false, error: String((e as Error).message) }));
    return { outcome: outcome as { ok: boolean; error?: string }, calls, fetched };
  } finally {
    globalThis.fetch = original;
    setAdminClientForTests(null);
  }
}
const wrote = (calls: Recorded[], ...tables: string[]) => calls.filter((c) => ["insert", "upsert", "update"].includes(c.verb) && (!tables.length || tables.includes(c.table)));

console.log("\nFinding, scoring and learning, when one read does not answer");
for (const [name, handler, table, payload, says] of [
  ["a company is not scored without your rules", scoreOpportunity, "scoring_rules", { companyId: "co1" }, /scoring rules/],
  ["nor with no evidence, as if there were none", scoreOpportunity, "evidence", { companyId: "co1" }, /evidence/],
  ["nor without knowing which competitors it uses", scoreOpportunity, "company_competitor_signals", { companyId: "co1" }, /competitors/],
  ["a rule change does not pay for a verdict already on file", scoreOpportunity, "opportunity_scores", { companyId: "co1", reason: "rule_change" }, /last score/],
  ["a company is not researched before its known problems are read", researchCompanyJob, "company_problems", { companyId: "co1" }, /problems/],
  ["a search does not start again from page one", discoverCompanies, "discovery_runs", { queryId: "q1" }, /last search/],
  ["nor run without the profile that rules companies out", discoverCompanies, "icps", { queryId: "q1" }, /customer profile/],
  ["a company is not looked up by domain when its id could not be read", enrichCompanyJob, "external_ids", { companyId: "co1" }, /provider id/],
  ["duplicates are not declared checked when nothing was compared", resolveEntity, "external_ids", { entityId: "co1", entityType: "company" }, /provider ids/],
] as [string, Handler, string, Record<string, unknown>, RegExp][]) {
  const { outcome, calls, fetched } = await run(handler, table, payload);
  expect(name, !outcome.ok && says.test(String(outcome.error)), JSON.stringify(outcome));
  expect("  nothing is bought or written", fetched.length === 0 && wrote(calls).length === 0, { fetched, wrote: wrote(calls).map((c) => `${c.verb}:${c.table}`) });
}

console.log("\nThe weekly analysis, when one read does not answer");
for (const table of ["outcomes", "human_overrides", "learning_experiments", "scoring_rules"]) {
  const { outcome, calls } = await run(analyzePerformanceJob, table, { runId: "run-1" });
  const closed = wrote(calls, "learning_runs").map((c) => (c.payload as { status?: string }).status);
  expect(`${table}: the run says it failed`, !outcome.ok && closed.includes("failed"), { outcome, closed });
  expect("  and not that there is too little to learn from", !closed.includes("insufficient"), closed);
}

console.log("\nHubSpot, when one read does not answer");
for (const [name, table, says] of [
  ["a deal is not pushed under a link that would miss its twin", "organizations", /workspace/],
  ["nor a person whose addresses could not be checked", "contact_points", /addresses/],
  ["nor a company that could not be read", "companies", /company/],
] as [string, string, RegExp][]) {
  const { outcome, fetched } = await run(syncHubspot, table, { opportunityId: "opp1" });
  expect(name, !outcome.ok && says.test(String(outcome.error)), JSON.stringify(outcome));
  expect("  nothing reaches HubSpot", fetched.length === 0, fetched);
}

console.log("\nHabits under test");
{
  const { client } = fakeClient({ "select:learning_experiments": down });
  await expectThrows("a habit a test found harmful is not taken for untested", () => habitTests(new OrgScope(ORG_A, client), new Date()), /habits/);
  const old = fakeClient({ "select:learning_experiments": { data: null, error: { message: "no table", code: "PGRST205" } } });
  const none = await habitTests(new OrgScope(ORG_A, old.client), new Date());
  expect("a database without the tests has none", none.blocked.size === 0 && none.tested.size === 0);
}
