import type { EvidenceItem, Priority, ScoreDimension } from "@huntloop/ui";
import {
  evidenceNaming,
  isPlaceholderEmail,
  isSendableEmail,
  isVerifiedEmail,
  unsendableReason,
  verificationLabel,
  type PersonName,
  type SuppressionRow,
} from "@huntloop/db/contact";
import { DEFAULT_QUIET_AFTER_BUSINESS_DAYS } from "@huntloop/db/org-profile";
import {
  hasDecisionMaker,
  legacyRecommendation,
  nextAction,
  type NextAction,
  type NextActionInput,
} from "../needs-you/next-action";

function verificationLabelFor(c: { verification_status: string | null } | undefined): string | null {
  return c ? verificationLabel(c.verification_status) : null;
}

/**
 * Database rows → what the opportunity screens render.
 *
 * Extracted from `opportunities.ts` for the same reason `safe-next.ts` was
 * extracted from the auth callback: this is where the product's rules about
 * *not asserting things* actually live, it was the only implementation, and it
 * had no test. Everything here is pure, so it can have one.
 *
 * The rules being defended, each with a test naming it:
 *
 *   · A NULL score dimension is UNKNOWN, never 0 (§78). A zero asserts "we
 *     measured this and it is bad", a finding Huntloop did not make.
 *   · A NULL narrative field stays null, so the page can say "not
 *     established" rather than render an empty section that reads as though
 *     nothing was wrong.
 *   · An unverified email address is not an address (§78, "do not fabricate
 *     contact details"). A guess rendered as a mailto is a guess that gets
 *     sent.
 *   · Soft-deleted rows are gone, including the embedded ones — a top-level
 *     `deleted_at is null` does not reach under a nested select.
 *
 * The query lives next door in `opportunities.ts`; this file never touches a
 * client, which is what makes it testable without a database.
 */

/* ── Screen shapes ───────────────────────────────────────────────────────── */

export interface OpportunityRow {
  id: string;
  company: string;
  domain: string;
  priority: Priority;
  priorityReason: string;
  /** A buyer stated this need on the Exchange and accepted an introduction (0063). Outreach is off for it. */
  statedNeed: boolean;
  /** Null until the opportunity is scored — never shown as 0 (TRUST-008). */
  score: number | null;
  scoreExplanation: string;
  confidence: "high" | "medium" | "low";
  dimensions: ScoreDimension[];
  /** When the latest score was computed (TRUST-001). Null when unscored. */
  scoredAt: string | null;
  status: string;
  trigger: string;
  /** Null when no trigger is on file — never the date the company was first seen. */
  triggerDate: string | null;
  evidence: { kind: "fact" | "inference" | "unknown" }[];
  industry: string;
  /** The raw `opportunity_status`, for rules; `status` is its label. */
  stage: string;
  /** When Huntloop first found it. */
  firstSeenAt: string | null;
  /** The company row, so siblings can be found. Null on fixtures. */
  companyId: string | null;
  /** The product this opportunity was found for, through its profile (P5). */
  product: { id: string; name: string } | null;
  /** The customer profile it was scored against. */
  profile: string | null;
  /**
   * The same company's other opportunities on this list — one per profile it
   * fits. Filled by `withAlsoFits` once the whole list is mapped.
   */
  alsoFits: AlsoFit[];
}

export interface AlsoFit {
  id: string;
  /** The product's name, or the profile's when the profile has no product. */
  label: string;
  priority: Priority;
}

/** A claim that names a buyer, with what it takes to check it. */
export interface NamedIn {
  claim: string;
  kind: "fact" | "inference";
  /** Only the source's own words name them; the claim drawn from it does not. */
  inSourceText: boolean;
  source: string | null;
  /** Http(s) only. Null when the claim has no link, as an inference may not. */
  sourceUrl: string | null;
  date: string | null;
}

