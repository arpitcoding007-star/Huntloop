/** What is learned about a company and its people: signals, job boards, site facts, ranking and enrichment. */
import { readFileSync } from "node:fs";
import { OrgScope, setAdminClientForTests } from "../../src/scope.ts";
import { enrichPerson } from "../../src/handlers/enrich-person.ts";
import { resetRegistryForTests } from "@huntloop/providers";
import { HANDLERS } from "../../src/registry.ts";
import { ENRICH_TOP, rankContactsJob } from "../../src/handlers/rank-contacts.ts";
import { boardBelongsTo, boardSignals, fetchCompanySignals, setBoardFetcherForTests } from "../../src/handlers/fetch-company-signals.ts";
import { atsApiUrl, findAtsBoards, parseAtsPostings } from "../../src/ats.ts";
import { detectSiteFacts, profileCompany } from "../../src/handlers/profile-company.ts";
import {
  onCompanySite,
  problemRows,
  researchPagesFor,
  researchReadsSite,
  setResearchSiteReaderForTests,
} from "../../src/handlers/research-company.ts";
import { expect, expectEqual, fakeClient, ORG_A, ORG_B } from "./harness.ts";
import { OPPORTUNITY_ID } from "./fixtures.ts";
import { agedReason } from "../../src/handlers/age-priorities.ts";

/* ── fetch_company_signals ─────────────────────────────────────────────── */

console.log("\nfetch_company_signals — refuses to guess a provider id it does not have");
{
  const { client, calls } = fakeClient({
    "select:companies": { data: { id: "co1", canonical_domain: "acme.com", name: "Acme" }, error: null },
    "select:external_ids": { data: [], error: null },
  });
  setAdminClientForTests(client);

  const outcome = await fetchCompanySignals({
    scope: new OrgScope(ORG_A, client),
    payload: { companyId: "co1" },
    job: { id: "job-1", org_id: ORG_A, job_name: "fetch_company_signals" } as never,
    now: new Date(),
  });

  expect("no provider id means the job succeeds by skipping, not by failing", outcome.ok === true);
  expect(
    "and nothing was written to evidence — there is nothing to write yet",
    !calls.some((c) => c.table === "evidence"),
  );
  setAdminClientForTests(null);
}

console.log("\nresearch_company — AI-002: a fact cites the company's own site");
expect("a page on the company's domain counts", onCompanySite("https://acme.test/about", "acme.test"));
expect("so does a subdomain and www", onCompanySite("https://www.blog.acme.test/x", "acme.test"));
expect("another site does not", !onCompanySite("https://news.example/acme", "acme.test"));
expect("nor a lookalike suffix", !onCompanySite("https://evilacme.test/", "acme.test"));
expect("nor a missing or unreadable URL", !onCompanySite(null, "acme.test") && !onCompanySite("x", "acme.test"));

console.log("\nresearch_company — ML-50: a problem is added once, with its evidence");
{
  const finding = (field: "problem" | "sells", value: string, kind: "fact" | "inference" | "unknown" = "fact") =>
    ({ field, label: field, kind, value, sourceUrl: "https://acme.test/", confidence: "high" }) as never;
  const findings = [
    finding("problem", "Manual freight quotes take days."),
    finding("problem", "Carrier data is scattered"),
    finding("problem", "Nobody could tell", "unknown"),
    finding("sells", "Freight software"),
  ];
  const evidence = [
    { id: "ev-1", claim: "The problem you solve: Manual freight quotes take days." },
    { id: "ev-2", claim: "The problem you solve: Carrier data is scattered" },
  ];
  const first = problemRows(findings, evidence, []);
  expectEqual("the first run adds each established problem with its evidence", first, [
    { problem: "Manual freight quotes take days.", evidenceId: "ev-1" },
    { problem: "Carrier data is scattered", evidenceId: "ev-2" },
  ]);
  expectEqual("a re-run adds none it already has, whatever the case or full stop", problemRows(findings, evidence, ["manual freight quotes take  days", "Carrier data is scattered."]), []);
  expectEqual("a new problem on a re-run is still added", problemRows(findings, evidence, ["Manual freight quotes take days."]).map((r) => r.problem), ["Carrier data is scattered"]);
  expectEqual("the same problem twice in one run is added once", problemRows([findings[0]!, findings[0]!], evidence, []).length, 1);
}

console.log("\nrank_contacts — Phase 0.3: the best unverified contacts go to enrich_person");

{
  const { client, calls } = fakeClient({
    "select:opportunities": {
      data: {
        id: OPPORTUNITY_ID, company_id: "c1", icp_id: null, primary_person_id: null, contact_selected_by: null,
        companies: { id: "c1", name: "Acme", canonical_domain: "acme.co" },
      },
      error: null,
    },
    "select:people": {
      data: [
        { id: "p-ceo", first_name: "Dana", last_name: "Lee", title: "CEO", employment_status: "current", last_verified_at: null,
          contact_points: [{ kind: "email", value: "dana@acme.co", confidence: "medium", verification_status: "unverified" }] },
        { id: "p-cto", first_name: "Sam", last_name: "Roe", title: "CTO", employment_status: "current", last_verified_at: null,
          contact_points: [{ kind: "email", value: "sam@acme.co", confidence: "high", verification_status: "deliverable" }] },
        { id: "p-vp", first_name: "Kai", last_name: "Moe", title: "VP Sales", employment_status: "current", last_verified_at: null,
          contact_points: [] },
        { id: "p-intern", first_name: "Ari", last_name: "Poe", title: "Intern", employment_status: "current", last_verified_at: null,
          contact_points: [] },
      ],
      error: null,
    },
    "select:evidence": {
      data: [
        { claim: "Dana Lee announced a new plant.", kind: "fact", excerpt: null, source_url: "https://acme.co/news",
          event_date: "2026-12-03T00:00:00Z", reliability: "first_party", contradicted: false },
      ],
      error: null,
    },
  });
  setAdminClientForTests(client);
  const outcome = await rankContactsJob({
    scope: new OrgScope(ORG_A, client),
    payload: { opportunityId: OPPORTUNITY_ID },
    job: { id: "job-r", org_id: ORG_A, job_name: "rank_contacts" } as never,
    now: new Date(),
  });
  const queued = calls
    .filter((c) => c.table === "job_executions" && c.verb === "insert" && (c.payload as { job_name?: string })?.job_name === "enrich_person")
    .map((c) => (c.payload as { payload: { personId: string } }).payload.personId);
  expect("ranking succeeds", outcome.ok);
  expectEqual(`at most ${ENRICH_TOP} are sent for enrichment`, queued.length, ENRICH_TOP);
  expect("a contact already verified is not sent", !queued.includes("p-cto"));

  /* Why this person: the claim that names them, read for this opportunity and its company. */
  const read = calls.find((c) => c.table === "evidence" && c.verb === "select");
  expect(
    "evidence is read for the opportunity and the company, inside the org",
    Boolean(read?.filters.some(([f]) => f.includes(OPPORTUNITY_ID) && f.includes("subject_id.eq.c1"))) &&
      Boolean(read?.filters.some(([f, v]) => f === "eq:org_id" && v === ORG_A)),
    read?.filters,
  );
  const scores = calls.find((c) => c.table === "contact_fit_scores" && c.verb === "insert")?.payload as { person_id: string; reason: string }[];
  expect("the score row keeps the match alone", scores.length === 4 && scores.every((r) => !r.reason.startsWith("Named in")), scores);
  const chosen = calls.find((c) => c.table === "opportunities" && c.verb === "update")?.payload as { primary_person_id: string; why_this_person: string };
  expectEqual("the evidence does not change who is chosen", chosen.primary_person_id, "p-cto");
  expect("a person nothing names keeps the plain reason", !chosen.why_this_person.startsWith("Named in"), chosen);
  setAdminClientForTests(null);
}

