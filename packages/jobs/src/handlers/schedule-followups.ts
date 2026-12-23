/**
 * `schedule_followups` — the work the loop was never asked to do (MAP-001).
 *
 * Three handlers were real, registered and tested, and nothing enqueued them
 * after onboarding. This sweeper is their producer. Each branch is bounded per
 * tick and reads a marker that stops it asking twice:
 *
 *   1. CRM pushes a rep requested — `opportunities.crm_sync_requested_at`,
 *      written by "Push to HubSpot" and cleared here once the job exists.
 *   2. Contact discovery for HOT and WARM opportunities that have never been
 *      searched — `contacts_sought_at`, set here so an opportunity nobody could
 *      be found for costs one search, not one per tick.
 *   3. Provider enrichment for companies behind a live opportunity, when it
 *      has never run or is older than `staleBefore()` — `last_enriched_at`.
 *   4. Research, and so a score, for the best-fitting companies with no
 *      verdict yet — CSV imports and hand-added companies above all
 *      (FLOW-007) — within the day's allowance for the workspace's depth.
 *      `research_requested_at` marks each, at most once a day.
 *
 * Cross-tenant like every sweeper, and for the same reason: "who has asked"
 * is not a question inside one org. Every enqueued job carries its org, and
 * every one spends through the provider seam, which enforces the org's budget.
 */
import { trySave } from "@huntloop/db/read";
import { enqueue } from "../queue.ts";
import { OrgScope } from "../scope.ts";
import { EXCHANGE_ORIGIN } from "../firewall.ts";
import { handOffBest, searchContext } from "../shortlist.ts";
import { staleBefore } from "./enrich-company.ts";
import type { JobContext, JobOutcome } from "../registry.ts";

const MAX_CRM_PER_TICK = 25;
const MAX_CONTACTS_PER_TICK = 10;
const MAX_ENRICH_PER_TICK = 10;
const MAX_RESEARCH_PER_TICK = 5;
const MAX_COMPETITOR_PER_TICK = 5;
/** Workspaces whose waiting companies are looked at in one tick, and how often the turn moves on. */
const WORKSPACES_PER_TICK = 10;
const TURN_MS = 5 * 60_000;
const MAX_WORKSPACES = 1000;
/** ENG-002: an enrichment asked for and not answered is asked again after this. */
const ENRICH_RETRY_MS = 24 * 3600_000;