export interface OpportunityDetail {
  id: string;
  /** The company row, for the brief's company-level sections. Null on fixtures. */
  companyId: string | null;
  company: string;
  domain: string;
  industry: string;
  location: string;
  employees: string;
  priority: Priority;
  priorityReason: string;
  /** The company was met through the Exchange, on this opportunity or another (0066). Outreach is off. */
  metOnExchange: boolean;
  /** A buyer stated this need on the Exchange and accepted an introduction (0063). Outreach is off for it. */
  statedNeed: boolean;
  /** Null until the opportunity is scored — never shown as 0 (TRUST-008). */
  score: number | null;
  scoreExplanation: string;
  confidence: "high" | "medium" | "low";
  dimensions: ScoreDimension[];
  /** When the latest score was computed (TRUST-001). Null when unscored. */
  scoredAt: string | null;
  /** The customer's rules changed the model's score (TRUST-001). */
  scoreWithRules: boolean;
  /** Every scoring of this opportunity, newest first, with what moved (ML-35). */
  scoreHistory: ScoreChange[];
  /** The profile's personas and who covers each (ML-36). Empty when the profile has none. */
  personaCoverage: PersonaCoverage[];
  status: string;
  owner: string | null;
  /**
   * The raw id, alongside the label above.
   *
   * `owner` answers "who does this belong to" for a reader — "You", or
   * "another member", because §21 keeps colleagues' identities out of a screen
   * that does not need them. The control that *changes* the owner needs the id
   * the select is bound to, and those are different questions.
   */
  ownerId: string | null;
  /** Null when no trigger is on file — never the date the company was first seen. */
  triggerDate: string | null;
  whyThisCompany: string | null;
  whatTheyDo: string | null;
  /**
   * TRUST-002 / AI-109: where "What they do" came from, when research wrote
   * it. Null for a description a provider or a person supplied, which carries
   * no claim kind.
   */
  whatTheyDoClaim: { kind: "fact" | "inference" | "unknown"; sourceUrl: string | null } | null;
  identifiedProblem: string | null;
  potentialGap: string | null;
  currentApproach: string | null;
  whyNow: string | null;
  /** When `whyNow` was written (0054). Null for the seed, fixtures and pre-0054 text. */
  whyNowWrittenAt?: string | null;
  potentialUseCase: string | null;
  outreachAngle: string | null;
  /** The sentence of `nextAction`, kept for callers that only need the words. */
  recommendedAction: string;
  /** What to do next, with the facts it rests on (0037, `needs-you/next-action.ts`). */
  nextAction: NextAction;
  /** The raw `opportunity_status`, for logic; `status` above is its label. */
  stage: string;
  /** One next step per opportunity, or null. */
  nextStep: { text: string; dueAt: string | null } | null;
  buyers: {
    /** `people.id`, so an activity can be logged against this person. */
    id: string;
    name: string;
    title: string;
    isDecisionMaker: boolean;
    email: string | null;
    emailConfidence: "high" | "medium" | "low" | null;
    /**
     * An address outreach would still send to but nobody has checked — shown
     * as text with its status, never as a link. Null when `email` is set.
     */
    unverifiedEmail: string | null;
    /** The status word for whichever address is shown. */
    emailStatus: string | null;
    /**
     * An address outreach will not send to, and why (ML-15): suppressed
     * (bounced, opted out, do-not-contact), risky, undeliverable, or a
     * provider's placeholder. Set only when neither `email` nor
     * `unverifiedEmail` is — a suppressed address is never shown as a link.
     */
    skippedEmail: { value: string; reason: string } | null;
    linkedin: string | null;
    /**
     * `contact_fit_scores.score`, 0–100, or null when this person has not
     * been ranked yet.
     *
     * `0016` made `is_decision_maker` a *derived* summary maintained by the
     * ranking job rather than the authoritative answer, and said so in the
     * column's own comment. This is the authoritative answer: a number with
     * an explanation beside it. Null is a real state — a company whose
     * contacts arrived before the ranker ran has people and no scores — and
     * it renders as no score rather than as a zero, for the same reason an
     * unmeasured score dimension reads UNKNOWN.
     */
    fitScore: number | null;
    /** Why that number. Never optional when a score exists — `0016` again. */
    fitReason: string | null;
    /** The strongest claim on file that gives their full name, or null. */
    namedIn: NamedIn | null;
  }[];
  evidence: EvidenceItem[];
  /** TRUST-003: each with its type, its claim kind and the host that reported it. */
  triggers: {
    type: string;
    date: string;
    strength: number | null;
    kind: "fact" | "inference" | "unknown" | null;
    source: string | null;
  }[];
  /** Optional, typed by a person (0040). Null means nobody said. */
  estimatedValueCents: number | null;
}

/* ── Row types.
 *
 * Hand-written because `supabase gen types` needs a project ref and a CI
 * secret (DB-03). They describe what the queries in `opportunities.ts`
 * actually returned, which is why the embedded relations are arrays:
 * PostgREST returns a to-many embed as a list even when at most one row can
 * come back.
 * ─────────────────────────────────────────────────────────────────────────── */

