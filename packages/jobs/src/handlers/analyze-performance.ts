/**
 * `analyze_performance` — gather what happened, ask the model what it means,
 * and store the answer as findings a person decides on one at a time.
 *
 * ── Where the work actually is ───────────────────────────────────────────
 *
 * Not in the model call. It is in assembling an input that can support a real
 * conclusion: outcomes joined to the opportunity they happened to, the
 * qualifier's own score from before any customer rule touched it, the source
 * each company came from, and every place a person corrected or rated the
 * product. Half of that is a join the schema was designed for and never had a
 * reader.
 *
 * ── The run row is written before the call ───────────────────────────────
 *
 * Same invariant as `ai_runs`, for a different reason. `ai_runs` is written
 * first so a crashed call still appears on the bill; `learning_runs` is written
 * first so a crashed call still appears on the *screen*. A synthesis that
 * silently produced nothing and a synthesis that was never triggered look
 * identical to a user, and the first one is a bug they should be able to see.
 *
 * ── Why it can refuse ────────────────────────────────────────────────────
 *
 * Below `MIN_LEARNING_SIGNALS` it stops before spending anything, and says
 * how many records it has and how many it needs. That refusal is the single
 * best-designed thing in the reference system this capability comes from: it
 * failed with an actionable instruction rather than a generic error, and it
 * failed *before* the model call rather than after paying for a set of
 * confident findings drawn from four replies.
 */
import { must, mustSave, ReadFailed, trySave } from "@huntloop/db/read";
import {
  MIN_LEARNING_SIGNALS,
  analyzePerformance as analyzePerformanceTask,
  canonicalExpression,
  countSignals,
  type AnalyzeInput,
  type CompetitorRecord,
  type DecisionRecord,
  type DemandThemeRecord,
  type OutcomeRecord,
  type SourcePerformance,
} from "@huntloop/ai";
import { driftGuidance, ledgerGuidance, type DriftStatus, type LedgerEntry } from "@huntloop/db/experiments";
import { embedded } from "../scope.ts";
import { AiUnavailable, memoryForJob, runForOrg } from "../ai.ts";
import type { RunMemory } from "@huntloop/ai";
import { readMeetingReview } from "@huntloop/db/meeting-review";
import { inChunks } from "../in-chunks.ts";
import type { JobContext, JobOutcome } from "../registry.ts";

export interface AnalyzePayload {
  /** How far back to look. Defaults to 90 days. */
  windowDays?: number;
  /** Set by the scheduled sweep. Absent means a person pressed the button. */
  scheduled?: boolean;
  /**
   * An existing `learning_runs` row to adopt.
   *
   * Present when a person asked: the request path wrote the row in state
   * `requested` (it may not write to `job_executions` — see `schedule_learning`),
   * and this job takes it over rather than creating a second one. That is what
   * lets the button show "running" the moment it is pressed instead of showing
   * nothing until a worker gets to it.
   */
  runId?: string;
}

/**
 * The default window.
 *
 * Ninety days rather than thirty, because outreach outcomes are slow: a
 * meeting booked in week one becomes a win in week nine, and a thirty-day
 * window sees the meeting and never the result. Long enough to contain a
 * sales cycle, short enough that a conclusion is still about how the product
 * behaves now.
 */
const DEFAULT_WINDOW_DAYS = 90;

/** Caps on what one prompt carries. Newest first in every case. */
const MAX_OUTCOMES = 300;
const MAX_DECISIONS = 200;