{
  const run = async (evidence: unknown) => {
    const { client, calls } = fakeClient({
      "select:opportunities": {
        data: {
          id: OPPORTUNITY_ID, company_id: "c1", icp_id: null, primary_person_id: null, contact_selected_by: null,
          companies: { id: "c1", name: "Acme", canonical_domain: "acme.co" },
        },
        error: null,
      },
      "select:people": {
        data: [{ id: "p-ceo", first_name: "Dana", last_name: "Lee", title: "CEO", employment_status: "current", last_verified_at: null, contact_points: [] }],
        error: null,
      },
      "select:evidence": evidence,
    });
    setAdminClientForTests(client);
    const outcome = await rankContactsJob({
      scope: new OrgScope(ORG_A, client),
      payload: { opportunityId: OPPORTUNITY_ID },
      job: { id: "job-r2", org_id: ORG_A, job_name: "rank_contacts" } as never,
      now: new Date(),
    });
    setAdminClientForTests(null);
    return { outcome, calls };
  };
  const named = await run({
    data: [{ claim: "Dana Lee announced a new plant.", kind: "fact", excerpt: null, source_url: "https://acme.co/news", event_date: "2026-12-03T00:00:00Z", reliability: "first_party", contradicted: false }],
    error: null,
  });
  const why = (named.calls.find((c) => c.table === "opportunities" && c.verb === "update")?.payload as { why_this_person: string }).why_this_person;
  expect("the chosen person named on file is saved with the claim and its source",
    why.startsWith("Named in a fact on file (acme.co, 3 Dec 2026): “[this person] announced a new plant.”"), why);

  const failed = await run({ data: null, error: { message: "boom" } });
  expect("evidence that cannot be read is retried, and nothing is written",
    !failed.outcome.ok && !failed.calls.some((c) => c.verb === "insert" || c.verb === "update"), failed.outcome);
}

console.log("\nrefresh_person_reason — new evidence reaches a reason already saved");
{
  const person = (id: string, first: string) => ({
    id, first_name: first, last_name: "Lee", title: "CEO", employment_status: "current", last_verified_at: null, contact_points: [],
  });
  const claim = { claim: "Dana Lee announced a new plant.", kind: "fact", excerpt: null, source_url: "https://acme.co/news", event_date: "2026-12-03T00:00:00Z", reliability: "first_party", contradicted: false };
  const run = async (over: Record<string, unknown> = {}, saved: string | null = "Saved before the news.") => {
    const { client, calls } = fakeClient({
      "select:opportunities": { data: [{ id: OPPORTUNITY_ID, icp_id: null, primary_person_id: "p-dana", why_this_person: saved }], error: null },
      "select:people": { data: [person("p-dana", "Dana"), person("p-sam", "Sam")], error: null },
      "select:evidence": { data: [claim], error: null },
      ...over,
    });
    setAdminClientForTests(client);
    const outcome = await HANDLERS.refresh_person_reason({
      scope: new OrgScope(ORG_A, client),
      payload: { companyId: "c1" },
      job: { id: "job-pr", org_id: ORG_A, job_name: "refresh_person_reason" } as never,
      now: new Date("2026-12-21"),
    }).catch((e: Error) => ({ ok: false as const, error: e.message }));
    setAdminClientForTests(null);
    return { outcome, calls, writes: calls.filter((c) => c.verb !== "select") };
  };

  const fresh = await run();
  const write = fresh.writes[0];
  const reason = (write?.payload as { why_this_person: string }).why_this_person;
  expect("the saved reason now cites the claim that names them", reason.startsWith("Named in a fact on file (acme.co, 3 Dec 2026)"), reason);
  expectEqual("that sentence is the only thing written: no score, no new contact, no job",
    [fresh.writes.length, write?.table, write?.verb, Object.keys(write?.payload as object)], [1, "opportunities", "update", ["why_this_person"]]);
  expect("and only while they are still the contact",
    Boolean(write?.filters.some(([f, v]) => f === "eq:primary_person_id" && v === "p-dana") && write?.filters.some(([f, v]) => f === "eq:org_id" && v === ORG_A)), write?.filters);
  const read = fresh.calls.find((c) => c.table === "opportunities" && c.verb === "select");
  expect("a contact a person chose, and an Exchange buyer, are never read",
    Boolean(read?.filters.some(([f, v]) => f === "eq:contact_selected_by" && v === "system") && read?.filters.some(([f, v]) => f === "neq:origin" && v === "exchange")), read?.filters);

  /* The jobs that write claims with a name in them all call a model, so their
     hand-over is checked in the source rather than by running one. */
  for (const job of ["research-company", "scan-source", "score-opportunity"]) {
    const source = readFileSync(new URL(`../../src/handlers/${job}.ts`, import.meta.url), "utf8");
    expect(`${job} queues the refresh after writing evidence`,
      source.lastIndexOf("queuePersonReason(") > source.lastIndexOf('insert("evidence"') && source.includes('insert("evidence"'));
  }

  expectEqual("an unchanged reason is not written again", (await run({}, reason)).writes.length, 0);
  const replaced = (await run({ "select:evidence": { data: [], error: null } }, reason)).writes[0]?.payload as { why_this_person: string };
  expect("a claim no longer on file stops being cited", !replaced.why_this_person.includes("Named in"), replaced);
  for (const table of ["evidence", "people", "opportunities"]) {
    const failed = await run({ [`select:${table}`]: { data: null, error: { message: "boom" } } });
    expect(`${table} that cannot be read is retried, and nothing is written`, !failed.outcome.ok && failed.writes.length === 0, failed.outcome);
  }
}