export interface ScoreRow {
  score: number;
  explanation: string;
  confidence: "high" | "medium" | "low" | null;
  computed_at: string;
  icp_fit: number | null;
  problem_severity: number | null;
  evidence_strength: number | null;
  trigger_strength: number | null;
  trigger_freshness: number | null;
  buying_likelihood: number | null;
  product_relevance: number | null;
  decision_maker_accessibility: number | null;
  /** 0010: the customer's rules that fired. Selected on the detail page only. */
  rule_trace?: unknown[] | null;
}

export interface TriggerRow {
  trigger_type: string;
  event_date: string;
  strength?: number | null;
  deleted_at: string | null;
  /** The evidence behind the trigger. Selected on the detail page only. */
  evidence?: TriggerEvidence | TriggerEvidence[] | null;
}

interface TriggerEvidence {
  kind: "fact" | "inference" | "unknown";
  source_url: string | null;
}

export interface ListQueryRow {
  id: string;
  /** Optional so older shapes (and the tests written against them) still map. */
  company_id?: string;
  priority: Priority;
  priority_reason: string;
  origin?: string | null;
  status: string;
  first_seen_at: string;
  /** The profile, and through it the product (P5). Null when unbound. */
  icps?: ListIcpRow | ListIcpRow[] | null;
  companies: {
    name: string;
    canonical_domain: string;
    industry: string | null;
    company_triggers: TriggerRow[];
  };
  opportunity_scores: ScoreRow[];
}

interface ListIcpRow {
  name: string | null;
  products: ListProductRow | ListProductRow[] | null;
}

interface ListProductRow {
  id: string;
  name: string;
  deleted_at: string | null;
}

/** A to-one embed arrives as an object, or as a one-element array. */
function one<T>(v: T | T[] | null | undefined): T | null {
  return Array.isArray(v) ? (v[0] ?? null) : (v ?? null);
}

export interface DetailQueryRow {
  id: string;
  company_id: string;
  /** 0040 — absent on rows read before the migration. */
  estimated_value_cents?: number | null;
  priority: Priority;
  priority_reason: string;
  origin?: string | null;
  status: string;
  confidence: "high" | "medium" | "low" | null;
  first_seen_at: string;
  owner_id: string | null;
  why_this_company: string | null;
  identified_problem: string | null;
  potential_gap: string | null;
  why_now: string | null;
  /** 0054 */
  why_now_written_at?: string | null;
  current_approach: string | null;
  potential_use_case: string | null;
  outreach_angle: string | null;
  /** 0037 — absent on rows read before the migration. */
  next_step?: string | null;
  next_step_due_at?: string | null;
  companies: {
    name: string;
    /** 0066 */
    origin?: string | null;
    canonical_domain: string;
    industry: string | null;
    region: string | null;
    country?: string | null;
    employee_count: number | null;
    description: string | null;
    company_triggers: TriggerRow[];
    people: {
      id: string;
      first_name: string | null;
      last_name: string | null;
      title: string | null;
      is_decision_maker: boolean;
      linkedin_url: string | null;
      deleted_at: string | null;
      /** Set by rank_contacts (0016); absent on rows read without it. */
      persona_id?: string | null;
      contact_points: {
        kind: string;
        value: string;
        confidence: "high" | "medium" | "low" | null;
        verification_status: string;
        deleted_at: string | null;
      }[];
    }[];
  };
  opportunity_scores: ScoreRow[];
}

export interface EvidenceQueryRow {
  claim: string;
  kind: "fact" | "inference" | "unknown";
  confidence: "high" | "medium" | "low" | null;
  source_url: string | null;
  excerpt: string | null;
  event_date: string | null;
  observed_at: string | null;
  /** 0020's reliability band; absent on loaders that do not select it. */
  reliability?: string | null;
  /** 0020: another source disagrees. */
  contradicted?: boolean | null;
  /**
   * The citations behind a merged claim (0022): either the rows themselves
   * (`evidence_citations(source_id, source_url)`, counted as distinct sources
   * below) or a bare `evidence_citations(count)` from older callers.
   */
  evidence_citations?: ({ count: number } | { source_id: string | null; source_url: string | null })[] | null;
}

/* ── Guards and small rules ──────────────────────────────────────────────── */

/**
 * Rejects anything that is not a UUID before it reaches a `uuid` comparison.
 *
 * Postgres raises `22P02 invalid input syntax for type uuid` rather than
 * returning no rows, so without this a stale link to a fixture slug —
 * `/opportunities/alphio-ai`, which this app served for months — is a 500
 * where a 404 belongs.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/**
 * `opportunity_status` is a lowercase Postgres enum and the UI shows it in a
 * badge. Mapped explicitly rather than title-cased, so a value added to the
 * enum has to be given a label here instead of silently rendering as
 * `in_progress`.
 */
