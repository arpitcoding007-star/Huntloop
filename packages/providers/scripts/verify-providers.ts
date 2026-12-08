/**
 * The provider seam, exercised without a network or a key.
 *
 * What is worth testing here is not "does fetch work". It is the set of
 * properties that would keep *looking* correct if they were quietly removed —
 * and every one of them is about money or about a lie:
 *
 *   · a refusal costs nothing and is never mistaken for an empty result;
 *   · a failure is never cached, so an outage does not become "no results"
 *     for a whole TTL;
 *   · a cache hit is recorded, so the hit rate is measurable;
 *   · the same question written two ways produces one cache key;
 *   · an address Apollo constructed from a pattern is `low` and unverified,
 *     because calling it anything else launders a guess into a finding and
 *     the bounce lands on the customer's sending domain;
 *   · a retry happens for transport and a rate limit, and does not happen for
 *     a rejected key — three attempts against a wrong credential is three
 *     times the noise for the same answer.
 *
 *   npm test --workspace @huntloop/providers
 */
import { requestHash } from "../src/cache.ts";
import { ProviderRefused, callProvider } from "../src/call.ts";
import { ProviderError, type RawCall } from "../src/contract.ts";
import { apolloAdapter, employeeRanges } from "../src/adapters/apollo.ts";
import { hunterAdapter } from "../src/adapters/hunter.ts";
import { zerobounceAdapter } from "../src/adapters/zerobounce.ts";
import { adapterFor, adaptersFor, configuredProviders, resetRegistryForTests } from "../src/registry.ts";
import { matchPerson, renderPage, searchWeb } from "../src/index.ts";
import { exaAdapter } from "../src/adapters/exa.ts";
import { firecrawlAdapter } from "../src/adapters/firecrawl.ts";

let failures = 0;
let checks = 0;

function ok(name: string) {
  checks++;
  console.log(`  ✓ ${name}`);
}

function fail(name: string, detail: unknown) {
  checks++;
  failures++;
  console.error(`  ✗ ${name}\n      ${String(detail).split("\n")[0]}`);
}

function expect(name: string, condition: boolean, detail: unknown = "expected true") {
  if (condition) ok(name);
  else fail(name, detail);
}

function expectEqual(name: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a === b) ok(name);
  else fail(name, `got ${a}, wanted ${b}`);
}

/* ── A database stand-in ─────────────────────────────────────────────────
   Implements the surface this package uses and nothing else, in the same
   shape as `packages/jobs/scripts/verify-jobs.ts`. `rows` is the cache. */

interface Recorded {
  table: string;
  verb: string;
  payload?: unknown;
}

function fakeDb(options: {
  cache?: { body: unknown; fetchedAt: string } | null;
  budget?: { allowed: boolean; used: number; limit: number | null; remaining: number | null };
  breakerOpenUntil?: string | null;
  credentialsBad?: boolean;
  /** 0050 applied: the budget is reserved rather than read. */
  reserves?: boolean;
} = {}) {
  const calls: Recorded[] = [];

  const chain = (record: Recorded, result: unknown) => {
    const c: Record<string, unknown> = {};
    for (const method of ["eq", "gt", "gte", "lt", "is", "in", "order", "limit", "select"]) {
      c[method] = () => c;
    }
    c.maybeSingle = () => c;
    c.single = () => c;
    c.insert = (rows: unknown) => { record.verb = "insert"; record.payload = rows; return c; };
    c.upsert = (rows: unknown) => { record.verb = "upsert"; record.payload = rows; return c; };
    c.update = (v: unknown) => { record.verb = "update"; record.payload = v; return c; };
    c.delete = () => { record.verb = "delete"; return c; };
    c.then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
    return c;
  };

  const client = {
    from(table: string) {
      const record: Recorded = { table, verb: "from" };
      calls.push(record);

      if (table === "provider_cache") {
        const cached = options.cache;
        return chain(
          record,
          cached
            ? { data: { body: cached.body, fetched_at: cached.fetchedAt, expires_at: cached.fetchedAt }, error: null }
            : { data: null, error: null },
        );
      }
      if (table === "provider_breakers") {
        return chain(record, {
          data: options.breakerOpenUntil ? { open_until: options.breakerOpenUntil } : null,
          error: null,
        });
      }
      if (table === "provider_accounts") {
        return chain(record, {
          data: options.credentialsBad
            ? { credential_status: "invalid", is_enabled: true }
            : { credential_status: "valid", is_enabled: true },
          error: null,
        });
      }
      return chain(record, { data: null, error: null });
    },
    rpc(fn: string, args: unknown) {
      calls.push({ table: fn, verb: "rpc", payload: args });
      if (fn === "provider_budget_state" || (fn === "reserve_provider_credit" && options.reserves)) {
        const b = options.budget ?? { allowed: true, used: 0, limit: null, remaining: null };
        return Promise.resolve({ data: [b], error: null });
      }
      return Promise.resolve({ data: null, error: null });
    },
  };

  /* eslint-disable-next-line @typescript-eslint/no-explicit-any --
     The stand-in implements the surface this package uses and nothing else. */
  return { db: client as any, calls };
}

const ORG = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

/** The ledger row a call produced, as recorded through the RPC. */
function ledger(calls: Recorded[]): Array<Record<string, unknown>> {
  return calls
    .filter((c) => c.table === "record_provider_call")
    .map((c) => c.payload as Record<string, unknown>);
}

function base<T>(db: unknown, run: () => Promise<RawCall<T>>, over: Record<string, unknown> = {}) {
  return {
    /* eslint-disable-next-line @typescript-eslint/no-explicit-any -- stand-in */
    db: db as any,
    orgId: ORG,
    capability: "company.search" as const,
    provider: "testvendor",
    requestHash: "hash1",
    ttl: 1000,
    entity: null,
    run,
    fromCache: (b: unknown) => b as T,
    toCache: (d: T) => d,
    ...over,
  };
}

/* ════ The cache key ═════════════════════════════════════════════════════ */