console.log("\njob boards — P2-5: hiring signals from the company's own ATS");

{
  const html = `
    <a href="https://boards.greenhouse.io/acme">Careers</a>
    <a href="https://jobs.lever.co/Acme-Inc/123">One role</a>
    <a href="https://jobs.ashbyhq.com/acme">Ashby</a>
    <a href="https://apply.workable.com/acme/">Workable</a>
    <a href="https://boards.greenhouse.io/acme">Again</a>
    <a href="https://boards.greenhouse.io/embed/job_board?for=acmeembed">Embed</a>`;
  const boards = findAtsBoards(html).map((b) => `${b.kind}:${b.slug}`).sort();
  expectEqual(
    "each board linked from the page is found once, embeds included",
    boards,
    ["ashby:acme", "greenhouse:acme", "greenhouse:acmeembed", "lever:acme-inc", "workable:acme"],
  );
  expectEqual("an unrelated page has no boards", findAtsBoards("<a href='https://acme.co/about'>"), []);
  expectEqual("greenhouse's public API", atsApiUrl({ kind: "greenhouse", slug: "acme" }), "https://boards-api.greenhouse.io/v1/boards/acme/jobs");

  const gh = parseAtsPostings("greenhouse", {
    jobs: [{ id: 7, title: "Account Executive", absolute_url: "https://boards.greenhouse.io/acme/jobs/7", location: { name: "Austin" }, updated_at: "2026-10-01T00:00:00Z" }],
  });
  expectEqual("a greenhouse posting is read with its own URL", gh[0]?.url, "https://boards.greenhouse.io/acme/jobs/7");
  const lever = parseAtsPostings("lever", [
    { id: "a1", text: "SDR", hostedUrl: "https://jobs.lever.co/acme/a1", categories: { location: "Remote", team: "Sales" }, createdAt: 1_790_000_000_000 },
  ]);
  expectEqual("a lever posting keeps its team", lever[0]?.department, "Sales");
  expectEqual(
    "an unlisted ashby posting is skipped",
    parseAtsPostings("ashby", { jobs: [{ id: "x", title: "Hidden", jobUrl: "https://jobs.ashbyhq.com/acme/x", isListed: false }] }).length,
    0,
  );
  expectEqual("a posting with no URL is not a citable fact, so it is dropped", parseAtsPostings("workable", { jobs: [{ shortcode: "Q1", title: "AE" }] }).length, 0);
  expectEqual("an unexpected shape is no postings, not an error", parseAtsPostings("greenhouse", "nonsense"), []);

  const pages: Record<string, { status: number; body: string }> = {
    "https://acme.co/careers": { status: 200, body: html },
    "https://boards-api.greenhouse.io/v1/boards/acme/jobs": {
      status: 200,
      body: JSON.stringify({ jobs: [{ id: 7, title: "Account Executive", absolute_url: "https://boards.greenhouse.io/acme/jobs/7", location: { name: "Austin" } }] }),
    },
  };
  const { client, calls } = fakeClient();
  const result = await boardSignals(
    { scope: new OrgScope(ORG_A, client), payload: {}, job: { id: "j", org_id: ORG_A, job_name: "fetch_company_signals" } as never, now: new Date() },
    "c1",
    "acme.co",
    async (url) => pages[url] ?? { status: 404, body: "" },
  );
  expectEqual("a posting from the board is written as evidence", result.found, 1);
  const row = (calls.find((c) => c.table === "evidence" && c.verb === "upsert")?.payload as Record<string, unknown>[] | undefined)?.[0];
  expect("as a first-party fact citing the posting", row?.kind === "fact" && row?.reliability === "first_party" && row?.source_url === "https://boards.greenhouse.io/acme/jobs/7", row);
  expect("observed_at is when we looked, the posting date is event_date", row?.observed_at !== row?.event_date);

  /* TRUST-102: a board whose slug is not the company is a link, not its own. */
  expect("a board named for the company is its own", boardBelongsTo("acme", "acme.co") && boardBelongsTo("acmeinc", "acme.co", "Acme Inc"));
  expect("a partner's board is not", !boardBelongsTo("globex", "acme.co", "Acme"));
  const partner = fakeClient();
  await boardSignals(
    { scope: new OrgScope(ORG_A, partner.client), payload: {}, job: { id: "j", org_id: ORG_A, job_name: "fetch_company_signals" } as never, now: new Date() },
    "c1",
    "acme.co",
    async (url) =>
      url === "https://acme.co/careers"
        ? { status: 200, body: "<a href='https://jobs.lever.co/globex'>Partner jobs</a>" }
        : url.startsWith("https://api.lever.co/v0/postings/globex")
          ? { status: 200, body: JSON.stringify([{ id: "g1", text: "SDR", hostedUrl: "https://jobs.lever.co/globex/g1" }, { id: "g2", text: "Spoof", hostedUrl: "https://evil.example/x" }]) }
          : { status: 404, body: "" },
    "Acme",
  );
  const prow = (partner.calls.find((c) => c.table === "evidence" && c.verb === "upsert")?.payload as Record<string, unknown>[] | undefined) ?? [];
  expect("a partner board's posting is stored as an inference about a link", prow.length === 1 && prow[0]?.kind === "inference" && String(prow[0]?.claim).includes("links to"), prow);
  expect("and a posting citing a host off the board is dropped", !prow.some((r) => String(r.source_url).includes("evil.example")));

  /* TRUST-103: postings no longer listed are retired. */
  const retire = fakeClient({
    "select:evidence": { data: [{ id: "old-1", field: "hiring_signal:greenhouse:99" }, { id: "kept", field: "hiring_signal:greenhouse:7" }], error: null },
  });
  await boardSignals(
    { scope: new OrgScope(ORG_A, retire.client), payload: {}, job: { id: "j", org_id: ORG_A, job_name: "fetch_company_signals" } as never, now: new Date() },
    "c1",
    "acme.co",
    async (url) => pages[url] ?? { status: 404, body: "" },
  );
  const retired = retire.calls.find((c) => c.table === "evidence" && c.verb === "update");
  expect(
    "a posting the board no longer lists is soft-deleted, and a listed one is kept",
    Boolean(retired) && JSON.stringify(retired?.filters).includes("old-1") && !JSON.stringify(retired?.filters).includes("kept"),
    retired?.filters,
  );

  const none = await boardSignals(
    { scope: new OrgScope(ORG_A, client), payload: {}, job: { id: "j", org_id: ORG_A, job_name: "fetch_company_signals" } as never, now: new Date() },
    "c1",
    "acme.co",
    async () => {
      throw new Error("ECONNREFUSED");
    },
  );
  expectEqual("an unreachable site is no signals, not a failure", none.found, 0);
  expectEqual("and no careers page to suggest", none.careersPage, null);
}