const STATUS_LABELS: Record<string, string> = {
  discovered: "Discovered",
  researching: "Researching",
  qualified: "Qualified",
  assigned: "Assigned",
  contacted: "Contacted",
  replied: "Replied",
  meeting: "Meeting",
  proposal: "Proposal",
  won: "Won",
  lost: "Lost",
  archived: "Archived",
};

export function statusLabel(raw: string): string {
  return STATUS_LABELS[raw] ?? raw;
}

/** Postgres sorts enums by declaration order; this makes HOT sort first. */
const PRIORITY_ORDER: Priority[] = ["hot", "warm", "watch", "ignore"];

/**
 * Ranked by verdict, then by score within it.
 *
 * Typed structurally rather than as `OpportunityRow`, because the dashboard
 * ranks a narrower shape by exactly the same rule — and one ordering used by
 * two screens is one ordering, not two that happen to agree today.
 */
export function byPriorityThenScore(
  a: { priority: Priority; score: number | null },
  b: { priority: Priority; score: number | null },
): number {
  const p = PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority);
  /* Unscored sorts after every score, rather than as a zero (TRUST-008). */
  return p !== 0 ? p : (b.score ?? -1) - (a.score ?? -1);
}

/**
 * Newest score wins.
 *
 * Several may exist: §58 keeps history rather than clobbering, so "the score"
 * is always a choice among rows and never simply the row.
 */
export function latestScore(scores: ScoreRow[]): ScoreRow | undefined {
  return [...scores].sort(
    (a, b) => Date.parse(b.computed_at) - Date.parse(a.computed_at),
  )[0];
}

/** One persona of the opportunity's profile, and who at the company matches it (ML-36). */
export interface PersonaCoverage {
  persona: string;
  /** verified: someone with a confirmed address; unverified: someone with one outreach would still use; reached: someone, no usable address; none: nobody matched. */
  state: "verified" | "unverified" | "reached" | "none";
  people: string[];
}

/**
 * Which of the profile's personas this company's people cover (ML-36).
 * A persona match is `people.persona_id`, set by the ranking job; the state is
 * the best address among the people who match it, by the same rules the
 * buyer list uses (a suppressed address is not usable).
 */
export function personaCoverage(
  personas: readonly { id: string; name: string }[],
  people: DetailQueryRow["companies"]["people"],
  suppressions: readonly SuppressionRow[] = [],
): PersonaCoverage[] {
  const rank = { none: 0, reached: 1, unverified: 2, verified: 3 } as const;
  return personas.map((p) => {
    const matched = people.filter((x) => x.deleted_at === null && x.persona_id === p.id);
    let state: PersonaCoverage["state"] = matched.length ? "reached" : "none";
    for (const person of matched) {
      for (const c of person.contact_points) {
        if (c.deleted_at !== null || c.kind !== "email" || unsendableReason(c.value, null, suppressions) !== null) continue;
        const s = isVerifiedEmail(c.verification_status) ? "verified" : isSendableEmail(c.value, c.verification_status) ? "unverified" : "reached";
        if (rank[s] > rank[state]) state = s;
      }
    }
    return { persona: p.name, state, people: matched.map((x) => [x.first_name, x.last_name].filter(Boolean).join(" ") || "Unnamed contact") };
  });
}

/** One scoring and what moved since the one before it (ML-35). */
export interface ScoreChange {
  at: string;
  score: number;
  /** Against the previous scoring; null for the first. */
  change: number | null;
  /** Dimensions whose value differs from the previous scoring, "Trigger strength 40 → 70". */
  moved: string[];
}

export const SCORE_HISTORY_MAX = 8;

/**
 * The score's history, newest first (ML-35). `opportunity_scores` keeps every
 * scoring rather than overwriting (§58), and the page only ever showed the
 * newest, so "why is this hot now when it was watch last week" had no answer
 * on the screen. A dimension that went from measured to unknown, or back,
 * is a move too, and reads as such rather than as a number.
 */
export function scoreHistory(scores: ScoreRow[], max = SCORE_HISTORY_MAX): ScoreChange[] {
  const ordered = [...scores].sort((a, b) => Date.parse(a.computed_at) - Date.parse(b.computed_at));
  const out = ordered.map((s, i) => {
    const prev = i > 0 ? ordered[i - 1] : undefined;
    const before = prev ? dimensionsOf(prev) : [];
    const moved = prev
      ? dimensionsOf(s).flatMap((d, j) => {
          const was = before[j]!.value;
          return was === d.value ? [] : [`${d.label} ${was === "unknown" ? "unknown" : was} → ${d.value === "unknown" ? "unknown" : d.value}`];
        })
      : [];
    return { at: s.computed_at, score: s.score, change: prev ? s.score - prev.score : null, moved };
  });
  return out.reverse().slice(0, max);
}