console.log("\ncache — the same question written two ways is one key");
{
  // Key order. `JSON.stringify` preserves insertion order, so without
  // canonicalization these hash differently while being the same query — and
  // the cache would silently never hit.
  const a = requestHash("company.search", "apollo", { industries: ["a"], locations: ["b"] });
  const b = requestHash("company.search", "apollo", { locations: ["b"], industries: ["a"] });
  expect("object key order does not change the key", a === b);

  // Array order. A filter list is a set; a user reordering chips in the UI
  // must not produce a second paid call.
  const c = requestHash("company.search", "apollo", { industries: ["a", "b"] });
  const d = requestHash("company.search", "apollo", { industries: ["b", "a"] });
  expect("filter order does not change the key", c === d);

  const e = requestHash("company.search", "apollo", { industries: ["a"], keywords: null });
  const f = requestHash("company.search", "apollo", { industries: ["a"] });
  expect("an explicit null and an omitted field are the same question", e === f);

  const g = requestHash("company.search", "apollo", { industries: ["a"] });
  const h = requestHash("company.search", "apollo", { industries: ["a", "c"] });
  expect("but a different filter is a different key", g !== h);

  const i = requestHash("company.search", "apollo", { x: 1 });
  const j = requestHash("company.search", "other", { x: 1 });
  expect("and swapping the provider is a different key", i !== j);

  const k = requestHash("company.enrich", "apollo", { x: 1 });
  expect("as is asking a different capability", i !== k);
}

/* ════ The order of operations ═══════════════════════════════════════════ */

console.log("\ncall — five of the eight steps exist to not spend money");
{
  const { db, calls } = fakeDb({ breakerOpenUntil: new Date(Date.now() + 60_000).toISOString() });
  let ran = false;
  try {
    await callProvider(base(db, async () => { ran = true; return { data: { items: [] }, credits: 5, httpStatus: 200 }; }));
    fail("an open breaker refuses before calling", "did not throw");
  } catch (e) {
    expect("an open breaker refuses before calling", e instanceof ProviderRefused);
    expect("and does not call the provider", !ran);
    const row = ledger(calls)[0];
    expect("the refusal is recorded", row?.p_outcome === "refused");
    expect("costing nothing", row?.p_credits === 0);
  }
}

{
  const { db, calls } = fakeDb({
    budget: { allowed: false, used: 100, limit: 100, remaining: 0 },
  });
  let ran = false;
  try {
    await callProvider(base(db, async () => { ran = true; return { data: { items: [] }, credits: 5, httpStatus: 200 }; }));
    fail("an exhausted budget refuses before calling", "did not throw");
  } catch (e) {
    expect("an exhausted budget refuses before calling", e instanceof ProviderRefused);
    expect("and does not call the provider", !ran);
    expect(
      "the reason names the budget, not a generic failure",
      e instanceof ProviderRefused && e.meta.refusal === "budget_exhausted",
    );
    expect("costing nothing", ledger(calls)[0]?.p_credits === 0);
  }
}

console.log("\ncall — the budget is reserved, then settled (PROV-015)");
{
  const { db, calls } = fakeDb({ reserves: true });
  await callProvider(base(db, async () => ({ data: { items: [1] }, credits: 3, httpStatus: 200 })));
  const names = calls.filter((c) => c.verb === "rpc").map((c) => c.table);
  expect("the credit is reserved, not just read", names.includes("reserve_provider_credit") && !names.includes("provider_budget_state"));
  expect(
    "and handed back after the ledger counted the real spend",
    names.indexOf("record_provider_call") < names.indexOf("settle_provider_credit"),
  );
}
{
  const { db, calls } = fakeDb({ reserves: true });
  try {
    await callProvider(base(db, async () => { throw new ProviderError("testvendor", "bad request", { retryable: false, httpStatus: 400 }); }));
  } catch { /* expected */ }
  expect(
    "a failed call gives its reservation back too",
    calls.some((c) => c.verb === "rpc" && c.table === "settle_provider_credit"),
  );
}
{
  const { db, calls } = fakeDb({ reserves: true, budget: { allowed: false, used: 10, limit: 10, remaining: 0 } });
  try {
    await callProvider(base(db, async () => ({ data: { items: [] }, credits: 1, httpStatus: 200 })));
  } catch { /* expected */ }
  expect(
    "a refused reservation holds nothing, so nothing is settled",
    !calls.some((c) => c.verb === "rpc" && c.table === "settle_provider_credit"),
  );
}

console.log("\ncall — the reservation is the call's cost, not one credit (HL-1605)");
{
  const { db, calls } = fakeDb({ reserves: true });
  await callProvider({ ...base(db, async () => ({ data: { items: [1] }, credits: 2, httpStatus: 200 })), credits: 2 });
  const reserve = calls.find((c) => c.verb === "rpc" && c.table === "reserve_provider_credit");
  const settle = calls.find((c) => c.verb === "rpc" && c.table === "settle_provider_credit");
  expect("a two-credit call reserves two", (reserve?.payload as { p_credits?: number })?.p_credits === 2);
  expect("and hands two back after the ledger", (settle?.payload as { p_reserved?: number })?.p_reserved === 2);
}
{
  /* A database at 0050: the three-argument function is missing, the
     two-argument one is not. Still a reservation, of one. */
  const { db, calls } = fakeDb({ reserves: true });
  const rpc = db.rpc;
  db.rpc = (fn: string, args: Record<string, unknown>) =>
    fn === "reserve_provider_credit" && "p_credits" in args
      ? (calls.push({ table: fn, verb: "rpc", payload: args }), Promise.resolve({ data: null, error: { code: "PGRST202", message: "not found" } }))
      : rpc(fn, args);
  await callProvider({ ...base(db, async () => ({ data: { items: [1] }, credits: 2, httpStatus: 200 })), credits: 2 });
  const reserves = calls.filter((c) => c.verb === "rpc" && c.table === "reserve_provider_credit");
  const settle = calls.find((c) => c.verb === "rpc" && c.table === "settle_provider_credit");
  expect("before 0052 it falls back to the two-argument reservation", reserves.length === 2 && !("p_credits" in (reserves[1]!.payload as object)));
  expect("which held one credit, so one is handed back", (settle?.payload as { p_reserved?: number })?.p_reserved === 1);
}
{
  const { apolloAdapter: apollo } = await import("../src/adapters/apollo.ts");
  expect("Apollo declares a person match at two credits", apollo("k").credits?.["person.match"] === 2);
}

console.log("\ncall — a cached answer is served before the budget is consulted");
{
  // Deliberate ordering. A cached answer cost nothing to serve, so refusing
  // it for lack of budget would deny a customer data they already paid for.
  const { db, calls } = fakeDb({
    cache: { body: { items: [{ providerId: "1" }] }, fetchedAt: new Date().toISOString() },
    budget: { allowed: false, used: 100, limit: 100, remaining: 0 },
  });
  let ran = false;
  const result = await callProvider(
    base<{ items: unknown[] }>(db, async () => { ran = true; return { data: { items: [] }, credits: 5, httpStatus: 200 }; }),
  );
  expect("a cache hit is served even with the budget exhausted", result.meta.outcome === "cache_hit");
  expect("without calling the provider", !ran);
  expect("with one item", result.data.items.length === 1);

  // Without this row the hit rate is unmeasurable, and an unmeasured cache is
  // indistinguishable from a broken one.
  const row = ledger(calls)[0];
  expect("a cache hit still writes a ledger row", row?.p_outcome === "cache_hit");
  expect("recording zero credits", row?.p_credits === 0);
}

