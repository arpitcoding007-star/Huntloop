/** Knowledge Network ingest (0103/0104, plan P2-4, P3-1, P3-2): parsers and the kn_ingest job, no network. */
import type { FetchedPage, FetchOptions } from "../../src/fetch.ts";
import { HANDLERS } from "../../src/registry.ts";
import { OrgScope, setAdminClientForTests } from "../../src/scope.ts";
import { removalDomain, removalToken, removeOwnDomain, setTxtResolverForTests } from "../../src/ingest/kn-removal.ts";
import { contactPageUrl, ingestDomain, knIngest, requestSharedRead, shareSiteRead } from "../../src/ingest/kn-ingest.ts";
import {
  classifyVat,
  decodeCfEmail,
  jsonLdNodes,
  parkedEvidence,
  parseHomepage,
  parseIdentifiers,
  parseRoleEmails,
  parseSecurityTxt,
  sectionHashes,
  validLei,
} from "../../src/ingest/parse.ts";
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

console.log("\nKnowledge Network: change detection, status, registry numbers, role addresses");
const ACME = `<html><head><meta name="description" content="Acme distributes passive electronic components to EMS firms."></head><body>
<nav><a href="/products">Products</a><a href="/contact-us">Contact us</a><a href="/contact-us/press">Press</a></nav>
<footer>Acme Parts Ltd. Registered in England and Wales, company number 1234567. VAT No. GB 123 4567 89.
LEI: 5493001KJTIIGC8Y1R12. Bogus LEI: 5493001KJTIIGC8Y1R13.
<a href="mailto:sales@acme.example?subject=Quote">Email sales</a> or write to jane.doe@acme.example or sales@gmail.com.
<a href="/cdn-cgi/l/email-protection" class="__cf_email__" data-cfemail="${cf("support@eu.acme.example")}">[email&#160;protected]</a>
</footer></body></html>`;
function cf(email: string): string {
  const key = 0x5a;
  return key.toString(16) + [...email].map((c) => (c.charCodeAt(0) ^ key).toString(16).padStart(2, "0")).join("");
}
{
  const a = sectionHashes(ACME);
  const b = sectionHashes(ACME.replace("<body>", '<body><script nonce="r4nd0m">var t=Date.now()</script><div class="x">'));
  expectEqual("a nonce or a script elsewhere in the page changes no section hash", b, a);
  expect("a changed footer changes its section", sectionHashes(ACME.replace("1234567", "7654321")).tail !== a.tail);

  expect("a for-sale page is parked, with the words that show it", parkedEvidence("<h1>This domain is for sale!</h1><p>Make an offer</p>")?.toLowerCase().includes("for sale") === true);
  expectEqual("an ordinary page is not parked", parkedEvidence(ACME), null);

  expect("an LEI must pass its check digits", validLei("5493001KJTIIGC8Y1R12") && !validLei("5493001KJTIIGC8Y1R13"));
  expectEqual("GB and EU VAT numbers are told apart", [classifyVat("GB 123 4567 89"), classifyVat("DE123456789"), classifyVat("DE12345")], [
    { scheme: "gb_vat", value: "GB123456789" }, { scheme: "eu_vat", value: "DE123456789" }, null,
  ]);
  const ids = parseIdentifiers(ACME);
  expectEqual("company number (padded), VAT and a valid LEI are read; the bogus LEI is not", ids.map((i) => `${i.scheme}:${i.value}`).sort(), [
    "gb_vat:GB123456789", "lei:5493001KJTIIGC8Y1R12", "uk_company:01234567",
  ]);
  expect("each number keeps the words around it", ids.every((i) => i.quote.length > 0 && i.quote.length <= 300 && i.quote.replace(/\s/g, "").includes(i.value.slice(-4))), ids);
  expectEqual("a company number with no UK words nearby is not read", parseIdentifiers("<p>Order number 12345678 shipped.</p>"), []);
  expectEqual("Indian CIN and GSTIN", parseIdentifiers("<p>CIN: U72200KA2015PTC012345 · GSTIN: 29ABCDE1234F1Z5</p>").map((i) => i.scheme).sort(), ["in_cin", "in_gstin"]);
  expectEqual("JSON-LD vatID and leiCode", parseIdentifiers(`<script type="application/ld+json">{"@type":"Organization","vatID":"FR40303265045","leiCode":"5493001KJTIIGC8Y1R12"}</script>`).map((i) => i.scheme).sort(), ["eu_vat", "lei"]);

  expectEqual("Cloudflare's obfuscated address is decoded", decodeCfEmail(cf("info@acme.example")), "info@acme.example");
  expectEqual("role addresses at the company's domain only; a person's address and an off-site one are dropped", parseRoleEmails(ACME, "acme.example").map((e) => e.email).sort(), [
    "sales@acme.example", "support@eu.acme.example",
  ]);
  expectEqual("the contact page is the section's own page, not a page inside it", contactPageUrl(ACME, "https://acme.example/", "acme.example"), "https://acme.example/contact-us");
}