/**
 * NULL stays "unknown" — never coerced to 0. §78: a zero would assert "we
 * measured this and it is bad", a finding Huntloop never made.
 */
export function dimensionsOf(score: ScoreRow | undefined): ScoreDimension[] {
  return [
    { label: "ICP fit", value: score?.icp_fit ?? "unknown" },
    { label: "Problem severity", value: score?.problem_severity ?? "unknown" },
    { label: "Evidence strength", value: score?.evidence_strength ?? "unknown" },
    { label: "Trigger strength", value: score?.trigger_strength ?? "unknown" },
    { label: "Trigger freshness", value: score?.trigger_freshness ?? "unknown" },
    { label: "Buying likelihood", value: score?.buying_likelihood ?? "unknown" },
    { label: "Product relevance", value: score?.product_relevance ?? "unknown" },
    {
      label: "Decision-maker accessibility",
      value: score?.decision_maker_accessibility ?? "unknown",
    },
  ];
}

/**
 * Live rows, newest first, with soft-deleted ones dropped.
 *
 * The filter is here rather than in the query because these arrive as an
 * embedded select, where the statement's own `deleted_at is null` applies to
 * the opportunity and not to what hangs off it.
 */
export function liveTriggers(triggers: TriggerRow[]): TriggerRow[] {
  return triggers
    .filter((t) => t.deleted_at === null)
    .sort((a, b) => Date.parse(b.event_date) - Date.parse(a.event_date));
}

/**
 * The evidence prefix research writes for its `sells` finding:
 * `FIELD_LABELS.sells` in @huntloop/ai, pinned by a test so the two cannot
 * drift. Kept here so the mapper does not pull the AI package into the page.
 */
export const SELLS_CLAIM_PREFIX = "What you sell: ";

/**
 * TRUST-002 / AI-109: when research wrote the company's description, the
 * same words are on file as evidence with a kind and a source. A description
 * with no such row came from a provider or a person.
 */
export function describedBy(
  description: string | null,
  evidence: readonly EvidenceItem[],
): OpportunityDetail["whatTheyDoClaim"] {
  const text = description?.trim();
  if (!text) return null;
  const row = evidence.find((e) => e.claim.trim() === `${SELLS_CLAIM_PREFIX}${text}`);
  return row ? { kind: row.kind, sourceUrl: row.sourceUrl ?? null } : null;
}

