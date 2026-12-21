/**
 * HubSpot.
 *
 * ── The one honest caveat, stated once and not repeated at every call site ─
 *
 * This is written against HubSpot's documented CRM v3 objects/search/properties
 * API and the v4 default-associations endpoint, as researched in September
 * 2026. It has never been run against a live HubSpot portal — no private-app
 * token is configured in this environment. Apollo's adapter carries the same
 * kind of caveat about its credit estimates ("the shape of the billing rather
 * than a price list"); this file's equivalent is the endpoint paths and
 * property names below. Reconcile against a real portal — a sandbox account
 * is free — before the first customer connects one.
 *
 * ── Why upsert is search-then-write, not one call ──────────────────────────
 *
 * HubSpot's v3 objects API has no "upsert by unique property" verb for
 * companies or contacts. The correct sequence, and the one used here, is:
 * search by the property that identifies the record in the outside world
 * (domain for a company, email for a contact), then PATCH if found or POST if
 * not. A deal has no natural key — two companies can legitimately be in one
 * deal named the same thing — so a deal is remembered via `external_ids`,
 * which is `sync_hubspot`'s job. When that mapping is missing, the deal is
 * found by the `huntloop_evidence_url` it carries, which is one per
 * opportunity (CRM-101).
 */
import { CrmError, type CrmCompanyInput, type CrmContactInput, type CrmDealInput, type CrmDealStage, type CrmStanding, type CrmUpsertResult } from "./contract.ts";

const BASE = "https://api.hubapi.com";

/**
 * The custom deal properties this integration writes.
 *
 * Created on first use via the Properties API if the portal does not already
 * have them — HubSpot's v3 objects API rejects a write to a property it does
 * not know about, so writing straight to `huntloop_score` on a fresh portal
 * without this step would fail on every single deal, silently look like a
 * HubSpot outage, and never explain why.
 */
const DEAL_PROPERTIES = [
  { name: "huntloop_score", label: "Huntloop score", type: "number", fieldType: "number" },
  { name: "huntloop_why_now", label: "Huntloop: why now", type: "string", fieldType: "textarea" },
  { name: "huntloop_evidence_url", label: "Huntloop opportunity", type: "string", fieldType: "text" },
  /* How old the reason is. A date property, so HubSpot can filter and sort
     deals by it ("signal older than 30 days") with its own tools. */
  { name: "huntloop_evidence_date", label: "Huntloop: signal date", type: "date", fieldType: "date" },
  /* The score taken apart: strongest, weakest, not measured. A rep sees why
     the number is what it is without opening Huntloop. */
  { name: "huntloop_score_reasons", label: "Huntloop: score reasons", type: "string", fieldType: "textarea" },
] as const;

const GROUP_NAME = "huntloop";

interface HubspotErrorBody {
  message?: string;
  category?: string;
}

