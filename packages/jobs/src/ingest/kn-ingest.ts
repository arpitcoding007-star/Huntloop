/**
 * `kn_ingest`: fill the shared Knowledge Network record from a company's own
 * site (plan P2-4, P3-1, P3-2). Off unless `HUNTLOOP_KN_INGEST=on`.
 *
 * A tenant's work asks for a domain with `requestSharedRead`. That coalesces
 * in `kn_ingest_jobs` (fifty asks are one job) and schedules this handler,
 * which leases a few open jobs and, for each domain:
 *
 *   1. asks the homepage again with the ETag / Last-Modified it last saw, so an
 *      unchanged site costs a 304 and no body (`kn_document_state`)
 *   2. notes a site that moved to another domain or is parked, as
 *      `org.site_status`, and stops there
 *   3. hashes the parts of the page the parsers read; when none changed, the
 *      facts already held are re-dated and nothing is parsed (`kn_note_document`)
 *   4. otherwise parses the homepage, security.txt and the contact page, and
 *      writes the organisation, its facts, its registry numbers and its role
 *      addresses (sales@, support@ …) through the service functions in
 *      0103/0104, which refuse tombstoned values and anything without a quote
 *
 * A workspace that has just read a site for its own reasons (`profile_company`)
 * hands those pages over with `shareSiteRead`, so the site is not fetched twice.
 *
 * No model, no paid provider: at most four polite fetches per company, and one
 * conditional request when nothing changed. This folder is the only code that
 * writes kn_* (audit KN-WRITERS). Which workspace asked is never recorded.
 */
import { optional, trySave } from "@huntloop/db/read";
import { hash } from "../extract.ts";
import type { JobContext, JobOutcome } from "../registry.ts";
import { enqueue } from "../queue.ts";
import type { OrgScope } from "../scope.ts";
import { politeFetch } from "../web/read.ts";
import { linksOf, sameSite, scorePath } from "../web/site.ts";
import {
  parkedEvidence,
  parseHomepage,
  parseIdentifiers,
  parseRoleEmails,
  parseSecurityTxt,
  sectionHashes,
  visibleText,
  type ParsedFact,
  type ParsedIdentifier,
} from "./parse.ts";

export function knIngestEnabled(): boolean {
  return process.env.HUNTLOOP_KN_INGEST === "on";
}

const DOMAIN = /^[a-z0-9.-]+\.[a-z]{2,}$/;
/** Jobs one run takes; each is at most four fetches, paced per host. */
const LEASE = 5;
/** A homepage read within this many hours is not read again. */
const FRESH_HOURS = 24;

export type IngestResult =
  | { status: "recorded"; facts: number; identifiers: number; channels: number }
  | { status: "unchanged" }
  | { status: "skipped"; reason: string };

const normalise = (domain: string) => domain.trim().toLowerCase().replace(/^www\./, "");

async function readDue(scope: OrgScope, domain: string): Promise<boolean> {
  const { data, error } = await scope.rpc("kn_read_due", { p_domain: domain, p_hours: FRESH_HOURS });
  return error ? true : data !== false;
}

/**
 * Ask for a domain to be read into the shared record. Nothing is queued when
 * the homepage was read within a day; otherwise the ask coalesces in the
 * database, and the handler is scheduled at most once a minute per workspace.
 */
export async function requestSharedRead(scope: OrgScope, domain: string, reason: "tenant_view" | "refresh" = "tenant_view"): Promise<void> {
  if (!knIngestEnabled()) return;
  const d = normalise(domain);
  if (!DOMAIN.test(d)) return;
  if (!(await readDue(scope, d))) return;
  const { data, error } = await scope.rpc("kn_enqueue_ingest", { p_target: `domain:${d}`, p_reason: reason, p_priority: 0 });
  if (error || !data) return; // a tombstoned domain answers null: nothing to do
  const minute = Math.floor(Date.now() / 60_000);
  await enqueue({ orgId: scope.orgId, name: "kn_ingest", payload: {}, idempotencyKey: `kn_ingest:${minute}`, maxAttempts: 2 });
}