export async function scheduleFollowups(ctx: JobContext): Promise<JobOutcome> {
  const db = OrgScope.global();
  const counts = { crm: 0, contacts: 0, enrich: 0, research: 0 };

  // 1. Requested CRM pushes.
  const { data: pushes, error: pushError } = await db
    .from("opportunities")
    .select("id, org_id")
    .not("crm_sync_requested_at", "is", null)
    .is("deleted_at", null)
    .order("crm_sync_requested_at", { ascending: true })
    .limit(MAX_CRM_PER_TICK);
  if (pushError) return { ok: false, error: `schedule_followups: ${pushError.message}` };

  for (const row of (pushes ?? []) as { id: string; org_id: string }[]) {
    await enqueue({
      orgId: row.org_id,
      name: "sync_hubspot",
      payload: { opportunityId: row.id },
      idempotencyKey: `crm:${row.id}`,
    });
    await trySave(db.from("opportunities").update({ crm_sync_requested_at: null }).eq("id", row.id), "that a CRM push was picked up");
    counts.crm++;
  }

  // 2. Contact discovery, once per promising opportunity.
  const { data: unsought, error: contactError } = await db
    .from("opportunities")
    .select("id, org_id")
    .is("contacts_sought_at", null)
    .is("deleted_at", null)
    .in("priority", ["hot", "warm"])
    .order("first_seen_at", { ascending: false })
    .limit(MAX_CONTACTS_PER_TICK);
  if (contactError) return { ok: false, error: `schedule_followups: ${contactError.message}` };

  for (const row of (unsought ?? []) as { id: string; org_id: string }[]) {
    await enqueue({
      orgId: row.org_id,
      name: "rank_contacts",
      payload: { opportunityId: row.id, discover: true },
      idempotencyKey: `contacts:${row.id}`,
    });
    await trySave(
      db
        .from("opportunities")
        .update({ contacts_sought_at: ctx.now.toISOString() })
        .eq("id", row.id),
      "that a contact search was picked up",
    );
    counts.contacts++;
  }

  // 3. Enrichment refresh for companies someone is pursuing.
  const enrichRetryBefore = new Date(ctx.now.getTime() - ENRICH_RETRY_MS).toISOString();
  const { data: stale, error: enrichError } = await db
    .from("opportunities")
    .select("company_id, org_id, companies!inner(last_enriched_at, deleted_at)")
    .is("deleted_at", null)
    .in("priority", ["hot", "warm"])
    .is("companies.deleted_at", null)
    /* Exchange firewall (0066): not enriched, and not allowed to fill the batch. */
    .neq("companies.origin", EXCHANGE_ORIGIN)
    /* ENG-002: stale, and not asked about in the last day. Without the
       second half, ten companies that cannot be enriched (no domain, no
       credits, no provider) were re-selected every tick, for every tenant. */
    .or(
      `and(or(last_enriched_at.is.null,last_enriched_at.lt.${staleBefore(ctx.now)}),` +
        `or(enrich_requested_at.is.null,enrich_requested_at.lt.${enrichRetryBefore}))`,
      { referencedTable: "companies" },
    )
    .limit(MAX_ENRICH_PER_TICK);
  if (enrichError) return { ok: false, error: `schedule_followups: ${enrichError.message}` };

  const seen = new Set<string>();
  for (const row of (stale ?? []) as { company_id: string; org_id: string }[]) {
    if (seen.has(row.company_id)) continue;
    seen.add(row.company_id);
    await enqueue({
      orgId: row.org_id,
      name: "enrich_company",
      payload: { companyId: row.company_id },
      idempotencyKey: `enrich:${row.company_id}`,
    });
    const { error: markError } = await db
      .from("companies")
      .update({ enrich_requested_at: ctx.now.toISOString() })
      .eq("id", row.company_id);
    if (markError) return { ok: false, error: `schedule_followups: ${markError.message}` };
    counts.enrich++;
  }

  // 4. Companies nobody has qualified: imports, hand-added ones and what a
  //    search left waiting. The best fits first, up to the day's allowance for
  //    the workspace's depth (`shortlist.ts`). Workspaces take turns.
  const { data: profiles, error: researchError } = await db
    .from("icps")
    .select("org_id")
    .eq("is_active", true)
    .is("deleted_at", null)
    .order("org_id", { ascending: true })
    .limit(MAX_WORKSPACES);
  if (researchError) return { ok: false, error: `schedule_followups: ${researchError.message}` };

  const orgs = [...new Set(((profiles ?? []) as { org_id: string }[]).map((p) => p.org_id))];
  const turn = Math.floor(ctx.now.getTime() / TURN_MS) * WORKSPACES_PER_TICK;
  for (let i = 0; i < Math.min(WORKSPACES_PER_TICK, orgs.length); i++) {
    const scope = new OrgScope(orgs[(turn + i) % orgs.length]!, db);
    const context = await searchContext(scope);
    if (context) counts.research += (await handOffBest(scope, context, ctx.now)).queued;
  }

  // 4b. "Research this" on an opportunity's brief (0040). Forced, because the
  //     company was researched before — that is why it has an opportunity —
  //     and the person is asking for a fresh reading, which then rescores.
  const { data: askedCompanies, error: askedError } = await db
    .from("companies")
    .select("id, org_id")
    .not("research_asked_at", "is", null)
    .neq("origin", EXCHANGE_ORIGIN)
    .is("deleted_at", null)
    .order("research_asked_at", { ascending: true })
    .limit(MAX_RESEARCH_PER_TICK);
  if (askedError) return { ok: false, error: `schedule_followups: ${askedError.message}` };

  for (const company of (askedCompanies ?? []) as { id: string; org_id: string }[]) {
    await enqueue({
      orgId: company.org_id,
      name: "research_company",
      payload: { companyId: company.id, force: true },
      idempotencyKey: `research:${company.id}`,
    });
    await trySave(db.from("companies").update({ research_asked_at: null }).eq("id", company.id), "that a research request was picked up");
    counts.research++;
  }

  // 5. Competitor research a person asked for (0039). `research_competitor`
  //    had no producer before this; the request column is its seam.
  const { data: asked, error: competitorError } = await db
    .from("competitors")
    .select("id, org_id")
    .not("research_requested_at", "is", null)
    .is("deleted_at", null)
    .order("research_requested_at", { ascending: true })
    .limit(MAX_COMPETITOR_PER_TICK);
  if (competitorError) return { ok: false, error: `schedule_followups: ${competitorError.message}` };

  let competitors = 0;
  for (const row of (asked ?? []) as { id: string; org_id: string }[]) {
    await enqueue({
      orgId: row.org_id,
      name: "research_competitor",
      payload: { competitorId: row.id, force: true },
      idempotencyKey: `competitor:${row.id}`,
    });
    await trySave(db.from("competitors").update({ research_requested_at: null }).eq("id", row.id), "that a competitor request was picked up");
    competitors++;
  }

  // 6. Competitors whose customers a person asked us to go after (0039):
  //    once per research — again only after the profile was re-researched.
  const { data: prospecting, error: prospectError } = await db
    .from("competitors")
    .select("id, org_id, last_researched_at, customers_sought_at")
    .eq("prospect_customers", true)
    .eq("status", "active")
    .not("last_researched_at", "is", null)
    .is("deleted_at", null)
    .limit(MAX_COMPETITOR_PER_TICK * 4);
  if (prospectError) return { ok: false, error: `schedule_followups: ${prospectError.message}` };

  let prospected = 0;
  for (const row of (prospecting ?? []) as {
    id: string;
    org_id: string;
    last_researched_at: string;
    customers_sought_at: string | null;
  }[]) {
    if (prospected >= MAX_COMPETITOR_PER_TICK) break;
    if (row.customers_sought_at && row.customers_sought_at >= row.last_researched_at) continue;
    await enqueue({
      orgId: row.org_id,
      name: "prospect_competitor_customers",
      payload: { competitorId: row.id },
      idempotencyKey: `competitor-customers:${row.id}:${row.last_researched_at}`,
    });
    prospected++;
  }

  return { ok: true, result: { ...counts, competitors, prospected } };
}
