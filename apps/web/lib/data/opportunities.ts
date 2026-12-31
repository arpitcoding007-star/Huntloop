import { cache } from "react";
import { must, type TenantClient } from "@huntloop/db";
import type { SuppressionRow } from "@huntloop/db/contact";
import type { EvidenceItem } from "@huntloop/ui";
import { DEFAULT_QUIET_AFTER_BUSINESS_DAYS, parseOrgProfile } from "@huntloop/db/org-profile";
import { NOW as FIXTURE_NOW, OPPORTUNITIES, findOpportunity } from "../fixtures/opportunities";
import { hasDecisionMaker, nextAction } from "../needs-you/next-action";
import { currentViewer } from "./membership";
import { currentUserId } from "./org";
import { load, type Loaded } from "./source";
import {
  byPriorityThenScore,
  isUuid,
  mapDetail,
  mapEvidence,
  mapListRow,
  namedIn,
  type ContactFit,
  type DetailContext,
  type DetailQueryRow,
  type EvidenceQueryRow,
  type ListQueryRow,
  type OpportunityDetail,
  type OpportunityRow,
  withAlsoFits,
} from "./opportunity-map";
import { projectMatchFor } from "./projects";
import { readAllPages } from "../in-chunks";

export type { OpportunityDetail, OpportunityRow } from "./opportunity-map";

/**
 * Opportunity loaders — FEAT-02.
 *
 * These were the last fixture-backed screens, and they stayed that way on
 * purpose: the note this comment replaces said that writing the join blind
 * "produces a query that reads as finished and has never returned a row".
 * Both queries below have now been run against a migrated project with seeded
 * rows, as a real user with RLS on, and their shapes are what came back — not
 * what the schema suggested would.
 *
 * Three things that only running it settled:
 *
 *   1. **`evidence` cannot be embedded.** Its subject is polymorphic
 *      (`subject_type` + `subject_id`) so there is no foreign key for
 *      PostgREST to follow, and it must be a second query. A join written
 *      from the ERD would have nested it and failed at runtime, on the page
 *      the product is judged on.
 *   2. **A non-uuid id raises rather than returning nothing.** The detail
 *      route's `id` comes from a URL and meets a `uuid` column, so an old link
 *      to a fixture slug produced `22P02` — a 500 where a 404 belongs. It is
 *      rejected before the query, not after.
 *   3. **Soft deletes have to be filtered on the embedded rows too.** A
 *      deleted trigger or person lives under `companies`, where the top-level
 *      `deleted_at is null` does not reach it.
 *
 * Ordering: priority first, then recency — not score. §78 requires that a
 * strong trigger cannot lift a poor-fit company, so the verdict orders the
 * list and the score is detail within it. That is also the index the migration
 * creates (`opportunities_priority_idx`), so the UI default and the query plan
 * agree instead of quietly fighting.
 *
 * The row-to-screen mapping lives in `./opportunity-map`, which is pure and
 * has its own tests. This file is the part that needs a database.
 */

/**
 * The org's UUID, for a caller already known to be a member.
 *
 * The layout has 404'd a non-member before any page renders, and RLS would
 * return zero rows regardless — this is how the loader gets the id, not a
 * second authorization check. `currentViewer` is React-cached, so it costs
 * nothing beyond the lookup the layout already did.
 */
async function orgIdFor(orgSlug: string, caller: string): Promise<string> {
  const viewer = await currentViewer(orgSlug);
  if (!viewer || viewer.kind !== "member") {
    // Unreachable through the app: `load()` only calls in here when the
    // database is live, and a live request with no membership never gets past
    // the layout. Loud rather than a silent empty list, because an empty list
    // is indistinguishable from "you have no opportunities".
    throw new Error(
      `${caller}: no membership resolved for "${orgSlug}" on a live database. ` +
        `The org layout should have returned 404 before this ran.`,
    );
  }
  return viewer.orgId;
}

/* ── The list ────────────────────────────────────────────────────────────── */

/**
 * PERF-002. The list read every opportunity with every trigger and score, and
 * past PostgREST's row cap it was cut off silently. Bounded, in priority
 * order so what is cut is the least worth reading, and the page says so when
 * the bound is reached.
 */
export const LIST_LIMIT = 500;