export async function analyzePerformanceJob(ctx: JobContext): Promise<JobOutcome> {
  const { scope, payload } = ctx;

  const windowDays = clampWindow(payload.windowDays);
  const windowEnd = ctx.now;
  const windowStart = new Date(windowEnd.getTime() - windowDays * 24 * 60 * 60 * 1000);

  const requestedRunId = payload.runId ? String(payload.runId) : null;

  /* A source read that fails is a failed run, not "every source found
     nothing". A run somebody asked for says so; the retry overwrites it. */
  let sources: SourcePerformance[];
  try {
    sources = await loadSourcePerformance(ctx);
  } catch (e) {
    const error = `analyze_performance: ${e instanceof Error ? e.message : String(e)}`;
    if (requestedRunId) await trySave(scope.update("learning_runs", { status: "failed", error }).eq("id", requestedRunId), "why an analysis failed");
    return { ok: false, error };
  }

  let guidanceMemory: RunMemory | undefined;
  const reads = () =>
    Promise.all([
      loadOutcomes(ctx, windowStart, windowEnd),
      loadDecisions(ctx, windowStart, windowEnd),
      loadExistingRules(ctx),
      loadGuidance(ctx).then((g) => {
        guidanceMemory = g.memory;
        return g.lines;
      }),
      loadCompetitors(ctx, windowStart, windowEnd),
      loadDemand(ctx),
      loadLedger(ctx),
    ]);
  /* The same for the rest of what it reads. */
  let loaded: Awaited<ReturnType<typeof reads>>;
  try {
    loaded = await reads();
  } catch (e) {
    const error = `analyze_performance: ${e instanceof Error ? e.message : String(e)}`;
    if (requestedRunId) await trySave(scope.update("learning_runs", { status: "failed", error }).eq("id", requestedRunId), "why an analysis failed");
    return { ok: false, error };
  }
  const [outcomes, decisions, existingRules, existingGuidance, competitors, demand, ledger] = loaded;

  const signals = countSignals({ outcomes, decisions });
  const counts = {
    outcomes_considered: outcomes.length,
    decisions_considered: decisions.filter((d) => d.overridden).length,
    ratings_considered: decisions.filter((d) => d.rating !== null).length,
  };

  if (signals < MIN_LEARNING_SIGNALS) {
    const reason =
      `There are ${signals} recorded outcomes and human decisions in the last ` +
      `${windowDays} days, and at least ${MIN_LEARNING_SIGNALS} are needed before ` +
      `a pattern means anything. Record outcomes on opportunities as they close, ` +
      `and rate the qualifications you disagree with.`;

    /* No spend, either way. A person who asked gets their row closed with the
       reason on it; a scheduled sweep leaves no row at all, because a weekly
       job quietly noting "still nothing" is history nobody wants.

       `insufficient` rather than `failed`: the customer has done nothing
       wrong, and a red state for "you have not sold anything yet" is a support
       ticket rather than information. */
    if (requestedRunId) {
      await mustSave(
        scope.update("learning_runs", { status: "insufficient", error: reason, ...counts })
          .eq("id", requestedRunId),
        "the result of the analysis",
      );
    }

    return {
      ok: true,
      result: { skipped: reason, signals, needed: MIN_LEARNING_SIGNALS, run_id: requestedRunId },
    };
  }

  let runId: string;

  if (requestedRunId) {
    /* Adopting the row somebody's click created. The status move to `running`
       is what takes it out of `schedule_learning`'s requested query, so a
       second tick cannot enqueue the same analysis again. */
    const { data: adopted, error: adoptError } = await scope
      .update("learning_runs", { status: "running", ...counts })
      .eq("id", requestedRunId)
      .eq("status", "requested")
      .select("id")
      .maybeSingle();

    if (adoptError) return { ok: false, error: `analyze_performance: ${adoptError.message}` };
    if (!adopted) {
      /* Somebody else took it, or it was cancelled. Not an error: at-least-once
         delivery means this job can legitimately run twice, and the `.eq` on
         status is what makes the second one a no-op rather than a second Opus
         call against the same window. */
      return { ok: true, result: { skipped: "this analysis has already been started." } };
    }
    runId = requestedRunId;
  } else {
    const { data: run, error: runError } = await scope
      .insert("learning_runs", {
        status: "running",
        trigger: "scheduled",
        window_start: windowStart.toISOString(),
        window_end: windowEnd.toISOString(),
        ...counts,
      })
      .select("id")
      .maybeSingle();

    if (runError) {
      /* 23505 is `learning_runs_one_open_per_org`: a manual run is already
         outstanding for this org. The sweep stands down rather than competing
         with the person who asked. */
      if (runError.code === "23505") {
        return { ok: true, result: { skipped: "an analysis is already running for this org." } };
      }
      return { ok: false, error: `analyze_performance: ${runError.message}` };
    }
    if (!run) return { ok: false, error: "analyze_performance: the run row returned nothing." };
    runId = String(run.id);
  }

  const input: AnalyzeInput = {
    windowStart: windowStart.toISOString(),
    windowEnd: windowEnd.toISOString(),
    outcomes,
    decisions,
    sources,
    competitors,
    demand,
    existingRules,
    existingGuidance,
    ledger: ledger.lines,
    blocked: ledger.blocked,
  };

  let analysis;
  try {
    const result = await runForOrg(scope, analyzePerformanceTask, input, guidanceMemory);
    analysis = result.output;
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);

    /* The run row is updated either way, which is the whole reason it exists.
       An `AiUnavailable` is not this job's failure — it is a fact about the
       deployment — so the job reports ok and the run says why, rather than
       filling the queue with retries that cannot succeed. */
    await trySave(
      scope.update("learning_runs", { status: "failed", error: message })
        .eq("id", runId),
      "why an analysis failed",
    );

    if (e instanceof AiUnavailable) {
      return { ok: true, result: { run_id: runId, skipped: message } };
    }
    return { ok: false, error: `analyze_performance: ${message}` };
  }

  /* Findings first, then the run's status. The order matters on a crash
     between the two: a `ready` run with no findings reads as "we looked and
     found nothing", which would be a lie. A `running` run with findings
     already stored reads as unfinished, which is true, and the next run
     supersedes it. */
  if (analysis.findings.length) {
    const rows = analysis.findings.map((finding) => ({
      run_id: runId,
      kind: finding.kind,
      headline: finding.headline,
      detail: finding.detail,
      recommendation: finding.recommendation,
      confidence: finding.confidence,
      cited_opportunity_ids: finding.citedOpportunityIds,
      cited_company_ids: finding.citedCompanyIds,
      cited_source_ids: finding.citedSourceIds,
      cited_competitor_ids: finding.citedCompetitorIds,
      cited_theme_ids: finding.citedThemeIds,
      supporting_count: finding.supportingCount,
      contradicting_count: finding.contradictingCount,
      proposal: finding.proposal,
      status: "pending",
    }));

    const { error: findingsError } = await scope.insert("learning_findings", rows);
    if (findingsError) {
      await trySave(
        scope.update("learning_runs", {
            status: "failed",
            error: `findings could not be stored: ${findingsError.message}`,
            summary: analysis.summary,
          })
          .eq("id", runId),
        "why an analysis failed",
      );
      return { ok: false, error: `analyze_performance: ${findingsError.message}` };
    }
  }

  /* Asked twice, then said. The findings are stored and paid for, so the job is
     not run again; left at "running", nobody would ever see them. */
  const ready = () => trySave(scope.update("learning_runs", { status: "ready", summary: analysis.summary }).eq("id", runId), "that an analysis is ready");
  if ((await ready()).error && (await ready()).error) {
    return { ok: false, permanent: true, error: "analyze_performance: the findings are stored, but the run could not be marked ready" };
  }

  /* An `events` row, because this is exactly the kind of moment `0004` added
     that table for and nothing has ever written to it. Cheap, and it is what a
     future activity feed reads. */
  await trySave(
    scope.insert("events", {
      name: "learning_run_completed",
      /* No `user_id`. The person who asked is on the run row as `triggered_by`;
         putting them here too would attribute the *completion* to them, and a
         scheduled run has nobody to attribute it to at all — the same reason
         `write_audit_log_internal` leaves `actor_id` null rather than
         substituting the owner. */
      properties: {
        run_id: runId,
        findings: analysis.findings.length,
        outcomes: outcomes.length,
        window_days: windowDays,
      },
    }),
    "the record that an analysis finished",
  );

  return {
    ok: true,
    result: {
      run_id: runId,
      findings: analysis.findings.length,
      outcomes_considered: outcomes.length,
      signals,
    },
  };
}

