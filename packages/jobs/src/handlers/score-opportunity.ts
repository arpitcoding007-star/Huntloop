/**
 * `score_opportunity` — decide whether a company Huntloop found is worth
 * anybody's time, and record why.
 *
 * This is the step the scanner deliberately does not do. §78 forbids a strong
 * trigger lifting a poor-fit company, and the only way to honour that is for
 * the verdict to be made somewhere that has the ICP in front of it. The
 * scanner has a document; this has the profile.
 *
 * ── What it writes, and the order it matters in ──────────────────────────
 *
 *   opportunities        one per (company, ICP) — §60's unique key, so a
 *                        rescan updates rather than duplicating
 *   opportunity_scores   append-only. A new score is a new row, never an
 *                        update: §51's explanation is part of the score, and
 *                        overwriting it destroys the record of what the
 *                        product thought last week
 *   evidence             the claims the verdict rests on, including unknowns
 *
 * ── Why the score history is not compacted ───────────────────────────────
 *
 * Because the learning loop in `0004` compares outcomes against what was
 * predicted, and a table holding only the current opinion cannot answer "what
 * did we say before they replied?". `opportunity_scores_current_idx` orders by
 * `computed_at desc`, so reading the latest is one index scan; the cost of
 * keeping the rest is storage, and the value is the only labelled data this
 * product gets for free.
 *
 * ── The customer's own rules, applied after the model's ──────────────────
 *
 * `scoring_rules` existed from `0003` with nothing anywhere that read it. That
 * is a worse state than not having the table, because a column that stores
 * policy and a screen that lists it both assert a capability the product does
 * not have — which is the §7 failure aimed at ourselves. `0010` gave rules an
 * effect and `@huntloop/db/rules` gave them an evaluator; this is where they
 * run.
 *
 * They run *after* the qualifier and are recorded separately from it:
 * `model_score` keeps what the model said, `score` is what the org's policy
 * made of it, and `rule_trace` names every rule that fired. Folding the two
 * together would be cheaper and would destroy the only thing the learning loop
 * can actually ask — whether the *model* was right — because a customer's rule
 * being wrong is not evidence about the model.
 */
import { must, mustSave, optional, ReadFailed, trySave } from "@huntloop/db/read";
import { differenceLine, productLines } from "@huntloop/db/business";
import { briefColumns, isMissingColumn, qualifyOpportunity, type ObservedEvidence } from "@huntloop/ai";
import {
  applyRules,
  validateExpression,
  type RuleFacts,
  type RulePriority,
  type ScoringRule,
} from "@huntloop/db/rules";
import { embedded } from "../scope.ts";
import { HOLDOUT_STATUSES, recordRuleExposures } from "../experiments.ts";
import { AiUnavailable, memoryForJob, runForOrg } from "../ai.ts";
import type { JobContext, JobOutcome } from "../registry.ts";
import { enqueue } from "../queue.ts";
import { queuePersonReason } from "./refresh-person-reason.ts";
import { researchPagesFor, researchReadsSite } from "./research-company.ts";

/**
 * AI-106: the shortest gap between two model qualifications of one company
 * driven by new evidence. A scan that finds three articles on Monday and two
 * on Tuesday is one re-read of the site, not five; the evidence waits in the
 * table and the deferred run reads all of it.
 */
export const RESCORE_DEBOUNCE_MS = 24 * 60 * 60 * 1000;

export interface ScorePayload {
  companyId: string;
  /** Optional. Defaults to the org's active ICP. */
  icpId?: string;
  /**
   * Why this score is being computed, from `0016`'s enum.
   *
   * Set by whoever enqueued the job — `recompute_scores` says `rule_change` or
   * `icp_change`, a person pressing Rescore says `manual`. Omitted means the
   * ordinary path: something new was learned about the company.
   */
  reason?: string;
}

/** `0016`'s `computed_reason` enum. A payload cannot invent a sixth value. */
const COMPUTED_REASONS = new Set([
  "initial",
  "new_evidence",
  "rule_change",
  "icp_change",
  "manual",
  "scheduled",
]);

/**
 * The reason to record, defaulting to the honest one.
 *
 * An unrecognised value becomes `new_evidence` rather than failing the score:
 * the CHECK constraint would reject the row and lose a verdict that is
 * otherwise complete, and getting the *label* wrong is a reporting problem
 * while losing the score is a product one.
 */
function computedReason(payload: Record<string, unknown>): string {
  const reason = String(payload.reason ?? "");
  return COMPUTED_REASONS.has(reason) ? reason : "new_evidence";
}

/**
 * How much prior evidence the qualifier is shown.
 *
 * Newest first, capped, because the prompt is the expensive part and the
 * fiftieth-most-recent claim about a company is not what decides a verdict.
 * §81's rule does the rest: old evidence stops counting as current, so
 * ordering by event date puts the claims that still mean something at the top.
 */
const MAX_OBSERVATIONS = 25;