async function request<T>(
  token: string,
  method: "GET" | "POST" | "PATCH" | "PUT",
  path: string,
  body?: Record<string, unknown>,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
  } catch (e) {
    throw new CrmError(e instanceof Error ? e.message : String(e), { reason: "failed", retryable: true });
  }

  if (response.status === 429) {
    throw new CrmError("HubSpot rate limit reached.", { reason: "rate_limited", httpStatus: 429 });
  }
  if (response.status === 401 || response.status === 403) {
    /* CRM-103: a 403 is a token HubSpot knows that lacks a scope, not a bad
       token. Saying "rejected the token" sent people to re-paste it. */
    const message =
      response.status === 403
        ? "HubSpot refused this request (403): the private app is missing a scope Huntloop needs. Add it in HubSpot, then reconnect."
        : "HubSpot rejected the token (401).";
    throw new CrmError(message, {
      reason: "unauthorized",
      httpStatus: response.status,
      retryable: false,
    });
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as HubspotErrorBody | null;
    throw new CrmError(`HubSpot returned ${response.status}: ${body?.message ?? "no detail"}`, {
      reason: "failed",
      httpStatus: response.status,
      retryable: response.status >= 500,
    });
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/**
 * The credential check.
 *
 * Same argument as `PRV-01` for Apollo: without a cheap, early check, a bad
 * or revoked private-app token makes every subsequent push fail silently
 * from a user's point of view — a deal that never appears, with no error
 * anywhere they would think to look. `/crm/v3/objects/companies?limit=1` is
 * the cheapest authenticated read the objects API has.
 */
export async function verifyHubspotToken(token: string): Promise<{ ok: boolean; detail: string }> {
  try {
    await request(token, "GET", "/crm/v3/objects/companies?limit=1");
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return { ok: false, detail: message };
  }
  /* CRM-103: reading one company proves the token, not that it can push.
     Ask HubSpot which scopes it carries and name any that are missing. */
  const scopes = await tokenScopes(token);
  if (scopes) {
    const missing = missingScopes(scopes);
    if (missing.length > 0) {
      return { ok: false, detail: `The private app is missing ${missing.length === 1 ? "the scope" : "these scopes"}: ${missing.join(", ")}` };
    }
  }
  /* The scope list is not readable for every token, and the custom deal
     properties are the first write a push makes, so making them here is the
     real test of the schema scope. Idempotent: a 409 is success. */
  try {
    await ensureDealProperties(token);
  } catch (e) {
    if (e instanceof CrmError && e.httpStatus === 403) {
      return { ok: false, detail: `The private app is missing the scope: ${SCHEMA_SCOPE}` };
    }
    const message = e instanceof Error ? e.message : String(e);
    return { ok: false, detail: message };
  }
  return { ok: true, detail: "HubSpot accepted the token." };
}

const SCHEMA_SCOPE = "crm.schemas.deals.write";

/** What a push needs (CRM-103): read and write on the three objects, and deal property schemas. */
export const REQUIRED_SCOPES = [
  "crm.objects.companies.read",
  "crm.objects.companies.write",
  "crm.objects.contacts.read",
  "crm.objects.contacts.write",
  "crm.objects.deals.read",
  "crm.objects.deals.write",
  SCHEMA_SCOPE,
] as const;

/** The required scopes a token does not carry, in the order HubSpot's settings list them. */
export function missingScopes(granted: readonly string[]): string[] {
  const have = new Set(granted);
  return REQUIRED_SCOPES.filter((s) => !have.has(s));
}

/**
 * The scopes a private-app token carries, or null when HubSpot will not say.
 * Never throws: an unreadable list falls back to the property write above.
 */
export async function tokenScopes(token: string): Promise<string[] | null> {
  try {
    const info = await request<{ scopes?: unknown }>(token, "POST", "/oauth/v2/private-apps/get/access-token-info", {
      tokenKey: token,
    });
    return Array.isArray(info?.scopes) ? info.scopes.map(String) : null;
  } catch {
    return null;
  }
}

/**
 * The portal (hub) id this token belongs to, or null if it cannot be read.
 *
 * CRM-004. Nothing ever stored `hub_id`, so the deal URL the stage read-back
 * cites was always null — and a fact with no source fails
 * `evidence_fact_needs_source`, so every read-back was silently dropped.
 * Never throws: a portal id is useful, not required to connect.
 */
export async function getHubId(token: string): Promise<string | null> {
  try {
    const details = await request<{ portalId?: number | string }>(
      token,
      "GET",
      "/account-info/v3/details",
    );
    return details?.portalId !== undefined && details?.portalId !== null ? String(details.portalId) : null;
  } catch {
    return null;
  }
}

/**
 * Creates the `huntloop_*` deal properties if the portal does not
 * already have them. Idempotent: a 409 (property already exists) is treated
 * as success, not an error — the common case on every call after the first.
 */
export async function ensureDealProperties(token: string): Promise<void> {
  try {
    await request(token, "POST", "/crm/v3/properties/deals/groups", {
      name: GROUP_NAME,
      label: "Huntloop",
    });
  } catch (e) {
    if (!(e instanceof CrmError) || e.httpStatus !== 409) throw e;
  }

  for (const prop of DEAL_PROPERTIES) {
    try {
      await request(token, "POST", "/crm/v3/properties/deals", {
        name: prop.name,
        label: prop.label,
        type: prop.type,
        fieldType: prop.fieldType,
        groupName: GROUP_NAME,
      });
    } catch (e) {
      if (!(e instanceof CrmError) || e.httpStatus !== 409) throw e;
    }
  }
}

interface SearchResponse {
  results?: Array<{ id: string }>;
}

async function searchOne(
  token: string,
  objectType: "companies" | "contacts" | "deals",
  property: string,
  value: string,
): Promise<string | null> {
  const body = {
    filterGroups: [{ filters: [{ propertyName: property, operator: "EQ", value }] }],
    limit: 1,
    properties: ["hs_object_id"],
  };
  const result = await request<SearchResponse>(token, "POST", `/crm/v3/objects/${objectType}/search`, body);
  return result.results?.[0]?.id ?? null;
}

/** A 404 from HubSpot: the object is gone, or belongs to another portal. */
export function isNotFound(e: unknown): boolean {
  return e instanceof CrmError && e.httpStatus === 404;
}

/**
 * PATCH an object pushed before (CRM-002). False when HubSpot no longer has
 * it, so the caller falls back to search-then-create.
 */
async function patchKnown(
  token: string,
  objectType: "companies" | "contacts",
  id: string,
  properties: Record<string, string>,
): Promise<boolean> {
  try {
    await request(token, "PATCH", `/crm/v3/objects/${objectType}/${id}`, { properties });
    return true;
  } catch (e) {
    if (isNotFound(e)) return false;
    throw e;
  }
}

export async function upsertCompany(token: string, input: CrmCompanyInput): Promise<CrmUpsertResult> {
  const properties: Record<string, string> = { name: input.name };
  if (input.domain) properties.domain = input.domain;
  if (input.industry) properties.industry = input.industry;
  if (input.employeeCount !== null) properties.numberofemployees = String(input.employeeCount);

  if (input.knownId && (await patchKnown(token, "companies", input.knownId, properties))) {
    return { id: input.knownId, created: false };
  }

  const existingId = input.domain ? await searchOne(token, "companies", "domain", input.domain) : null;

  if (existingId) {
    await request(token, "PATCH", `/crm/v3/objects/companies/${existingId}`, { properties });
    return { id: existingId, created: false };
  }

  const created = await request<{ id: string }>(token, "POST", "/crm/v3/objects/companies", { properties });
  return { id: created.id, created: true };
}

export async function upsertContact(token: string, input: CrmContactInput): Promise<CrmUpsertResult> {
  const properties: Record<string, string> = {};
  if (input.email) properties.email = input.email;
  if (input.firstName) properties.firstname = input.firstName;
  if (input.lastName) properties.lastname = input.lastName;
  if (input.title) properties.jobtitle = input.title;

  if (input.knownId && (await patchKnown(token, "contacts", input.knownId, properties))) {
    return { id: input.knownId, created: false };
  }

  const existingId = input.email ? await searchOne(token, "contacts", "email", input.email) : null;

  if (existingId) {
    await request(token, "PATCH", `/crm/v3/objects/contacts/${existingId}`, { properties });
    return { id: existingId, created: false };
  }

  const created = await request<{ id: string }>(token, "POST", "/crm/v3/objects/contacts", { properties });
  return { id: created.id, created: true };
}

/**
 * Always creates. The caller (`sync_hubspot`) checks `external_ids`, then
 * `findDealByEvidenceUrl`, before calling this for an opportunity.
 */
export async function createDeal(token: string, input: CrmDealInput): Promise<CrmUpsertResult> {
  const properties: Record<string, string> = {
    dealname: input.name,
    huntloop_why_now: input.whyNow,
    huntloop_evidence_url: input.evidenceUrl,
  };
  if (input.score !== null) properties.huntloop_score = String(input.score);
  if (input.evidenceDate) properties.huntloop_evidence_date = input.evidenceDate;
  if (input.scoreReasons) properties.huntloop_score_reasons = input.scoreReasons;
  /* CRM-102: a portal that requires a stage refuses a deal without one, as a
     permanent 400. The first stage of the default pipeline is where a new
     deal starts when a person makes it by hand. */
  const start = await defaultDealStage(token);
  if (start) {
    properties.pipeline = start.pipeline;
    properties.dealstage = start.stage;
  }

  const created = await request<{ id: string }>(token, "POST", "/crm/v3/objects/deals", { properties });
  return { id: created.id, created: true };
}

/**
 * The deal an earlier push made for this opportunity, found by the Huntloop
 * link every pushed deal carries (CRM-101). That link is one per opportunity,
 * so it is the search key a deal otherwise lacks: a push whose response was
 * lost, or whose mapping write failed, adopts its deal instead of making a
 * second one.
 */
export async function findDealByEvidenceUrl(token: string, evidenceUrl: string): Promise<string | null> {
  return searchOne(token, "deals", "huntloop_evidence_url", evidenceUrl);
}

interface PipelineStage {
  id?: string;
  label?: string;
  displayOrder?: number;
}

interface PipelinesResponse {
  results?: Array<{ id?: string; label?: string; displayOrder?: number; stages?: PipelineStage[] }>;
}

/** The pipeline a new deal goes in, and its first stage. Pure, for tests. */
export function firstStage(result: PipelinesResponse | null | undefined): { pipeline: string; stage: string } | null {
  const pipelines = (result?.results ?? []).filter((p) => p.id);
  const byOrder = <T extends { displayOrder?: number }>(a: T, b: T) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0);
  const pipeline = pipelines.find((p) => p.id === "default") ?? [...pipelines].sort(byOrder)[0];
  const stage = [...(pipeline?.stages ?? [])].filter((s) => s.id).sort(byOrder)[0];
  return pipeline?.id && stage?.id ? { pipeline: pipeline.id, stage: stage.id } : null;
}