/* ── Inputs ──────────────────────────────────────────────────────────────── */

function clampWindow(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_WINDOW_DAYS;
  // Floor of 7: a window shorter than a week cannot contain a sales cycle and
  // would produce findings about which day of the week it is.
  return Math.max(7, Math.min(365, Math.round(n)));
}

/**
 * Outcomes, joined to everything needed to say something about them.
 *
 * `model_score` comes from the most recent `opportunity_scores` row rather
 * than from `score`, and that distinction is the point of `0010` adding the
 * column: a customer's own rule adjusting a verdict downward tells you nothing
 * about whether the qualifier was right, and folding the two together would
 * make every finding about the model actually a finding about the rules.
 */
async function loadOutcomes(
  ctx: JobContext,
  start: Date,
  end: Date,
): Promise<OutcomeRecord[]> {
  const { data, error } = await ctx.scope.select(
    "outcomes",
    "id, kind, occurred_at, opportunity_id, " +
      "opportunities!inner(id, priority, first_seen_at, company_id, " +
      "companies!inner(id, name, industry, employee_count))",
  )
    .gte("occurred_at", start.toISOString())
    .lte("occurred_at", end.toISOString())
    .not("opportunity_id", "is", null)
    .order("occurred_at", { ascending: false })
    .limit(MAX_OUTCOMES);

  /* Unread is not "no outcomes": that would close the week as looked at. */
  if (error) throw new ReadFailed("the results to analyse", error);
  if (!data?.length) return [];

  const rows = data as Record<string, unknown>[];
  const opportunityIds = [
    ...new Set(
      rows
        .map((row) => String(embedded<Record<string, unknown>>(row.opportunities)?.id ?? ""))
        .filter(Boolean),
    ),
  ];

  const [scores, provenance, reviews] = await Promise.all([
    loadModelScores(ctx, opportunityIds),
    loadProvenance(ctx, opportunityIds),
    loadMeetingReviews(ctx, opportunityIds),
  ]);

  const out: OutcomeRecord[] = [];
  for (const row of rows) {
    const opportunity = embedded<Record<string, unknown>>(row.opportunities);
    if (!opportunity) continue;
    const company = embedded<Record<string, unknown>>(opportunity.companies);
    if (!company) continue;

    const opportunityId = String(opportunity.id);
    const source = provenance.get(opportunityId) ?? { id: null, name: null };
    const review = row.kind === "meeting" ? reviews.get(opportunityId) : undefined;
    const firstSeen = opportunity.first_seen_at ? new Date(String(opportunity.first_seen_at)) : null;

    out.push({
      opportunityId,
      companyId: String(company.id),
      companyName: String(company.name ?? ""),
      sourceId: source.id,
      sourceName: source.name,
      kind: String(row.kind) as OutcomeRecord["kind"],
      occurredAt: String(row.occurred_at),
      priority: opportunity.priority ? String(opportunity.priority) : null,
      modelScore: scores.get(opportunityId) ?? null,
      /* How stale the trigger was when Huntloop first surfaced this, which is
         the one derived number worth computing here: §81 makes freshness
         load-bearing, and "did acting faster help" is the question a customer
         most wants an answer to and cannot get from any single column. */
      triggerAgeDays: firstSeen ? daysBetween(firstSeen, new Date(String(row.occurred_at))) : null,
      industry: company.industry ? String(company.industry) : null,
      employeeCount:
        company.employee_count === null || company.employee_count === undefined
          ? null
          : Number(company.employee_count),
      ...(review ? { meetingWorth: review.worth, meetingNote: review.note } : {}),
    });
  }

  return out;
}