/** The priorities that move an opportunity to `qualified` (ML-51). */
const QUALIFYING = ["hot", "warm"];

export async function scoreOpportunity(ctx: JobContext): Promise<JobOutcome> {
  const { scope, payload } = ctx;
  const companyId = String(payload.companyId ?? "");
  if (!companyId) {
    return { ok: false, permanent: true, error: "score_opportunity: no companyId in payload." };
  }

  /* The extra columns are the facts `scoring_rules` may ask about. Selected
     unconditionally rather than only when rules exist: a second query keyed on
     "does this org have rules" would make the common path two round trips to
     save a few columns on the rare one. */
  const { data: company, error: companyError } = await scope.select(
    "companies",
    "id, name, canonical_domain, website, industry, country, region, " +
      "business_model, description, employee_count, tech_stack, discovered_via",
  )
    .eq("id", companyId)
    .is("deleted_at", null)
    .maybeSingle();

  if (companyError) return { ok: false, error: `score_opportunity: ${companyError.message}` };
  if (!company) return { ok: true, result: { skipped: "the company no longer exists" } };

  /* The ICP is what makes this a qualification rather than a description.
     Without one there is nothing to be a fit *for*, and scoring anyway would
     produce a number with no referent — which would then rank a list. */
  const icp = await loadIcp(ctx, payload.icpId ? String(payload.icpId) : null);
  if (!icp) {
    return {
      ok: true,
      result: {
        skipped:
          "this organisation has no active customer profile, so there is nothing to qualify against. " +
          "Define one under Settings → Who buys it.",
      },
    };
  }

  const reason = computedReason(payload);

  /* AI-106: a rule change changes the policy, not what is known about the
     company. The model's verdict is stored beside every score, so the rules
     are re-applied to it with no model call. Only when no stored verdict can
     be read does this fall through to a full qualification. */
  if (reason === "rule_change") {
    const reapplied = await reapplyRules(ctx, company, icp);
    if (reapplied) return reapplied;
  }

  /* AI-106: new evidence is debounced. A company qualified by the model in
     the last day is re-queued for when the day is up, under the same key the
     scanners use, so everything that arrives meanwhile joins that one run. */
  if (reason === "new_evidence") {
    const last = await lastModelScoreAt(ctx, companyId, icp.id);
    if (last !== null && ctx.now.getTime() - last < RESCORE_DEBOUNCE_MS) {
      const runAt = new Date(last + RESCORE_DEBOUNCE_MS);
      await enqueue({
        orgId: scope.orgId,
        name: "score_opportunity",
        payload: { companyId, icpId: icp.id },
        runAt,
        idempotencyKey: `score:${companyId}:deferred`,
      });
      return { ok: true, result: { deferred_until: runAt.toISOString(), companyId } };
    }
  }

  const listed = onFile(company);
  const observed = [...(listed ? [listed] : []), ...(await loadObservations(ctx, companyId))];
  /* Everything the verdict is judged against is read before the model is paid
     for. A read that fails after it would throw the answer away and buy it
     again on the retry. */
  const rules = await loadRules(ctx, icp.id);
  const eventTypes = await loadEventTypes(ctx, companyId);
  const competitorRelations = await loadCompetitorRelations(ctx, companyId);
  /* AI-5 (plan P1-4): the site as read by Huntloop's own reader (cached for
     seven days and shared with research), so the model reads supplied pages
     instead of paying for `web_fetch`. Same switch as research; when the
     site cannot be read, the run fetches for itself as before. */
  const sitePages = researchReadsSite() ? await researchPagesFor(scope.orgId, companyId, String(company.canonical_domain ?? "")) : null;

  let qualification;
  let promptVersion: string | null = null;
  try {
    const run = await runForOrg(
      scope,
      qualifyOpportunity,
      { url: String(company.website || `https://${company.canonical_domain}`), icp: icp.summary, observed, ...(sitePages?.length ? { pages: sitePages } : {}) },
      /* The opportunity row is written from this result, so the account is
         the narrowest subject there is yet. */
      /* The profile names the project and product it belongs to, so what was
         learned about that project (its brief, 0090) reaches the score. */
      await memoryForJob(scope, {
        task: "qualify_opportunity",
        accountId: company.id ? String(company.id) : null,
        projectId: icp.projectId,
        productId: icp.productId,
      }),
    );
    qualification = run.output;
    /* `SCO-01`. A prompt edit moves scores far more often than a model swap
       does, and `model_version` alone cannot tell the two apart — so drift
       reads as a mystery rather than as "we changed the prompt on Tuesday". */
    promptVersion = run.promptVersion;
  } catch (e) {
    if (e instanceof AiUnavailable) {
      // Not a failure of this job — a fact about the deployment. Reported as a
      // skip so the queue does not fill with retries that cannot succeed.
      return { ok: true, result: { skipped: e.message } };
    }
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }

  /* The org's own policy, applied to the model's verdict. `applyRules` is a
     pure function over facts already in hand — no I/O, no second model call —
     so a saturated rule set costs nothing measurable here. */
  const ruled = applyRules(
    rules,
    ruleFacts(company, observed, eventTypes, qualification, competitorRelations),
    { score: qualification.score, priority: qualification.priority as RulePriority },
    /* Experiments (0081) assign arms by company, so a rescore keeps it in the
       same arm and the opportunity row need not exist yet. */
    companyId,
  );

  /* A veto is a customer policy statement, and the reason has to say so. The
     qualifier's own reason is kept after it: "excluded by <rule>" alone would
     leave a reader unable to tell whether the model agreed, which is exactly
     the question somebody looking at an ignored opportunity is asking. */
  const priorityReason = ruled.vetoedBy
    ? `Excluded by your rule “${ruled.vetoedBy}”. Huntloop's own read: ` +
      qualification.priorityReason
    : qualification.priorityReason;

  /*
   * ── The plan's opportunity allowance ───────────────────────────────────
   *
   * `opportunities` is the one quota in `plans.limits` that was neither
   * checked nor counted anywhere — defined, priced on the landing page,
   * rendered on the usage screen with a progress bar, and backed by nothing.
   *
   * ── Why existence is resolved first ────────────────────────────────────
   *
   * The write below is an upsert, so most of the time it re-scores an
   * opportunity that already exists. Refusing on quota without knowing which
   * case this is would stop a customer at their ceiling from ever updating a
   * verdict again — their pipeline would freeze at whatever it said the day
   * they hit the limit, which is worse than the missing limit was.
   *
   * So the quota gates *creation* only. One extra read per scoring run,
   * which is trivial beside the model call that produced `qualification`.
   */
  const { data: existing, error: existingError } = await scope
    .select("opportunities", "id, priority, priority_set_by")
    .eq("company_id", companyId)
    .eq("icp_id", icp.id)
    .maybeSingle();
  /* Read as "new", a failed lookup would overwrite a priority a person set. */
  if (existingError) return { ok: false, error: `score_opportunity: ${existingError.message}` };

  if (!existing) {
    const { data: quotaData, error: quotaError } = await scope.rpc("check_quota_internal", {
      p_org: scope.orgId,
      p_metric: "opportunities",
    });
    const quota = (Array.isArray(quotaData) ? quotaData[0] : quotaData) as
      | { allowed?: boolean; used?: number; quota?: number | null }
      | undefined;

    /* Fails open on a read error, like every other quota in this codebase —
       see `withinBudget` in ai.ts. Skipped rather than failed when over:
       the work was done correctly and the answer is "not this month", which
       is not something a retry fixes. Same shape as `enrich_person`. */
    if (!quotaError && quota && quota.allowed === false) {
      return {
        ok: true,
        result: {
          skipped:
            `this organisation has used ${quota.used} of its ${quota.quota} ` +
            `opportunities this month`,
          companyId,
        },
      };
    }
  }

  /* §60's unique key is (org_id, company_id, icp_id) with NULLS NOT DISTINCT:
     a company rescanned next week updates its verdict instead of duplicating
     the row.

     A known row is updated, never upserted. An upsert that omitted
     `priority_reason` to keep a person's priority was refused outright:
     Postgres checks NOT NULL on the proposed row before it looks for the
     conflict, so every rescore after an override failed (pass 22, V-04). */
  const verdict = {
    ...briefColumns(qualification.brief),
    why_this_company: qualification.summary,
    outreach_angle: qualification.recommendation,
    confidence: qualification.scoreConfidence,
    last_scored_at: new Date().toISOString(),
  };
  const ranked = { priority: ruled.priority, priority_reason: priorityReason };

  const { data: opportunity, error: upsertError } = existing
    ? await scope
        .update("opportunities", {
          ...verdict,
          /* FLOW-004: a priority a person set stays set. The score history is
             still appended below, so the disagreement remains visible and the
             learning loop can read it. FLOW-013: `discovered_via` is set once. */
          ...(existing.priority_set_by === "user" ? {} : ranked),
        })
        .eq("id", existing.id)
        .select("id, status")
        .maybeSingle()
    : await scope
        .upsert(
          "opportunities",
          {
            ...verdict,
            ...ranked,
            company_id: companyId,
            icp_id: icp.id,
            discovered_via: String(company.discovered_via ?? "scan"),
          },
          { onConflict: "org_id,company_id,icp_id" },
        )
        .select("id, status")
        .maybeSingle();

  if (upsertError) {
    return { ok: false, error: `score_opportunity: ${upsertError.message}` };
  }
  if (!opportunity) {
    return { ok: false, error: "score_opportunity: the opportunity write returned no row." };
  }

  const opportunityId = String(opportunity.id);

  /* Counted only when the upsert actually created one. Incrementing on every
     re-score would have the metric measuring scoring runs rather than
     opportunities, and a customer would watch their "opportunities" bar fill
     up without a single new company appearing. */
  if (!existing) {
    await trySave(
      scope.rpc("increment_usage_internal", {
        p_org: scope.orgId,
        p_metric: "opportunities",
        p_amount: 1,
      }),
      "what was used this month",
    );
  }

  /* A dimension the model could not establish is NULL, never 0. `0003` makes
     every dimension column nullable for this reason, and §78 states it: a zero
     asserts "we measured this and it is bad", which is a finding nobody made. */
  const dimension = (label: string): number | null => {
    const found = qualification.dimensions.find((d) => d.label === label);
    return found && found.value !== "unknown" ? found.value : null;
  };

  /* `SCO-01`'s provenance, and the reason drift is a query rather than a
     guess. `0016` added these four columns and nothing wrote them, which left
     every score claiming a model id and nothing else — so "did scores move
     because the market moved, or because we edited a rule" had no answer.

     `active_rules_version` is a hash of the live rule set rather than a
     pointer to it: the question asked later is "were the rules the same as
     now", which one comparison answers and a foreign key does not. */
  const { data: rulesVersion } = await optional<any>(
    scope.rpc("active_rules_version", {
      p_org: scope.orgId,
    }),
    "which scoring rules were in force",
  );

  const { error: scoreError } = await scope.insert("opportunity_scores", {
    opportunity_id: opportunityId,
    /* AI-106 (0096): the model's own priority, so a rule change can be
       re-applied to it later without asking the model again. */
    model_priority: qualification.priority,
    model_version: `qualify_opportunity@${new Date().toISOString().slice(0, 10)}`,
    prompt_version: promptVersion,
    icp_version_id: icp.versionId,
    rules_version: rulesVersion ? String(rulesVersion) : null,
    /* Why this score exists, which is what makes a score history readable. A
       recomputation after a rule change and a rescore driven by fresh evidence
       look identical in the data otherwise, and they mean opposite things. */
    computed_reason: computedReason(payload),
    score: ruled.score,
    /* Kept separately and deliberately. Everything sorts and renders by
       `score`; the learning loop reads `model_score`, because a rule the
       customer wrote being wrong says nothing about the qualifier. */
    model_score: ruled.modelScore,
    rule_trace: ruled.trace,
    icp_fit: dimension("ICP fit"),
    problem_severity: dimension("Problem severity"),
    evidence_strength: dimension("Evidence strength"),
    trigger_strength: dimension("Trigger strength"),
    trigger_freshness: dimension("Trigger freshness"),
    buying_likelihood: dimension("Buying likelihood"),
    product_relevance: dimension("Product relevance"),
    decision_maker_accessibility: dimension("Decision-maker accessibility"),
    confidence: qualification.scoreConfidence,
    explanation: qualification.explanation,
  });

  if (scoreError) return { ok: false, error: `score_opportunity: ${scoreError.message}` };

  await recordRuleExposures(scope, rules, ruled.trace, opportunityId);

  /* Evidence, including the unknowns. §78: a verdict that lists only what
     supports it is an argument rather than an assessment, and the unknowns are
     what tell a salesperson which question to ask first. */
  const rows = qualification.evidence
    .filter((e) => e.claim.trim())
    .map((e) => ({
      subject_type: "opportunity",
      subject_id: opportunityId,
      claim: e.claim,
      kind: e.kind,
      confidence: e.confidence,
      source_url: e.sourceUrl,
      excerpt: e.excerpt,
    }));

  if (rows.length) {
    /* FLOW-010. The previous verdict's claims are history, and stay as rows —
       but they must not render beside this one. Every rescore used to append
       a full set, so the list and its "N facts" grew with stale and
       contradictory restatements. The analyze screen's save already retires
       them the same way. */
    const { error: retireError } = await trySave(
      scope
        .update("evidence", { deleted_at: new Date().toISOString() })
        .eq("subject_type", "opportunity")
        .eq("subject_id", opportunityId)
        .is("deleted_at", null),
      "retiring the earlier evidence",
    );
    /* With the old claims still showing, the new ones would sit beside them. */
    const { error: evidenceError } = retireError ? { error: retireError } : await scope.insert("evidence", rows);
    if (evidenceError) {
      /* The verdict is already stored and is the valuable part. Losing the
         evidence is a real defect and is reported as one, but reporting the
         whole job as failed would retry the model call — paying twice for a
         qualification that already landed. */
      return {
        ok: true,
        result: {
          opportunity_id: opportunityId,
          priority: qualification.priority,
          score: qualification.score,
          evidence_error: evidenceError.message,
        },
      };
    }

    /* The claims were just replaced, so a reason quoting one may be stale.
       Never fails the job: a retry would pay for the model again. */
    await queuePersonReason(scope.orgId, companyId).catch(() => undefined);
  }

  /* Status follows the verdict, but only forward. An opportunity that has
     already been contacted or has replied must not be dragged back to
     `qualified` by a rescan — the pipeline would then lie about where the work
     is, which is the same defect the assignment action guards against. */
  /* ML-51: and only for a verdict that qualifies. Every scored company used
     to move here, so a company the workspace's own rule vetoed sat in the
     pipeline's Qualified column. Qualified means hot or warm, as the learning
     views count it (0018); a person's priority, when set, is the verdict. */
  const verdictPriority = existing?.priority_set_by === "user" ? String(existing.priority) : ruled.priority;
  if (["discovered", "researching"].includes(String(opportunity.status)) && QUALIFYING.includes(verdictPriority)) {
    await trySave(
      scope.update("opportunities", { status: "qualified" })
        .eq("id", opportunityId),
      "that a company is qualified",
    );
  }

  return {
    ok: true,
    result: {
      opportunity_id: opportunityId,
      priority: ruled.priority,
      priority_kept: existing?.priority_set_by === "user",
      score: ruled.score,
      model_score: ruled.modelScore,
      rules_fired: ruled.trace.length,
      vetoed_by: ruled.vetoedBy,
      evidence: rows.length,
      observations_used: observed.length,
    },
  };
}