/** Null when the pipelines cannot be read; the deal is then created without a stage, as before. */
export async function defaultDealStage(token: string): Promise<{ pipeline: string; stage: string } | null> {
  try {
    return firstStage(await request<PipelinesResponse>(token, "GET", "/crm/v3/pipelines/deals"));
  } catch {
    return null;
  }
}

export async function updateDealHuntloopFields(token: string, dealId: string, input: CrmDealInput): Promise<void> {
  const properties: Record<string, string> = {
    huntloop_why_now: input.whyNow,
    huntloop_evidence_url: input.evidenceUrl,
  };
  if (input.score !== null) properties.huntloop_score = String(input.score);
  /* Only ever set, never cleared: an empty value would wipe a date the rep
     already relies on, for no better information. */
  if (input.evidenceDate) properties.huntloop_evidence_date = input.evidenceDate;
  if (input.scoreReasons) properties.huntloop_score_reasons = input.scoreReasons;
  await request(token, "PATCH", `/crm/v3/objects/deals/${dealId}`, { properties });
}

/**
 * The v4 "default association" endpoint — HubSpot's own documented shortcut
 * for the common case, chosen specifically because it does not require
 * knowing a numeric association-type id, which the older v3 endpoint does
 * and which is the kind of magic number this codebase avoids elsewhere.
 */