/** Ids per evidence query, so the request URL stays well inside gateway limits. */
const EVIDENCE_BATCH = 150;

/* Cached per request: the list beside a record, and the page that opens on its first row, ask once. */
export const listOpportunities = cache(async (
  orgSlug: string,
): Promise<Loaded<OpportunityRow[]>> => {
  return load(
    async (db) => {
      const orgId = await orgIdFor(orgSlug, "listOpportunities");

      const { data, error } = await db
        .from("opportunities")
        .select(
          `id, company_id, priority, priority_reason, origin, status, first_seen_at,
           icps(name, products(id, name, deleted_at)),
           companies!inner(name, canonical_domain, industry,
             company_triggers(trigger_type, event_date, deleted_at)),
           opportunity_scores(score, explanation, confidence, computed_at,
             icp_fit, problem_severity, evidence_strength, trigger_strength,
             trigger_freshness, buying_likelihood, product_relevance,
             decision_maker_accessibility)`,
        )
        .eq("org_id", orgId)
        .match(await projectMatchFor(db, orgId))
        .is("deleted_at", null)
        .is("companies.deleted_at", null)
        /* PERF-103: the list shows the latest score and the newest live
           trigger, so it asks for one of each instead of every rescoring
           and every trigger, resolved in JS. */
        .order("computed_at", { referencedTable: "opportunity_scores", ascending: false })
        .limit(1, { referencedTable: "opportunity_scores" })
        .is("companies.company_triggers.deleted_at", null)
        .order("event_date", { referencedTable: "companies.company_triggers", ascending: false })
        .limit(1, { referencedTable: "companies.company_triggers" })
        .order("priority", { ascending: true })
        .order("first_seen_at", { ascending: false })
        .limit(LIST_LIMIT);

      if (error) throw new Error(`listOpportunities: ${error.message}`);

      const rows = (data ?? []) as unknown as ListQueryRow[];
      const kinds = await evidenceKindsFor(
        db,
        orgId,
        rows.map((r) => r.id),
      );

      return withAlsoFits(
        rows.map((r) => mapListRow(r, kinds.get(r.id) ?? [])).sort(byPriorityThenScore),
      );
    },
    () => [...OPPORTUNITIES].map(toRow).sort(byPriorityThenScore),
  );
});

/**
 * Evidence kinds per opportunity, in one round trip.
 *
 * A second query rather than an embed, because `evidence.subject_id` is
 * polymorphic and carries no foreign key. Batched over the whole page rather
 * than issued per row, which is the N+1 this list would otherwise grow.
 */
async function evidenceKindsFor(
  db: TenantClient,
  orgId: string,
  opportunityIds: string[],
): Promise<Map<string, { kind: "fact" | "inference" | "unknown" }[]>> {
  const out = new Map<string, { kind: "fact" | "inference" | "unknown" }[]>();
  if (opportunityIds.length === 0) return out;

  /* PERF-103: the batches run together, not one after another. PERF-104:
     each batch is read in pages until a short one, because PostgREST caps a
     response (1000 rows on hosted Supabase) without an error, and a capped
     batch silently understated some rows' evidence. */
  const batches: string[][] = [];
  for (let i = 0; i < opportunityIds.length; i += EVIDENCE_BATCH) {
    batches.push(opportunityIds.slice(i, i + EVIDENCE_BATCH));
  }
  const pages = await Promise.all(
    batches.map((ids) =>
      readAllPages(async (from, to) => {
        const { data: page, error } = await db
          .from("evidence")
          .select("subject_id, kind")
          .eq("org_id", orgId)
          .eq("subject_type", "opportunity")
          .in("subject_id", ids)
          .is("deleted_at", null)
          .is("superseded_by", null)
          .order("id", { ascending: true })
          .range(from, to);
        if (error) throw new Error(`listOpportunities evidence: ${error.message}`);
        return page ?? [];
      }),
    ),
  );
  const data: unknown[] = pages.flat();

  for (const row of data as unknown as {
    subject_id: string;
    kind: "fact" | "inference" | "unknown";
  }[]) {
    const list = out.get(row.subject_id) ?? [];
    list.push({ kind: row.kind });
    out.set(row.subject_id, list);
  }
  return out;
}

/* ── The detail page ─────────────────────────────────────────────────────── */