/** What a person said about each opportunity's latest meeting. */
async function loadMeetingReviews(
  ctx: JobContext,
  opportunityIds: string[],
): Promise<Map<string, { worth: "yes" | "partly" | "no" | "not_held" | null; note: string | null }>> {
  const out = new Map<string, { worth: "yes" | "partly" | "no" | "not_held" | null; note: string | null }>();
  if (!opportunityIds.length) return out;
  const { data } = await must<any>(
    inChunks<Record<string, unknown>>(opportunityIds, (c) =>
      ctx.scope
        .select("activities", "opportunity_id, payload, body, occurred_at")
        .in("opportunity_id", c)
        .eq("kind", "note")
        .not("payload->meeting_review", "is", null)
        .is("deleted_at", null)
        .order("occurred_at", { ascending: false }),
    ),
    "what the analysis reads",
  );
  for (const row of (data ?? []) as Record<string, unknown>[]) {
    const review = readMeetingReview(row.payload);
    const id = String(row.opportunity_id);
    // Ordered newest first, so the first row per opportunity wins.
    if (!review || out.has(id)) continue;
    out.set(id, { worth: review.held ? review.worth : "not_held", note: row.body ? String(row.body) : null });
  }
  return out;
}

/** The qualifier's own number, most recent per opportunity. */
async function loadModelScores(
  ctx: JobContext,
  opportunityIds: string[],
): Promise<Map<string, number>> {
  const scores = new Map<string, number>();
  if (!opportunityIds.length) return scores;

  const { data } = await must<any>(
    inChunks<Record<string, unknown>>(opportunityIds, (c) =>
      ctx.scope
        .select("opportunity_scores", "opportunity_id, score, model_score, computed_at")
        .in("opportunity_id", c)
        .order("computed_at", { ascending: false }),
    ),
    "what the analysis reads",
  );

  for (const row of (data ?? []) as Record<string, unknown>[]) {
    const id = String(row.opportunity_id);
    // Ordered newest first, so the first row per opportunity wins.
    if (scores.has(id)) continue;
    /* `model_score` is null on every row written before `0010`. Falling back to
       `score` is right for those: no rules existed then, so the two were equal
       by construction. */
    const value = row.model_score ?? row.score;
    if (value !== null && value !== undefined) scores.set(id, Number(value));
  }

  return scores;
}

/**
 * Which source each opportunity's company came from.
 *
 * There is no `opportunities.source_id` — provenance lives on `source_events`,
 * one row per (source, company) sighting, because a company can legitimately
 * be found by three sources. The first sighting is the one that mattered: it
 * is the source that put the company in front of anybody, and the later ones
 * are corroboration.
 */
