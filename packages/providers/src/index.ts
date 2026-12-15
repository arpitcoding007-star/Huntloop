/**
 * Public surface of @huntloop/providers.
 *
 * ── What a caller sees ───────────────────────────────────────────────────
 *
 * Five functions, one per capability. Each takes an org and a Huntloop-shaped
 * query, and returns a Huntloop-shaped result with a `meta` describing what
 * it cost and where it came from. None of them mentions a vendor, and that is
 * the whole design — `PRV-CHK` fails the build if any file outside
 * `src/adapters/` names one.
 *
 * ── The two ways a call ends ─────────────────────────────────────────────
 *
 * A **result** means the provider answered. `meta.outcome` says how: `ok`,
 * `partial` (more exists, resumable), `empty` (they looked and have nothing),
 * or `cache_hit`.
 *
 * A **`ProviderRefused`** means nothing was called and nothing was spent. It
 * carries the reason, and every caller is expected to surface it rather than
 * swallow it — because "we did not search" and "your market is empty" are the
 * two things this system must never confuse.
 *
 * A thrown `ProviderError` means the provider was called and failed after its
 * retries. Also not an empty result.
 */
import type { AdminClient } from "@huntloop/db/admin";
import {
  type Capability,
  type CompanySearchQuery,
  type CompanySearchResult,
  type CompanySignalsQuery,
  type CompanySignalsResult,
  type PersonMatchQuery,
  type PersonSearchQuery,
  type PersonSearchResult,
  type ProviderAdapter,
  type ProviderCompany,
  type ProviderPerson,
  type ProviderResult,
  type RenderedPage,
  type RenderPageQuery,
  type WebResult,
  type WebSearchQuery,
  type VerificationStatus,
} from "./contract.ts";
import { ProviderRefused, callProvider } from "./call.ts";
import { TTL, requestHash } from "./cache.ts";
import { adaptersFor, credentialsKnownBad } from "./registry.ts";

export interface CallContext {
  db: AdminClient;
  orgId: string;
  /** What this call is about, for the ledger. */
  entity?: { type: string; id: string } | null;
  /** Bypass the cache. For a refresh a user explicitly asked for. */
  refresh?: boolean;
}

/**
 * Steps 1 and 2 of the order documented in `call.ts`, for every adapter that
 * serves the capability, in preference order (debt #11).
 *
 * Here rather than in `callProvider` because both are about *routing* — is
 * there an adapter, and is its key known to be broken — and `callProvider`
 * takes the adapter method as an argument, by which point routing has already
 * happened.
 *
 * ── When the next adapter is tried ───────────────────────────────────────
 *
 * After a refusal (breaker open, budget used up, a known-bad key, a method
 * the vendor does not implement) or a failure after retries. Each attempt is
 * its own `callProvider`, so each has its own ledger row, reservation and
 * cache key: the ledger shows exactly what was tried.
 *
 * Never after an answer, empty included: "the first vendor found no one" is
 * a result, and paying a second to ask again is a spending decision nobody
 * made. Never
 * after an operator pause, which holds for every vendor alike.
 *
 * With one adapter, behaviour is exactly what it was: its refusal or error
 * is what the caller sees.
 */