export async function getOpportunity(
  orgSlug: string,
  id: string,
): Promise<Loaded<OpportunityDetail | undefined>> {
  return load(
    async (db) => {
      // Before the query, not after — see note 2 at the top of this file.
      if (!isUuid(id)) return undefined;

      const orgId = await orgIdFor(orgSlug, "getOpportunity");

      const { data, error } = await db
        .from("opportunities")
        .select(
          `id, company_id, icp_id, priority, priority_reason, origin, status, confidence, first_seen_at,
           owner_id, why_this_company, identified_problem, potential_gap,
           why_now, why_now_written_at, current_approach, potential_use_case, outreach_angle,
           next_step, next_step_due_at, estimated_value_cents,
           companies!inner(name, origin, canonical_domain, industry, region, country,
             employee_count, description,
             company_triggers(trigger_type, event_date, strength, deleted_at,
               evidence(kind, source_url)),
             people(id, first_name, last_name, title, is_decision_maker,
               linkedin_url, deleted_at, persona_id,
               contact_points(kind, value, confidence, verification_status,
                 deleted_at))),
           opportunity_scores(score, explanation, confidence, computed_at,
             icp_fit, problem_severity, evidence_strength, trigger_strength,
             trigger_freshness, buying_likelihood, product_relevance,
             decision_maker_accessibility, rule_trace)`,
        )
        .eq("org_id", orgId)
        .eq("id", id)
        .is("deleted_at", null)
        .maybeSingle();

      if (error) throw new Error(`getOpportunity: ${error.message}`);
      if (!data) return undefined;

      const row = data as unknown as DetailQueryRow;
      const personIds = (row.companies?.people ?? [])
        .filter((p) => p.deleted_at === null)
        .map((p) => p.id);

      const icpId = (data as { icp_id?: string | null }).icp_id ?? null;
      const [evidence, viewerId, fit, context, suppressions, personas] = await Promise.all([
        evidenceFor(db, orgId, id, (data as { company_id: string }).company_id),
        currentUserId(db),
        contactFitFor(db, orgId, personIds),
        detailContext(db, orgId, id),
        suppressionsFor(db, orgId, row),
        personasFor(db, orgId, icpId),
      ]);

      return mapDetail(row, evidence, viewerId, fit, context, suppressions, personas);
    },
    () => {
      const fixture = findOpportunity(id);
      if (!fixture) return undefined;
      /* `ownerId` is null on every fixture, and stays a real null rather than
         an invented uuid: the demo owner label reads "You", which is a
         rendering choice, not a claim that a particular account owns it.
         The next action is computed by the same rule as live data, at the
         fixtures' own instant, so the demo shows what the rule really says. */
      const stage = fixture.status.toLowerCase();
      const action = nextAction({
        priority: fixture.priority,
        status: stage,
        hasBuyer: hasDecisionMaker(fixture.buyers),
        triggerDate: fixture.triggerDate,
        nextStep: null,
        lastTouch: null,
        replyClassification: null,
        sequenceActive: false,
        now: FIXTURE_NOW,
        quietAfterBusinessDays: DEFAULT_QUIET_AFTER_BUSINESS_DAYS,
      });
      return {
        ...fixture,
        companyId: null,
        statedNeed: false,
        metOnExchange: false,
        /* Fixture prose has no write date; the page shows none rather than an invented one. */
        whyNowWrittenAt: null,
        estimatedValueCents: null,
        ownerId: null,
        stage,
        nextStep: null,
        nextAction: action,
        recommendedAction: action.text,
        buyers: fixture.buyers.map((b, i) => {
          const [firstName = "", ...rest] = b.name.split(" ");
          return {
            ...b,
            skippedEmail: null,
            id: `${fixture.id}-buyer-${i}`,
            namedIn: namedIn({ firstName, lastName: rest.join(" ") }, fixture.evidence, []),
          };
        }),
        /* A fixture has one score and no past ones; no invented history. */
        scoreHistory: [],
        personaCoverage: [],
        /* Fixtures carry no score date, rule trace or provenance; none is invented. */
        scoredAt: null,
        scoreWithRules: false,
        whatTheyDoClaim: null,
        triggers: fixture.triggers.map((t) => ({ ...t, kind: null, source: null })),
      };
    },
  );
}