/* ── Inputs ──────────────────────────────────────────────────────────────── */

async function loadIcp(
  ctx: JobContext,
  icpId: string | null,
): Promise<{
  id: string;
  /** The snapshot this profile currently stands at, for `SCO-01` provenance. */
  versionId: string | null;
  projectId: string | null;
  productId: string | null;
  summary: Parameters<typeof qualifyOpportunity.renderInput>[0]["icp"];
} | null> {
  const { scope } = ctx;

  let query = scope
    .select(
      "icps",
      "id, name, current_version_id, project_id, product_id, criteria, negative_criteria, " +
        "products(description, value_props, audience, positioning, proof_points, research)",
    )
    .is("deleted_at", null);

  query = icpId ? query.eq("id", icpId) : query.eq("is_active", true);

  const { data } = await query.order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!data) return null;

  const criteria = (data.criteria ?? {}) as Record<string, unknown>;
  const negative = (data.negative_criteria ?? {}) as Record<string, unknown>;
  const product = embedded(data.products);

  return {
    id: String(data.id),
    versionId: data.current_version_id ? String(data.current_version_id) : null,
    projectId: data.project_id ? String(data.project_id) : null,
    productId: data.product_id ? String(data.product_id) : null,
    summary: {
      sells: String(product?.description ?? "").trim() || String(data.name ?? ""),
      segments: strings(criteria.segments),
      sizes: strings(criteria.sizes),
      regions: strings(criteria.regions),
      triggers: strings(criteria.triggers),
      exclusions: strings(negative.exclusions ?? negative.segments),
      ...(product
        ? {
            offer: {
              audience: text(product.audience),
              valueProps: strings(product.value_props),
              positioning: text(product.positioning) ?? differenceLine(product.research),
              proofPoints: strings(product.proof_points),
              products: productLines(product.research),
            },
          }
        : {}),
    },
  };
}