console.log("\nresearch_company — web-reading phase 3: the site is read first, behind a flag");
{
  const before = process.env.HUNTLOOP_RESEARCH_READS_SITE;
  delete process.env.HUNTLOOP_RESEARCH_READS_SITE;
  expect("off unless an operator turns it on", !researchReadsSite());
  process.env.HUNTLOOP_RESEARCH_READS_SITE = "1";
  expect("on with HUNTLOOP_RESEARCH_READS_SITE=1", researchReadsSite());
  if (before === undefined) delete process.env.HUNTLOOP_RESEARCH_READS_SITE;
  else process.env.HUNTLOOP_RESEARCH_READS_SITE = before;

  setResearchSiteReaderForTests(async (domain) => ({
    domain,
    readAt: new Date().toISOString(),
    pages: [
      { url: `https://${domain}/`, kind: "home", title: "Acme", markdown: "We sell ledgers.", contentHash: "h1" },
      { url: `https://${domain}/pricing`, kind: "pricing", title: "Pricing", markdown: "  ", contentHash: "h2" },
    ],
    missing: [],
    fromCache: false,
    needsBrowser: false,
  }));
  const pages = await researchPagesFor(ORG_A, "co1", "acme.co");
  expectEqual("the site's pages with text become research input", pages?.map((p) => p.kind), ["home"]);
  setResearchSiteReaderForTests(async () => {
    throw new Error("robots.txt closes the site");
  });
  expectEqual("a site that cannot be read falls back to the model fetching", await researchPagesFor(ORG_A, "co1", "acme.co"), null);
  expectEqual("no domain, no read", await researchPagesFor(ORG_A, "co1", ""), null);
  setResearchSiteReaderForTests(null);
}

console.log("\nfetch_company_signals — a careers page with no job board is suggested as a source");
{
  const ctxFor = (client: never) => ({
    scope: new OrgScope(ORG_A, client),
    payload: {},
    job: { id: "j", org_id: ORG_A, job_name: "fetch_company_signals" } as never,
    now: new Date(),
  });
  const plain = fakeClient();
  const found = await boardSignals(ctxFor(plain.client as never), "c1", "acme.co", async (url) =>
    url === "https://acme.co/careers" ? { status: 200, body: "<h1>Join us</h1><p>Email jobs@acme.co</p>" } : { status: 404, body: "" },
  );
  expectEqual("a careers page with no board is returned for a suggestion", found.careersPage, "https://acme.co/careers");
  const homeOnly = await boardSignals(ctxFor(plain.client as never), "c1", "acme.co", async (url) =>
    url === "https://acme.co/" ? { status: 200, body: "<h1>Acme</h1>" } : { status: 404, body: "" },
  );
  expectEqual("the homepage is never suggested as a careers page", homeOnly.careersPage, null);

  const { client, calls } = fakeClient({
    "select:companies": { data: { id: "co1", canonical_domain: "acme.co", name: "Acme" }, error: null },
    "select:external_ids": { data: [], error: null },
    "select:sources": { data: [], error: null },
  });
  setBoardFetcherForTests(async (url) =>
    url === "https://acme.co/careers" ? { status: 200, body: "<h1>Join us</h1>" } : { status: 404, body: "" },
  );
  setAdminClientForTests(client);
  const outcome = await fetchCompanySignals({ ...ctxFor(client as never), payload: { companyId: "co1" } });
  const insert = calls.find((c) => c.table === "sources" && c.verb === "insert");
  const row = (Array.isArray(insert?.payload) ? insert?.payload[0] : insert?.payload) as Record<string, unknown> | undefined;
  expect(
    "the job writes a pending suggestion, never an enabled source",
    row?.is_enabled === false && row?.recommended_by === "system" && row?.kind === "jobs" && row?.url === "https://acme.co/careers",
    row,
  );
  expect("and says so in its result", outcome.ok && JSON.stringify(outcome.result).includes("careers_page_suggested"), outcome);

  const again = fakeClient({
    "select:companies": { data: { id: "co1", canonical_domain: "acme.co", name: "Acme" }, error: null },
    "select:external_ids": { data: [], error: null },
    "select:sources": { data: [{ id: "s-old" }], error: null },
  });
  await fetchCompanySignals({ ...ctxFor(again.client as never), payload: { companyId: "co1" } });
  expect(
    "an address already on the list (or removed from it) is not suggested again",
    !again.calls.some((c) => c.table === "sources" && c.verb === "insert"),
  );
  setAdminClientForTests(null);
  setBoardFetcherForTests(null);
}

console.log("\nprofile_company — P2-4: what a homepage says about itself, without a model");