/* ════ Outcomes ══════════════════════════════════════════════════════════ */

console.log("\ncall — empty, partial and failed are three different facts");
{
  const { db, calls } = fakeDb();
  const result = await callProvider(
    base<{ items: unknown[] }>(db, async () => ({ data: { items: [] }, credits: 1, httpStatus: 200 })),
  );
  expect("a provider that looked and found nothing is `empty`", result.meta.outcome === "empty");
  expect("and it cost a credit, because it was asked", ledger(calls)[0]?.p_credits === 1);
}

{
  const { db } = fakeDb();
  const result = await callProvider(
    base<{ items: unknown[] }>(db, async () => ({
      data: { items: [{ a: 1 }] }, credits: 1, httpStatus: 200, partial: true,
    })),
  );
  // The distinction the whole discovery design rests on: `partial` is a
  // resumable success, not a failure and not completeness.
  expect("a provider that returned less than asked is `partial`", result.meta.outcome === "partial");
  expect("and the data is real", result.data.items.length === 1);
}

console.log("\ncall — a failure is never cached");
{
  const { db, calls } = fakeDb();
  try {
    await callProvider(
      base(db, async () => {
        throw new ProviderError("testvendor", "boom", { httpStatus: 500, retryable: false });
      }),
    );
    fail("a provider failure throws", "did not throw");
  } catch {
    ok("a provider failure throws");
  }

  const row = ledger(calls)[0];
  expect("it is recorded as failed", row?.p_outcome === "failed");
  expect("costing nothing, because nothing was delivered", row?.p_credits === 0);

  // The important half. An outage cached as "no results" would be served for
  // the whole TTL, and a customer would spend a day looking at an empty
  // market that is not empty.
  expect(
    "and nothing was written to the cache",
    !calls.some((c) => c.table === "provider_cache" && c.verb === "upsert"),
  );
}

/* ════ Retries ═══════════════════════════════════════════════════════════ */

console.log("\ncall — retried for transport and rate limits, not for a bad key");
{
  const { db } = fakeDb();
  let attempts = 0;
  const result = await callProvider(
    base<{ items: unknown[] }>(db, async () => {
      attempts++;
      if (attempts < 3) throw new ProviderError("testvendor", "fetch failed", { retryable: true });
      return { data: { items: [{ a: 1 }] }, credits: 1, httpStatus: 200 };
    }),
  );
  expect("a transport failure is retried", attempts === 3);
  expect("and the eventual success is returned", result.meta.outcome === "ok");
  expect("with the attempt count recorded", result.meta.attempts === 3);
}

{
  const { db, calls } = fakeDb();
  let attempts = 0;
  try {
    await callProvider(
      base(db, async () => {
        attempts++;
        throw new ProviderError("testvendor", "rate limited", { httpStatus: 429, rateLimited: true });
      }),
    );
  } catch { /* expected */ }
  /* PRV-002: left to the job queue, which retries minutes later. */
  expect("a rate limit is not retried inside the call", attempts === 1);
  expect(
    "and recorded as rate_limited rather than failed",
    ledger(calls)[0]?.p_outcome === "rate_limited",
  );
}

{
  const { db } = fakeDb();
  let attempts = 0;
  try {
    await callProvider(
      base(db, async () => {
        attempts++;
        throw new ProviderError("testvendor", "rejected the API key", { httpStatus: 401, retryable: false });
      }),
    );
  } catch { /* expected */ }
  // Three attempts against a wrong credential is three times the noise for
  // the same answer, and buries the real failures in the log.
  expect("a rejected key is not retried", attempts === 1);
}

/* ════ The Apollo mapping ════════════════════════════════════════════════ */

