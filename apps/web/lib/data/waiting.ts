import "server-only";
import { depthFor, ESTIMATED_READ_CENTS, LEAN_READ_CENTS, recommendDepth, type ResearchDepth } from "@huntloop/db/depth";
import { byFit, fitCompany, fitSentence, subjectOf, type FitBand } from "@huntloop/db/fit";
import { parseIcp, type Icp } from "@huntloop/db/icp";
import { parseOrgProfile } from "@huntloop/db/org-profile";
import { leanRoutes } from "@huntloop/ai";
import type { TenantClient } from "@huntloop/db";
import { requireOrgId } from "./org";
import { projectMatchFor } from "./projects";
import { load, type Loaded } from "./source";

/**
 * Companies Huntloop has that nobody has judged for this profile yet, sorted
 * by fit with no AI (`@huntloop/db/fit`). The same rule the engine reads by
 * (`packages/jobs/src/shortlist.ts`), so the top of this list is what gets
 * read next.
 */
export interface WaitingCompany {
  id: string;
  name: string;
  domain: string;
  industry: string | null;
  place: string | null;
  employees: number | null;
  band: FitBand;
  why: string;
  /** From Overture's open map data, which asks to be named. */
  openData: boolean;
}

export interface Waiting {
  icpId: string | null;
  companies: WaitingCompany[];
  counts: Record<FitBand, number>;
  /** More companies than one look covers, so the counts are a floor. */
  truncated: boolean;
}

const PAGE = 1000;
const MAX_ROWS = 10_000;
export const WAITING_SHOWN = 100;

/** The current project's profile: the active one first, as Matches and the brief read it. */
async function projectIcp(db: TenantClient, orgId: string): Promise<{ id: string; icp: Icp } | null> {
  const { data, error } = await db
    .from("icps")
    .select("id, criteria, negative_criteria")
    .eq("org_id", orgId)
    .match(await projectMatchFor(db, orgId))
    .is("deleted_at", null)
    .order("is_active", { ascending: false })
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`waiting: ${error.message}`);
  if (!data) return null;
  try {
    return { id: String(data.id), icp: parseIcp(data.criteria, data.negative_criteria) };
  } catch {
    return null;
  }
}

export async function readWaiting(db: TenantClient, orgId: string): Promise<Waiting> {
  const profile = await projectIcp(db, orgId);
  const counts: Waiting["counts"] = { likely: 0, possible: 0, unlikely: 0 };
  if (!profile) return { icpId: null, companies: [], counts, truncated: false };

  const rows: Record<string, unknown>[] = [];
  let truncated = false;
  for (let from = 0; ; from += PAGE) {
    if (from >= MAX_ROWS) {
      truncated = true;
      break;
    }
    const { data, error } = await db
      .from("companies")
      .select("id, name, canonical_domain, industry, country, region, employee_count, description, business_model, tech_stack, discovered_via, opportunities(icp_id)")
      .eq("org_id", orgId)
      .neq("origin", "exchange")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`waiting: ${error.message}`);
    rows.push(...((data ?? []) as Record<string, unknown>[]));
    if ((data ?? []).length < PAGE) break;
  }

  const companies = rows
    .filter((r) => !((r.opportunities ?? []) as { icp_id: string | null }[]).some((o) => o.icp_id === profile.id))
    .map((r) => ({ r, fit: fitCompany(subjectOf(r), profile.icp) }))
    .sort(byFit)
    .map(({ r, fit }): WaitingCompany => {
      counts[fit.band] += 1;
      const s = subjectOf(r);
      return {
        id: String(r.id),
        name: s.name ?? s.domain ?? "A company",
        domain: s.domain ?? "",
        industry: s.industry,
        place: [s.region, s.country].filter(Boolean).join(", ") || null,
        employees: s.employeeCount,
        band: fit.band,
        why: fitSentence(fit),
        openData: r.discovered_via === "provider:overture",
      };
    });
  return { icpId: profile.id, companies, counts, truncated };
}

