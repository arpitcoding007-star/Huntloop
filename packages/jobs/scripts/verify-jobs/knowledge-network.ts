/** Knowledge Network ingest (0103, plan P2-4, P3-2): parsers and the kn_ingest job, no network. */
import type { FetchedPage, FetchOptions } from "../../src/fetch.ts";
import { HANDLERS } from "../../src/registry.ts";
import { OrgScope, setAdminClientForTests } from "../../src/scope.ts";
import { ingestDomain, knIngest, requestSharedRead } from "../../src/ingest/kn-ingest.ts";
import { jsonLdNodes, parseHomepage, parseSecurityTxt } from "../../src/ingest/parse.ts";
import { resetPacing, setPacingSleepForTests } from "../../src/web/pace.ts";
import { setWebFetcherForTests } from "../../src/web/read.ts";
import { clearRobotsCache } from "../../src/web/robots.ts";
import { ORG_A, expect, expectEqual, fakeClient } from "./harness.ts";

console.log("\nKnowledge Network: reading what a site states");

const HOME = `<!doctype html><html><head>
<meta name="description" content="Kestrel makes white-label hardware wallets for crypto exchanges &amp; fintechs.">
<meta property="og:site_name" content="Kestrel Meta">
<script type="application/ld+json">{ not json }</script>
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[
  {"@type":"WebSite","name":"Kestrel site"},
  {"@type":"Organization","name":"Kestrel Wallets","foundingDate":"2019-04-01",
   "numberOfEmployees":{"@type":"QuantitativeValue","minValue":51,"maxValue":200},
   "address":{"@type":"PostalAddress","addressCountry":"United Kingdom"},
   "sameAs":["https://www.linkedin.com/company/kestrel","https://github.com/kestrel","https://example.com/blog"],
   "contactPoint":[{"@type":"ContactPoint","contactType":"sales","url":"https://kestrel.example/contact-sales","telephone":"+44 20 0000 0000"},
                   {"@type":"ContactPoint","contactType":"customer support","email":"jane@kestrel.example"}]}
]}</script></head><body>Hello</body></html>`;

{
  expectEqual("malformed JSON-LD is skipped, the rest read through @graph", jsonLdNodes(HOME).length, 3);
  const site = parseHomepage(HOME);
  expectEqual("the organisation's own name wins over og:site_name", site.name, "Kestrel Wallets");
  const by = Object.fromEntries(site.facts.map((f) => [f.attr, f.value]));
  expectEqual("founding year", by["org.founded_year"], 2019);
  expectEqual("employee range", by["org.employee_range"], { min: 51, max: 200 });
  expectEqual("a country name becomes its code", by["org.hq_country"], "GB");
  expectEqual("social profiles, unknown links dropped", by["org.social_profiles"], ["linkedin", "github"]);
  expectEqual("a sales contact URL is kept", by["org.sales_contact"], "https://kestrel.example/contact-sales");
  expect("no phone number or personal email is collected", !JSON.stringify(site.facts).includes("+44") && !JSON.stringify(site.facts).includes("jane@"));
  expectEqual("the meta description, entities decoded", by["org.description"], "Kestrel makes white-label hardware wallets for crypto exchanges & fintechs.");
  expect("every fact carries the words it was read from", site.facts.every((f) => f.quote.length > 0 && f.quote.length <= 300));

  const bare = parseHomepage(`<html><head><meta property="og:site_name" content="Bare"><meta name="description" content="short"></head></html>`);
  expect("no JSON-LD: the site name from og:site_name, and a too-short description is not a fact", bare.name === "Bare" && bare.facts.length === 0, bare);

  expectEqual("security.txt: an https contact is kept", parseSecurityTxt("Contact: mailto:sec@x.example\nContact: https://x.example/security\nExpires: 2027-01-01"), [
    { attr: "org.security_contact", value: "https://x.example/security", quote: "Contact: https://x.example/security" },
  ]);
  expectEqual("security.txt: an email alone is not", parseSecurityTxt("Contact: mailto:sec@x.example"), []);
}