console.log("\napollo — email_status is the most important mapping in the package");
{
  const original = globalThis.fetch;
  const respond = (body: unknown, status = 200) => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })) as typeof fetch;
  };

  const adapter = apolloAdapter("test-key");

  respond({ person: { id: "p1", first_name: "A", last_name: "B", email: "a@acme.com", email_status: "verified" } });
  const verified = await adapter.matchPerson!({
    firstName: "A", lastName: "B", title: null, companyDomain: "acme.com", companyName: "Acme",
  });
  const vEmail = verified.data?.contacts.find((c) => c.kind === "email");
  expect("a verified address is high confidence", vEmail?.confidence === "high");
  expect("and marked verified", vEmail?.verified === true);

  // THE test. Apollo returns addresses constructed from a company's pattern.
  // Calling one of those anything above `low`, or `verified`, would launder a
  // guess into a finding — and the bounce lands on the customer's domain.
  for (const status of ["guessed", "unavailable", "extrapolated", "likely_to_engage", undefined]) {
    respond({ person: { id: "p1", first_name: "A", last_name: "B", email: "a@acme.com", email_status: status } });
    const guessed = await adapter.matchPerson!({
      firstName: "A", lastName: "B", title: null, companyDomain: "acme.com", companyName: "Acme",
    });
    const gEmail = guessed.data?.contacts.find((c) => c.kind === "email");
    if (gEmail?.confidence !== "low" || gEmail?.verified !== false) {
      fail(`email_status "${status}" is low and unverified`, JSON.stringify(gEmail));
    } else {
      ok(`email_status "${status}" is low and unverified`);
    }
  }

  // PROV-005: Apollo's stand-in for an address it has not sold us.
  respond({ person: { id: "p1", first_name: "A", last_name: "B", email: "email_not_unlocked@domain.com", email_status: "verified" } });
  const locked = await adapter.matchPerson!({
    firstName: "A", lastName: "B", title: null, companyDomain: "acme.com", companyName: "Acme",
  });
  expect(
    "a locked placeholder address is dropped, not stored",
    !locked.data?.contacts.some((c) => c.kind === "email"),
  );

  console.log("\napollo — a social profile never becomes a company identity");
  respond({
    organizations: [
      { id: "o1", name: "Acme", primary_domain: "acme.com" },
      // Providers return these as websites. If it canonicalized to
      // linkedin.com, every such company would resolve to one row.
      { id: "o2", name: "Globex", website_url: "https://www.linkedin.com/company/globex" },
      // No id: not a company. Counted as `invalid` by the runner, which is
      // how "this provider returns junk" becomes measurable.
      { name: "Nameless" },
    ],
    pagination: { total_entries: 3, total_pages: 1, page: 1 },
  });
  const search = await adapter.searchCompanies!({
    keywords: [], industries: [], locations: [], employeeMin: null, employeeMax: null,
    revenueBands: [], technologies: [], excludeDomains: [], cursor: null, limit: 25,
  });
  expectEqual("a row with no id is dropped", search.data.items.length, 2);
  expectEqual("a real domain survives", search.data.items[0]?.domain, "acme.com");
  expect("a linkedin URL becomes a null domain, not linkedin.com", search.data.items[1]?.domain === null);
  expect("the provider's total is passed through", search.data.total === 3);
  expect("a single complete page is not partial", search.data.partial === false);
  expect("and offers no cursor", search.data.cursor === null);

  respond({
    organizations: [{ id: "o1", name: "Acme", primary_domain: "acme.com" }],
    pagination: { total_entries: 500, total_pages: 20, page: 1 },
  });
  const paged = await adapter.searchCompanies!({
    keywords: [], industries: [], locations: [], employeeMin: null, employeeMax: null,
    revenueBands: [], technologies: [], excludeDomains: [], cursor: null, limit: 25,
  });
  expect("more pages means partial", paged.data.partial === true);
  expectEqual("with a resumable cursor", paged.data.cursor, "2");

  console.log("\napollo — errors are classified so retries are correct");
  respond({}, 401);
  try {
    await adapter.searchCompanies!({
      keywords: [], industries: [], locations: [], employeeMin: null, employeeMax: null,
      revenueBands: [], technologies: [], excludeDomains: [], cursor: null, limit: 25,
    });
    fail("a 401 throws", "did not throw");
  } catch (e) {
    expect("a 401 throws", e instanceof ProviderError);
    expect("and is not retryable", e instanceof ProviderError && !e.retryable);
    expect(
      "and says the key was rejected, not that there were no results",
      e instanceof ProviderError && /rejected the API key/.test(e.message),
    );
  }

  respond({}, 429);
  try {
    await adapter.searchCompanies!({
      keywords: [], industries: [], locations: [], employeeMin: null, employeeMax: null,
      revenueBands: [], technologies: [], excludeDomains: [], cursor: null, limit: 25,
    });
    fail("a 429 throws", "did not throw");
  } catch (e) {
    expect("a 429 is rate-limited and retryable", e instanceof ProviderError && e.rateLimited && e.retryable);
  }

  respond({}, 503);
  try {
    await adapter.searchCompanies!({
      keywords: [], industries: [], locations: [], employeeMin: null, employeeMax: null,
      revenueBands: [], technologies: [], excludeDomains: [], cursor: null, limit: 25,
    });
    fail("a 503 throws", "did not throw");
  } catch (e) {
    expect("a 5xx is retryable", e instanceof ProviderError && e.retryable);
  }

  globalThis.fetch = original;
}

console.log("\napollo — job postings become citable hiring signals");
{
  const original = globalThis.fetch;
  let capturedUrl: string | null = null;
  let capturedMethod: string | null = null;
  const respond = (body: unknown, status = 200) => {
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      capturedUrl = String(url);
      capturedMethod = init?.method ?? null;
      return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    }) as typeof fetch;
  };

  const adapter = apolloAdapter("test-key");

  const noId = await adapter.searchSignals!({
    companyDomain: "acme.com", companyName: "Acme", companyProviderId: null,
    kinds: ["hiring"], cursor: null, limit: 25,
  });
  expectEqual("no provider id means no call and no cost", noId.credits, 0);
  expectEqual("and an empty, non-partial result — not an error", noId.data.items.length, 0);

  respond({
    job_postings: [
      { id: "j1", title: "Senior AE", department: "Sales", city: "Austin", state: "TX", country: "US",
        url: "https://apollo.io/jobs/j1", posted_at: "2026-09-01" },
      { title: "" }, // no title: not a citable posting
      { id: "j3" },  // no title at all: same
    ],
    pagination: { total_entries: 1, total_pages: 1, page: 1 },
  });
  const found = await adapter.searchSignals!({
    companyDomain: "acme.com", companyName: "Acme", companyProviderId: "org_1",
    kinds: ["hiring"], cursor: null, limit: 25,
  });
  expectEqual("a titleless posting is dropped", found.data.items.length, 1);
  expectEqual("kind is always hiring for this endpoint", found.data.items[0]?.kind, "hiring");
  expectEqual("location joins city, state, country", found.data.items[0]?.location, "Austin, TX, US");
  expectEqual("the listing URL survives, for a real citation", found.data.items[0]?.url, "https://apollo.io/jobs/j1");
  expect("this is a GET, unlike every other Apollo call in this adapter", capturedMethod === "GET");
  expect("against the organization-scoped job-postings resource", (capturedUrl ?? "").includes("/organizations/org_1/job_postings"));
  expectEqual("the provider's own total is passed through", found.data.total, 1);
  expectEqual("one complete page is not partial", found.data.partial, false);

  globalThis.fetch = original;
}

console.log("\napollo — a numeric range becomes a superset of bands, never a subset");
{
  // A superset is filtered at our end, where the exclusion is visible with a
  // reason. A subset would silently drop companies the customer asked for.
  expectEqual("40–60 spans the two bands it touches", employeeRanges(40, 60), ["21,50", "51,100"]);
  expectEqual("an open top reaches the last band", employeeRanges(10001, null).length, 1);
  expectEqual("no range asks for no filter", employeeRanges(null, null), []);
  expect("an open bottom starts at the first band", employeeRanges(null, 10)[0] === "1,10");
}

/* ════ Hunter and ZeroBounce ═════════════════════════════════════════════ */

