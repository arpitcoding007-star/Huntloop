/**
 * Which companies a model reads next.
 *
 * The one place that decides it, for every way a company can arrive: a
 * search, an import, a source, a hand-typed domain. Each used to decide for
 * itself, so a 1,000-row import quietly became 2,000 model runs at the most
 * expensive setting, oldest first, whatever the companies were.
 *
 * Here the companies already in the workspace are sorted by fit for free
 * (`@huntloop/db/fit`) and the best are handed on, up to the day's allowance
 * for the workspace's depth (`@huntloop/db/depth`). A company somebody has
 * researched before, for another profile, is judged on what is on file and not
 * researched again.
 */
import { must, trySave } from "@huntloop/db/read";
import { DAILY_READS, depthFor, type ResearchDepth } from "@huntloop/db/depth";
import { byFit, fitCompany, subjectOf, type Fit } from "@huntloop/db/fit";
import { parseIcp, type Icp } from "@huntloop/db/icp";
import { parseOrgProfile } from "@huntloop/db/org-profile";
import { EXCHANGE_ORIGIN } from "./firewall.ts";
import { enqueue } from "./queue.ts";
import type { OrgScope } from "./scope.ts";

export interface SearchContext {
  icpId: string;
  icp: Icp;
  depth: ResearchDepth;
}

/** The active profile, or the one a search names, with the depth it is read at. Null without a readable profile. */
export async function searchContext(scope: OrgScope, icpId: string | null = null): Promise<SearchContext | null> {
  let query = scope.select("icps", "id, criteria, negative_criteria").is("deleted_at", null);
  query = icpId ? query.eq("id", icpId) : query.eq("is_active", true);
  const [{ data: row, error }, { data: org }] = await Promise.all([
    query.order("version", { ascending: false }).limit(1).maybeSingle(),
    must<any>(scope.organization("settings").maybeSingle(), "how closely companies are read"),
  ]);
  if (error) throw new Error(`shortlist: the profile could not be read: ${error.message}`);
  if (!row) return null;
  try {
    const icp = parseIcp((row as { criteria: unknown }).criteria, (row as { negative_criteria: unknown }).negative_criteria);
    const chosen = parseOrgProfile((org as { settings?: unknown } | null)?.settings).engine.depth;
    return { icpId: String((row as { id: unknown }).id), icp, depth: depthFor(chosen, icp) };
  } catch {
    return null; // scoring reports an unreadable profile; nothing is spent against it here
  }
}

export interface Candidate {
  id: string;
  fit: Fit;
  /** Already researched, so only the verdict is missing. */
  researched: boolean;
}

/** How much of the waiting list one call compares, newest first. */
const POOL = 1000;
const DAY_MS = 24 * 3600_000;

/**
 * Companies with no verdict for this profile yet, best fit first.
 *
 * "No verdict" is per profile: a company found for one project is a candidate
 * for the next, which is how a second search starts from what the workspace
 * already knows instead of paying to find it again.
 */
export async function waitingCompanies(scope: OrgScope, context: SearchContext, now: Date): Promise<Candidate[]> {
  /* Asked for within the day: queued, running, or refused for a reason that
     will still hold an hour from now (no key, no allowance). Not asked again. */
  const askedSince = now.getTime() - DAY_MS;
  const { data, error } = await scope
    .select(
      "companies",
      "id, name, canonical_domain, industry, country, region, employee_count, description, business_model, tech_stack, last_researched_at, research_requested_at, opportunities(icp_id)",
    )
    .is("deleted_at", null)
    .neq("origin", EXCHANGE_ORIGIN)
    .order("created_at", { ascending: false })
    .limit(POOL);
  if (error) throw new Error(`shortlist: companies could not be read: ${error.message}`);

  return ((data ?? []) as Record<string, unknown>[])
    /* A removed opportunity still counts: somebody has already decided about that one. */
    .filter((c) => !((c.opportunities ?? []) as { icp_id: string | null }[]).some((o) => o.icp_id === context.icpId))
    .filter((c) => !c.research_requested_at || Date.parse(String(c.research_requested_at)) < askedSince)
    .map((c) => ({ id: String(c.id), fit: fitCompany(subjectOf(c), context.icp), researched: Boolean(c.last_researched_at) }))
    .sort(byFit);
}

/** How many more companies may be read today without anybody asking. */
export async function readsLeft(scope: OrgScope, depth: ResearchDepth, now: Date): Promise<number> {
  const allowance = DAILY_READS[depth];
  if (allowance === 0) return 0;
  /* Counted from the rows that were asked for, so a crashed job or a second
     worker cannot spend the allowance twice. An unreadable count spends none. */
  const { data, error } = await scope
    .select("companies", "id")
    .gte("research_requested_at", new Date(now.getTime() - DAY_MS).toISOString())
    .limit(allowance);
  return error ? 0 : Math.max(0, allowance - (data ?? []).length);
}

export interface HandOff {
  depth: ResearchDepth;
  /** Companies with no verdict yet that don't conflict with the profile. Null when nothing could be read today, so nobody counted. */
  waiting: number | null;
  queued: number;
}

/**
 * Queues the best waiting companies, up to what is left of today's allowance.
 * A company that conflicts with the profile on place or size is never queued:
 * it stays in the list with the reason, for a person to overrule.
 */
export async function handOffBest(scope: OrgScope, context: SearchContext, now: Date): Promise<HandOff> {
  const left = await readsLeft(scope, context.depth, now);
  if (left === 0) return { depth: context.depth, waiting: null, queued: 0 };
  const waiting = (await waitingCompanies(scope, context, now)).filter((c) => c.fit.band !== "unlikely");
  let queued = 0;
  for (const company of waiting.slice(0, left)) {
    const { created } = await enqueue(
      company.researched
        ? {
            orgId: scope.orgId,
            name: "score_opportunity",
            payload: { companyId: company.id, icpId: context.icpId, reason: "initial" },
            idempotencyKey: `score:${company.id}`,
          }
        : {
            orgId: scope.orgId,
            name: "research_company",
            payload: { companyId: company.id, icpId: context.icpId },
            idempotencyKey: `research:${company.id}`,
          },
    );
    if (created) queued++;
    await trySave(scope.update("companies", { research_requested_at: now.toISOString() }).eq("id", company.id), "that a company’s research was asked for");
  }
  return { depth: context.depth, waiting: waiting.length, queued };
}

/**
 * Enough companies already waiting to keep the reader busy for days, so a
 * search that pays for more would only lengthen a queue. A list-only search
 * has no such point: the list is what was asked for.
 */
export function enoughWaiting(depth: ResearchDepth, waiting: number): boolean {
  return depth !== "standard" && waiting >= DAILY_READS[depth] * 5;
}