async function read(url: string): Promise<string | null> {
  try {
    const page = await politeFetch(url, { timeoutMs: 10_000, maxBytes: 1_500_000 });
    return page.status >= 200 && page.status < 300 ? page.body : null;
  } catch {
    return null; // refused by robots, unreachable, too large: nothing is written
  }
}

/** Records `org.site_status` for a domain the record already holds; a new domain is not created for a dead end. */
async function noteStatus(scope: OrgScope, domain: string, status: "parked" | "redirect", quote: string, url: string): Promise<void> {
  const { data: entity } = await optional<any>(scope.rpc("kn_entity_for_domain", { p_domain: domain }), "a company in the shared record");
  if (!entity) return;
  await trySave(
    scope.rpc("kn_record_fact", { p_entity: entity, p_attr: "org.site_status", p_value: status, p_quote: quote, p_url: url, p_licence: "public_web" }),
    "a fact in the shared record",
  );
}

/** The best contact page a homepage links to, or null. */
export function contactPageUrl(html: string, base: string, domain: string): string | null {
  let best: { url: string; score: number } | null = null;
  for (const url of linksOf(html, base, domain)) {
    const score = scorePath("contact", url);
    if (score !== null && (!best || score < best.score)) best = { url, score };
  }
  return best?.url ?? null;
}

interface Page {
  url: string;
  html: string;
}

/** Parse and write. Called once the homepage is known to have changed. */
async function recordSite(scope: OrgScope, domain: string, home: Page, contact: Page | null): Promise<IngestResult> {
  const site = parseHomepage(home.html);
  const securityUrl = `https://${domain}/.well-known/security.txt`;
  const securityTxt = await read(securityUrl);
  if (!contact) {
    const url = contactPageUrl(home.html, home.url, domain);
    const html = url ? await read(url) : null;
    contact = url && html ? { url, html } : null;
  }

  const opening = visibleText(home.html).slice(0, 120) || home.url;
  type Located = { fact: ParsedFact | { attr: "org.site_status"; value: string; quote: string }; url: string };
  const located: Located[] = [
    ...site.facts.map((fact) => ({ fact, url: home.url })),
    ...(securityTxt ? parseSecurityTxt(securityTxt).map((fact) => ({ fact, url: securityUrl })) : []),
    { fact: { attr: "org.site_status" as const, value: "live", quote: opening }, url: home.url },
  ];

  const country = located.find((f) => f.fact.attr === "org.hq_country")?.fact.value as string | undefined;
  const { data: entity, error } = await scope.rpc("kn_upsert_org", { p_domain: domain, p_name: site.name ?? domain, p_country: country ?? null, p_source: "own_site" });
  if (error) throw new Error(`kn_upsert_org(${domain}): ${error.message}`);
  if (!entity) return { status: "skipped", reason: "removed" };

  let recorded = 0;
  for (const { fact, url } of located) {
    const { error: factError } = await scope.rpc("kn_record_fact", { p_entity: entity, p_attr: fact.attr, p_value: fact.value, p_quote: fact.quote, p_url: url, p_licence: "public_web" });
    if (!factError) recorded++;
  }

  const pages = [home, ...(contact ? [contact] : [])];
  const identifiers = new Map<string, ParsedIdentifier & { url: string }>();
  for (const page of pages) for (const id of parseIdentifiers(page.html)) if (!identifiers.has(`${id.scheme}:${id.value}`)) identifiers.set(`${id.scheme}:${id.value}`, { ...id, url: page.url });
  let ids = 0;
  for (const id of identifiers.values()) {
    const { data } = await optional<any>(scope.rpc("kn_add_identifier", { p_entity: entity, p_scheme: id.scheme, p_value: id.value, p_quote: id.quote, p_url: id.url }), "adding an identifier");
    if (data === "added" || data === "exists") ids++;
  }

  const emails = new Map<string, { quote: string; url: string }>();
  for (const page of pages) for (const e of parseRoleEmails(page.html, domain)) if (!emails.has(e.email)) emails.set(e.email, { quote: e.quote, url: page.url });
  let channels = 0;
  for (const [email, { quote, url }] of emails) {
    const { data } = await optional<any>(scope.rpc("kn_record_channel", { p_entity: entity, p_kind: "email", p_purpose: null, p_value: email, p_quote: quote, p_url: url }), "adding a contact channel");
    if (data) channels++;
  }
  if (contact && /<form\b/i.test(contact.html) && contact.url.startsWith("https://")) {
    const { data } = await optional<any>(scope.rpc("kn_record_channel", { p_entity: entity, p_kind: "form", p_purpose: "general", p_value: contact.url, p_quote: visibleText(contact.html).slice(0, 120) || contact.url, p_url: contact.url }), "adding a contact channel");
    if (data) channels++;
  }

  await trySave(scope.rpc("kn_refresh_search", { p_entity: entity }), "the shared record’s search");
  return { status: "recorded", facts: recorded, identifiers: ids, channels };
}