console.log("\nhunter — a derived address is never called verified");
{
  const original = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ data: { email: "a@acme.com", score: 97 } }), { status: 200 })) as typeof fetch;

  const result = await hunterAdapter("k").matchPerson!({
    firstName: "A", lastName: "B", title: null, companyDomain: "acme.com", companyName: "Acme",
  });
  const email = result.data?.contacts[0];
  expect("a high score is high confidence", email?.confidence === "high");
  // Hunter's score is confidence in a derivation, not an observation that the
  // mailbox exists. `verified` is reserved for something a verifier asserted.
  expect("but never verified", email?.verified === false);
  expect("the raw score is kept, attributed", (result.data?.raw as { score?: number })?.score === 97);
  expect("and the synthesised id is obviously not a Hunter id", result.data?.providerId.startsWith("email:") === true);

  globalThis.fetch = (async () => new Response("{}", { status: 404 })) as typeof fetch;
  const nothing = await hunterAdapter("k").matchPerson!({
    firstName: "A", lastName: "B", title: null, companyDomain: "acme.com", companyName: "Acme",
  });
  expect("a 404 is an answer, not a failure", nothing.data === null);

  globalThis.fetch = (async () => new Response(JSON.stringify({ data: { email: null } }), { status: 200 })) as typeof fetch;
  const empty = await hunterAdapter("k").matchPerson!({
    firstName: "A", lastName: "B", title: null, companyDomain: "acme.com", companyName: "Acme",
  });
  expect("a data object with no email is also an answer", empty.data === null);

  globalThis.fetch = original;
}

console.log("\ncall — PROD-207: an operator pause stops paid calls, not cached ones");
{
  const { db, calls } = fakeDb({ reserves: true });
  const rpc = db.rpc;
  db.rpc = (fn: string, args: Record<string, unknown>) =>
    fn === "platform_paused" ? Promise.resolve({ data: "Vendor incident", error: null }) : rpc(fn, args);
  let ran = false;
  try {
    await callProvider(base(db, async () => { ran = true; return { data: { items: [1] }, credits: 1, httpStatus: 200 }; }));
    fail("a paused call is refused", "it ran");
  } catch (e) {
    expect("a paused call is refused, with the operator's reason", e instanceof ProviderRefused && e.meta.refusal === "paused" && /Vendor incident/.test(e.message));
  }
  expect("the vendor is never called", !ran);
  expect("and nothing is reserved", !calls.some((c) => c.verb === "rpc" && c.table === "reserve_provider_credit"));
}
{
  const { db } = fakeDb({ cache: { body: { items: [7] }, fetchedAt: new Date().toISOString() } });
  const rpc = db.rpc;
  db.rpc = (fn: string, args: Record<string, unknown>) =>
    fn === "platform_paused" ? Promise.resolve({ data: "Vendor incident", error: null }) : rpc(fn, args);
  const result = await callProvider(base(db, async () => ({ data: { items: [1] }, credits: 1, httpStatus: 200 })));
  expect("a cached answer is still served while paused (it costs nothing)", result.meta.outcome === "cache_hit");
}

console.log("\nPROV-301 — a response we do not understand is a failure, not an empty answer");
{
  const original = globalThis.fetch;
  const person = { firstName: "A", lastName: "B", title: null, companyDomain: "acme.com", companyName: "Acme" };
  const shapeError = async (label: string, run: () => Promise<unknown>) => {
    try {
      await run();
      fail(label, "returned instead of throwing");
    } catch (e) {
      expect(label, e instanceof ProviderError && !e.retryable && /unexpected response shape/.test(e.message));
    }
  };

  globalThis.fetch = (async () => new Response(JSON.stringify({ people: [] }), { status: 200 })) as typeof fetch;
  await shapeError("Apollo: a 200 without a `person` key throws, not 'no match'", () => apolloAdapter("k").matchPerson!(person));
  globalThis.fetch = (async () => new Response(JSON.stringify({ person: null }), { status: 200 })) as typeof fetch;
  const noMatch = await apolloAdapter("k").matchPerson!(person);
  expect("Apollo: `person: null` is still a real no-match", noMatch.data === null);

  globalThis.fetch = (async () => new Response(JSON.stringify({ result: "ok" }), { status: 200 })) as typeof fetch;
  await shapeError("Hunter: a 200 without `data` throws, not 'no match'", () => hunterAdapter("k").matchPerson!(person));

  /* Through callProvider: not cached, and no credits on the ledger. */
  const { db, calls } = fakeDb();
  globalThis.fetch = (async () => new Response(JSON.stringify({ people: [] }), { status: 200 })) as typeof fetch;
  try {
    await callProvider({ ...base(db, () => apolloAdapter("k").matchPerson!(person)), capability: "person.match" as const });
  } catch { /* expected */ }
  expect("and through the call plumbing it is recorded failed, with 0 credits", ledger(calls)[0]?.p_outcome === "failed" && ledger(calls)[0]?.p_credits === 0);
  expect("and is not cached", !calls.some((c) => c.table === "provider_cache" && (c.verb === "upsert" || c.verb === "insert")));

  /* PROV-101: the same rule for people search, job postings and enrichment. */
  const unrecognised = async (label: string, run: () => Promise<unknown>) => {
    try {
      await run();
      fail(label, "returned instead of throwing");
    } catch (e) {
      expect(label, e instanceof ProviderError && !e.retryable && /unrecognised/.test(e.message), String(e));
    }
  };
  globalThis.fetch = (async () => new Response(JSON.stringify({ message: "maintenance" }), { status: 200 })) as typeof fetch;
  await unrecognised("Apollo: a people search 200 with no people, contacts or pagination throws (PROV-101)", () =>
    apolloAdapter("k").searchPeople!({ companyDomain: "acme.com", companyProviderId: null, titles: [], seniorities: [], departments: [], cursor: null, limit: 10 } as never),
  );
  await unrecognised("Apollo: a job-postings 200 with no list and no pagination throws, not 'not hiring'", () =>
    apolloAdapter("k").searchSignals!({ companyDomain: null, companyName: null, companyProviderId: "org1", kinds: ["hiring"], cursor: null, limit: 10 } as never),
  );
  globalThis.fetch = (async () => new Response(JSON.stringify({ error: "invalid domain" }), { status: 200 })) as typeof fetch;
  await unrecognised("Apollo: an enrichment 200 that names an error throws, not 'no such company'", () =>
    apolloAdapter("k").enrichCompany!({ domain: "acme.com", name: null, providerId: null }),
  );
  globalThis.fetch = (async () => new Response(JSON.stringify({ pagination: { total_entries: 0, total_pages: 0 } }), { status: 200 })) as typeof fetch;
  const nobody = await apolloAdapter("k").searchPeople!({ companyDomain: "acme.com", companyProviderId: null, titles: [], seniorities: [], departments: [], cursor: null, limit: 10 } as never);
  expect("and a real empty people search (pagination, no rows) is still an answer", nobody.data.items.length === 0);
  globalThis.fetch = (async () => new Response(JSON.stringify({}), { status: 200 })) as typeof fetch;
  const miss = await apolloAdapter("k").enrichCompany!({ domain: "acme.com", name: null, providerId: null });
  expect("and an empty enrichment object stays a miss", miss.data === null);

  globalThis.fetch = original;
}