/**
 * What the next-action rule needs beyond the opportunity row (0037).
 *
 * Four small reads, each bounded to one row or one count, and each allowed to
 * come back empty: a missing piece of context makes the recommendation fall
 * back to the verdict-only rule, which is still true — it never makes the page
 * fail.
 */
/**
 * The do-not-contact rows that apply to this company's people (ML-15): each
 * address and the company's domain. Without them the page offered a bounced
 * or opted-out address as one outreach would use, and the sender refused it.
 */
async function suppressionsFor(db: TenantClient, orgId: string, row: DetailQueryRow): Promise<SuppressionRow[]> {
  const emails = new Set<string>();
  const domains = new Set<string>();
  if (row.companies?.canonical_domain) domains.add(String(row.companies.canonical_domain).toLowerCase());
  for (const p of row.companies?.people ?? []) {
    if (p.deleted_at !== null) continue;
    for (const c of p.contact_points) {
      if (c.kind !== "email" || c.deleted_at !== null || !c.value.includes("@")) continue;
      const v = c.value.trim().toLowerCase();
      emails.add(v);
      domains.add(v.slice(v.lastIndexOf("@") + 1));
    }
  }
  if (emails.size === 0) return [];
  const values = [...emails, ...domains].slice(0, 200);
  const { data, error } = await db.from("suppressions").select("kind, value, source").eq("org_id", orgId).in("value", values).limit(400);
  if (error) throw new Error(`getOpportunity suppressions: ${error.message}`);
  return ((data ?? []) as { kind: string; value: string; source: string | null }[]).map((s) => ({
    kind: String(s.kind),
    value: String(s.value),
    source: s.source ?? null,
  }));
}

/** The personas of the opportunity's profile (ML-36), oldest first, as the profile lists them. */
async function personasFor(db: TenantClient, orgId: string, icpId: string | null): Promise<{ id: string; name: string }[]> {
  if (!icpId) return [];
  const { data, error } = await db
    .from("personas")
    .select("id, name")
    .eq("org_id", orgId)
    .eq("icp_id", icpId)
    .is("deleted_at", null)
    .order("created_at", { ascending: true })
    .limit(20);
  if (error) throw new Error(`getOpportunity personas: ${error.message}`);
  return ((data ?? []) as { id: string; name: string }[]).map((p) => ({ id: String(p.id), name: String(p.name) }));
}