/**
 * What the company row says, for the qualifier. It was given the website's
 * address and nothing else on file, so a company whose site could not be read
 * was judged blind while its industry, place and size sat in the row.
 *
 * An inference, never a fact: it comes from a listing, an import or a person,
 * with no page to cite.
 */
export function onFile(company: Record<string, unknown>): ObservedEvidence | null {
  const size = typeof company.employee_count === "number" ? `about ${company.employee_count} people` : null;
  const place = [text(company.region), text(company.country)].filter(Boolean).join(", ") || null;
  const parts = [text(company.industry), text(company.business_model), place, size].filter(Boolean);
  const about = text(company.description)?.slice(0, 400);
  if (!parts.length && !about) return null;
  return {
    claim: `On file for ${text(company.name) ?? "this company"}, not verified: ${[parts.join("; "), about].filter(Boolean).join(". ")}`,
    kind: "inference",
    confidence: "low",
    sourceUrl: null,
    excerpt: null,
    eventDate: null,
  };
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * What Huntloop has already observed about this company.
 *
 * Ordered by `event_date`, newest first, with rows that have no event date
 * last — an undated claim is not necessarily old, but it cannot be shown to be
 * recent either, and §81 only lets recency count when it is established.
 *
 * Superseded and deleted rows are excluded, which is the whole point of
 * `evidence.superseded_by` existing: a corrected claim must not be re-argued
 * from alongside its correction.
 */
async function loadObservations(ctx: JobContext, companyId: string): Promise<ObservedEvidence[]> {
  const { data } = await must<any>(
    ctx.scope.select("evidence", "field, claim, kind, confidence, source_url, excerpt, event_date")
      .eq("subject_type", "company")
      .eq("subject_id", companyId)
      .is("deleted_at", null)
      .is("superseded_by", null)
      .order("event_date", { ascending: false, nullsFirst: false })
      .limit(MAX_OBSERVATIONS * 3),
    "the evidence on this company",
  );

  return balanceObservations((data ?? []) as Record<string, unknown>[]).map((row) => ({
    claim: String(row.claim),
    kind: row.kind as ObservedEvidence["kind"],
    confidence: (row.confidence ?? null) as ObservedEvidence["confidence"],
    sourceUrl: (row.source_url as string | null) ?? null,
    excerpt: (row.excerpt as string | null) ?? null,
    eventDate: (row.event_date as string | null) ?? null,
  }));
}

/** No one kind of evidence may take more than this share of the scorer's view. */
const MAX_PER_FAMILY = 8;

/**
 * FLOW-103. Newest-first with a hard cut let a company's research claims fill
 * every slot, so hiring postings and the site's own (undated) facts rarely
 * reached the scorer. Each family — hiring, site, everything else — gets up to
 * `MAX_PER_FAMILY` first, in the original order; what is left fills the rest.
 * Exported for the test suite.
 */
export function balanceObservations<T extends { field?: unknown }>(rows: T[], limit = MAX_OBSERVATIONS): T[] {
  const family = (row: T) => {
    const field = String(row.field ?? "");
    if (field.startsWith("hiring_signal")) return "hiring";
    if (field.startsWith("site:")) return "site";
    return "other";
  };
  const taken = new Map<string, number>();
  const chosen = new Set<number>();

  rows.forEach((row, i) => {
    if (chosen.size >= limit) return;
    const f = family(row);
    const n = taken.get(f) ?? 0;
    if (n < MAX_PER_FAMILY) {
      taken.set(f, n + 1);
      chosen.add(i);
    }
  });
  rows.forEach((_row, i) => {
    if (chosen.size < limit) chosen.add(i);
  });

  return rows.filter((_row, i) => chosen.has(i));
}

/**
 * The org's active rules, for this ICP and org-wide.
 *
 * `icp_id` null means "applies to every profile". Both are loaded and applied
 * together: an exclusion like "never under ten people" is a fact about the
 * business, not about one ICP, and forcing a customer to restate it per
 * profile is how it ends up stated in three places and updated in one.
 *
 * A row whose expression no longer parses is dropped here with the reason
 * logged, rather than failing the scan. The scan is the expensive part and has
 * already happened; one malformed rule row must not become an outage. Dropping
 * it is visible in the trace by its absence, and it cannot fire silently —
 * which is the failure that would matter.
 */
async function loadRules(ctx: JobContext, icpId: string): Promise<ScoringRule[]> {
  /* Throws when unread. Scored without them, a company the customer's own rule
     excludes came back as a recommendation. */
  const { data } = await must<any>(
    ctx.scope
      .select(
        "scoring_rules",
        "id, name, expression, effect, weight, floor_priority, intent, rationale, basis, origin, is_active, icp_id",
      )
      .eq("is_active", true)
      .is("deleted_at", null)
      .or(`icp_id.is.null,icp_id.eq.${icpId}`),
    "your scoring rules",
  );

  /* The open experiment on each rule (0081). Read separately so a database
     without the table scores exactly as before, with no holdout. */
  const experiments = new Map<string, { id: string; holdoutPct: number }>();
  const ids = (data ?? []).map((row: { id: unknown }) => String(row.id));
  if (ids.length) {
    const { data: open } = await must<any>(
      ctx.scope
        .select("learning_experiments", "id, subject_id, holdout_pct")
        .eq("subject_type", "scoring_rule")
        .in("status", HOLDOUT_STATUSES)
        .in("subject_id", ids),
      "which rules are under test",
    );
    for (const row of (open ?? []) as { id: string; subject_id: string; holdout_pct: number }[]) {
      experiments.set(String(row.subject_id), { id: String(row.id), holdoutPct: Number(row.holdout_pct) });
    }
  }

  const rules: ScoringRule[] = [];
  for (const row of data ?? []) {
    try {
      rules.push({
        id: String(row.id),
        name: String(row.name ?? ""),
        expression: validateExpression(row.expression),
        effect: row.effect,
        weight: row.weight === null || row.weight === undefined ? null : Number(row.weight),
        floorPriority: (row.floor_priority ?? null) as RulePriority | null,
        intent: row.intent ?? null,
        rationale: row.rationale ?? null,
        basis: row.basis ?? null,
        origin: row.origin ?? "user",
        isActive: true,
        experiment: experiments.get(String(row.id)) ?? null,
      });
    } catch (e) {
      console.error(
        `score_opportunity: rule ${row.id} was skipped: ` +
          `${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }
  return rules;
}

/**
 * The normalized event types seen for this company.
 *
 * `source_events` is where §33's normalized events land, and "has this company
 * had a funding event" is one of the few things a deterministic rule can ask
 * that a model cannot answer more cheaply. Capped, because a rule asking
 * whether a type is present does not get a better answer from four hundred
 * rows than from the most recent hundred.
 */
async function loadEventTypes(ctx: JobContext, companyId: string): Promise<string[]> {
  const { data } = await must<any>(
    ctx.scope.select("source_events", "event_type")
      .eq("company_id", companyId)
      .order("event_date", { ascending: false, nullsFirst: false })
      .limit(100),
    "what happened at this company",
  );

  const rows = (data ?? []) as Record<string, unknown>[];
  return [...new Set(rows.map((row) => String(row.event_type)))];
}

export interface CompetitorRelations {
  uses: string[];
  evaluating: string[];
  former: string[];
}

/**
 * Which active competitors this company uses, is evaluating or has left, by
 * name — from evidence-backed signals only. A signal with no evidence is a
 * guess, and a rule that moves a score on a guess is the failure `0015` was
 * written to prevent.
 */
async function loadCompetitorRelations(
  ctx: JobContext,
  companyId: string,
): Promise<CompetitorRelations> {
  const { data } = await must<any>(
    ctx.scope
      .select("company_competitor_signals", "relationship, evidence_id, competitors!inner(name, status, deleted_at)")
      .eq("company_id", companyId)
      .in("relationship", ["uses", "evaluating", "former"])
      .not("evidence_id", "is", null)
      .limit(100),
    "which competitors this company uses",
  );

  const out: CompetitorRelations = { uses: [], evaluating: [], former: [] };
  for (const row of (data ?? []) as Record<string, unknown>[]) {
    const raw = row.competitors as Record<string, unknown> | Record<string, unknown>[] | null;
    const competitor = Array.isArray(raw) ? raw[0] : raw;
    if (!competitor || competitor.deleted_at || competitor.status !== "active") continue;
    const list = out[row.relationship as keyof CompetitorRelations];
    const name = String(competitor.name ?? "").trim();
    if (list && name && !list.includes(name)) list.push(name);
  }
  return out;
}

/**
 * Everything a rule may ask about, in one flat object.
 *
 * Built here rather than passed around as the raw rows, so that the closed
 * field list in `@huntloop/db/rules` has exactly one place that satisfies it.
 * A field named there and not supplied here is a rule that never fires — which
 * looks configured and does nothing, the failure the closed list exists to
 * prevent.
 *
 * Exported for exactly one reason: `verify-jobs.ts` asserts that every member
 * of `RULE_FIELDS` is a key this produces. That check cannot be written against
 * the handler, because reaching it needs a model call — and it is the check
 * that matters most, since the failure it catches is invisible. A rule on a
 * field nobody supplies does not error; it quietly matches nothing forever,
 * and the customer who wrote it believes it is running.
 */
export function ruleFacts(
  company: Record<string, unknown>,
  observed: ObservedEvidence[],
  eventTypes: string[],
  qualification: { score: number; priority: string },
  competitors: CompetitorRelations = { uses: [], evaluating: [], former: [] },
): RuleFacts {
  return {
    "company.name": str(company.name),
    "company.domain": str(company.canonical_domain),
    "company.industry": str(company.industry),
    "company.country": str(company.country),
    "company.region": str(company.region),
    "company.business_model": str(company.business_model),
    "company.description": str(company.description),
    "company.employee_count":
      company.employee_count === null || company.employee_count === undefined
        ? null
        : Number(company.employee_count),
    "company.tech_stack": strings(company.tech_stack),
    "evidence.claims": observed.map((e) => e.claim),
    "evidence.kinds": [...new Set(observed.map((e) => String(e.kind)))],
    "signals.event_types": eventTypes,
    "score.model_score": qualification.score,
    "score.priority": qualification.priority,
    "competitors.uses": competitors.uses,
    "competitors.evaluating": competitors.evaluating,
    "competitors.former": competitors.former,
  };
}

function str(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  return s || null;
}

function strings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((v) => String(v).trim()).filter(Boolean);
}

/* ── AI-106: rules re-applied to a stored verdict ───────────────────────── */

/** When the model last qualified this company for this ICP, in ms, or null. */
async function lastModelScoreAt(ctx: JobContext, companyId: string, icpId: string): Promise<number | null> {
  const { data: opp } = await must<any>(
    ctx.scope
      .select("opportunities", "id")
      .eq("company_id", companyId)
      .eq("icp_id", icpId)
      .maybeSingle(),
    "this company’s opportunity",
  );
  if (!opp) return null;
  /* A rule change writes a score without a model call; it does not count. */
  const { data } = await must<any>(
    ctx.scope
      .select("opportunity_scores", "computed_at, computed_reason")
      .eq("opportunity_id", String(opp.id))
      .neq("computed_reason", "rule_change")
      .order("computed_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    "this company’s last score",
  );
  const at = data?.computed_at ? Date.parse(String(data.computed_at)) : NaN;
  return Number.isFinite(at) ? at : null;
}

const VETO_PREFIX = /^Excluded by your rule “[^”]*”\. Huntloop's own read: /;

/**
 * The model's priority behind a stored score: the column (0096) when it was
 * written, else recovered only when nothing could have changed it: no floor
 * or veto in the trace, and no priority a person set. Null means it is not
 * known, and the caller asks the model.
 */
export function storedModelPriority(
  score: { model_priority?: unknown; rule_trace?: unknown },
  opportunity: { priority: unknown; priority_set_by: unknown },
): RulePriority | null {
  const PRIORITIES = ["hot", "warm", "watch", "ignore"];
  if (typeof score.model_priority === "string" && PRIORITIES.includes(score.model_priority)) {
    return score.model_priority as RulePriority;
  }
  if (opportunity.priority_set_by === "user") return null;
  const trace = Array.isArray(score.rule_trace) ? (score.rule_trace as { effect?: string; heldOut?: boolean }[]) : [];
  if (trace.some((t) => !t.heldOut && (t.effect === "floor" || t.effect === "veto"))) return null;
  const priority = String(opportunity.priority ?? "");
  return PRIORITIES.includes(priority) ? (priority as RulePriority) : null;
}

const SCORE_COPY =
  "model_score, rule_trace, model_version, prompt_version, icp_version_id, icp_fit, problem_severity, " +
  "evidence_strength, trigger_strength, trigger_freshness, buying_likelihood, product_relevance, " +
  "decision_maker_accessibility, confidence, explanation";

async function reapplyRules(
  ctx: JobContext,
  company: Record<string, unknown>,
  icp: { id: string },
): Promise<JobOutcome | null> {
  const { scope } = ctx;
  const companyId = String(company.id);
  const { data: existing } = await must<any>(
    scope
      .select("opportunities", "id, status, priority, priority_set_by, priority_reason")
      .eq("company_id", companyId)
      .eq("icp_id", icp.id)
      .maybeSingle(),
    "this company’s opportunity",
  );
  if (!existing) return null;

  /* The latest score of any kind: a rule-change row carries the same model
     verdict forward, with the trace of the rules as they stood. */
  const latest = (columns: string) =>
    scope
      .select("opportunity_scores", columns)
      .eq("opportunity_id", String(existing.id))
      .order("computed_at", { ascending: false })
      .limit(1)
      .maybeSingle();
  let read = await latest(`${SCORE_COPY}, model_priority`);
  if (read.error && isMissingColumn(read.error)) read = await latest(SCORE_COPY);
  const stored = read.data as Record<string, unknown> | null;
  /* Falling through would pay the model for a verdict that is on file. */
  if (read.error) throw new ReadFailed("this company’s last score", read.error);
  if (!stored || stored.model_score === null || stored.model_score === undefined) return null;

  const modelPriority = storedModelPriority(stored, existing);
  if (!modelPriority) return null;
  const modelScore = Number(stored.model_score);

  const observed = await loadObservations(ctx, companyId);
  const rules = await loadRules(ctx, icp.id);
  const ruled = applyRules(
    rules,
    ruleFacts(
      company,
      observed,
      await loadEventTypes(ctx, companyId),
      { score: modelScore, priority: modelPriority },
      await loadCompetitorRelations(ctx, companyId),
    ),
    { score: modelScore, priority: modelPriority },
    companyId,
  );

  const modelReason = String(existing.priority_reason ?? "").replace(VETO_PREFIX, "");
  const priorityReason = ruled.vetoedBy
    ? `Excluded by your rule “${ruled.vetoedBy}”. Huntloop's own read: ${modelReason}`
    : modelReason;
  const userSet = existing.priority_set_by === "user";
  if (!userSet) {
    await mustSave(
      scope
        .update("opportunities", { priority: ruled.priority, priority_reason: priorityReason })
        .eq("id", String(existing.id)),
      "the new priority",
    );
  }

  const { data: rulesVersion } = await optional<any>(scope.rpc("active_rules_version", { p_org: scope.orgId }), "which scoring rules were in force");
  const { model_priority: _mp, rule_trace: _rt, model_score: _ms, ...copied } = stored;
  const { error } = await scope.insert("opportunity_scores", {
    ...copied,
    opportunity_id: String(existing.id),
    model_priority: modelPriority,
    rules_version: rulesVersion ? String(rulesVersion) : null,
    computed_reason: "rule_change",
    score: ruled.score,
    model_score: ruled.modelScore,
    rule_trace: ruled.trace,
  });
  if (error) return { ok: false, error: `score_opportunity: ${error.message}` };

  await recordRuleExposures(scope, rules, ruled.trace, String(existing.id));

  const verdictPriority = userSet ? String(existing.priority) : ruled.priority;
  if (["discovered", "researching"].includes(String(existing.status)) && QUALIFYING.includes(verdictPriority)) {
    await trySave(scope.update("opportunities", { status: "qualified" }).eq("id", String(existing.id)), "that a company is qualified");
  }

  return {
    ok: true,
    result: {
      opportunity_id: String(existing.id),
      reapplied: true,
      model_calls: 0,
      priority: ruled.priority,
      priority_kept: userSet,
      score: ruled.score,
      model_score: ruled.modelScore,
      rules_fired: ruled.trace.length,
      vetoed_by: ruled.vetoedBy,
    },
  };
}
