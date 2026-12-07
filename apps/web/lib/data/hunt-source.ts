import "server-only";
import { YIELD_DAYS, sourceYield, type SourceYield } from "../sources/yield";
import { requireOrgId } from "./org";
import { paged } from "./performance";
import { load, type Loaded } from "./source";
import { projectMatchFor } from "./projects";

/**
 * The sources a hunt reads — master context §10, §58.
 *
 * ── Why this is not called `source.ts` ───────────────────────────────────
 *
 * Because `lib/data/source.ts` already is, and it means something completely
 * different: *where this screen's data came from*, live or demo. Two files a
 * character apart meaning "the deployment's data origin" and "a publication
 * Huntloop watches" is a name collision waiting to be imported wrongly, so
 * this one says which kind of source it is.
 *
 * ── Recommended vs monitored ─────────────────────────────────────────────
 *
 * §10 is explicit that Huntloop *recommends* and the user accepts, removes or
 * adds. The schema carries both halves of that already and no new column is
 * needed:
 *
 *   is_enabled = true    monitored. A hunt reads it.
 *   is_enabled = false   suggested, not accepted. Nothing reads it.
 *   recommended_by       who put it there — 'system' or 'user'.
 *
 * Reading a pending recommendation as `is_enabled = false` is what makes
 * "nothing is scanned until you accept it" true in the database rather than
 * only in the copy on the screen. Accepting is one column flip.
 */

export type SourceStatus = "ok" | "degraded" | "unavailable";

export interface HuntSource {
  id: string;
  name: string;
  kind: string;
  url: string | null;
  /** Feeds its pages advertise, offered rather than adopted (PANEL-214). */
  discoveredFeeds?: string[];
  /**
   * Page rendering (web-reading plan, phase 5). `needsBrowser`: its page is
   * built in the browser and the last scan could not render it. `rendered`:
   * the last scan did, at one rendered-page credit. `renderAllowed`: the
   * user's switch, on unless turned off. `renderNote`: why it was not rendered.
   */
  rendering?: { needsBrowser: boolean; rendered: boolean; renderAllowed: boolean; renderNote: string | null };
  isEnabled: boolean;
  recommendedBy: "system" | "user";
  status: SourceStatus;
  failureCount: number;
  lastScannedAt: string | null;
  lastError: string | null;
  /**
   * Evidence rows attributed to this source.
   *
   * The number this screen used to show was "22 opportunities produced",
   * invented. This is the real quantity behind that idea — `evidence.source_id`
   * — and it is what the scanner increments as it turns documents into claims.
   * A source that has never produced any still reads 0, which is the honest
   * number and the one that tells you the source is not earning its slot.
   */
  evidenceCount: number;
  /** Documents ingested from this source. Reads that produced no claim count. */
  documentCount: number;
  /** How often the scheduler reads it, in minutes. */
  scanIntervalMinutes: number;
  /** When it is next due. Null means "never scanned", which is due now. */
  nextScanAt: string | null;
  lastSuccessAt: string | null;
  /** What its evidence led to over the last YIELD_DAYS (ML-21); null when it led to no company. */
  yield90?: SourceYield | null;
}

/** One saved discovery search and what it found, all time (`discovery_performance`, 0018). */
export interface SearchYield {
  id: string;
  name: string;
  companies: number;
  opportunities: number;
  qualified: number;
  meetings: number;
  lastRunAt: string | null;
}

export interface HuntSources {
  monitored: HuntSource[];
  /** Suggested and not yet accepted. Nothing reads these. */
  recommended: HuntSource[];
  /** Saved searches with what each found (ML-21). Empty when there are none. */
  searches?: SearchYield[];
}

export async function listHuntSources(orgSlug: string): Promise<Loaded<HuntSources>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "listHuntSources");

      const { data, error } = await db
        .from("sources")
        .select(
          `id, name, kind, url, is_enabled, recommended_by, status,
           failure_count, last_scanned_at, last_success_at, last_error,
           scan_interval_minutes, next_scan_at, config`,
        )
        .eq("org_id", orgId)
        .match(await projectMatchFor(db, orgId))
        .is("deleted_at", null)
        .order("name", { ascending: true });

      if (error) throw new Error(`listHuntSources: ${error.message}`);

      const rows = data ?? [];
      const ids = rows.map((r) => String(r.id));
      const counts = await evidenceCounts(db, orgId, ids);
      const documents = await documentCounts(db, orgId, ids);
      const [yields, searches] = await Promise.all([yieldsFor(db, orgId, ids), searchYields(db, orgId)]);

      const all = rows.map((r) => ({ ...mapSource(r, counts, documents), yield90: yields.get(String(r.id)) ?? null }));
      return {
        monitored: all.filter((s) => s.isEnabled),
        recommended: all.filter((s) => !s.isEnabled),
        searches,
      };
    },
    () => DEMO,
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any -- paged rows, no generated types (DB-03) */
const YIELD_CEILING = 20_000;
const IN_BATCH = 200;