console.log("\nzerobounce — every ambiguous status rounds down");
{
  const original = globalThis.fetch;
  const cases: Array<[string, string]> = [
    ["valid", "deliverable"],
    ["invalid", "undeliverable"],
    // Technically deliverable, and sending to one is how a domain gets
    // blocklisted. The question being asked is "should we send".
    ["spamtrap", "undeliverable"],
    ["do_not_mail", "undeliverable"],
    ["catch-all", "risky"],
    ["abuse", "risky"],
    ["unknown", "unknown"],
    // A status we have not seen is not a yes.
    ["something_new", "unknown"],
  ];

  let bad = 0;
  for (const [input, expected] of cases) {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ status: input }), { status: 200 })) as typeof fetch;
    const result = await zerobounceAdapter("k").verifyEmail!("a@acme.com");
    if (result.data !== expected) {
      fail(`"${input}" maps to ${expected}`, `got ${result.data}`);
      bad++;
    }
  }
  if (bad === 0) ok(`${cases.length} verification statuses map conservatively`);

  globalThis.fetch = original;
}

console.log("\nfirecrawl — renders JavaScript pages, never past a site's refusal");
{
  const sent: Array<{ url: string; body: Record<string, unknown> | null; auth: string | null }> = [];
  const answer = (payload: unknown, status = 200) =>
    (async (input: string | URL | Request, init?: RequestInit) => {
      sent.push({
        url: String(input),
        body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null,
        auth: new Headers(init?.headers).get("authorization"),
      });
      return new Response(typeof payload === "string" ? payload : JSON.stringify(payload), { status });
    }) as typeof fetch;

  {
    sent.length = 0;
    const adapter = firecrawlAdapter(
      "fc-test",
      answer({ success: true, data: { markdown: "# Pricing\n\nPro is $49 a month.", metadata: { title: "Pricing", url: "https://acme.co/pricing", statusCode: 200, proxyUsed: "basic", creditsUsed: 1 } } }),
    );
    const result = await adapter.renderPage!({ url: "https://acme.co/pricing", fresh: false });
    expectEqual("a rendered page comes back as Markdown with the site's status", [result.data.markdown.startsWith("# Pricing"), result.data.status, result.data.title, result.credits], [true, 200, "Pricing", 1]);
    const body = sent[0]?.body ?? {};
    expect("it calls the v2 scrape endpoint with the key as a bearer token", sent[0]?.url === "https://api.firecrawl.dev/v2/scrape" && sent[0]?.auth === "Bearer fc-test", sent[0]);
    expectEqual("Markdown only, main content only", [body.formats, body.onlyMainContent], [["markdown"], true]);
    expect("the proxy is pinned to basic: no enhanced retries past a 401/403/429", body.proxy === "basic", body);
    expect("a normal render may use the vendor's day-old copy", body.maxAge === 24 * 60 * 60 * 1000, body);
    await adapter.renderPage!({ url: "https://acme.co/pricing", fresh: true });
    expect("a fresh render (page-change scans) asks for no cached copy", sent[1]?.body?.maxAge === 0, sent[1]?.body);
  }

  {
    const adapter = firecrawlAdapter(
      "k",
      answer({ success: true, data: { markdown: "content behind bot protection", metadata: { statusCode: 200, proxyUsed: "stealth" } } }),
    );
    const thrown = await adapter.renderPage!({ url: "https://blocked.example/", fresh: false }).then(() => null, (e: unknown) => e);
    expect("a page fetched through an enhanced proxy is discarded, not returned", thrown instanceof ProviderError && !thrown.retryable && /proxy/.test(thrown.message), thrown);
  }

  {
    const adapter = firecrawlAdapter("k", answer({ success: true, data: { markdown: "Access denied", metadata: { statusCode: 403, proxyUsed: "basic" } } }));
    const result = await adapter.renderPage!({ url: "https://refuses.example/", fresh: false });
    expect("a site's own 403 is reported as a 403, not as content", result.data.status === 403, result.data);
  }

  {
    const cases: Array<[number, (e: ProviderError) => boolean, string]> = [
      [429, (e) => e.rateLimited, "a 429 is a rate limit"],
      [402, (e) => !e.retryable && /credits/.test(e.message), "a 402 means the account is out of credits, not retryable"],
      [401, (e) => !e.retryable && /key/.test(e.message), "a 401 is a rejected key"],
      [500, (e) => e.retryable, "a 5xx is retryable"],
      [408, (e) => e.retryable, "a 408 (the vendor's browser timed out) is retryable"],
    ];
    for (const [status, test, name] of cases) {
      const thrown = await firecrawlAdapter("k", answer({ success: false, error: "x" }, status)).renderPage!({ url: "https://acme.co/", fresh: false }).then(() => null, (e: unknown) => e);
      expect(name, thrown instanceof ProviderError && test(thrown), thrown);
    }
  }

  {
    const good = await firecrawlAdapter("k", answer({ success: true, data: { remainingCredits: 812 } })).verifyCredentials();
    expect("verifyCredentials reads the free credit-usage endpoint and reports what remains", good.ok && /812/.test(good.detail), good);
    const bad = await firecrawlAdapter("k", answer({ success: false, error: "Unauthorized" }, 401)).verifyCredentials();
    expect("and says so when the key is rejected", !bad.ok, bad);
  }

  {
    /* Through the public function: the cache and the plan allowance. */
    const { db, calls } = fakeDb({ reserves: true });
    const original = globalThis.fetch;
    globalThis.fetch = answer({ success: true, data: { markdown: "Readable", metadata: { statusCode: 200, proxyUsed: "basic" } } });
    const savedKey = process.env.FIRECRAWL_API_KEY;
    process.env.FIRECRAWL_API_KEY = "k";
    resetRegistryForTests();
    const result = await renderPage({ db, orgId: ORG }, { url: "https://acme.co/", fresh: false });
    expect("renderPage routes web.render to the configured renderer", result.meta.provider === "firecrawl" && result.data.markdown === "Readable", result.meta);
    const reserve = calls.find((c) => c.table === "reserve_provider_credit")?.payload as Record<string, unknown> | undefined;
    expect("its spend counts against the plan's render allowance, not enrich (0097)", reserve?.p_metric === "render", reserve);
    expect("a readable render is cached for the org", calls.some((c) => c.table === "provider_cache" && c.verb === "upsert"));

    const refused = fakeDb({ reserves: true });
    globalThis.fetch = answer({ success: true, data: { markdown: "Forbidden", metadata: { statusCode: 403, proxyUsed: "basic" } } });
    await renderPage({ db: refused.db, orgId: ORG }, { url: "https://refuses.example/", fresh: false });
    expect("a refused page is not cached: tomorrow it may be readable", !refused.calls.some((c) => c.table === "provider_cache" && c.verb === "upsert"));

    const fresh = fakeDb({ reserves: true, cache: { body: { url: "https://acme.co/", title: null, markdown: "old", status: 200 }, fetchedAt: new Date().toISOString() } });
    globalThis.fetch = answer({ success: true, data: { markdown: "new", metadata: { statusCode: 200, proxyUsed: "basic" } } });
    const freshResult = await renderPage({ db: fresh.db, orgId: ORG }, { url: "https://acme.co/", fresh: true });
    expect("a fresh render skips the cache and pays for today's page", freshResult.data.markdown === "new" && freshResult.meta.outcome === "ok", freshResult.meta);

    globalThis.fetch = original;
    if (savedKey === undefined) delete process.env.FIRECRAWL_API_KEY;
    else process.env.FIRECRAWL_API_KEY = savedKey;
    resetRegistryForTests();
  }
}