async function loadProvenance(
  ctx: JobContext,
  opportunityIds: string[],
): Promise<Map<string, { id: string | null; name: string | null }>> {
  const byOpportunity = new Map<string, { id: string | null; name: string | null }>();
  if (!opportunityIds.length) return byOpportunity;

  const { data: opportunities } = await must<any>(
    inChunks<Record<string, unknown>>(opportunityIds, (c) =>
      ctx.scope.select("opportunities", "id, company_id").in("id", c),
    ),
    "what the analysis reads",
  );

  const companyToOpportunities = new Map<string, string[]>();
  for (const row of (opportunities ?? []) as Record<string, unknown>[]) {
    const companyId = String(row.company_id);
    const list = companyToOpportunities.get(companyId) ?? [];
    list.push(String(row.id));
    companyToOpportunities.set(companyId, list);
  }

  const companyIds = [...companyToOpportunities.keys()];
  if (!companyIds.length) return byOpportunity;

  const { data: events } = await must<any>(
    inChunks<Record<string, unknown>>(companyIds, (c) => ctx.scope.select(
      "source_events",
      /* `source_events` has no `source_id` and no foreign key to `sources`: it
         points at the document it was read from, and the document at its
         source (0002). Selecting `source_id, sources(...)` here failed with
         42703, the error was not read, and every opportunity's provenance
         came back empty — found by the select-column check (DATA-C1). */
      "company_id, event_date, created_at, source_documents(source_id, sources(id, name))",
    )
      .in("company_id", c)
      .order("created_at", { ascending: true })),
    "what the analysis reads",
  );

  const seen = new Set<string>();
  for (const row of (events ?? []) as Record<string, unknown>[]) {
    const companyId = String(row.company_id);
    if (seen.has(companyId)) continue;
    seen.add(companyId);

    const document = embedded<Record<string, unknown>>(row.source_documents);
    const source = embedded<Record<string, unknown>>(document?.sources);
    const value = {
      id: document?.source_id ? String(document.source_id) : null,
      name: source?.name ? String(source.name) : null,
    };
    for (const opportunityId of companyToOpportunities.get(companyId) ?? []) {
      byOpportunity.set(opportunityId, value);
    }
  }

  return byOpportunity;
}

/**
 * Where a person disagreed with the product, or said what they thought of it.
 *
 * Both are loaded because they answer different questions and the synthesis
 * needs both: an override says the model was wrong about one company, and a
 * corpus of ratings says which *kind* of company it tends to be wrong about.
 * Rows that are neither overridden nor rated are excluded — an AI decision
 * nobody has touched carries no human judgement, and including it would let
 * volume look like agreement.
 */
async function loadDecisions(
  ctx: JobContext,
  start: Date,
  end: Date,
): Promise<DecisionRecord[]> {
  const { data, error } = await ctx.scope.select(
    "ai_decisions",
    "decision_type, entity_type, entity_id, human_override, quality_rating, " +
      "quality_note, overridden_at, rated_at, created_at",
  )
    .gte("created_at", start.toISOString())
    .lte("created_at", end.toISOString())
    .or("human_override.not.is.null,quality_rating.not.is.null")
    .order("created_at", { ascending: false })
    .limit(MAX_DECISIONS);

  /* FLOW-005. The correction form writes `human_overrides` (0016); this
     read only `ai_decisions`, which nothing in production writes — so every
     correction the user was told "the weekly analysis reads" was dropped. */
  const { data: overrides } = await must<any>(
    ctx.scope.select(
      "human_overrides",
      "subject, entity_type, entity_id, system_value, human_value, reason, created_at",
    )
      .gte("created_at", start.toISOString())
      .lte("created_at", end.toISOString())
      .order("created_at", { ascending: false })
      .limit(MAX_DECISIONS),
    "what the analysis reads",
  );

  const corrections: DecisionRecord[] = ((overrides ?? []) as Record<string, unknown>[]).map((row) => ({
    decisionType: String(row.subject ?? "override"),
    opportunityId: row.entity_type === "opportunity" && row.entity_id ? String(row.entity_id) : null,
    companyId: row.entity_type === "company" && row.entity_id ? String(row.entity_id) : null,
    overridden: true,
    rating: null,
    note:
      `System said ${String(row.system_value ?? "?")}, person chose ${String(row.human_value)}` +
      (row.reason ? `: ${String(row.reason)}` : ""),
    occurredAt: String(row.created_at),
  }));

  if (error) throw new ReadFailed("the decisions to analyse", error);

  return [...corrections, ...((data ?? []) as Record<string, unknown>[]).map((row) => ({
    decisionType: String(row.decision_type ?? "unknown"),
    opportunityId: row.entity_type === "opportunity" && row.entity_id ? String(row.entity_id) : null,
    companyId: row.entity_type === "company" && row.entity_id ? String(row.entity_id) : null,
    overridden: row.human_override !== null && row.human_override !== undefined,
    rating: (row.quality_rating ?? null) as DecisionRecord["rating"],
    note: row.quality_note ? String(row.quality_note) : null,
    occurredAt: String(row.overridden_at ?? row.rated_at ?? row.created_at),
  }))].slice(0, MAX_DECISIONS);
}