/**
 * Each source's last YIELD_DAYS of company evidence, followed to the
 * opportunities on those companies and their outcomes (ML-21). Three reads,
 * the last two in batches of ids; the counting rule is `lib/sources/yield.ts`.
 */
async function yieldsFor(db: import("@huntloop/db").TenantClient, orgId: string, sourceIds: string[]): Promise<Map<string, SourceYield>> {
  if (sourceIds.length === 0) return new Map();
  const since = new Date(Date.now() - YIELD_DAYS * 86_400_000).toISOString();
  const q = db as any;
  const evidence = await paged(
    (a, b) =>
      q
        .from("evidence")
        .select("source_id, subject_id")
        .eq("org_id", orgId)
        .eq("subject_type", "company")
        .in("source_id", sourceIds)
        .gte("created_at", since)
        .is("deleted_at", null)
        .order("created_at", { ascending: true })
        .range(a, b),
    YIELD_CEILING,
    "source evidence",
    "listHuntSources",
  );
  const rows = evidence.rows.map((r: any) => ({ sourceId: String(r.source_id), companyId: String(r.subject_id) }));
  const companyIds = [...new Set(rows.map((r: { companyId: string }) => r.companyId))];
  const opportunities: { id: string; companyId: string; priority: string }[] = [];
  for (let i = 0; i < companyIds.length; i += IN_BATCH) {
    const { data, error } = await q
      .from("opportunities")
      .select("id, company_id, priority")
      .eq("org_id", orgId)
      .in("company_id", companyIds.slice(i, i + IN_BATCH))
      .is("deleted_at", null)
      .limit(5_000);
    if (error) throw new Error(`listHuntSources opportunities: ${error.message}`);
    for (const o of data ?? []) opportunities.push({ id: String(o.id), companyId: String(o.company_id), priority: String(o.priority) });
  }
  const outcomes: { opportunityId: string; kind: string }[] = [];
  const oppIds = opportunities.map((o) => o.id);
  for (let i = 0; i < oppIds.length; i += IN_BATCH) {
    const { data, error } = await q
      .from("outcomes")
      .select("opportunity_id, kind")
      .limit(5_000)
      .eq("org_id", orgId)
      .in("opportunity_id", oppIds.slice(i, i + IN_BATCH))
      .in("kind", ["meeting", "won"]);
    if (error) throw new Error(`listHuntSources outcomes: ${error.message}`);
    for (const oc of data ?? []) outcomes.push({ opportunityId: String(oc.opportunity_id), kind: String(oc.kind) });
  }
  return sourceYield({ evidence: rows, opportunities, outcomes });
}

