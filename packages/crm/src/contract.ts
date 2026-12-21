/**
 * What CRM sync is, in this system's terms.
 *
 * ── Why this is not shaped like `packages/providers` ──────────────────────
 *
 * The provider package abstracts *reading* from several interchangeable
 * vendors behind one capability interface — the whole design rests on Apollo,
 * Hunter and ZeroBounce being able to answer the same question. CRM sync is
 * the opposite shape: today there is exactly one destination (HubSpot), it is
 * *written to*, not read from, and — critically — each org has its own
 * account, so there is no shared, deployment-wide credential to route through
 * a registry. Building a five-vendor abstraction over one real implementation
 * would be the premature-abstraction failure this codebase otherwise avoids;
 * see the roadmap for what changes the day a second CRM is real.
 *
 * ── What is deliberately narrow here ───────────────────────────────────────
 *
 * Three objects (company, contact, deal) and one read-back (deal stage). Not
 * a general HubSpot client, and not a sync of every field HubSpot has — only
 * what `sync_hubspot` needs to push an opportunity out and notice when a rep
 * moved it in HubSpot's own pipeline.
 */

export interface CrmCompanyInput {
  name: string;
  domain: string | null;
  industry: string | null;
  employeeCount: number | null;
  /** The HubSpot id this company was last pushed as, if any (CRM-002). */
  knownId?: string | null;
}

export interface CrmContactInput {
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  title: string | null;
  /** The HubSpot id this contact was last pushed as, if any (CRM-002). */
  knownId?: string | null;
}

export interface CrmDealInput {
  name: string;
  /** 0–100, from `opportunity_scores.score`. Null when the dimension is UNKNOWN. */
  score: number | null;
  /** The opportunity's own explanation — never rewritten for HubSpot's audience. */
  whyNow: string;
  /** A link back to the opportunity in Huntloop, for a rep who wants the evidence. */
  evidenceUrl: string;
  /**
   * When the newest live signal behind the opportunity happened, as an ISO
   * date (YYYY-MM-DD). Null when it has none. A rep weeks later sees how old
   * the reason is without opening Huntloop; no CRM records that on its own.
   */
  evidenceDate?: string | null;
  /**
   * The score taken apart in one line: the strongest and weakest measured
   * dimension, and which were not measured. From `scoreReasons`. Null when
   * there is nothing to say (no score, or nothing measured).
   */
  scoreReasons?: string | null;
}

/** One of the eight score dimensions, as `sync_hubspot` reads it. Null is UNKNOWN, never zero. */
export interface CrmScoreDimension {
  label: string;
  value: number | null;
}

/**
 * The for and against of a score, for a CRM field a rep reads without opening
 * Huntloop. The same contrast the score panel shows (strongest and weakest
 * measured dimension, values only: which dimension moved the number would be
 * a claim about weighting, and weighting is not defined), plus what was not
 * measured, so an absent dimension reads as unknown rather than as fine.
 */
export function scoreReasons(dimensions: CrmScoreDimension[]): string | null {
  const known = dimensions.filter((d): d is { label: string; value: number } => typeof d.value === "number");
  const unknown = dimensions.filter((d) => typeof d.value !== "number").map((d) => d.label);
  const parts: string[] = [];
  if (known.length >= 2) {
    let strongest = known[0]!;
    let weakest = known[0]!;
    for (const d of known) {
      if (d.value > strongest.value) strongest = d;
      if (d.value < weakest.value) weakest = d;
    }
    if (strongest.value !== weakest.value) {
      parts.push(`Strongest: ${strongest.label} (${strongest.value}).`, `Weakest: ${weakest.label} (${weakest.value}).`);
    }
  }
  if (known.length === 0) return null;
  if (unknown.length > 0) parts.push(`Not measured: ${unknown.join(", ")}.`);
  return parts.length > 0 ? parts.join(" ") : null;
}

export interface CrmUpsertResult {
  /** The HubSpot object id. Stored in `external_ids` so the next push is an update. */
  id: string;
  /** True when this call created the object; false when it updated one found by search. */
  created: boolean;
}

/**
 * What the customer's own CRM already says about a company, before a first
 * cold email. Deals Huntloop pushed itself do not count as "open": they are
 * the outreach, not a reason to stop it.
 */
export interface CrmStanding {
  companyId: string;
  standing: "customer" | "open_deal" | "known";
}

export interface CrmDealStage {
  stageId: string;
  stageLabel: string | null;
  /** HubSpot's own "is this deal closed" flags, when the pipeline exposes them. */
  isClosed: boolean;
  isWon: boolean;
}

export type CrmErrorReason = "not_connected" | "unauthorized" | "rate_limited" | "failed";

export class CrmError extends Error {
  readonly reason: CrmErrorReason;
  readonly retryable: boolean;
  readonly httpStatus: number | null;

  constructor(
    message: string,
    options: { reason: CrmErrorReason; retryable?: boolean; httpStatus?: number | null },
  ) {
    super(message);
    this.name = "CrmError";
    this.reason = options.reason;
    this.retryable = options.retryable ?? options.reason === "rate_limited";
    this.httpStatus = options.httpStatus ?? null;
  }
}
