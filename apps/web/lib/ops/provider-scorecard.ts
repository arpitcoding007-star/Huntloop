import { MIN_SEGMENT } from "../performance/compute";

/**
 * Provider scorecard — ML-14.
 *
 * "Which data provider is accurate" is usually answered by the provider's own
 * sales page. This answers it from the workspace's own ledger: for each
 * provider over the last SCORECARD_DAYS, what it was asked, what it answered,
 * what the answers cost, and — for the addresses it supplied — how many were
 * confirmed and how many later bounced.
 *
 * ── Where each number comes from ─────────────────────────────────────────
 *
 * Calls, answers, empties, failures, credits: `provider_calls` (0011), every
 * capability summed per provider. A cache hit and a refusal are not calls the
 * provider answered, so they are counted apart and left out of the answer
 * rate's denominator — the same rule the 24-hour panel uses for failures.
 *
 * Addresses: email `contact_points` whose `provider` is this provider and that
 * were stored in the window. Both writers (`rank-contacts`, `enrich-person`)
 * record `result.meta.provider`, the same name the ledger records.
 *
 * Confirmed: `provider_verified` or `deliverable`, as the address stands now.
 * A bounce flips an address to `undeliverable` (`sync-mailbox.ts`), so an
 * address that was confirmed and then bounced counts as bounced, not
 * confirmed — the later fact wins.
 *
 * Bounced: the address is suppressed with `source = 'bounce'`. That is the one
 * place every bounce lands, whichever way it was learned.
 *
 * Below MIN_SEGMENT the rates are null: counts, and no verdict.
 */

export const SCORECARD_DAYS = 30;

export interface ScorecardInput {
  calls: { provider: string; outcome: string; credits: number }[];
  /** Email contact points stored in the window. */
  addresses: { provider: string | null; value: string; status: string | null }[];
  /** Lower-cased addresses suppressed because they bounced. */
  bounced: Set<string>;
}

export interface ProviderScore {
  provider: string;
  /** Every ledger row: live calls, cache hits and refusals. */
  calls: number;
  answered: number;
  empty: number;
  failed: number;
  cacheHits: number;
  refused: number;
  credits: number;
  /** answered ÷ (answered + empty + failed); null below MIN_SEGMENT live calls. */
  answerRate: number | null;
  addresses: number;
  confirmed: number;
  bounced: number;
  /** ÷ addresses; null below MIN_SEGMENT addresses. */
  confirmedRate: number | null;
  bounceRate: number | null;
}

const ANSWERED = new Set(["ok", "partial"]);
const FAILED = new Set(["failed", "rate_limited"]);
const CONFIRMED = new Set(["provider_verified", "deliverable"]);

export function providerScorecard(input: ScorecardInput): ProviderScore[] {
  const scores = new Map<string, ProviderScore>();
  const of = (provider: string) => {
    let s = scores.get(provider);
    if (!s) {
      s = {
        provider,
        calls: 0,
        answered: 0,
        empty: 0,
        failed: 0,
        cacheHits: 0,
        refused: 0,
        credits: 0,
        answerRate: null,
        addresses: 0,
        confirmed: 0,
        bounced: 0,
        confirmedRate: null,
        bounceRate: null,
      };
      scores.set(provider, s);
    }
    return s;
  };

  for (const c of input.calls) {
    const s = of(c.provider);
    s.calls++;
    s.credits += Number.isFinite(c.credits) ? c.credits : 0;
    if (ANSWERED.has(c.outcome)) s.answered++;
    else if (c.outcome === "empty") s.empty++;
    else if (FAILED.has(c.outcome)) s.failed++;
    else if (c.outcome === "cache_hit") s.cacheHits++;
    else if (c.outcome === "refused") s.refused++;
  }

  for (const a of input.addresses) {
    // An address with no recorded provider was typed or imported: no provider to score.
    if (!a.provider) continue;
    const s = of(a.provider);
    s.addresses++;
    if (input.bounced.has(a.value.trim().toLowerCase())) s.bounced++;
    else if (a.status && CONFIRMED.has(a.status)) s.confirmed++;
  }

  for (const s of scores.values()) {
    const live = s.answered + s.empty + s.failed;
    s.answerRate = live >= MIN_SEGMENT ? s.answered / live : null;
    if (s.addresses >= MIN_SEGMENT) {
      s.confirmedRate = s.confirmed / s.addresses;
      s.bounceRate = s.bounced / s.addresses;
    }
  }

  return [...scores.values()].sort((a, b) => b.calls - a.calls || b.addresses - a.addresses || a.provider.localeCompare(b.provider));
}
