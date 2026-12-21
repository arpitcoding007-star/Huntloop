/** ML-12: a watched page that changed between scans becomes dated evidence on its company. */
import { comparePages, pageLabel, pagePrint, recordPageChange } from "../../src/page-change.ts";
import { OrgScope, setAdminClientForTests } from "../../src/scope.ts";
import { expect, expectEqual, fakeClient, ORG_A } from "./harness.ts";

const BEFORE = [
  "Starter is for small teams getting going.",
  "Starter costs $29 per user per month.",
  "Growth adds approvals and the audit log.",
  "Enterprise has single sign-on and a contract.",
  "Talk to us about volume pricing today.",
].join("\n");

console.log("\npage change — what counts as a change (ML-12)");
{
  const t0 = new Date("2026-11-20T09:00:00Z");
  const prev = pagePrint(BEFORE, t0);

  expectEqual("the same page, re-spaced and re-cased, is no change", comparePages(prev, BEFORE.toUpperCase().replace(/\n/g, "\n\n  ")).added, 0);

  const oneLine = comparePages(prev, BEFORE.replace("Talk to us about volume pricing today.", "Talk to us about volume pricing this week."));
  expect("one rewritten sentence without a price is churn, not a change", !oneLine.material, JSON.stringify(oneLine));

  const price = comparePages(prev, BEFORE.replace("$29", "$39"));
  expect("one changed price is a change", price.material && price.priced, JSON.stringify(price));
  expectEqual("and the new price is the quoted example", price.examples[0], "Starter costs $39 per user per month.");

  const rewrite = comparePages(prev, `${BEFORE}\nNew: a Scale plan for larger teams.\nScale includes a named contact.\nScale ships with data residency.`);
  expect("three new sentences are a change", rewrite.material && rewrite.added === 3 && rewrite.removed === 0, JSON.stringify(rewrite));

  expectEqual(
    "pages are named from their path",
    ["https://acme.test/pricing", "https://acme.test/careers/", "https://acme.test/", "https://acme.test/about"].map(pageLabel),
    ["the pricing page", "the careers page", "the home page", "the page /about"],
  );
}

console.log("\npage change — recorded on the company, once there is something to compare (ML-12)");
{
  const now = new Date("2026-12-01T09:00:00Z");
  const company = { data: { id: "c1", deleted_at: null, merged_into_id: null }, error: null };

  {
    const { client, calls } = fakeClient({ "select:companies": company });
    setAdminClientForTests(client);
    const scope = new OrgScope(ORG_A);
    const first = await recordPageChange(scope, { sourceId: "s1", config: { etag: "x" }, url: "https://www.acme.test/pricing", text: BEFORE, now });
    expect("a first reading stores a fingerprint and records nothing", !first.recorded && calls.length === 0);
    expect("and keeps what else the config held", first.config.etag === "x" && Boolean(first.config.page_print));

    const second = await recordPageChange(scope, { sourceId: "s1", config: first.config, url: "https://www.acme.test/pricing", text: BEFORE.replace("$29", "$39"), now: new Date("2026-12-08T09:00:00Z") });
    const evidence = (calls.find((c) => c.table === "evidence" && c.verb === "insert")?.payload as Record<string, unknown>[] | undefined)?.[0];
    expect("a changed price is recorded", second.recorded && Boolean(evidence), JSON.stringify(calls.map((c) => `${c.verb}:${c.table}`)));
    expectEqual("on the company of the page's domain, www removed", calls.find((c) => c.table === "companies")?.filters.find(([f]) => f === "eq:canonical_domain")?.[1], "acme.test");
    expectEqual("as a dated, sourced fact quoting the new price", [evidence?.kind, evidence?.source_url, evidence?.excerpt, evidence?.event_date], ["fact", "https://www.acme.test/pricing", "Starter costs $39 per user per month.", "2026-12-08T09:00:00.000Z"]);
    expectEqual("in words", evidence?.claim, "The pricing page changed between 1 Dec 2026 and 8 Dec 2026: with new prices.");
    expect("the next scan compares with this reading", (second.config.page_print as { at: string }).at === "2026-12-08T09:00:00.000Z");
    expect("and the company is rescored", calls.some((c) => c.table === "job_executions" || c.table === "enqueue_job"), JSON.stringify(calls.map((c) => `${c.verb}:${c.table}`)));
    expect("and its saved contact reasons are refreshed", calls.some((c) => (c.payload as { job_name?: string } | undefined)?.job_name === "refresh_person_reason"));
  }

  {
    const { client, calls } = fakeClient({ "select:companies": { data: { id: "c1", deleted_at: "2026-11-30T00:00:00Z", merged_into_id: null }, error: null } });
    setAdminClientForTests(client);
    const scope = new OrgScope(ORG_A);
    const first = await recordPageChange(scope, { sourceId: "s1", config: null, url: "https://acme.test/pricing", text: BEFORE, now });
    const second = await recordPageChange(scope, { sourceId: "s1", config: first.config, url: "https://acme.test/pricing", text: BEFORE.replace("$29", "$39"), now });
    expect("a removed company gets no evidence", !second.recorded && !calls.some((c) => c.table === "evidence"));
  }

  setAdminClientForTests(null);
}