{
  const html = `
    <script src="//js.hs-scripts.com/123.js"></script>
    <script>gtag('config', 'AW-123456');</script>
    <link href="https://assets.calendly.com/assets/external/widget.css">
    <p>We integrate with Stripe and Shopify.</p>`;
  expectEqual(
    "vendor scripts are detected, words on the page are not",
    detectSiteFacts(html).map((f) => f.key).sort(),
    ["calendly", "google_ads", "hubspot"],
  );
  /* TRUST-101 */
  expectEqual("a plain link to someone's Calendly page is not a booking widget", detectSiteFacts('<a href="https://calendly.com/dana/30min">Book</a>').length, 0);
  const stripe = detectSiteFacts('<script src="https://js.stripe.com/v3/"></script>')[0];
  expect("Stripe.js is recorded as an inference, not \"takes payments\"", stripe?.kind === "inference" && !/takes payments/i.test(stripe.claim), stripe);
  /* readSite refuses a homepage that redirects off the site; the handler skips. */
  const moved = await profileCompany(
    { scope: new OrgScope(ORG_A, fakeClient({ "select:companies": { data: { id: "c1", canonical_domain: "acme.co" }, error: null } }).client), payload: { companyId: "c1" }, job: { id: "j", org_id: ORG_A, job_name: "profile_company" } as never, now: new Date() },
    async () => {
      throw new Error("acme.co redirects to parked-domains.example, so its site was not read.");
    },
  );
  expect("a homepage that redirected to another domain is not profiled", moved.ok && "skipped" in ((moved as { result: object }).result));
  const site = (pages: { url: string; kind: "home" | "pricing" | "contact"; html: string }[]) => async () => ({
    domain: "acme.co",
    readAt: new Date().toISOString(),
    pages: pages.map((p) => ({ ...p, title: null, markdown: "", contentHash: "h" })),
    missing: [],
    fromCache: false,
    needsBrowser: false,
  });

  const { client, calls } = fakeClient({
    "select:companies": { data: { id: "c1", canonical_domain: "acme.co" }, error: null },
  });
  const ctx = { scope: new OrgScope(ORG_A, client), payload: { companyId: "c1" }, job: { id: "j", org_id: ORG_A, job_name: "profile_company" } as never, now: new Date() };
  const outcome = await profileCompany(ctx, site([{ url: "https://acme.co/", kind: "home", html }]));
  const rows = calls.find((c) => c.table === "evidence" && c.verb === "upsert")?.payload as Record<string, unknown>[] | undefined;
  expect("each detection is a first-party fact citing the homepage", outcome.ok && rows?.length === 3 && rows.every((r) => r.kind === "fact" && r.source_url === "https://acme.co/"), rows);

  /* Phase 3: the pricing and demo pages are read too, and a fact found there cites that page. */
  const more = fakeClient({ "select:companies": { data: { id: "c1", canonical_domain: "acme.co" }, error: null } });
  const wider = await profileCompany(
    { ...ctx, scope: new OrgScope(ORG_A, more.client) },
    site([
      { url: "https://acme.co/", kind: "home", html: '<script src="//js.hs-scripts.com/1.js"></script>' },
      { url: "https://acme.co/pricing", kind: "pricing", html: '<script src="https://js.stripe.com/v3/"></script><script src="//js.hs-scripts.com/1.js"></script>' },
    ]),
  );
  const widerRows = more.calls.find((c) => c.table === "evidence" && c.verb === "upsert")?.payload as Record<string, unknown>[] | undefined;
  const stripeRow = widerRows?.find((r) => r.field === "site:stripe");
  const hubspotRow = widerRows?.find((r) => r.field === "site:hubspot");
  expect(
    "a tag found only on the pricing page cites the pricing page, and says so",
    wider.ok && stripeRow?.source_url === "https://acme.co/pricing" && /pricing page/.test(String(stripeRow?.claim)),
    stripeRow,
  );
  expect("a tag on both pages cites the homepage once", widerRows?.filter((r) => r.field === "site:hubspot").length === 1 && hubspotRow?.source_url === "https://acme.co/", hubspotRow);

  const down = await profileCompany(ctx, async () => {
    throw new Error("ENOTFOUND");
  });
  expect("an unreachable site is a skip, not a failure", down.ok);
}

console.log("\nschedule_signal_fetches — Phase 4.3: only companies someone is working");

{
  const { client, calls } = fakeClient({ "select:companies": { data: [{ id: "c1", org_id: ORG_A }], error: null } });
  setAdminClientForTests(client);
  const outcome = await HANDLERS.schedule_signal_fetches({
    scope: OrgScope.global() as never,
    payload: {},
    job: { id: "j", org_id: null, job_name: "schedule_signal_fetches" } as never,
    now: new Date(),
  });
  const read = calls.find((c) => c.table === "companies" && c.verb === "select");
  const has = (k: string, v?: unknown) => Boolean(read?.filters.some(([f, x]) => f === k && (v === undefined || x === v)));
  expect("it reads companies joined to their opportunities", String(read?.payload).includes("opportunities!inner"));
  expect("closed opportunities are excluded", has("not:opportunities.status", "in"));
  expect("an Apollo id is no longer required", !has("eq:external_ids.provider"));
  expect("companies met through the Exchange are never due (0066)", has("neq:origin", "exchange"));
  expect("and the due company is queued", outcome.ok && calls.some((c) => c.table === "job_executions" && c.verb === "insert"));
  setAdminClientForTests(null);
}

console.log("\nage_priorities — FLOW-002: a hot verdict on an old trigger becomes warm");
{
  const now = new Date("2026-12-07T00:00:00Z");
  const row = (dates: (string | null)[], deleted = false) => ({
    id: "o1",
    org_id: ORG_A,
    companies: { company_triggers: dates.map((d) => ({ event_date: d, deleted_at: deleted ? "2026-01-01" : null })) },
  });
  expectEqual("a trigger inside 90 days keeps it hot", agedReason(row(["2026-10-01"]), now), null);
  expect("a 120-day-old trigger makes it warm, and says why", /120 days old, past the 90-day window/.test(agedReason(row(["2026-08-09"]), now) ?? ""));
  expect("the newest trigger is the one that counts", agedReason(row(["2025-01-01", "2026-11-30"]), now) === null);
  expect("no live trigger left makes it warm too", /no trigger/.test(agedReason(row(["2026-11-30"], true), now) ?? ""));

  const { client, calls } = fakeClient({
    "select:opportunities": { data: [row(["2026-08-09"]), { ...row(["2026-11-30"]), id: "o2" }], error: null },
  });
  setAdminClientForTests(client);
  const outcome = await HANDLERS.age_priorities!({
    scope: OrgScope.global() as never,
    payload: {},
    job: { id: "j", org_id: null, job_name: "age_priorities" } as never,
    now,
  });
  const read = calls.find((c) => c.table === "opportunities" && c.verb === "select");
  const has = (k: string, v?: unknown) => Boolean(read?.filters.some(([f, x]) => f === k && (v === undefined || x === v)));
  expect("it reads only hot verdicts the system set, live and open", has("eq:priority", "hot") && has("eq:priority_set_by", "system") && has("is:deleted_at", null) && has("not:status"));
  const writes = calls.filter((c) => c.table === "opportunities" && c.verb === "update");
  const write = writes[0];
  const wfilters = (k: string, v: unknown) => Boolean(write?.filters.some(([f, x]) => f === k && x === v));
  expect("only the stale one is written", writes.length === 1 && wfilters("eq:id", "o1"), writes.map((w) => w.filters));
  expect(
    "as warm, with its reason, and only if still hot and system-set",
    (write?.payload as Record<string, unknown>)?.priority === "warm" && wfilters("eq:priority", "hot") && wfilters("eq:priority_set_by", "system") && wfilters("eq:org_id", ORG_A),
    write,
  );
  expect("and reports what it did", outcome.ok && JSON.stringify(outcome.result) === JSON.stringify({ checked: 2, aged: 1 }), outcome);
  setAdminClientForTests(null);
}