/** Saved searches and what each found, from the view 0018 built and nothing read (COMMAND.md §16.1 D1). */
async function searchYields(db: import("@huntloop/db").TenantClient, orgId: string): Promise<SearchYield[]> {
  /* The view has no project_id (it predates 0090), so a project narrows it
     through its own saved searches. */
  const inProject = await projectMatchFor(db, orgId);
  let queryIds: string[] | null = null;
  if (inProject.project_id) {
    const { data: own, error: ownError } = await db
      .from("discovery_queries")
      .select("id")
      .eq("org_id", orgId)
      .match(inProject)
      .limit(1_000);
    if (ownError) throw new Error(`listHuntSources searches: ${ownError.message}`);
    queryIds = (own ?? []).map((r) => String(r.id));
    if (queryIds.length === 0) return [];
  }
  let query = (db as any)
    .from("discovery_performance")
    .select("query_id, query_name, companies, opportunities, qualified, meetings, last_run_at")
    .eq("org_id", orgId);
  if (queryIds) query = query.in("query_id", queryIds);
  const { data, error } = await query.order("qualified", { ascending: false }).limit(50);
  if (error) throw new Error(`listHuntSources searches: ${error.message}`);
  return (data ?? []).map((r: any) => ({
    id: String(r.query_id),
    name: String(r.query_name ?? "Saved search"),
    companies: Number(r.companies ?? 0),
    opportunities: Number(r.opportunities ?? 0),
    qualified: Number(r.qualified ?? 0),
    meetings: Number(r.meetings ?? 0),
    lastRunAt: r.last_run_at ? String(r.last_run_at) : null,
  }));
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Ten at a time, so a workspace with many sources does not open a request per row at once. */
async function inBatches(ids: string[], run: (id: string) => Promise<void>): Promise<void> {
  for (let i = 0; i < ids.length; i += 10) await Promise.all(ids.slice(i, i + 10).map(run));
}

/** Evidence per source. */
async function evidenceCounts(
  db: import("@huntloop/db").TenantClient,
  orgId: string,
  sourceIds: string[],
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (sourceIds.length === 0) return counts;

  /* PANEL-208: counting fetched rows stops at PostgREST's row cap, silently.
     A head count per source is exact and sends no rows. */
  await inBatches(sourceIds, async (id) => {
    const { count, error } = await db
      .from("evidence")
      .select("id", { count: "exact", head: true })
      .eq("org_id", orgId)
      .eq("source_id", id)
      .is("deleted_at", null)
      .is("superseded_by", null);
    if (error) throw new Error(`listHuntSources evidence: ${error.message}`);
    counts.set(id, count ?? 0);
  });
  return counts;
}

/**
 * Documents per source.
 *
 * Separate from the evidence count and both are shown, because the difference
 * between them is diagnostic. "40 documents, 0 claims" is a source that is
 * being read and is publishing nothing this ICP cares about — a reason to drop
 * it. "0 documents" is a source that is not being read at all, which is a
 * reason to look at its error. One number cannot say both.
 */
async function documentCounts(
  db: import("@huntloop/db").TenantClient,
  orgId: string,
  sourceIds: string[],
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (sourceIds.length === 0) return counts;

  await inBatches(sourceIds, async (id) => {
    const { count, error } = await db
      .from("source_documents")
      .select("id", { count: "exact", head: true })
      .eq("org_id", orgId)
      .eq("source_id", id);
    if (error) throw new Error(`listHuntSources documents: ${error.message}`);
    counts.set(id, count ?? 0);
  });
  return counts;
}

/* eslint-disable @typescript-eslint/no-explicit-any --
   Supabase row types are generated from a live project's schema; see the same
   note in icp.ts. Confined to the mapper so the rest of the file is checked. */
function mapSource(
  row: any,
  counts: Map<string, number>,
  documents: Map<string, number>,
): HuntSource {
  const id = String(row.id);
  return {
    id,
    name: String(row.name ?? ""),
    kind: String(row.kind ?? "custom"),
    url: row.url ?? null,
    discoveredFeeds: Array.isArray(row.config?.discovered_feeds)
      ? row.config.discovered_feeds.map(String).filter((u: string) => /^https?:\/\//.test(u))
      : [],
    rendering: {
      needsBrowser: row.config?.needs_browser === true,
      rendered: row.config?.rendered === true,
      renderAllowed: row.config?.render !== false,
      renderNote: typeof row.config?.render_note === "string" ? row.config.render_note : null,
    },
    isEnabled: Boolean(row.is_enabled),
    recommendedBy: row.recommended_by === "user" ? "user" : "system",
    status: (["ok", "degraded", "unavailable"] as const).includes(row.status)
      ? (row.status as SourceStatus)
      : "ok",
    failureCount: Number(row.failure_count ?? 0),
    lastScannedAt: row.last_scanned_at ?? null,
    lastError: row.last_error ?? null,
    evidenceCount: counts.get(id) ?? 0,
    documentCount: documents.get(id) ?? 0,
    scanIntervalMinutes: Number(row.scan_interval_minutes ?? 1440),
    nextScanAt: row.next_scan_at ?? null,
    lastSuccessAt: row.last_success_at ?? null,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Demo sources.
 *
 * §58 is the reason one of these is degraded and one unavailable: a source
 * list that only ever shows green is lying by omission on the day it matters,
 * and the demo of this screen should show the state the screen exists to
 * surface. The counts are 0 here for the same reason they are 0 live —
 * nothing has scanned.
 */
const DEMO: HuntSources = {
  monitored: [
    {
      id: "demo-source-1",
      name: "The Block",
      kind: "news",
      url: "https://www.theblock.co",
      isEnabled: true,
      recommendedBy: "system",
      status: "ok",
      failureCount: 0,
      lastScannedAt: null,
      lastError: null,
      evidenceCount: 0,
      documentCount: 0,
      scanIntervalMinutes: 1440,
      nextScanAt: null,
      lastSuccessAt: null,
    },
    {
      id: "demo-source-2",
      name: "Job boards",
      kind: "jobs",
      url: null,
      isEnabled: true,
      recommendedBy: "system",
      status: "degraded",
      failureCount: 2,
      lastScannedAt: null,
      lastError: "Rate limited: backing off, partial results this cycle.",
      evidenceCount: 0,
      documentCount: 0,
      scanIntervalMinutes: 1440,
      nextScanAt: null,
      lastSuccessAt: null,
    },
    {
      id: "demo-source-3",
      name: "Crunchbase",
      kind: "funding",
      url: "https://www.crunchbase.com",
      isEnabled: true,
      recommendedBy: "user",
      status: "unavailable",
      failureCount: 9,
      lastScannedAt: null,
      lastError: "HTTP 403 since 06:10. Retrying with backoff.",
      evidenceCount: 0,
      documentCount: 0,
      scanIntervalMinutes: 1440,
      nextScanAt: null,
      lastSuccessAt: null,
    },
  ],
  recommended: [
    {
      id: "demo-source-4",
      name: "Hacker News",
      kind: "community",
      url: "https://news.ycombinator.com",
      isEnabled: false,
      recommendedBy: "system",
      status: "ok",
      failureCount: 0,
      lastScannedAt: null,
      lastError: null,
      evidenceCount: 0,
      documentCount: 0,
      scanIntervalMinutes: 1440,
      nextScanAt: null,
      lastSuccessAt: null,
    },
  ],
};