console.log("\nexa — plain-language company search, candidates only");
{
  const sent: Array<{ url: string; body: Record<string, unknown> | null; key: string | null }> = [];
  const answer = (payload: unknown, status = 200) =>
    (async (input: string | URL | Request, init?: RequestInit) => {
      sent.push({
        url: String(input),
        body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null,
        key: new Headers(init?.headers).get("x-api-key"),
      });
      return new Response(typeof payload === "string" ? payload : JSON.stringify(payload), { status });
    }) as typeof fetch;

  {
    sent.length = 0;
    const adapter = exaAdapter(
      "exa-test",
      answer({
        requestId: "r1",
        results: [
          { url: "https://northwind.co/", title: "Northwind | Cold chain software", publishedDate: null },
          { url: "javascript:alert(1)", title: "bad" },
          { title: "no url" },
        ],
      }),
    );
    const result = await adapter.searchWeb!({ query: "cold chain logistics software", category: "company", excludeDomains: ["acme.co"], limit: 200 });
    expectEqual("results are URLs and titles; anything without a web address is dropped", result.data.map((r) => r.url), ["https://northwind.co/"]);
    const body = sent[0]?.body ?? {};
    expect("it calls /search with the key in x-api-key", sent[0]?.url === "https://api.exa.ai/search" && sent[0]?.key === "exa-test", sent[0]);
    expectEqual("company category, auto type, capped results, exclusions pushed down", [body.category, body.type, body.numResults, body.excludeDomains], ["company", "auto", 25, ["acme.co"]]);
    expect("no contents, summaries or deep search are asked for (each is billed on top)", !("contents" in body) && !String(body.type).startsWith("deep"), body);
    expectEqual("one credit per search", result.credits, 1);
  }

  {
    const cases: Array<[number, (e: ProviderError) => boolean, string]> = [
      [429, (e) => e.rateLimited, "a 429 is a rate limit"],
      [402, (e) => !e.retryable && /credits|budget/.test(e.message), "a 402 means out of credits or over budget, not retryable"],
      [401, (e) => !e.retryable && /key/.test(e.message), "a 401 is a rejected key"],
      [503, (e) => e.retryable, "a 5xx is retryable"],
    ];
    for (const [status, test, name] of cases) {
      const thrown = await exaAdapter("k", answer({ error: "x" }, status)).searchWeb!({ query: "q", category: null, excludeDomains: [], limit: 5 }).then(() => null, (e: unknown) => e);
      expect(name, thrown instanceof ProviderError && test(thrown), thrown);
    }
    const empty = await exaAdapter("k", answer({ results: [] })).searchWeb!({ query: "  ", category: null, excludeDomains: [], limit: 5 }).then(() => null, (e: unknown) => e);
    expect("an empty query is never sent", empty instanceof ProviderError);
  }

  {
    sent.length = 0;
    const good = await exaAdapter("k", answer({ error: "query is required" }, 400)).verifyCredentials();
    expect("verifyCredentials: a validation refusal means the key was accepted, and nothing was searched", good.ok && sent[0]?.body?.query === "", good);
    const bad = await exaAdapter("k", answer({ error: "invalid key" }, 401)).verifyCredentials();
    expect("and a 401 says the key was rejected", !bad.ok && /401/.test(bad.detail), bad);
  }

  {
    const { db, calls } = fakeDb({ reserves: true });
    const original = globalThis.fetch;
    globalThis.fetch = answer({ results: [{ url: "https://northwind.co/", title: "Northwind" }] });
    const savedKey = process.env.EXA_API_KEY;
    process.env.EXA_API_KEY = "k";
    resetRegistryForTests();
    const result = await searchWeb({ db, orgId: ORG }, { query: "cold chain software", category: "company", excludeDomains: [], limit: 20 });
    expect("searchWeb routes web.search to the configured provider", result.meta.provider === "exa" && result.data.length === 1, result.meta);
    const reserve = calls.find((c) => c.table === "reserve_provider_credit")?.payload as Record<string, unknown> | undefined;
    expect("its spend counts against the plan's search allowance (0097)", reserve?.p_metric === "search", reserve);
    expect("the answer is cached for the org", calls.some((c) => c.table === "provider_cache" && c.verb === "upsert"));
    globalThis.fetch = original;
    if (savedKey === undefined) delete process.env.EXA_API_KEY;
    else process.env.EXA_API_KEY = savedKey;
    resetRegistryForTests();
  }
}

/* ════ The registry ══════════════════════════════════════════════════════ */