/** "product_launch" → "Product launch". A fixture's already-written label passes through. */
export function triggerLabel(type: string): string {
  const words = type.replace(/_/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : "Trigger";
}

/** TRUST-003: a trigger row with its claim kind and reporting host. */
export function triggerView(t: TriggerRow): OpportunityDetail["triggers"][number] {
  const ev = one(t.evidence);
  return {
    type: t.trigger_type,
    date: t.event_date,
    strength: t.strength ?? null,
    kind: ev?.kind ?? null,
    source: ev?.source_url ? (hostOf(ev.source_url) ?? null) : null,
  };
}

/** "techcrunch.com" from a URL, or undefined if it will not parse. */
export function hostOf(url: string): string | undefined {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

/**
 * What to do next, derived rather than stored.
 *
 * There is no `recommended_action` column, and adding one would mean storing a
 * sentence a model wrote and no longer being able to say what it was derived
 * from. These four cases are a function of the verdict and whether a buyer has
 * been identified — both of which are on the page directly above it, so a user
 * can check the recommendation against its inputs.
 *
 * When there is a model in the loop this becomes its output, with the
 * reasoning attached. Until then it says only what the data supports.
 */
export function recommendedAction(
  priority: Priority,
  hasBuyer: boolean,
  triggerAge: number | null = 0,
): string {
  /* TRUST-005 and the four cases live in `needs-you/next-action.ts` now, as
     the fallback of the state-aware rule. One definition, two callers. */
  return legacyRecommendation(priority, hasBuyer, triggerAge);
}

/* ── Mappers ─────────────────────────────────────────────────────────────── */

export function mapEvidence(rows: EvidenceQueryRow[]): EvidenceItem[] {
  return rows.map((e) => ({
    claim: e.claim,
    kind: e.kind,
    confidence: e.confidence ?? undefined,
    // The table stores the URL; the label is derived from it rather than
    // stored twice, so the two can never disagree.
    /* TRUST-006: a provider's record is what the provider says, not what
       anyone observed, and the label says which. */
    source: e.source_url
      ? e.reliability === "provider_attested"
        ? `${hostOf(e.source_url)} · provider-reported`
        : hostOf(e.source_url)
      : undefined,
    sourceUrl: e.source_url ?? undefined,
    excerpt: e.excerpt ?? undefined,
    eventDate: e.event_date ?? undefined,
    observedAt: e.observed_at ?? undefined,
    /* Debt #8: 0022 records every source that reported a merged claim, and
       nothing read it. Two outlets saying the same thing is corroboration a
       reader should see; one is the default and needs no label. */
    sightings: sightingsOf(e.evidence_citations),
    ...(e.contradicted ? { contradicted: true } : {}),
  }));
}

/**
 * The claim on file that names this person, by the ranking job's own rule.
 *
 * Read from the evidence on the page rather than from `why_this_person`: the
 * job usually runs once, before most research has arrived, and a stored
 * sentence would go on citing a claim that has since been superseded.
 */
export function namedIn(
  person: PersonName,
  evidence: readonly EvidenceItem[],
  everyone: readonly PersonName[],
): NamedIn | null {
  const named = evidenceNaming(person, evidence, everyone);
  if (!named) return null;
  const { claim, source, sourceUrl, eventDate } = named.evidence;
  return {
    claim,
    kind: named.kind,
    inSourceText: named.where === "excerpt",
    source: source ?? null,
    sourceUrl: sourceUrl && /^https?:\/\//i.test(sourceUrl) ? sourceUrl : null,
    date: eventDate ? new Date(eventDate).toISOString() : null,
  };
}

/**
 * PANEL-207. A source is the configured source or, without one, the host —
 * not the URL. 0022's citation key is (source_id, source_url), so a feed's
 * summary and the full article it links to were two "sources".
 */
export function sightingsOf(
  rows: ({ count: number } | { source_id: string | null; source_url: string | null })[] | null | undefined,
): number | undefined {
  if (!rows?.length) return undefined;
  const first = rows[0]!;
  if ("count" in first) {
    const n = Number(first.count ?? 0);
    return n > 1 ? n : undefined;
  }
  const keys = new Set<string>();
  for (const row of rows as { source_id: string | null; source_url: string | null }[]) {
    if (row.source_id) {
      keys.add(`source:${row.source_id}`);
      continue;
    }
    if (!row.source_url) continue;
    try {
      keys.add(`host:${new URL(row.source_url).hostname.replace(/^www\./, "").toLowerCase()}`);
    } catch {
      keys.add(`url:${row.source_url}`);
    }
  }
  return keys.size > 1 ? keys.size : undefined;
}

export function mapListRow(
  r: ListQueryRow,
  evidence: { kind: "fact" | "inference" | "unknown" }[],
): OpportunityRow {
  const score = latestScore(r.opportunity_scores);
  const newest = liveTriggers(r.companies.company_triggers)[0];
  const icp = one(r.icps);
  const product = one(icp?.products);

  return {
    id: r.id,
    stage: r.status,
    firstSeenAt: r.first_seen_at ?? null,
    companyId: r.company_id ?? null,
    /* A removed product keeps its id on the profile until someone rebinds it.
       Offering it as a filter would be an option for something no screen
       shows any more. */
    product: product && product.deleted_at === null ? { id: product.id, name: product.name } : null,
    profile: icp?.name ?? null,
    alsoFits: [],
    company: r.companies.name,
    domain: r.companies.canonical_domain,
    industry: r.companies.industry ?? "–",
    priority: r.priority,
    priorityReason: r.priority_reason,
    statedNeed: r.origin === "exchange",
    score: score?.score ?? null,
    scoreExplanation: score?.explanation ?? "Not scored yet.",
    confidence: score?.confidence ?? "low",
    dimensions: dimensionsOf(score),
    scoredAt: score?.computed_at ?? null,
    status: statusLabel(r.status),
    /* The "Why now" column. With no trigger on file the honest answer is that
       nothing has been seen, and no date: TRUST-005 — the first-seen date
       used to stand in, so discovery time read as the age of a buying signal. */
    trigger: newest ? triggerLabel(newest.trigger_type) : "No trigger on file",
    triggerDate: newest?.event_date ?? null,
    evidence,
  };
}

/**
 * Cross-reference a mapped list: each row learns which other rows are the same
 * company under a different profile. "Also fits" is cross-sell — the company
 * is already worth a conversation, and this says about what else.
 *
 * Only rows on the list count, so nothing is fetched twice and an archived
 * sibling is not offered. Siblings keep the list's order (verdict, then
 * score), so the strongest other fit comes first.
 */
export function withAlsoFits<
  T extends Pick<OpportunityRow, "id" | "companyId" | "product" | "profile" | "priority" | "alsoFits">,
>(rows: T[]): T[] {
  const byCompany = new Map<string, T[]>();
  for (const r of rows) {
    if (!r.companyId) continue;
    const list = byCompany.get(r.companyId) ?? [];
    list.push(r);
    byCompany.set(r.companyId, list);
  }
  return rows.map((r) => {
    const siblings = r.companyId ? (byCompany.get(r.companyId) ?? []) : [];
    if (siblings.length < 2) return r;
    return {
      ...r,
      alsoFits: siblings
        .filter((s) => s.id !== r.id)
        .map((s) => ({ id: s.id, label: s.product?.name ?? s.profile ?? "Another profile", priority: s.priority })),
    };
  });
}

/* The stale rule lives in its own module so the client list can import it
   without this file's dependencies; re-exported here beside the row shape. */
export { isStale, STALE_AFTER_DAYS } from "../opportunities/stale";

/** `person_id` → the latest contact-fit score and its explanation. */
export type ContactFit = Map<string, { score: number; explanation: string | null }>;

/** What the next-action rule needs beyond the row itself. Loaded beside it. */
export interface DetailContext {
  lastTouch: NextActionInput["lastTouch"];
  replyClassification: string | null;
  sequenceActive: boolean;
  quietAfterBusinessDays: number;
  now: Date;
}

const NO_CONTEXT = (): DetailContext => ({
  lastTouch: null,
  replyClassification: null,
  sequenceActive: false,
  quietAfterBusinessDays: DEFAULT_QUIET_AFTER_BUSINESS_DAYS,
  now: new Date(),
});

export function mapDetail(
  r: DetailQueryRow,
  evidence: EvidenceItem[],
  viewerId: string | null,
  fit: ContactFit = new Map(),
  context: DetailContext = NO_CONTEXT(),
  suppressions: readonly SuppressionRow[] = [],
  personas: readonly { id: string; name: string }[] = [],
): OpportunityDetail {
  const score = latestScore(r.opportunity_scores);
  const triggers = liveTriggers(r.companies.company_triggers);

  const livePeople = r.companies.people.filter((p) => p.deleted_at === null);
  const names = new Map(livePeople.map((p) => [p.id, { firstName: p.first_name, lastName: p.last_name }]));
  const everyone = [...names.values()];

  const buyers = livePeople
    .map((p) => {
      const contacts = p.contact_points.filter((c) => c.deleted_at === null);
      /* §78 forbids fabricating contact details, and the migration models the
         difference: an address exists as a row only when one was found, and
         `verification_status` says whether it was checked. An unverified
         address is not shown as a mailto — it is a guess, and a guess rendered
         as a link is a guess that gets sent. */
      /* ML-15: a suppressed address is not one outreach will use, whatever
         its status says, so it is not offered as one. With no status passed,
         unsendableReason answers only for placeholders and suppressions. */
      const allEmails = contacts.filter((c) => c.kind === "email");
      const emails = allEmails.filter((c) => unsendableReason(c.value, null, suppressions) === null);
      const email = emails.find((c) => isVerifiedEmail(c.verification_status));
      /* TRUST-004: the sender mails unverified addresses, so hiding them here
         told the user "no address" about the one that would be used. */
      const unverified = email
        ? undefined
        : emails.find((c) => isSendableEmail(c.value, c.verification_status));
      const linkedin = contacts.find((c) => c.kind === "linkedin");
      const ranked = fit.get(p.id);
      return {
        id: p.id,
        name: [p.first_name, p.last_name].filter(Boolean).join(" ") || "Unnamed contact",
        title: p.title ?? "Title unknown",
        isDecisionMaker: p.is_decision_maker,
        email: email?.value ?? null,
        emailConfidence: email?.confidence ?? null,
        unverifiedEmail: unverified?.value ?? null,
        emailStatus: verificationLabelFor(email ?? unverified),
        skippedEmail: email || unverified ? null : skipped(allEmails, suppressions),
        linkedin: linkedin?.value ?? null,
        fitScore: ranked?.score ?? null,
        fitReason: ranked?.explanation ?? null,
        namedIn: namedIn(names.get(p.id)!, evidence, everyone),
      };
    })
    /*
     * Ranked first, by the score the ranking job actually produced; the
     * decision-maker flag only breaks ties.
     *
     * This ordering is the page's whole answer to "who should I contact",
     * and until now it was a boolean sort — which cannot separate two people
     * who are both flagged, and cannot say why either of them is there.
     * `0016` built `contact_fit_scores` precisely because "the VP of
     * Engineering is the buyer here but the Head of Platform is the one who
     * feels the pain" is not expressible in a boolean.
     *
     * An unranked person sorts last rather than as a zero. The two are not
     * the same: zero means the ranker looked and found nobody worth
     * contacting, and null means it has not run.
     */
    .sort((a, b) => {
      if (a.fitScore !== b.fitScore) {
        if (a.fitScore === null) return 1;
        if (b.fitScore === null) return -1;
        return b.fitScore - a.fitScore;
      }
      return Number(b.isDecisionMaker) - Number(a.isDecisionMaker);
    });

  const nextStep = r.next_step
    ? { text: r.next_step, dueAt: r.next_step_due_at ?? null }
    : null;
  const action = nextAction({
    priority: r.priority,
    status: r.status,
    hasBuyer: hasDecisionMaker(buyers),
    triggerDate: triggers[0]?.event_date ?? null,
    nextStep,
    lastTouch: context.lastTouch,
    replyClassification: context.replyClassification,
    sequenceActive: context.sequenceActive,
    now: context.now,
    quietAfterBusinessDays: context.quietAfterBusinessDays,
  });

  return {
    id: r.id,
    company: r.companies.name,
    domain: r.companies.canonical_domain,
    industry: r.companies.industry ?? "Industry unknown",
    location: r.companies.region ?? r.companies.country ?? "Location unknown",
    employees:
      r.companies.employee_count === null ? "–" : String(r.companies.employee_count),
    priority: r.priority,
    priorityReason: r.priority_reason,
    statedNeed: r.origin === "exchange",
    metOnExchange: r.origin === "exchange" || r.companies.origin === "exchange",
    score: score?.score ?? null,
    scoreExplanation: score?.explanation ?? "Not scored yet.",
    confidence: score?.confidence ?? r.confidence ?? "low",
    dimensions: dimensionsOf(score),
    scoredAt: score?.computed_at ?? null,
    scoreWithRules: Array.isArray(score?.rule_trace) && score.rule_trace.length > 0,
    scoreHistory: scoreHistory(r.opportunity_scores),
    personaCoverage: personaCoverage(personas, r.companies.people, suppressions),
    status: statusLabel(r.status),
    /* No lookup of another user's name: that means reading `auth.users`, which
       the tenant client cannot do and should not. An opportunity owned by a
       colleague says so without naming them — worse copy, and a much smaller
       surface than exposing an org's user directory to every member. */
    owner:
      r.owner_id === null ? null : r.owner_id === viewerId ? "You" : "another member",
    ownerId: r.owner_id,
    triggerDate: triggers[0]?.event_date ?? null,
    companyId: r.company_id,
    estimatedValueCents:
      r.estimated_value_cents === null || r.estimated_value_cents === undefined
        ? null
        : Number(r.estimated_value_cents),
    whyThisCompany: r.why_this_company,
    whatTheyDo: r.companies.description,
    whatTheyDoClaim: describedBy(r.companies.description, evidence),
    identifiedProblem: r.identified_problem,
    potentialGap: r.potential_gap,
    currentApproach: r.current_approach,
    whyNow: r.why_now,
    whyNowWrittenAt: r.why_now_written_at ?? null,
    potentialUseCase: r.potential_use_case,
    outreachAngle: r.outreach_angle,
    recommendedAction: action.text,
    nextAction: action,
    stage: r.status,
    nextStep,
    buyers,
    evidence,
    triggers: triggers.map(triggerView),
  };
}

/**
 * The address to explain when there is none to send to (ML-15): the first
 * one with a reason, verified ones first, so the sentence describes the best
 * address the person had rather than a placeholder beside it.
 */
function skipped(
  emails: readonly { value: string; verification_status: string | null }[],
  suppressions: readonly SuppressionRow[],
): { value: string; reason: string } | null {
  const ordered = [...emails].sort((a, b) => Number(isPlaceholderEmail(a.value)) - Number(isPlaceholderEmail(b.value)));
  for (const c of ordered) {
    const reason = unsendableReason(c.value, c.verification_status, suppressions);
    if (reason) return { value: isPlaceholderEmail(c.value) ? "Address withheld" : c.value, reason };
  }
  return null;
}