/** Notes the homepage; true when what the parsers read changed (or was never seen). */
async function noteHome(scope: OrgScope, url: string, status: number, html: string | null, etag: string | null, lastModified: string | null): Promise<boolean> {
  const { data, error } = await scope.rpc("kn_note_document", {
    p_url: url,
    p_status: status,
    p_etag: etag,
    p_last_modified: lastModified,
    p_content_hash: html ? hash(html) : null,
    p_sections: html ? sectionHashes(html) : {},
  });
  if (error) throw new Error(`kn_note_document(${url}): ${error.message}`);
  const row = (Array.isArray(data) ? data[0] : data) as { changed?: boolean } | null;
  return row?.changed !== false;
}

/** One domain, fetched here. */
export async function ingestDomain(scope: OrgScope, rawDomain: string): Promise<IngestResult> {
  const domain = normalise(rawDomain);
  const homeUrl = `https://${domain}/`;
  const { data: stateRows } = await optional<any>(scope.rpc("kn_document_state", { p_url: homeUrl }), "when a page was last read");
  const state = (Array.isArray(stateRows) ? stateRows[0] : stateRows) as { etag: string | null; last_modified: string | null } | null | undefined;

  let page;
  try {
    page = await politeFetch(homeUrl, { timeoutMs: 10_000, maxBytes: 1_500_000, etag: state?.etag ?? null, ifModifiedSince: state?.last_modified ?? null });
  } catch {
    return { status: "skipped", reason: "homepage not readable" };
  }
  if (page.status === 304) {
    await noteHome(scope, homeUrl, 304, null, null, null);
    return { status: "unchanged" };
  }
  if (page.status < 200 || page.status >= 300) return { status: "skipped", reason: `homepage answered ${page.status}` };

  let host: string | null = null;
  try {
    host = new URL(page.url).hostname.replace(/^www\./, "");
  } catch {
    host = null;
  }
  if (!sameSite(host, domain)) {
    await noteStatus(scope, domain, "redirect", `https://${domain}/ redirects to ${host ?? page.url}`, homeUrl);
    return { status: "skipped", reason: `redirects to ${host ?? "another site"}` };
  }
  const parked = parkedEvidence(page.body);
  if (parked) {
    await noteStatus(scope, domain, "parked", parked, homeUrl);
    return { status: "skipped", reason: "parked" };
  }
  if (!(await noteHome(scope, homeUrl, page.status, page.body, page.etag ?? null, page.lastModified ?? null))) return { status: "unchanged" };
  return recordSite(scope, domain, { url: homeUrl, html: page.body }, null);
}

/**
 * Pages a workspace has just fetched for its own reasons, shared with the
 * record instead of being fetched again. Returns false when nothing could be
 * used (no homepage HTML, ingest off), so the caller can queue a read instead.
 * The pages carry nothing tenant-specific: they are the company's public site.
 */