async function withFallback<T>(
  ctx: CallContext,
  capability: Capability,
  attempt: (adapter: ProviderAdapter) => Promise<ProviderResult<T>>,
  accepts: (adapter: ProviderAdapter) => boolean = () => true,
): Promise<ProviderResult<T>> {
  const configured = adaptersFor(capability);
  const chain = configured.filter(accepts);

  if (configured.length > 0 && chain.length === 0) {
    throw new ProviderRefused({
      provider: configured[0]!.name,
      capability,
      outcome: "refused",
      credits: 0,
      latencyMs: null,
      httpStatus: null,
      attempts: 0,
      cachedAt: null,
      error: configured.map((a) => a.needs).filter(Boolean).join(" ") || `No configured provider can answer this ${capability}.`,
      refusal: "capability_unsupported",
    });
  }

  if (chain.length === 0) {
    throw new ProviderRefused({
      provider: "none",
      capability,
      outcome: "refused",
      credits: 0,
      latencyMs: null,
      httpStatus: null,
      attempts: 0,
      cachedAt: null,
      error:
        `No provider is configured for ${capability}. This deployment cannot ` +
        `answer that question, which is a configuration state rather than a failure.`,
      refusal: "no_provider",
    });
  }

  let lastError: unknown = null;

  for (const [index, adapter] of chain.entries()) {
    const next = chain[index + 1];
    try {
      if (await credentialsKnownBad(ctx.db, ctx.orgId, capability, adapter.name)) {
        throw new ProviderRefused({
          provider: adapter.name,
          capability,
          outcome: "refused",
          credits: 0,
          latencyMs: null,
          httpStatus: null,
          attempts: 0,
          cachedAt: null,
          error:
            `The ${adapter.name} credentials for this organisation were rejected the ` +
            `last time they were checked. Fix the key rather than retrying; a bad ` +
            `key produces no results, not an error, in every call that follows.`,
          refusal: "credentials_invalid",
        });
      }
      return await attempt(adapter);
    } catch (e) {
      lastError = e;
      if (e instanceof ProviderRefused && e.meta.refusal === "paused") throw e;
      if (!next) throw e;
      const why = e instanceof ProviderRefused ? `refused (${e.meta.refusal})` : "failed";
      console.warn(`[providers] ${capability}: ${adapter.name} ${why}; trying ${next.name}`);
    }
  }

  /* Unreachable: the last adapter's error is rethrown inside the loop. */
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

/* ── company.search ────────────────────────────────────────────────────── */

export async function searchCompanies(
  ctx: CallContext,
  query: CompanySearchQuery,
): Promise<ProviderResult<CompanySearchResult>> {
  return withFallback(ctx, "company.search", (adapter) => {
    const provider = adapter.name;
    const run = adapter.searchCompanies;
    if (!run) throw unsupported(provider, "company.search");

    return callProvider<CompanySearchResult>({
      db: ctx.db,
      orgId: ctx.orgId,
      capability: "company.search",
      provider,
      credits: adapter.credits?.["company.search"] ?? 1,
      requestHash: requestHash("company.search", provider, query),
      ttl: TTL["company.search"],
      entity: ctx.entity ?? null,
      skipCache: ctx.refresh ?? false,
      run: () => run.call(adapter, query),
      fromCache: (body) => body as CompanySearchResult,
      toCache: (data) => data,
    });
  }, (adapter) => adapter.accepts?.(query) ?? true);
}

/* ── company.enrich ────────────────────────────────────────────────────── */

export async function enrichCompany(
  ctx: CallContext,
  input: { domain: string | null; name: string | null; providerId: string | null },
): Promise<ProviderResult<ProviderCompany | null>> {
  return withFallback(ctx, "company.enrich", (adapter) => {
    const provider = adapter.name;
    const run = adapter.enrichCompany;
    if (!run) throw unsupported(provider, "company.enrich");

    return callProvider<ProviderCompany | null>({
      db: ctx.db,
      orgId: ctx.orgId,
      capability: "company.enrich",
      provider,
      credits: adapter.credits?.["company.enrich"] ?? 1,
      requestHash: requestHash("company.enrich", provider, input),
      ttl: TTL["company.enrich"],
      entity: ctx.entity ?? null,
      skipCache: ctx.refresh ?? false,
      run: () => run.call(adapter, input),
      fromCache: (body) => (body ?? null) as ProviderCompany | null,
      toCache: (data) => data,
      /* A null enrichment IS cached. "We asked about this domain and they have
         nothing" is a real answer and re-asking it monthly is the correct
         cadence — paying for it on every opportunity that touches the company
         is not. The failure case this does not cover, a provider outage
         returning null, cannot happen: an outage throws, and a throw is never
         cached. */
    });
  });
}

/* ── person.search ─────────────────────────────────────────────────────── */

export async function searchPeople(
  ctx: CallContext,
  query: PersonSearchQuery,
): Promise<ProviderResult<PersonSearchResult>> {
  return withFallback(ctx, "person.search", (adapter) => {
    const provider = adapter.name;
    const run = adapter.searchPeople;
    if (!run) throw unsupported(provider, "person.search");

    return callProvider<PersonSearchResult>({
      db: ctx.db,
      orgId: ctx.orgId,
      capability: "person.search",
      provider,
      credits: adapter.credits?.["person.search"] ?? 1,
      requestHash: requestHash("person.search", provider, query),
      ttl: TTL["person.search"],
      entity: ctx.entity ?? null,
      skipCache: ctx.refresh ?? false,
      run: () => run.call(adapter, query),
      fromCache: (body) => body as PersonSearchResult,
      toCache: (data) => data,
    });
  });
}

/* ── person.match ──────────────────────────────────────────────────────── */

export async function matchPerson(
  ctx: CallContext,
  query: PersonMatchQuery,
): Promise<ProviderResult<ProviderPerson | null>> {
  return withFallback(ctx, "person.match", (adapter) => {
    const provider = adapter.name;
    const run = adapter.matchPerson;
    if (!run) throw unsupported(provider, "person.match");

    return callProvider<ProviderPerson | null>({
      db: ctx.db,
      orgId: ctx.orgId,
      capability: "person.match",
      provider,
      credits: adapter.credits?.["person.match"] ?? 1,
      requestHash: requestHash("person.match", provider, query),
      ttl: TTL["person.match"],
      entity: ctx.entity ?? null,
      skipCache: ctx.refresh ?? false,
      run: () => run.call(adapter, query),
      fromCache: (body) => (body ?? null) as ProviderPerson | null,
      toCache: (data) => data,
    });
  });
}

/* ── email.verify ──────────────────────────────────────────────────────── */

export async function verifyEmail(
  ctx: CallContext,
  email: string,
): Promise<ProviderResult<VerificationStatus>> {
  const normalized = email.trim().toLowerCase();

  return withFallback(ctx, "email.verify", (adapter) => {
    const provider = adapter.name;
    const run = adapter.verifyEmail;
    if (!run) throw unsupported(provider, "email.verify");

    return callProvider<VerificationStatus>({
      db: ctx.db,
      orgId: ctx.orgId,
      capability: "email.verify",
      provider,
      credits: adapter.credits?.["email.verify"] ?? 1,
      requestHash: requestHash("email.verify", provider, { email: normalized }),
      ttl: TTL["email.verify"],
      entity: ctx.entity ?? null,
      skipCache: ctx.refresh ?? false,
      run: () => run.call(adapter, normalized),
      fromCache: (body) => body as VerificationStatus,
      toCache: (data) => data,
      /* `unknown` is NOT cached for ninety days. It means the verifier ran and
         could not tell, which is frequently transient — a greylisting mail
         server, a temporary DNS failure — and caching it would make one bad
         moment permanent for a quarter. Every other status is an assertion and
         is cached. */
      cacheable: (data) => data !== "unknown",
    });
  });
}

/* ── company.signals ───────────────────────────────────────────────────── */

export async function searchCompanySignals(
  ctx: CallContext,
  query: CompanySignalsQuery,
): Promise<ProviderResult<CompanySignalsResult>> {
  return withFallback(ctx, "company.signals", (adapter) => {
    const provider = adapter.name;
    const run = adapter.searchSignals;
    if (!run) throw unsupported(provider, "company.signals");

    return callProvider<CompanySignalsResult>({
      db: ctx.db,
      orgId: ctx.orgId,
      capability: "company.signals",
      provider,
      credits: adapter.credits?.["company.signals"] ?? 1,
      requestHash: requestHash("company.signals", provider, query),
      ttl: TTL["company.signals"],
      entity: ctx.entity ?? null,
      skipCache: ctx.refresh ?? false,
      run: () => run.call(adapter, query),
      fromCache: (body) => body as CompanySignalsResult,
      toCache: (data) => data,
    });
  });
}

/* ── web.render ────────────────────────────────────────────────────────── */

/**
 * A JavaScript page, rendered by a vendor's browser, as Markdown.
 *
 * The caller has already checked the URL (`assertFetchable`) and robots.txt:
 * the vendor fetches from its own network, so our address guard cannot
 * protect anything there, but the same URLs are refused either way.
 *
 * Cached for a day per org, keyed on the URL alone. `fresh` (a page-change
 * scan) skips the read and still refreshes the cache. Only a readable answer
 * is cached: a site's 403 or an empty render may be gone tomorrow.
 */
export async function renderPage(
  ctx: CallContext,
  query: RenderPageQuery,
): Promise<ProviderResult<RenderedPage>> {
  return withFallback(ctx, "web.render", (adapter) => {
    const provider = adapter.name;
    const run = adapter.renderPage;
    if (!run) throw unsupported(provider, "web.render");

    return callProvider<RenderedPage>({
      db: ctx.db,
      orgId: ctx.orgId,
      capability: "web.render",
      provider,
      credits: adapter.credits?.["web.render"] ?? 1,
      requestHash: requestHash("web.render", provider, { url: query.url }),
      ttl: TTL["web.render"],
      entity: ctx.entity ?? null,
      skipCache: (ctx.refresh ?? false) || query.fresh,
      run: () => run.call(adapter, query),
      fromCache: (body) => body as RenderedPage,
      toCache: (data) => data,
      cacheable: (data) => (data.status === null || data.status < 400) && data.markdown.trim().length > 0,
    });
  });
}

/* ── web.search ────────────────────────────────────────────────────────── */

/**
 * Plain-language web search: candidate URLs, never findings. Cached for a
 * week per org on the whole query. An empty answer is cached too: it is an
 * answer, and asking again tomorrow costs the same.
 */
export async function searchWeb(
  ctx: CallContext,
  query: WebSearchQuery,
): Promise<ProviderResult<WebResult[]>> {
  return withFallback(ctx, "web.search", (adapter) => {
    const provider = adapter.name;
    const run = adapter.searchWeb;
    if (!run) throw unsupported(provider, "web.search");

    return callProvider<WebResult[]>({
      db: ctx.db,
      orgId: ctx.orgId,
      capability: "web.search",
      provider,
      credits: adapter.credits?.["web.search"] ?? 1,
      requestHash: requestHash("web.search", provider, query),
      ttl: TTL["web.search"],
      entity: ctx.entity ?? null,
      skipCache: ctx.refresh ?? false,
      run: () => run.call(adapter, query),
      fromCache: (body) => body as WebResult[],
      toCache: (data) => data,
    });
  });
}

function unsupported(provider: string, capability: Capability): ProviderRefused {
  return new ProviderRefused({
    provider,
    capability,
    outcome: "refused",
    credits: 0,
    latencyMs: null,
    httpStatus: null,
    attempts: 0,
    cachedAt: null,
    error: `${provider} does not implement ${capability}.`,
    refusal: "capability_unsupported",
  });
}

/* ── Re-exports ────────────────────────────────────────────────────────── */

export {
  CAPABILITIES,
  ProviderError,
  type Capability,
  type CallMeta,
  type CallOutcome,
  type CompanySearchQuery,
  type CompanySearchResult,
  type CompanySignal,
  type CompanySignalsQuery,
  type CompanySignalsResult,
  type SignalKind,
  type PersonMatchQuery,
  type PersonSearchQuery,
  type PersonSearchResult,
  type ProviderCompany,
  type ProviderPerson,
  type ProviderResult,
  type RefusalReason,
  type RenderedPage,
  type RenderPageQuery,
  type WebResult,
  type WebSearchQuery,
  type VerificationStatus,
} from "./contract.ts";

export { ProviderRefused, MAX_ATTEMPTS, TIMEOUT_MS } from "./call.ts";
export {
  budgetAllows,
  breakerOpen,
  reserveCredit,
  settleReservation,
  type BudgetState,
  type Reservation,
} from "./budget.ts";
export {
  adapterFor,
  adaptersFor,
  configuredProviders,
  credentialsKnownBad,
  providerFor,
  resetRegistryForTests,
  verifyCredentials,
  type ConfiguredProvider,
  type CredentialCheck,
} from "./registry.ts";
export { PROVIDER_LICENCES, licenceFor, mayEnterSharedRecord, type ProviderLicence } from "./licence.ts";
