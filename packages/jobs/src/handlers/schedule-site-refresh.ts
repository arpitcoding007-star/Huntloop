/**
 * `schedule_site_refresh` — periodic re-reading of a company's own site, only
 * for companies that asked for it (migration 0105).
 *
 * An admin grants `site_crawl_authorized` and then `periodic_updates` in Your
 * data & visibility, and only while their workspace holds the company domain
 * (`consent_set` checks both). For each such company this sweeper asks the
 * shared-record reader (`kn_ingest`) to read the site again when the last
 * read is more than a week old. Change detection is the reader's own: a
 * conditional request first (an unchanged site costs a 304), then hashes of
 * the parts it parses, so only a real change is parsed and recorded.
 *
 * Withdrawing either permission takes the company out of the next sweep; the
 * grant is read here each time, never copied. No model and no paid provider:
 * the reader makes at most four polite fetches per company. Like the reader,
 * it does nothing while `HUNTLOOP_KN_INGEST` is off.
 */
import { OrgScope } from "../scope.ts";
import type { JobContext, JobOutcome } from "../registry.ts";
import { knIngestEnabled, requestPeriodicRead } from "../ingest/kn-ingest.ts";

export const MAX_SITES_PER_SWEEP = 50;

export async function scheduleSiteRefresh(_ctx: JobContext): Promise<JobOutcome> {
  if (!knIngestEnabled()) return { ok: true, result: { skipped: "HUNTLOOP_KN_INGEST is off" } };
  const db = OrgScope.global();

  const { data: grants, error } = await db
    .from("consent_grants")
    .select("org_id")
    .eq("purpose", "periodic_updates")
    .eq("granted", true)
    .not("org_id", "is", null)
    .order("updated_at", { ascending: true })
    .limit(MAX_SITES_PER_SWEEP);
  if (error) {
    if (error.code === "42P01" || /consent_grants/.test(String(error.message))) {
      return { ok: true, result: { skipped: "migration 0105 is not applied yet" } };
    }
    return { ok: false, error: `schedule_site_refresh: ${error.message}` };
  }
  const orgIds = ((grants ?? []) as { org_id: string }[]).map((g) => g.org_id);
  if (!orgIds.length) return { ok: true, result: { authorised: 0, requested: 0 } };

  /* Reading the site is the permission periodic updates depend on; consent_set
     withdraws both together, and this check keeps that true even if a row
     were ever out of step. */
  const { data: crawl, error: crawlError } = await db
    .from("consent_grants")
    .select("org_id")
    .eq("purpose", "site_crawl_authorized")
    .eq("granted", true)
    .in("org_id", orgIds);
  if (crawlError) return { ok: false, error: `schedule_site_refresh: ${crawlError.message}` };
  const allowed = new Set(((crawl ?? []) as { org_id: string }[]).map((g) => g.org_id));

  const { data: orgs, error: orgsError } = await db
    .from("organizations")
    .select("id, primary_domain")
    .in("id", [...allowed])
    .is("deleted_at", null);

  if (orgsError) return { ok: false, error: `schedule_site_refresh: ${orgsError.message}` };

  let requested = 0;
  for (const org of (orgs ?? []) as { id: string; primary_domain: string | null }[]) {
    if (!org.primary_domain) continue;
    if (await requestPeriodicRead(new OrgScope(org.id), org.primary_domain)) requested++;
  }
  return { ok: true, result: { authorised: orgIds.length, requested } };
}
