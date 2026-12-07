/**
 * `kn_ingest`: fill the shared Knowledge Network record from a company's own
 * site (plan P2-4, P3-2). Off unless `HUNTLOOP_KN_INGEST=on`.
 *
 * A tenant's work asks for a domain with `requestSharedRead`. That coalesces
 * in `kn_ingest_jobs` (fifty asks are one job) and schedules this handler,
 * which leases a few open jobs and, for each domain:
 *
 *   1. reads the homepage and `/.well-known/security.txt`, robots.txt first
 *   2. parses what the site states in machine-readable form (`parse.ts`)
 *   3. writes the organisation and each fact through the service functions
 *      in 0103, which refuse a tombstoned domain and a fact with no quote
 *
 * No model, no paid provider: two polite fetches per company. This file and
 * `parse.ts` are the only code that writes kn_* (audit KN-WRITERS).
 *
 * Nothing tenant-specific is written: the domain is public, and which
 * workspace asked is never recorded.
 */
import type { JobContext, JobOutcome } from "../registry.ts";
import { enqueue } from "../queue.ts";
import type { OrgScope } from "../scope.ts";
import { politeFetch } from "../web/read.ts";
import { parseHomepage, parseSecurityTxt, type ParsedFact } from "./parse.ts";

export function knIngestEnabled(): boolean {
  return process.env.HUNTLOOP_KN_INGEST === "on";
}

const DOMAIN = /^[a-z0-9.-]+\.[a-z]{2,}$/;
/** Jobs one run takes; each is two fetches, paced per host. */
const LEASE = 5;

/**
 * Ask for a domain to be read into the shared record. Coalesced in the
 * database, and the handler is scheduled at most once a minute per workspace.
 */
export async function requestSharedRead(scope: OrgScope, domain: string, reason: "tenant_view" | "refresh" = "tenant_view"): Promise<void> {
  if (!knIngestEnabled()) return;
  const d = domain.trim().toLowerCase();
  if (!DOMAIN.test(d)) return;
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

/** One domain: returns how many facts were recorded, or a reason it was skipped. */
export async function ingestDomain(scope: OrgScope, domain: string): Promise<{ facts: number } | { skipped: string }> {
  const home = `https://${domain}/`;
  const html = await read(home);
  if (!html) return { skipped: "homepage not readable" };
  const site = parseHomepage(html);
  const securityTxt = await read(`https://${domain}/.well-known/security.txt`);
  const facts: (ParsedFact & { url: string })[] = [
    ...site.facts.map((f) => ({ ...f, url: home })),
    ...(securityTxt ? parseSecurityTxt(securityTxt).map((f) => ({ ...f, url: `https://${domain}/.well-known/security.txt` })) : []),
  ];

  const country = facts.find((f) => f.attr === "org.hq_country")?.value as string | undefined;
  const { data: entity, error } = await scope.rpc("kn_upsert_org", { p_domain: domain, p_name: site.name ?? domain, p_country: country ?? null, p_source: "own_site" });
  if (error) throw new Error(`kn_upsert_org(${domain}): ${error.message}`);
  if (!entity) return { skipped: "removed" };

  let recorded = 0;
  for (const f of facts) {
    const { error: factError } = await scope.rpc("kn_record_fact", {
      p_entity: entity,
      p_attr: f.attr,
      p_value: f.value,
      p_quote: f.quote,
      p_url: f.url,
      p_licence: "public_web",
    });
    if (!factError) recorded++;
  }
  await scope.rpc("kn_refresh_search", { p_entity: entity });
  return { facts: recorded };
}

export async function knIngest(ctx: JobContext): Promise<JobOutcome> {
  if (!knIngestEnabled()) return { ok: true, result: { skipped: "HUNTLOOP_KN_INGEST is off" } };
  const owner = `kn_ingest:${ctx.scope.orgId}:${Date.now()}`;
  const { data: jobs, error } = await ctx.scope.rpc("kn_lease_ingest", { p_owner: owner, p_limit: LEASE, p_seconds: 300 });
  if (error) return { ok: false, error: `kn_lease_ingest: ${error.message}` };

  let done = 0;
  let skipped = 0;
  let failed = 0;
  for (const job of (jobs ?? []) as { id: string; target_key: string }[]) {
    const domain = job.target_key.startsWith("domain:") ? job.target_key.slice(7) : "";
    if (!DOMAIN.test(domain)) {
      await ctx.scope.rpc("kn_finish_ingest", { p_job: job.id, p_owner: owner, p_status: "skipped", p_error: "not a domain target" });
      skipped++;
      continue;
    }
    try {
      const outcome = await ingestDomain(ctx.scope, domain);
      const status = "skipped" in outcome ? "skipped" : "done";
      await ctx.scope.rpc("kn_finish_ingest", { p_job: job.id, p_owner: owner, p_status: status, p_error: "skipped" in outcome ? outcome.skipped : null });
      if (status === "done") done++;
      else skipped++;
    } catch (e) {
      failed++;
      await ctx.scope.rpc("kn_finish_ingest", { p_job: job.id, p_owner: owner, p_status: "failed", p_error: e instanceof Error ? e.message : String(e) });
    }
  }
  return { ok: true, result: { leased: (jobs ?? []).length, done, skipped, failed } };
}