console.log("\nschedule_resolutions — FLOW-003: every company gets the duplicate check, whatever created it");
{
  const { client, calls } = fakeClient({ "select:companies": { data: [{ id: "c-imported", org_id: ORG_A }], error: null } });
  setAdminClientForTests(client);
  const outcome = await HANDLERS.schedule_resolutions!({
    scope: OrgScope.global() as never,
    payload: {},
    job: { id: "j", org_id: null, job_name: "schedule_resolutions" } as never,
    now: new Date(),
  });
  const read = calls.find((c) => c.table === "companies" && c.verb === "select");
  const has = (k: string, v?: unknown) => Boolean(read?.filters.some(([f, x]) => f === k && (v === undefined || x === v)));
  expect("it reads companies that have never been checked, live and unmerged", has("is:resolve_checked_at", null) && has("is:deleted_at", null) && has("is:merged_into_id", null));
  const job = calls.find((c) => c.table === "job_executions" && c.verb === "insert");
  const row = (Array.isArray(job?.payload) ? job?.payload[0] : job?.payload) as Record<string, unknown> | undefined;
  expect(
    "and queues resolve_entity under the key discovery uses",
    outcome.ok && row?.job_name === "resolve_entity" && row?.idempotency_key === "resolve:company:c-imported",
    JSON.stringify(row),
  );

  const missing = fakeClient({ "select:companies": { data: null, error: { message: 'column companies.resolve_checked_at does not exist', code: "42703" } } });
  setAdminClientForTests(missing.client);
  const before = await HANDLERS.schedule_resolutions!({
    scope: OrgScope.global() as never,
    payload: {},
    job: { id: "j", org_id: null, job_name: "schedule_resolutions" } as never,
    now: new Date(),
  });
  expect("before 0099 it skips instead of failing every tick", before.ok && JSON.stringify(before).includes("0099"));
  setAdminClientForTests(null);

  const resolved = fakeClient({
    "select:companies": (r: { filters: Array<[string, unknown]> }) =>
      r.filters.some(([f]) => f === "neq:id")
        ? { data: [], error: null }
        : { data: { id: "c-imported", name: "Acme", canonical_domain: "acme.co", country: null, merged_into_id: null }, error: null },
    "select:external_ids": { data: [], error: null },
  });
  await HANDLERS.resolve_entity!({
    scope: new OrgScope(ORG_A, resolved.client),
    payload: { entityType: "company", entityId: "c-imported" },
    job: { id: "j", org_id: ORG_A, job_name: "resolve_entity" } as never,
    now: new Date(),
  });
  const stamp = resolved.calls.find((c) => c.table === "companies" && c.verb === "update");
  expect("resolve_entity stamps the company as checked, so it is asked once", Boolean((stamp?.payload as Record<string, unknown> | undefined)?.resolve_checked_at), JSON.stringify(stamp));
}