/**
 * Every source and what it has produced, including the ones that have produced
 * nothing.
 *
 * The zeroes are the point. A source that found forty companies of which none
 * converted is a quality signal; a source that found nothing at all is a
 * configuration problem, and the two demand opposite responses. A query that
 * only returned sources with outcomes would make the second invisible — which
 * is the more common and more fixable failure.
 */
export async function loadSourcePerformance(ctx: Pick<JobContext, "scope">): Promise<SourcePerformance[]> {
  const { data: sources, error: sourcesError } = await ctx.scope.select("sources", "id, name, kind")
    .is("deleted_at", null)
    .limit(100);
  if (sourcesError) throw new Error(`sources: ${sourcesError.message}`);

  const rows = (sources ?? []) as Record<string, unknown>[];
  if (!rows.length) return [];

  const performance: SourcePerformance[] = [];

  for (const source of rows) {
    const sourceId = String(source.id);

    /* An event points at its document, and the document at its source (0002).
       `source_events.source_id` does not exist; filtering on it failed unread
       and every source reported zero (pass 22, V-05). */
    const { data: events, error: eventsError } = await ctx.scope.select(
      "source_events",
      "company_id, source_documents!inner(source_id)",
    )
      .eq("source_documents.source_id", sourceId)
      .not("company_id", "is", null)
      .limit(1000);
    if (eventsError) throw new Error(`source events: ${eventsError.message}`);

    const companyIds = [
      ...new Set(((events ?? []) as Record<string, unknown>[]).map((e) => String(e.company_id))),
    ];

    let opportunitiesCreated = 0;
    let outcomes = 0;
    let wins = 0;

    if (companyIds.length) {
      const { data: opportunities } = await must<any>(
        inChunks<Record<string, unknown>>(companyIds, (c) =>
          ctx.scope.select("opportunities", "id").in("company_id", c).is("deleted_at", null),
        ),
        "what the analysis reads",
      );

      const opportunityIds = ((opportunities ?? []) as Record<string, unknown>[]).map((o) =>
        String(o.id),
      );
      opportunitiesCreated = opportunityIds.length;

      if (opportunityIds.length) {
        const { data: outcomeRows } = await must<any>(
          inChunks<Record<string, unknown>>(opportunityIds, (c) =>
            ctx.scope.select("outcomes", "kind").in("opportunity_id", c),
          ),
          "what the analysis reads",
        );
        const list = (outcomeRows ?? []) as Record<string, unknown>[];
        outcomes = list.length;
        wins = list.filter((o) => o.kind === "won").length;
      }
    }

    performance.push({
      sourceId,
      name: String(source.name ?? ""),
      kind: String(source.kind ?? "custom"),
      companiesFound: companyIds.length,
      opportunitiesCreated,
      outcomes,
      wins,
    });
  }

  return performance;
}

/** How many lost deals one competitor or theme line carries, newest first. */
const MAX_CITABLE_PER_RECORD = 20;
const LOST_KINDS = ["lost", "disqualified"];

/**
 * Accepted competitors and what the window says about them (§16.3-J).
 *
 * Losses are the window's; prospect signals are all-time, because "how many
 * of our prospects use them" is a level, not an event. Only signals with
 * evidence count — the same rule the Competitors screen applies.
 */