console.log("\nKnowledge Network: the kn_ingest job");
{
  const page = (url: string, body: string, status = 200): FetchedPage => ({ url, status, contentType: "text/html", body, truncated: false });
  const fetched: string[] = [];
  setWebFetcherForTests(async (url: string, _o?: FetchOptions) => {
    fetched.push(url);
    if (url.endsWith("/robots.txt")) return page(url, url.includes("closed.example") ? "User-agent: *\nDisallow: /" : "User-agent: *\nAllow: /");
    if (url === "https://kestrel.example/") return page(url, HOME);
    if (url.endsWith("/.well-known/security.txt")) return page(url, "Contact: https://kestrel.example/security");
    return page(url, "", 404);
  });
  setPacingSleepForTests(async () => {});
  resetPacing();
  clearRobotsCache();

  const prev = process.env.HUNTLOOP_KN_INGEST;
  process.env.HUNTLOOP_KN_INGEST = "on";

  const { client, calls } = fakeClient({ "rpc:kn_upsert_org": { data: "entity-1", error: null } });
  const scope = new OrgScope(ORG_A, client);
  const outcome = await ingestDomain(scope, "kestrel.example");
  const rpcs = calls.filter((c) => c.verb === "rpc");
  expectEqual("seven facts recorded from the homepage and security.txt", outcome, { facts: 7 });
  expect("writes go through the service functions only, never a kn_* table", calls.every((c) => c.verb === "rpc"));
  expectEqual("the organisation is written with its parsed name and country", (rpcs.find((c) => c.table === "kn_upsert_org")!.payload as Record<string, unknown>), {
    p_domain: "kestrel.example", p_name: "Kestrel Wallets", p_country: "GB", p_source: "own_site",
  });
  expect("nothing names the workspace that asked", !JSON.stringify(rpcs.map((c) => c.payload)).includes(ORG_A));
  expect("robots.txt is asked first", fetched[0] === "https://kestrel.example/robots.txt");

  const closed = await ingestDomain(new OrgScope(ORG_A, fakeClient().client), "closed.example");
  expectEqual("a site robots.txt closes is not read, and nothing is written", closed, { skipped: "homepage not readable" });

  const removed = await ingestDomain(new OrgScope(ORG_A, fakeClient({ "rpc:kn_upsert_org": { data: null, error: null } }).client), "kestrel.example");
  expectEqual("a tombstoned domain (upsert answers null) records no facts", removed, { skipped: "removed" });

  const job = fakeClient({
    "rpc:kn_lease_ingest": { data: [{ id: "j1", target_key: "domain:kestrel.example" }, { id: "j2", target_key: "url:https://x" }], error: null },
    "rpc:kn_upsert_org": { data: "entity-1", error: null },
  });
  const ran = await knIngest({ scope: new OrgScope(ORG_A, job.client), payload: {} } as never);
  const finishes = job.calls.filter((c) => c.table === "kn_finish_ingest").map((c) => (c.payload as Record<string, unknown>).p_status);
  expect("the job leases, reads each domain, and finishes every lease", ran.ok && finishes.join() === "done,skipped", JSON.stringify({ ran, finishes }));
  expect("kn_ingest is a registered job", typeof HANDLERS.kn_ingest === "function");

  const asked = fakeClient({ "rpc:kn_enqueue_ingest": { data: "job-1", error: null } });
  setAdminClientForTests(asked.client);
  await requestSharedRead(new OrgScope(ORG_A, asked.client), "Kestrel.Example");
  const enq = asked.calls.find((c) => c.table === "kn_enqueue_ingest");
  expectEqual("a request is normalised and coalesced in the database", (enq?.payload as Record<string, unknown>)?.p_target, "domain:kestrel.example");

  process.env.HUNTLOOP_KN_INGEST = "";
  const off = fakeClient();
  await requestSharedRead(new OrgScope(ORG_A, off.client), "kestrel.example");
  const offRun = await knIngest({ scope: new OrgScope(ORG_A, off.client), payload: {} } as never);
  expect("off by default: no request and no run", off.calls.length === 0 && offRun.ok, off.calls);

  if (prev === undefined) delete process.env.HUNTLOOP_KN_INGEST;
  else process.env.HUNTLOOP_KN_INGEST = prev;
  setAdminClientForTests(null);
  setWebFetcherForTests(null);
  setPacingSleepForTests(null);
  clearRobotsCache();
}