console.log("\nregistry — nothing is configured until a key says so");
{
  const saved = {
    apollo: process.env.APOLLO_API_KEY,
    enrichment: process.env.ENRICHMENT_API_KEY,
    verify: process.env.EMAIL_VERIFICATION_API_KEY,
    render: process.env.FIRECRAWL_API_KEY,
    search: process.env.EXA_API_KEY,
  };

  delete process.env.APOLLO_API_KEY;
  delete process.env.ENRICHMENT_API_KEY;
  delete process.env.EMAIL_VERIFICATION_API_KEY;
  delete process.env.FIRECRAWL_API_KEY;
  delete process.env.EXA_API_KEY;
  resetRegistryForTests();

  // "No provider" is a normal deployment state, and every caller is written
  // around it. The failure to avoid is a product that guesses an address and
  // presents it as a finding.
  expect("with no keys, no capability has a provider", configuredProviders().every((c) => c.provider === null));
  expect("and adapterFor returns null rather than throwing", adapterFor("company.search") === null);

  process.env.APOLLO_API_KEY = "k";
  resetRegistryForTests();
  expect("Apollo serves company search", adapterFor("company.search")?.name === "apollo");
  expect("and person match, when it is the only option", adapterFor("person.match")?.name === "apollo");
  expect("and signals, the newest capability it serves", adapterFor("company.signals")?.name === "apollo");
  expect("but not verification, which it does not do", adapterFor("email.verify") === null);
  expect("and page rendering stays off until its own key is set", adapterFor("web.render") === null);

  process.env.FIRECRAWL_API_KEY = "k";
  resetRegistryForTests();
  expectEqual("the render key serves web.render and nothing else", configuredProviders().filter((c) => c.provider === "firecrawl").map((c) => c.capability), ["web.render"]);
  expect("and web search stays off until its own key is set", adapterFor("web.search") === null);
  process.env.EXA_API_KEY = "k";
  resetRegistryForTests();
  expectEqual("the Exa key serves web.search and nothing else", configuredProviders().filter((c) => c.provider === "exa").map((c) => c.capability), ["web.search"]);
  delete process.env.EXA_API_KEY;
  delete process.env.FIRECRAWL_API_KEY;
  resetRegistryForTests();

  process.env.ENRICHMENT_API_KEY = "k";
  resetRegistryForTests();
  // The specialist wins the capability it specialises in, leaving Apollo's
  // more expensive credits for the searching only Apollo can do.
  expect("Hunter takes person match from Apollo when both are present", adapterFor("person.match")?.name === "hunter");
  expect("and Apollo keeps company search", adapterFor("company.search")?.name === "apollo");
  expectEqual("Apollo stays behind Hunter as the person-match fallback (debt #11)", adaptersFor("person.match").map((a) => a.name), ["hunter", "apollo"]);
  expectEqual("a capability one vendor serves has a chain of one", adaptersFor("company.search").map((a) => a.name), ["apollo"]);

  /* ── The fallback, through the public function ─────────────────────── */
  const original = globalThis.fetch;
  const person = { firstName: "A", lastName: "B", title: null, companyDomain: "acme.com", companyName: "Acme" };
  const hosts: string[] = [];
  const respond = (hunter: Response, apollo: () => Response) =>
    (async (input: string | URL | Request) => {
      const url = String(input instanceof Request ? input.url : input);
      hosts.push(new URL(url).host);
      return url.includes("hunter.io") ? hunter.clone() : apollo();
    }) as typeof fetch;
  const apolloFound = () =>
    new Response(JSON.stringify({ person: { id: "p1", first_name: "A", last_name: "B", email: "a@acme.com", email_status: "verified" } }), { status: 200 });

  {
    hosts.length = 0;
    const { db, calls } = fakeDb();
    globalThis.fetch = respond(new Response("{}", { status: 401 }), apolloFound);
    const result = await matchPerson({ db, orgId: ORG }, person);
    expect("Hunter rejecting its key falls through to Apollo", result.meta.provider === "apollo" && result.data !== null);
    expectEqual("and the ledger shows both attempts, the failed one first", ledger(calls).map((r) => [r.p_provider, r.p_outcome]), [["hunter", "failed"], ["apollo", "ok"]]);
  }

  {
    hosts.length = 0;
    const { db } = fakeDb();
    globalThis.fetch = respond(new Response("{}", { status: 404 }), apolloFound);
    const result = await matchPerson({ db, orgId: ORG }, person);
    expect("Hunter's no-match is an answer: Apollo is not asked", result.meta.provider === "hunter" && result.data === null && !hosts.includes("api.apollo.io"));
  }

  {
    hosts.length = 0;
    const { db } = fakeDb({ breakerOpenUntil: new Date(Date.now() + 60_000).toISOString() });
    globalThis.fetch = respond(new Response("{}", { status: 401 }), apolloFound);
    try {
      await matchPerson({ db, orgId: ORG }, person);
      fail("with every breaker open, the last refusal reaches the caller", "returned");
    } catch (e) {
      expect("with every breaker open, the last refusal reaches the caller", e instanceof ProviderRefused && e.meta.provider === "apollo" && e.meta.refusal === "breaker_open");
    }
    expect("and nothing was called", hosts.length === 0);
  }

  {
    const { db } = fakeDb({ credentialsBad: true });
    /* The stand-in's row names no provider, so it condemns every adapter. */
    try {
      await matchPerson({ db, orgId: ORG }, person);
      fail("a known-bad key on every adapter is still refused", "returned");
    } catch (e) {
      expect("a known-bad key on every adapter is still refused", e instanceof ProviderRefused && e.meta.refusal === "credentials_invalid");
    }
  }

  globalThis.fetch = original;

  if (saved.apollo === undefined) delete process.env.APOLLO_API_KEY;
  else process.env.APOLLO_API_KEY = saved.apollo;
  if (saved.enrichment === undefined) delete process.env.ENRICHMENT_API_KEY;
  else process.env.ENRICHMENT_API_KEY = saved.enrichment;
  if (saved.verify === undefined) delete process.env.EMAIL_VERIFICATION_API_KEY;
  else process.env.EMAIL_VERIFICATION_API_KEY = saved.verify;
  if (saved.search === undefined) delete process.env.EXA_API_KEY;
  else process.env.EXA_API_KEY = saved.search;
  if (saved.render === undefined) delete process.env.FIRECRAWL_API_KEY;
  else process.env.FIRECRAWL_API_KEY = saved.render;
  resetRegistryForTests();
}

/* ── Licensing: no paid answer may enter the shared record ──────────────── */
{
  const { PROVIDER_LICENCES, licenceFor, mayEnterSharedRecord } = await import("../src/licence.ts");
  console.log("\nlicence — the strictest reading until a contract says otherwise");
  for (const name of ["apollo", "hunter", "zerobounce", "firecrawl", "exa"]) {
    expect(`${name} has a declared licence`, Boolean(PROVIDER_LICENCES[name]));
    expect(`${name} answers stay out of the shared record`, !mayEnterSharedRecord(name));
    expect(`${name} answers are not reused across workspaces`, licenceFor(name).crossWorkspaceReuse === false);
  }
  const unknown = licenceFor("brand-new-vendor");
  expect("an undeclared provider gets the strictest reading", unknown.storage === "transient" && !unknown.sharedRecord && !unknown.crossWorkspaceReuse);
}

console.log(
  `\n${failures === 0 ? "PASS" : "FAIL"} — ${checks - failures}/${checks} checks passed\n`,
);
process.exit(failures === 0 ? 0 : 1);