async function loadCompetitors(
  ctx: JobContext,
  windowStart: Date,
  windowEnd: Date,
): Promise<CompetitorRecord[]> {
  const { data: rows } = await must<any>(
    ctx.scope
      .select("competitors", "id, name, tier, our_advantage, their_advantage")
      .eq("status", "active")
      .is("deleted_at", null)
      .limit(50),
    "what the analysis reads",
  );
  const competitors = (rows ?? []) as Record<string, unknown>[];
  if (!competitors.length) return [];
  const ids = competitors.map((c) => String(c.id));

  const [{ data: losses }, { data: signals }] = await Promise.all([
    must<any>(
      ctx.scope
        .select("outcomes", "competitor_id, opportunity_id, occurred_at")
        .in("competitor_id", ids)
        .in("kind", LOST_KINDS)
        .gte("occurred_at", windowStart.toISOString())
        .lte("occurred_at", windowEnd.toISOString())
        .order("occurred_at", { ascending: false })
        .limit(1000),
      "what the analysis reads",
    ),
    must<any>(
      ctx.scope
        .select("company_competitor_signals", "competitor_id, relationship")
        .in("competitor_id", ids)
        .not("evidence_id", "is", null)
        .limit(5000),
      "what the analysis reads",
    ),
  ]);

  return competitors.map((c) => {
    const id = String(c.id);
    const lost = ((losses ?? []) as Record<string, unknown>[]).filter(
      (o) => String(o.competitor_id) === id,
    );
    const mine = ((signals ?? []) as Record<string, unknown>[]).filter(
      (s) => String(s.competitor_id) === id,
    );
    const countOf = (relationship: string) => mine.filter((s) => s.relationship === relationship).length;
    return {
      competitorId: id,
      name: String(c.name ?? ""),
      tier: c.tier ? String(c.tier) : null,
      lossesInWindow: lost.length,
      lostOpportunityIds: [
        ...new Set(lost.map((o) => o.opportunity_id).filter(Boolean).map(String)),
      ].slice(0, MAX_CITABLE_PER_RECORD),
      prospectsUsing: countOf("uses"),
      prospectsEvaluating: countOf("evaluating"),
      prospectsFormer: countOf("former"),
      hasPositioning: Boolean(c.our_advantage || c.their_advantage),
    };
  });
}

/**
 * Accepted demand themes, with the deals that asked and how many were lost
 * (§16.3-J). Proposed, dismissed and merged themes are a person's undecided
 * or rejected groupings, not facts to reason from.
 */
async function loadDemand(ctx: JobContext): Promise<DemandThemeRecord[]> {
  const { data: rows } = await must<any>(
    ctx.scope
      .select("demand_themes", "id, title, kind, status")
      .in("status", ["open", "planned", "shipped", "wont"])
      .order("updated_at", { ascending: false })
      .limit(40),
    "what the analysis reads",
  );
  const themes = (rows ?? []) as Record<string, unknown>[];
  if (!themes.length) return [];
  const ids = themes.map((t) => String(t.id));

  const { data: signalRows } = await must<any>(
    ctx.scope
      .select("demand_signals", "theme_id, opportunity_id")
      .in("theme_id", ids)
      .limit(5000),
    "what the analysis reads",
  );
  const signals = (signalRows ?? []) as Record<string, unknown>[];

  const opportunityIds = [
    ...new Set(signals.map((s) => s.opportunity_id).filter(Boolean).map(String)),
  ];
  const lost = new Set<string>();
  if (opportunityIds.length) {
    const { data: outcomeRows } = await must<any>(
      inChunks<Record<string, unknown>>(opportunityIds, (c) =>
        ctx.scope.select("outcomes", "opportunity_id").in("opportunity_id", c).in("kind", LOST_KINDS),
      ),
      "what the analysis reads",
    );
    for (const o of (outcomeRows ?? []) as Record<string, unknown>[]) lost.add(String(o.opportunity_id));
  }

  return themes.map((t) => {
    const id = String(t.id);
    const mine = signals.filter((s) => String(s.theme_id) === id);
    const deals = [...new Set(mine.map((s) => s.opportunity_id).filter(Boolean).map(String))];
    return {
      themeId: id,
      title: String(t.title ?? ""),
      kind: String(t.kind) as DemandThemeRecord["kind"],
      status: String(t.status) as DemandThemeRecord["status"],
      statements: mine.length,
      opportunityIds: deals.slice(0, MAX_CITABLE_PER_RECORD),
      lostOpportunities: deals.filter((d) => lost.has(d)).length,
    };
  });
}

/** The policy already in force, so a finding does not propose it again. */
async function loadExistingRules(
  ctx: JobContext,
): Promise<{ name: string; description: string }[]> {
  const { data } = await must<any>(
    ctx.scope.select("scoring_rules", "name, rationale, effect, weight, floor_priority")
      .eq("is_active", true)
      .is("deleted_at", null)
      .limit(50),
    "what the analysis reads",
  );

  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    name: String(row.name ?? ""),
    description: String(row.rationale ?? describeEffect(row)),
  }));
}

function describeEffect(row: Record<string, unknown>): string {
  if (row.effect === "veto") return "excludes matching companies";
  if (row.effect === "floor") return `floors matching companies at ${row.floor_priority}`;
  return `adjusts the score by ${row.weight}`;
}