export async function associate(
  token: string,
  fromType: "deals" | "contacts",
  fromId: string,
  toType: "companies" | "contacts",
  toId: string,
): Promise<void> {
  await request(token, "PUT", `/crm/v4/objects/${fromType}/${fromId}/associations/default/${toType}/${toId}`);
}

/** Deals read per company. A company with more is judged on the first hundred. */
const MAX_STANDING_DEALS = 100;

/**
 * Whether the portal already holds this company, and as what. Null when it
 * does not. Reads only, with the scopes a push already needs.
 *
 * Customer: HubSpot's own lifecycle stage says so, or any deal is won.
 * Open deal: a deal somebody else is working, that Huntloop did not create.
 */
export async function companyStanding(token: string, domain: string): Promise<CrmStanding | null> {
  const found = await request<{ results?: { id: string; properties?: { lifecyclestage?: string | null } }[] }>(
    token,
    "POST",
    "/crm/v3/objects/companies/search",
    {
      filterGroups: [{ filters: [{ propertyName: "domain", operator: "EQ", value: domain }] }],
      limit: 1,
      properties: ["lifecyclestage"],
    },
  );
  const company = found.results?.[0];
  if (!company) return null;
  if (company.properties?.lifecyclestage === "customer") return { companyId: company.id, standing: "customer" };

  const linked = await request<{ results?: { toObjectId: number | string }[] }>(
    token,
    "GET",
    `/crm/v4/objects/companies/${company.id}/associations/deals?limit=${MAX_STANDING_DEALS}`,
  );
  const ids = (linked.results ?? []).map((r) => String(r.toObjectId));
  if (ids.length === 0) return { companyId: company.id, standing: "known" };

  const deals = await request<{ results?: { properties?: Record<string, string | null> }[] }>(
    token,
    "POST",
    "/crm/v3/objects/deals/batch/read",
    { properties: ["hs_is_closed", "hs_is_closed_won", "huntloop_evidence_url"], inputs: ids.map((id) => ({ id })) },
  );
  const rows = (deals.results ?? []).map((d) => d.properties ?? {});
  if (rows.some((p) => p.hs_is_closed_won === "true")) return { companyId: company.id, standing: "customer" };
  if (rows.some((p) => p.hs_is_closed !== "true" && !p.huntloop_evidence_url)) {
    return { companyId: company.id, standing: "open_deal" };
  }
  return { companyId: company.id, standing: "known" };
}