console.log("\nKnowledge Network: the kn_ingest job");
{
  const page = (url: string, body: string, status = 200, etag: string | null = null): FetchedPage => ({ url, status, contentType: "text/html", body, truncated: false, etag });
  const fetched: string[] = [];
  const sent: Record<string, FetchOptions | undefined> = {};
  setWebFetcherForTests(async (url: string, o?: FetchOptions) => {
    fetched.push(url);
    sent[url] = o;
    if (url.endsWith("/robots.txt")) return page(url, url.includes("closed.example") ? "User-agent: *\nDisallow: /" : "User-agent: *\nAllow: /");
    if (url === "https://kestrel.example/") return o?.etag === '"k1"' ? page(url, "", 304) : page(url, HOME, 200, '"k1"');
    if (url === "https://moved.example/") return page("https://buyer.example/", "<html>Buyer</html>");
    if (url === "https://parked.example/") return page(url, "<html><body><h1>Buy this domain</h1> sedoparking.com</body></html>");
    if (url === "https://acme.example/") return page(url, ACME);
    if (url === "https://acme.example/contact-us") return page(url, '<h1>Talk to us</h1><form action="/send"></form><a href="mailto:partners@acme.example">Partners</a>');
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
  expectEqual("seven facts from the homepage and security.txt, and the site's status", outcome, { status: "recorded", facts: 8, identifiers: 0, channels: 0 });
  expectEqual("the homepage is noted with its validators and section hashes", (() => {
    const note = rpcs.find((c) => c.table === "kn_note_document")!.payload as Record<string, unknown>;
    return [note.p_status, note.p_etag, Object.keys(note.p_sections as object).sort()];
  })(), [200, '"k1"', ["jsonld", "mailto", "meta", "tail"]]);
  expect("writes go through the service functions only, never a kn_* table", calls.every((c) => c.verb === "rpc"));
  expectEqual("the organisation is written with its parsed name and country", (rpcs.find((c) => c.table === "kn_upsert_org")!.payload as Record<string, unknown>), {
    p_domain: "kestrel.example", p_name: "Kestrel Wallets", p_country: "GB", p_source: "own_site",
  });
  expect("nothing names the workspace that asked", !JSON.stringify(rpcs.map((c) => c.payload)).includes(ORG_A));
  expect("robots.txt is asked first", fetched[0] === "https://kestrel.example/robots.txt");

  const closed = await ingestDomain(new OrgScope(ORG_A, fakeClient().client), "closed.example");
  expectEqual("a site robots.txt closes is not read, and nothing is written", closed, { status: "skipped", reason: "homepage not readable" });

  const conditional = fakeClient({ "rpc:kn_document_state": { data: [{ etag: '"k1"', last_modified: "Mon, 01 Dec 2026 00:00:00 GMT" }], error: null } });
  const notModified = await ingestDomain(new OrgScope(ORG_A, conditional.client), "kestrel.example");
  const sentHome = sent["https://kestrel.example/"];
  expect("the homepage is asked again with its ETag and Last-Modified", sentHome?.etag === '"k1"' && sentHome?.ifModifiedSince === "Mon, 01 Dec 2026 00:00:00 GMT", sentHome);
  expect("a 304 is noted and nothing is parsed or written", notModified.status === "unchanged"
    && (conditional.calls.find((c) => c.table === "kn_note_document")?.payload as Record<string, unknown>)?.p_status === 304
    && !conditional.calls.some((c) => c.table === "kn_upsert_org"), { notModified, calls: conditional.calls.map((c) => c.table) });

  const same = fakeClient({ "rpc:kn_note_document": { data: [{ document_id: "d1", changed: false }], error: null } });
  const sameOutcome = await ingestDomain(new OrgScope(ORG_A, same.client), "kestrel.example");
  expect("unchanged sections: no parse, no writes beyond the note", sameOutcome.status === "unchanged" && !same.calls.some((c) => c.table === "kn_upsert_org" || c.table === "kn_record_fact"), same.calls.map((c) => c.table));

  const moved = fakeClient({ "rpc:kn_entity_for_domain": { data: "entity-9", error: null } });
  const movedOutcome = await ingestDomain(new OrgScope(ORG_A, moved.client), "moved.example");
  const movedFact = moved.calls.find((c) => c.table === "kn_record_fact")?.payload as Record<string, unknown> | undefined;
  expect("a homepage that moves to another domain is a redirect, recorded on the held entity only", movedOutcome.status === "skipped" && movedFact?.p_attr === "org.site_status" && movedFact.p_value === "redirect" && String(movedFact.p_quote).includes("buyer.example"), { movedOutcome, movedFact });
  const parked = fakeClient();
  const parkedOutcome = await ingestDomain(new OrgScope(ORG_A, parked.client), "parked.example");
  expect("a parked domain the record does not hold creates nothing", parkedOutcome.status === "skipped" && !parked.calls.some((c) => c.table === "kn_record_fact" || c.table === "kn_upsert_org"), parked.calls.map((c) => c.table));

  const acme = fakeClient({
    "rpc:kn_upsert_org": { data: "entity-2", error: null },
    "rpc:kn_add_identifier": { data: "added", error: null },
    "rpc:kn_record_channel": { data: "channel-1", error: null },
  });
  const acmeOutcome = await ingestDomain(new OrgScope(ORG_A, acme.client), "acme.example");
  const channelValues = acme.calls.filter((c) => c.table === "kn_record_channel").map((c) => (c.payload as Record<string, unknown>).p_value).sort();
  expectEqual("registry numbers and role channels from the homepage and its contact page", acmeOutcome, { status: "recorded", facts: 3, identifiers: 3, channels: 4 });
  expectEqual("the channels written: role addresses and the contact form, no person", channelValues, [
    "https://acme.example/contact-us", "partners@acme.example", "sales@acme.example", "support@eu.acme.example",
  ]);
  expect("the contact page is read once", fetched.filter((u) => u === "https://acme.example/contact-us").length === 1);

  const removed = await ingestDomain(new OrgScope(ORG_A, fakeClient({ "rpc:kn_upsert_org": { data: null, error: null } }).client), "kestrel.example");
  expectEqual("a tombstoned domain (upsert answers null) records no facts", removed, { status: "skipped", reason: "removed" });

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

  const fresh = fakeClient({ "rpc:kn_read_due": { data: false, error: null } });
  await requestSharedRead(new OrgScope(ORG_A, fresh.client), "kestrel.example");
  expect("a domain read within a day is not queued again", !fresh.calls.some((c) => c.table === "kn_enqueue_ingest"), fresh.calls.map((c) => c.table));

  const before = fetched.length;
  const shared = fakeClient({ "rpc:kn_upsert_org": { data: "entity-2", error: null } });
  const used = await shareSiteRead(new OrgScope(ORG_A, shared.client), "acme.example", [
    { url: "https://acme.example/", kind: "home", html: ACME },
    { url: "https://acme.example/contact-us", kind: "contact", html: "<p>sales@acme.example</p>" },
  ]);
  expect("pages a workspace already read are shared, and neither page is fetched again", used
    && shared.calls.some((c) => c.table === "kn_upsert_org")
    && !fetched.slice(before).some((u) => u === "https://acme.example/" || u === "https://acme.example/contact-us"), fetched.slice(before));
  const cached = await shareSiteRead(new OrgScope(ORG_A, fakeClient().client), "acme.example", [{ url: "https://acme.example/", kind: "home", html: null }]);
  expect("a cached read without markup is not used, so the caller queues one", cached === false);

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

console.log("\nKnowledge Network: a company removes itself (KN-10)");
{
  const prevSecret = process.env.HUNTLOOP_REMOVAL_SECRET;
  process.env.HUNTLOOP_REMOVAL_SECRET = "test-secret";
  expectEqual("a typed URL becomes its bare domain", [removalDomain("https://WWW.Acme.com/about"), removalDomain("not a domain"), removalDomain("acme")], ["acme.com", null, null]);
  const token = removalToken("acme.com")!;
  expect("the token is stable, per domain, and needs the secret", token === removalToken("acme.com") && token !== removalToken("rival.com") && token !== removalToken("acme.com", "other-secret"));

  setPacingSleepForTests(async () => {});
  clearRobotsCache();
  const dns = new Map<string, string[][]>();
  setTxtResolverForTests(async (host) => {
    const r = dns.get(host);
    if (!r) throw new Error("ENODATA");
    return r;
  });
  const fileBody: Record<string, string> = {};
  setWebFetcherForTests(async (url: string) => ({ url, status: fileBody[url] ? 200 : 404, contentType: "text/plain", body: fileBody[url] ?? "", truncated: false }));

  const rpc = (data: unknown) => fakeClient({ "rpc:kn_remove_domain": { data, error: null } });
  const nothing = rpc(1);
  setAdminClientForTests(nothing.client);
  expectEqual("without proof nothing is removed", await removeOwnDomain("acme.com"), { ok: false, reason: "not_proven" });
  expect("and the record is not touched", !nothing.calls.some((c) => c.table === "kn_remove_domain"));

  dns.set("_huntloop.acme.com", [["huntloop-remove=", token]]);
  const viaDns = rpc(1);
  setAdminClientForTests(viaDns.client);
  expectEqual("a TXT record with the token removes the domain", await removeOwnDomain("https://www.acme.com"), { ok: true, domain: "acme.com", via: "dns", hidden: 1 });
  expectEqual("as an owner removal", viaDns.calls.find((c) => c.table === "kn_remove_domain")?.payload, { p_domain: "acme.com", p_reason: "owner_removal" });

  dns.set("_huntloop.rival.com", [[`huntloop-remove=${token}`]]);
  expectEqual("another domain's token proves nothing", await removeOwnDomain("rival.com"), { ok: false, reason: "not_proven" });

  fileBody["https://filed.example/.well-known/huntloop-remove.txt"] = `${removalToken("filed.example")}\n`;
  const viaFile = rpc(0);
  setAdminClientForTests(viaFile.client);
  expectEqual("or the token in a file on the site", await removeOwnDomain("filed.example"), { ok: true, domain: "filed.example", via: "file", hidden: 0 });

  delete process.env.HUNTLOOP_REMOVAL_SECRET;
  const savedKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  expectEqual("with no secret to sign with, removal is unavailable rather than open", await removeOwnDomain("acme.com"), { ok: false, reason: "unavailable" });
  if (savedKey !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = savedKey;
  if (prevSecret === undefined) delete process.env.HUNTLOOP_REMOVAL_SECRET;
  else process.env.HUNTLOOP_REMOVAL_SECRET = prevSecret;
  setTxtResolverForTests(null);
  setWebFetcherForTests(null);
  setAdminClientForTests(null);
  setPacingSleepForTests(null);
  clearRobotsCache();
}