export async function getWaiting(orgSlug: string): Promise<Loaded<Waiting>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "getWaiting");
      const all = await readWaiting(db, orgId);
      return { ...all, companies: all.companies.filter((c) => c.band !== "unlikely").slice(0, WAITING_SHOWN) };
    },
    () => DEMO,
  );
}

/* ── How deep, and what it costs ─────────────────────────────────────────── */

export interface ReadCost {
  /** US cents to have one company read. */
  cents: number;
  /** Averaged from this workspace's own runs, or an estimate. */
  measured: boolean;
}

export interface DepthView {
  /** What an admin chose, or null when Huntloop recommends. */
  chosen: ResearchDepth | null;
  current: ResearchDepth;
  recommended: ResearchDepth;
  reason: string;
  cost: ReadCost;
  /** Companies the plan's monthly AI limit covers reading, if nothing else used it. Null: no limit. */
  monthlyReads: number | null;
}

const estimate = () => (leanRoutes() ? LEAN_READ_CENTS : ESTIMATED_READ_CENTS);

/** Enough runs of each kind for an average to mean something. */
const MIN_RUNS = 10;

async function readCost(db: TenantClient, orgId: string): Promise<ReadCost> {
  const average = async (task: string) => {
    const { data, error } = await db
      .from("ai_runs")
      .select("cost_cents")
      .eq("org_id", orgId)
      .eq("task", task)
      .eq("status", "succeeded")
      .order("created_at", { ascending: false })
      .limit(100);
    const costs = (data ?? []).map((r) => Number(r.cost_cents)).filter((n) => n > 0);
    return error || costs.length < MIN_RUNS ? null : costs.reduce((a, b) => a + b, 0) / costs.length;
  };
  const [research, verdict] = await Promise.all([average("research_company"), average("qualify_opportunity")]);
  return research !== null && verdict !== null
    ? { cents: research + verdict, measured: true }
    : { cents: estimate(), measured: false };
}

export async function getDepth(orgSlug: string): Promise<Loaded<DepthView>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "getDepth");
      const [profile, { data: org, error }, cost] = await Promise.all([
        projectIcp(db, orgId),
        db.from("organizations").select("settings, plan_id").eq("id", orgId).maybeSingle(),
        readCost(db, orgId),
      ]);
      if (error) throw new Error(`getDepth: ${error.message}`);
      const { data: plan } = org?.plan_id
        ? await db.from("plans").select("limits").eq("id", org.plan_id).maybeSingle()
        : { data: null };
      const ceiling = Number((plan?.limits as Record<string, unknown> | null)?.ai_cost_cents);
      const icp = profile?.icp ?? null;
      const chosen = parseOrgProfile(org?.settings).engine.depth;
      const advice = recommendDepth(icp);
      return { chosen, current: depthFor(chosen, icp), recommended: advice.depth, reason: advice.reason, cost, monthlyReads: ceiling > 0 ? Math.floor(ceiling / cost.cents) : null };
    },
    () => ({
      chosen: null,
      current: "smart",
      recommended: "smart",
      reason: "Your profile asks about needs or events, which a listing doesn't show. Reading the best matches is enough.",
      cost: { cents: estimate(), measured: false },
      monthlyReads: 62,
    }),
  );
}

const DEMO: Waiting = {
  icpId: null,
  counts: { likely: 2, possible: 1, unlikely: 4 },
  truncated: false,
  companies: [
    { id: "demo-w1", name: "Keelson Labs", domain: "keelson.example", industry: "AI infrastructure", place: "Toronto, Canada", employees: 42, band: "likely", why: "Matches AI infrastructure, in Toronto and 42 people.", openData: false },
    { id: "demo-w2", name: "Marrow Trading", domain: "marrow.example", industry: "Crypto trading desks", place: "London, United Kingdom", employees: 65, band: "likely", why: "Matches crypto trading desks, in London and 65 people.", openData: false },
    { id: "demo-w3", name: "Pilotfish", domain: "pilotfish.example", industry: "Developer tools", place: "Berlin, Germany", employees: 18, band: "possible", why: "Matches in Berlin and 18 people. Not known: whether it does what you look for.", openData: false },
  ],
};