/**
 * The workspace's notes already on file, so the analysis does not propose
 * one again. Read through `resolveAiContext` (0089) like every model input:
 * with memory off for performance analysis it is given none. The task renders
 * them itself; the run records which it was given.
 */
async function loadGuidance(ctx: JobContext): Promise<{ lines: string[]; memory: RunMemory | undefined }> {
  const memory = await memoryForJob(ctx.scope, { task: "analyze_performance" });
  const lines = (memory?.block?.guidance ?? []).map((g) => g.trim()).filter(Boolean);
  return { lines, memory: memory ? { mode: memory.mode, ids: memory.ids } : undefined };
}

/**
 * The learning ledger (0081): what earlier analyses proposed and what became
 * of it. Experiments carry a measured verdict; rejected findings carry a
 * person's "no". Both are lessons the next analysis must not contradict
 * without new evidence, and the blocked list is enforced in the task's parse.
 *
 * A database without 0081 reads only the rejected findings.
 */
export async function loadLedger(
  ctx: Pick<JobContext, "scope">,
): Promise<{ lines: string[]; blocked: { ruleNames: string[]; expressions: string[]; memories: string[] } }> {
  const entries: LedgerEntry[] = [];
  const blocked = { ruleNames: [] as string[], expressions: [] as string[], memories: [] as string[] };
  const block = (snapshot: Record<string, unknown> | null) => {
    if (!snapshot) return;
    if (typeof snapshot.name === "string" && snapshot.name) blocked.ruleNames.push(snapshot.name);
    if (snapshot.expression) blocked.expressions.push(canonicalExpression(snapshot.expression));
    if (typeof snapshot.content === "string" && snapshot.content) blocked.memories.push(snapshot.content);
  };

  const yearAgo = new Date(Date.now() - 365 * 86_400_000).toISOString();
  const { data: experiments } = await must<any>(
    ctx.scope
      .select("learning_experiments", "subject_snapshot, hypothesis, status, result, decided_at")
      /* A personal habit (0082) is tested and decided on its own; the
         workspace analysis neither proposes habits nor needs to be told. */
      .neq("subject_type", "habit")
      .gte("created_at", yearAgo)
      .order("created_at", { ascending: false })
      .limit(40),
    "what the analysis reads",
  );
  for (const row of (experiments ?? []) as Record<string, unknown>[]) {
    const snapshot = (row.subject_snapshot ?? null) as Record<string, unknown> | null;
    const status = String(row.status) as LedgerEntry["status"];
    if (status === "cancelled") continue;
    const result = (row.result ?? null) as { reason?: string } | null;
    entries.push({
      kind: "experiment",
      subject: String(snapshot?.name ?? snapshot?.content ?? "a learned change"),
      hypothesis: String(row.hypothesis ?? ""),
      status,
      evidence: result?.reason ?? null,
      decidedAt: (row.decided_at as string | null) ?? null,
    });
    /* Validated and kept changes are not blocked by name: they are already
       in force, and `existingRules` refuses a duplicate on its own. */
    if (["pending", "running", "harmful", "reverted", "inconclusive", "supported"].includes(status)) block(snapshot);
  }

  const halfYearAgo = new Date(Date.now() - 180 * 86_400_000).toISOString();
  const { data: rejected } = await must<any>(
    ctx.scope
      .select("learning_findings", "headline, proposal, decided_at")
      .eq("status", "rejected")
      .gte("decided_at", halfYearAgo)
      .order("decided_at", { ascending: false })
      .limit(30),
    "what the analysis reads",
  );
  for (const row of (rejected ?? []) as Record<string, unknown>[]) {
    entries.push({
      kind: "rejected_finding",
      subject: String(row.headline ?? ""),
      hypothesis: "",
      status: "rejected",
      evidence: null,
      decidedAt: (row.decided_at as string | null) ?? null,
    });
    block((row.proposal ?? null) as Record<string, unknown> | null);
  }

  /* 0082: the latest score check, when it found drift in the last month. A
     database without the table reads nothing and says nothing. */
  const monthAgo = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { data: health } = await must<any>(
    ctx.scope
      .select("score_health", "status, details")
      .neq("status", "insufficient")
      .gte("checked_at", monthAgo)
      .order("checked_at", { ascending: false })
      .limit(1),
    "what the analysis reads",
  );
  const latest = ((health ?? []) as { status: DriftStatus; details: { reason?: string } | null }[])[0];
  const drift = driftGuidance(latest ? { status: latest.status, reason: String(latest.details?.reason ?? "") } : null);

  return { lines: [...drift, ...ledgerGuidance(entries)], blocked };
}

function daysBetween(from: Date, to: Date): number {
  return Math.max(0, Math.round((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000)));
}