export async function shareSiteRead(scope: OrgScope, rawDomain: string, pages: { url: string; kind: string; html?: string | null }[]): Promise<boolean> {
  if (!knIngestEnabled()) return false;
  const domain = normalise(rawDomain);
  if (!DOMAIN.test(domain)) return false;
  const home = pages.find((p) => p.kind === "home" && p.html);
  if (!home?.html) return false;
  if (!(await readDue(scope, domain))) return true;
  try {
    if (parkedEvidence(home.html)) return true; // the tenant's own reader already saw it; leave status to a full read
    const homeUrl = `https://${domain}/`;
    if (!(await noteHome(scope, homeUrl, 200, home.html, null, null))) return true;
    const contactPage = pages.find((p) => p.kind === "contact" && p.html);
    await recordSite(scope, domain, { url: homeUrl, html: home.html }, contactPage?.html ? { url: contactPage.url, html: contactPage.html } : null);
    return true;
  } catch {
    return false; // the shared record is a side effect; the tenant's job carries on
  }
}

export async function knIngest(ctx: JobContext): Promise<JobOutcome> {
  if (!knIngestEnabled()) return { ok: true, result: { skipped: "HUNTLOOP_KN_INGEST is off" } };
  const owner = `kn_ingest:${ctx.scope.orgId}:${Date.now()}`;
  const { data: jobs, error } = await ctx.scope.rpc("kn_lease_ingest", { p_owner: owner, p_limit: LEASE, p_seconds: 300 });
  if (error) return { ok: false, error: `kn_lease_ingest: ${error.message}` };

  let done = 0;
  let unchanged = 0;
  let skipped = 0;
  let failed = 0;
  for (const job of (jobs ?? []) as { id: string; target_key: string }[]) {
    const domain = job.target_key.startsWith("domain:") ? job.target_key.slice(7) : "";
    if (!DOMAIN.test(domain)) {
      await trySave(
        ctx.scope.rpc("kn_finish_ingest", { p_job: job.id, p_owner: owner, p_status: "skipped", p_error: "not a domain target" }),
        "how a reading job ended",
      );
      skipped++;
      continue;
    }
    try {
      const outcome = await ingestDomain(ctx.scope, domain);
      const status = outcome.status === "skipped" ? "skipped" : "done";
      await trySave(
        ctx.scope.rpc("kn_finish_ingest", { p_job: job.id, p_owner: owner, p_status: status, p_error: outcome.status === "skipped" ? outcome.reason : null }),
        "how a reading job ended",
      );
      if (outcome.status === "recorded") done++;
      else if (outcome.status === "unchanged") unchanged++;
      else skipped++;
    } catch (e) {
      failed++;
      await trySave(
        ctx.scope.rpc("kn_finish_ingest", { p_job: job.id, p_owner: owner, p_status: "failed", p_error: e instanceof Error ? e.message : String(e) }),
        "how a reading job ended",
      );
    }
  }
  return { ok: true, result: { leased: (jobs ?? []).length, done, unchanged, skipped, failed } };
}

/** How old a read must be before a company that asked for periodic updates is read again. */
const PERIODIC_HOURS = 24 * 7;

/**
 * Asks for a weekly re-read of a company's own site, for a company that
 * granted `periodic_updates` (`schedule_site_refresh`). Same queue and same
 * change detection as every other read; returns whether a read was asked for.
 */
export async function requestPeriodicRead(scope: OrgScope, domain: string): Promise<boolean> {
  if (!knIngestEnabled()) return false;
  const d = normalise(domain);
  if (!DOMAIN.test(d)) return false;
  const { data: due, error: dueError } = await scope.rpc("kn_read_due", { p_domain: d, p_hours: PERIODIC_HOURS });
  if (!dueError && due === false) return false;
  const { data, error } = await scope.rpc("kn_enqueue_ingest", { p_target: `domain:${d}`, p_reason: "owner_request", p_priority: 1 });
  if (error || !data) return false;
  const minute = Math.floor(Date.now() / 60_000);
  await enqueue({ orgId: scope.orgId, name: "kn_ingest", payload: {}, idempotencyKey: `kn_ingest:${minute}`, maxAttempts: 2 });
  return true;
}