async function detailContext(db: TenantClient, orgId: string, opportunityId: string): Promise<DetailContext> {
  const [touch, thread, enrolled, org] = await Promise.all([
    must(
      db
        .from("activities")
        .select("direction, channel, occurred_at")
        .eq("org_id", orgId)
        .eq("opportunity_id", opportunityId)
        .in("kind", ["email_sent", "email_received", "message", "call", "meeting", "connection_request"])
        .neq("direction", "internal")
        .is("deleted_at", null)
        .order("occurred_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      "the activity",
    ),
    must(
      db
        .from("threads")
        .select("classification")
        .eq("org_id", orgId)
        .eq("opportunity_id", opportunityId)
        .not("classification", "is", null)
        .is("deleted_at", null)
        .order("last_message_at", { ascending: false, nullsFirst: false })
        .limit(1)
        .maybeSingle(),
      "the conversation",
    ),
    must(
      db
        .from("enrollments")
        .select("id", { count: "exact", head: true })
        .eq("org_id", orgId)
        .eq("opportunity_id", opportunityId)
        .eq("status", "active")
        .is("deleted_at", null),
      "the sequence",
    ),
    must(db.from("organizations").select("settings").eq("id", orgId).maybeSingle(), "this workspace"),
  ]);

  const t = touch.data as { direction: string; channel: string; occurred_at: string } | null;
  return {
    lastTouch:
      t && (t.direction === "inbound" || t.direction === "outbound")
        ? { direction: t.direction, channel: t.channel, at: t.occurred_at }
        : null,
    replyClassification: (thread.data as { classification: string | null } | null)?.classification ?? null,
    sequenceActive: Number(enrolled.count ?? 0) > 0,
    quietAfterBusinessDays:
      parseOrgProfile((org.data as { settings?: unknown } | null)?.settings).followup
        .quietAfterBusinessDays ?? DEFAULT_QUIET_AFTER_BUSINESS_DAYS,
    now: new Date(),
  };
}

/**
 * The latest contact-fit score per person, for ordering the buyer list.
 *
 * ── Why a second query rather than an embed ──────────────────────────────
 *
 * `contact_fit_scores` could be nested under `people(...)` in the query
 * above. It is not, for one reason: that query is the opportunity detail
 * page, and a mistake in a nested embed does not degrade it — it throws,
 * and the whole page becomes an error boundary. A separate read that comes
 * back empty costs the ordering and nothing else, which is the failure this
 * feature deserves. `evidenceFor` is beside it for the same reason.
 *
 * Append-only, so "latest" is a sort rather than a flag — the same shape
 * `latestScore` applies to `opportunity_scores`.
 */
async function contactFitFor(
  db: TenantClient,
  orgId: string,
  personIds: string[],
): Promise<ContactFit> {
  const fit: ContactFit = new Map();
  if (personIds.length === 0) return fit;

  const { data, error } = await db
    .from("contact_fit_scores")
    /* PANEL-102: the column is `reason` (0016). `explanation` does not exist,
       so PostgREST answered 42703, the branch below swallowed it, and live
       contact fit was always empty. */
    .select("person_id, score, reason, computed_at")
    .eq("org_id", orgId)
    .in("person_id", personIds)
    .order("computed_at", { ascending: false });

  /* Not thrown. An org whose ranker has never run, and a deployment whose
     `0016` has not been applied, both land here — and neither is a reason to
     refuse to show an opportunity. */
  if (error || !data) return fit;

  for (const row of data as { person_id: string; score: number; reason: string | null }[]) {
    // First wins: the order above is newest-first.
    if (!fit.has(row.person_id)) {
      fit.set(row.person_id, { score: row.score, explanation: row.reason });
    }
  }
  return fit;
}

/**
 * Full evidence for one opportunity, newest event first.
 *
 * TRUST-002. Both subjects: the opportunity's own claims (the qualifier's)
 * and the company's — enrichment, hiring signals, research findings, scanned
 * news with its excerpt. The scorer reasons over the company's; showing only
 * the opportunity's made "every claim above traces to one of these" untrue
 * of the evidence the verdict was actually built from.
 */
async function evidenceFor(
  db: TenantClient,
  orgId: string,
  opportunityId: string,
  companyId: string,
): Promise<EvidenceItem[]> {
  const { data, error } = await db
    .from("evidence")
    .select("claim, kind, confidence, source_url, excerpt, event_date, observed_at, reliability, contradicted, evidence_citations(source_id, source_url)")
    .eq("org_id", orgId)
    .or(
      `and(subject_type.eq.opportunity,subject_id.eq.${opportunityId}),` +
        `and(subject_type.eq.company,subject_id.eq.${companyId})`,
    )
    .is("deleted_at", null)
    // A superseded claim is history, not evidence. Showing both would present
    // a corrected fact and its correction as two independent findings.
    .is("superseded_by", null)
    .order("event_date", { ascending: false, nullsFirst: false });

  if (error) throw new Error(`getOpportunity evidence: ${error.message}`);
  return mapEvidence((data ?? []) as unknown as EvidenceQueryRow[]);
}

/* ── Fixture → screen shape ──────────────────────────────────────────────── */

/** Kept explicit so a drift in either shape is a type error. */
function toRow(o: (typeof OPPORTUNITIES)[number]): OpportunityRow {
  return {
    id: o.id,
    company: o.company,
    domain: o.domain,
    priority: o.priority,
    priorityReason: o.priorityReason,
    statedNeed: false,
    score: o.score,
    scoreExplanation: o.scoreExplanation,
    confidence: o.confidence,
    dimensions: o.dimensions,
    scoredAt: null,
    status: o.status,
    trigger: o.trigger,
    triggerDate: o.triggerDate,
    evidence: o.evidence.map((e) => ({ kind: e.kind })),
    industry: o.industry,
    stage: o.status.toLowerCase(),
    /* Fixtures carry no first-seen date; the day after the trigger is what
       Performance's demo uses too. */
    firstSeenAt: o.triggerDate ? new Date(Date.parse(o.triggerDate) + 86_400_000).toISOString() : null,
    companyId: null,
    product: null,
    profile: null,
    alsoFits: [],
  };
}