console.log("\nenrich_person — FLOW-108: a verified address is kept, and not re-verified");
{
  const saved = { a: process.env.APOLLO_API_KEY, v: process.env.EMAIL_VERIFICATION_API_KEY, f: globalThis.fetch };
  process.env.APOLLO_API_KEY = "test-apollo";
  process.env.EMAIL_VERIFICATION_API_KEY = "test-zb";
  resetRegistryForTests();
  const hosts: string[] = [];
  globalThis.fetch = (async (url: string | URL) => {
    hosts.push(new URL(String(url)).host);
    return new Response(
      JSON.stringify({ person: { id: "p1", first_name: "Pat", last_name: "Lee", email: "pat@acme.test", email_status: "guessed" } }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  }) as typeof fetch;

  const { client, calls } = fakeClient({
    "select:people": {
      data: { id: "pp-1", first_name: "Pat", last_name: "Lee", title: "CTO", company_id: "c-1", companies: { canonical_domain: "acme.test", name: "Acme" } },
      error: null,
    },
    "select:contact_points": { data: { verification_status: "deliverable" }, error: null },
    "rpc:check_quota_internal": { data: [{ allowed: true, used: 0, quota: 100 }], error: null },
  });
  setAdminClientForTests(client);
  try {
    const outcome = await enrichPerson({
      scope: new OrgScope(ORG_A, client),
      payload: { personId: "pp-1" },
      job: { id: "job-e", org_id: ORG_A, job_name: "enrich_person" } as never,
      now: new Date(),
    });
    const upserted = calls.find((c) => c.table === "contact_points" && c.verb === "upsert")?.payload;
    const point = (Array.isArray(upserted) ? upserted[0] : upserted) as
      | { verification_status?: string }
      | undefined;
    expect("the run succeeds", outcome.ok, outcome);
    expect("a deliverable address stays deliverable after a guessed match", point?.verification_status === "deliverable", point);
    expect("and the verifier is not paid to ask again", !hosts.some((h) => h.includes("zerobounce")), hosts);
    expect("a paid enrichment counts against the enrich allowance", calls.some((c) => c.table === "increment_usage_internal"));

    /* PROV-104: an answer from the provider cache cost nothing and is not counted. */
    const cached = fakeClient({
      "select:people": {
        data: { id: "pp-2", first_name: "Sam", last_name: "Roe", title: "CFO", company_id: "c-1", companies: { canonical_domain: "acme.test", name: "Acme" } },
        error: null,
      },
      "select:provider_cache": {
        data: { body: { providerId: "p2", firstName: "Sam", lastName: "Roe", title: "CFO", contacts: [] }, fetched_at: new Date().toISOString(), expires_at: new Date(Date.now() + 86_400_000).toISOString() },
        error: null,
      },
      "rpc:check_quota_internal": { data: [{ allowed: true, used: 0, quota: 100 }], error: null },
    });
    setAdminClientForTests(cached.client);
    hosts.length = 0;
    await enrichPerson({
      scope: new OrgScope(ORG_A, cached.client),
      payload: { personId: "pp-2" },
      job: { id: "job-e2", org_id: ORG_A, job_name: "enrich_person" } as never,
      now: new Date(),
    });
    expect("PROV-104: an enrichment answered from the cache calls no vendor", hosts.length === 0, hosts);
    expect("and does not count against the enrich allowance", !cached.calls.some((c) => c.table === "increment_usage_internal"));
  } finally {
    globalThis.fetch = saved.f;
    if (saved.a === undefined) delete process.env.APOLLO_API_KEY; else process.env.APOLLO_API_KEY = saved.a;
    if (saved.v === undefined) delete process.env.EMAIL_VERIFICATION_API_KEY; else process.env.EMAIL_VERIFICATION_API_KEY = saved.v;
    resetRegistryForTests();
    setAdminClientForTests(null);
  }
}

console.log("\nenrich_person — ML-48: a bounced address keeps its status, and the verifier is not paid");
{
  const saved = { a: process.env.APOLLO_API_KEY, v: process.env.EMAIL_VERIFICATION_API_KEY, f: globalThis.fetch };
  process.env.APOLLO_API_KEY = "test-apollo";
  process.env.EMAIL_VERIFICATION_API_KEY = "test-zb";
  resetRegistryForTests();
  const hosts: string[] = [];
  globalThis.fetch = (async (url: string | URL) => {
    hosts.push(new URL(String(url)).host);
    const zb = String(url).includes("zerobounce");
    return new Response(
      JSON.stringify(zb ? { address: "pat@acme.test", status: "valid" } : { person: { id: "p1", first_name: "Pat", last_name: "Lee", email: "pat@acme.test", email_status: "verified" } }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  }) as typeof fetch;

  const { client, calls } = fakeClient({
    "select:people": {
      data: { id: "pp-2", first_name: "Pat", last_name: "Lee", title: "CTO", company_id: "c-1", companies: { canonical_domain: "acme.test", name: "Acme" } },
      error: null,
    },
    "select:contact_points": { data: { verification_status: "undeliverable" }, error: null },
    "rpc:check_quota_internal": { data: [{ allowed: true, used: 0, quota: 100 }], error: null },
    "rpc:can_contact": { data: [{ allowed: false, reason: "suppressed", detail: {} }], error: null },
  });
  setAdminClientForTests(client);
  try {
    const outcome = await enrichPerson({
      scope: new OrgScope(ORG_A, client),
      payload: { personId: "pp-2" },
      job: { id: "job-e2", org_id: ORG_A, job_name: "enrich_person" } as never,
      now: new Date(),
    });
    const upserted = calls.find((c) => c.table === "contact_points" && c.verb === "upsert")?.payload;
    const point = (Array.isArray(upserted) ? upserted[0] : upserted) as
      | { verification_status?: string; verified_at?: string }
      | undefined;
    expect("the run succeeds", outcome.ok, outcome);
    expect("a bounced, suppressed address stays undeliverable", point?.verification_status === "undeliverable", point);
    expect("and gains no verified date", point?.verified_at === undefined, point);
    expect("and the verifier is not paid to ask", !hosts.some((h) => h.includes("zerobounce")), hosts);
  } finally {
    globalThis.fetch = saved.f;
    if (saved.a === undefined) delete process.env.APOLLO_API_KEY; else process.env.APOLLO_API_KEY = saved.a;
    if (saved.v === undefined) delete process.env.EMAIL_VERIFICATION_API_KEY; else process.env.EMAIL_VERIFICATION_API_KEY = saved.v;
    resetRegistryForTests();
    setAdminClientForTests(null);
  }
}


console.log("\nReveal Work Email (0105) — the engine half: licensed answers stay in the workspace, tombstones win");
{
  const saved = { a: process.env.APOLLO_API_KEY, v: process.env.EMAIL_VERIFICATION_API_KEY, f: globalThis.fetch };
  process.env.APOLLO_API_KEY = "test-apollo";
  delete process.env.EMAIL_VERIFICATION_API_KEY;
  resetRegistryForTests();
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({ person: { id: "p9", first_name: "Ada", last_name: "Lovelace", email: "ada@acme.test", email_status: "verified" } }),
      { status: 200, headers: { "content-type": "application/json" } },
    )) as typeof fetch;
  const person = {
    data: { id: "pp-9", first_name: "Ada", last_name: "Lovelace", title: "CTO", company_id: "c-1", companies: { canonical_domain: "acme.test", name: "Acme" } },
    error: null,
  };
  try {
    const licensed = fakeClient({
      "select:people": person,
      "select:contact_points": { data: null, error: null },
      "rpc:check_quota_internal": { data: [{ allowed: true, used: 0, quota: 100 }], error: null },
      "rpc:migration_0105_applied": { data: true, error: null },
      "rpc:kn_is_tombstoned": { data: false, error: null },
    });
    setAdminClientForTests(licensed.client);
    const outcome = await enrichPerson({
      scope: new OrgScope(ORG_A, licensed.client),
      payload: { personId: "pp-9", revealId: "rv-1" },
      job: { id: "job-r1", org_id: ORG_A, job_name: "enrich_person" } as never,
      now: new Date(),
    });
    const up = licensed.calls.find((c) => c.table === "contact_points" && c.verb === "upsert")?.payload;
    const point = (Array.isArray(up) ? up[0] : up) as Record<string, unknown> | undefined;
    const settle = licensed.calls.find((c) => c.table === "contact_reveals" && c.verb === "update")?.payload as Record<string, unknown> | undefined;
    expect("the run succeeds", outcome.ok, outcome);
    expect("a licensed address is kept in this workspace, stamped with its provider", point?.source_class === "licensed" && point?.licence === "apollo", point);
    expect("and the pending reveal is settled as licensed", settle?.outcome === "licensed", settle);

    const stoned = fakeClient({
      "select:people": person,
      "select:contact_points": { data: null, error: null },
      "rpc:check_quota_internal": { data: [{ allowed: true, used: 0, quota: 100 }], error: null },
      "rpc:migration_0105_applied": { data: true, error: null },
      "rpc:kn_is_tombstoned": { data: true, error: null },
    });
    setAdminClientForTests(stoned.client);
    await enrichPerson({
      scope: new OrgScope(ORG_A, stoned.client),
      payload: { personId: "pp-9" },
      job: { id: "job-r2", org_id: ORG_A, job_name: "enrich_person" } as never,
      now: new Date(),
    });
    const stonedUp = stoned.calls.some((c) => c.table === "contact_points" && c.verb === "upsert");
    const stonedSettle = stoned.calls.find((c) => c.table === "contact_reveals" && c.verb === "update")?.payload as Record<string, unknown> | undefined;
    expect("an address a person asked never to surface is dropped, whoever sells it", !stonedUp);
    expect("and the reveal is settled as not found", stonedSettle?.outcome === "not_found", stonedSettle);
  } finally {
    globalThis.fetch = saved.f;
    if (saved.a === undefined) delete process.env.APOLLO_API_KEY; else process.env.APOLLO_API_KEY = saved.a;
    if (saved.v === undefined) delete process.env.EMAIL_VERIFICATION_API_KEY; else process.env.EMAIL_VERIFICATION_API_KEY = saved.v;
    resetRegistryForTests();
    setAdminClientForTests(null);
  }

  const sweep = fakeClient({
    "select:contact_reveals": { data: [{ id: "rv-2", org_id: ORG_A, person_id: "pp-9" }], error: null },
    "insert:job_executions": { data: { id: "job-x" }, error: null },
  });
  setAdminClientForTests(sweep.client);
  const swept = await HANDLERS.schedule_reveals!({
    scope: OrgScope.global() as never,
    payload: {},
    job: { id: "j", org_id: null, job_name: "schedule_reveals" } as never,
    now: new Date(),
  });
  const job = sweep.calls.find((c) => c.table === "job_executions" && c.verb === "insert");
  const jobRow = (Array.isArray(job?.payload) ? job?.payload[0] : job?.payload) as Record<string, unknown> | undefined;
  const stamped = sweep.calls.some((c) => c.table === "contact_reveals" && c.verb === "update" && Boolean((c.payload as Record<string, unknown>)?.queued_at));
  expect(
    "schedule_reveals queues one enrich_person per pending reveal, under the key contact ranking uses, and stamps it",
    swept.ok && jobRow?.job_name === "enrich_person" && jobRow?.idempotency_key === "enrich:pp-9" && stamped,
    JSON.stringify({ jobRow, stamped }),
  );
  const before = fakeClient({ "select:contact_reveals": { data: null, error: { message: 'relation "contact_reveals" does not exist', code: "42P01" } } });
  setAdminClientForTests(before.client);
  const early = await HANDLERS.schedule_reveals!({
    scope: OrgScope.global() as never,
    payload: {},
    job: { id: "j", org_id: null, job_name: "schedule_reveals" } as never,
    now: new Date(),
  });
  expect("before 0105 it skips instead of failing every tick", early.ok && JSON.stringify(early).includes("0105"));
  setAdminClientForTests(null);
}

console.log("\nschedule_site_refresh — 0105: a company's own site is re-read only while it asks");
{
  const purposeOf = (r: { filters: [string, unknown][] }) => r.filters.find(([f]) => f === "eq:purpose")?.[1];
  const responses = {
    "select:consent_grants": (r: { filters: [string, unknown][] }) =>
      purposeOf(r) === "periodic_updates"
        ? { data: [{ org_id: ORG_A }, { org_id: ORG_B }], error: null }
        : { data: [{ org_id: ORG_A }], error: null }, // only A still lets Huntloop read its site
    "select:organizations": { data: [{ id: ORG_A, primary_domain: "www.acme.co" }], error: null },
    "rpc:kn_read_due": { data: true, error: null },
    "rpc:kn_enqueue_ingest": { data: "job-1", error: null },
  };
  const run = async () => {
    const { client, calls } = fakeClient(responses);
    setAdminClientForTests(client);
    const outcome = await HANDLERS.schedule_site_refresh!({
      scope: OrgScope.global() as never,
      payload: {},
      job: { id: "j", org_id: null, job_name: "schedule_site_refresh" } as never,
      now: new Date(),
    });
    setAdminClientForTests(null);
    return { calls, outcome };
  };

  const before = process.env.HUNTLOOP_KN_INGEST;
  delete process.env.HUNTLOOP_KN_INGEST;
  const off = await run();
  expect("with the shared-record reader off it reads nothing at all", off.calls.length === 0 && off.outcome.ok);

  process.env.HUNTLOOP_KN_INGEST = "on";
  const on = await run();
  const orgRead = on.calls.find((c) => c.table === "organizations");
  expect(
    "it looks up only companies that still allow reading their site",
    JSON.stringify(orgRead?.filters ?? []).includes(ORG_A) && !JSON.stringify(orgRead?.filters ?? []).includes(ORG_B),
    orgRead?.filters,
  );
  const due = on.calls.find((c) => c.verb === "rpc" && c.table === "kn_read_due");
  expect("asks whether the last read is a week old, for the bare domain", (due?.payload as { p_domain?: string; p_hours?: number })?.p_domain === "acme.co" && (due?.payload as { p_hours?: number })?.p_hours === 168, due?.payload);
  const asked = on.calls.find((c) => c.verb === "rpc" && c.table === "kn_enqueue_ingest");
  expect("and queues the read as the owner's own request", (asked?.payload as { p_reason?: string })?.p_reason === "owner_request", asked?.payload);
  expect("reporting one company asked for", on.outcome.ok && (on.outcome.result as { requested?: number })?.requested === 1, on.outcome);

  const fresh = fakeClient({ ...responses, "rpc:kn_read_due": { data: false, error: null } });
  setAdminClientForTests(fresh.client);
  await HANDLERS.schedule_site_refresh!({ scope: OrgScope.global() as never, payload: {}, job: { id: "j", org_id: null, job_name: "schedule_site_refresh" } as never, now: new Date() });
  setAdminClientForTests(null);
  expect("a site read within the week is not queued again", !fresh.calls.some((c) => c.table === "kn_enqueue_ingest"));

  if (before === undefined) delete process.env.HUNTLOOP_KN_INGEST;
  else process.env.HUNTLOOP_KN_INGEST = before;
}