interface DealReadResponse {
  properties?: { dealstage?: string; hs_is_closed?: string; hs_is_closed_won?: string };
}

/**
 * Every deal stage this portal has, id → human label.
 *
 * ── Why this is a second call and not a cache ────────────────────────────
 *
 * A stage id is a real fact and a useless one: `"a1b2c3-4"` in an evidence
 * row tells a salesperson nothing, and "HubSpot reports this deal is in
 * stage a1b2c3-4" is the kind of technically-true sentence this product is
 * built not to write. The label lives on the pipeline object, so resolving
 * it costs one more request per sync — against the five a sync already makes,
 * that is noise.
 *
 * Deliberately not memoised. A module-level cache would have to be keyed by
 * token to stay correct across orgs, which means holding customer
 * credentials in a process-lifetime map to save one request on a job that
 * already spends several. Wrong trade.
 *
 * Failure here is not failure of the sync. A portal with custom pipeline
 * permissions can refuse this read while allowing the deal write, and losing
 * a label is not worth losing the push — so the caller gets a null label and
 * the stage id it already had.
 */
export async function getStageLabels(token: string): Promise<Map<string, string>> {
  const labels = new Map<string, string>();
  try {
    const result = await request<PipelinesResponse>(token, "GET", "/crm/v3/pipelines/deals");
    for (const pipeline of result.results ?? []) {
      for (const stage of pipeline.stages ?? []) {
        if (stage.id && stage.label) labels.set(stage.id, stage.label);
      }
    }
  } catch {
    /* Swallowed on purpose — see above. The empty map is the honest answer:
       "we could not resolve labels", which reads downstream as a null label
       rather than as a wrong one. */
  }
  return labels;
}

/** `labels`: pass a map from `getStageLabels` when reading many deals, so it is fetched once (CRM-104). */
export async function getDealStage(token: string, dealId: string, labels?: Map<string, string>): Promise<CrmDealStage | null> {
  try {
    const result = await request<DealReadResponse>(
      token,
      "GET",
      `/crm/v3/objects/deals/${dealId}?properties=dealstage,hs_is_closed,hs_is_closed_won`,
    );
    const stageId = result.properties?.dealstage;
    if (!stageId) return null;

    const known = labels ?? (await getStageLabels(token));

    return {
      stageId,
      stageLabel: known.get(stageId) ?? null,
      isClosed: result.properties?.hs_is_closed === "true",
      isWon: result.properties?.hs_is_closed_won === "true",
    };
  } catch (e) {
    if (e instanceof CrmError && e.httpStatus === 404) return null;
    throw e;
  }
}
