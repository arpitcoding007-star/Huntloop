/**
 * "Why now", worked out by rules instead of a model (plan P1-3).
 *
 * `explain_why_now` asked Opus one narrow question: did something specific,
 * dated and relevant change? Every part of that question is checkable without
 * a model. A claim either carries a date or it does not; a date is either
 * recent or it is not; a claim either names one of the buying triggers the
 * workspace tracks or it does not. So this answers it from the evidence alone,
 * at no cost, and the same evidence always gives the same answer.
 *
 * The rules keep everything the model task enforced:
 *
 *   · "No reason today" is the default. A reason needs a trigger-like claim
 *     (one naming a tracked trigger, or a change word such as raised, hired,
 *     launched) with a date inside the last 120 days.
 *   · Unknowns never count. They record what was not established.
 *   · An IGNORE verdict has no timing: fit decides first.
 *   · Every reason cites the exact claims it rests on.
 *   · No relative time in the text, so a saved answer never goes stale while
 *     reading as current. Dates are written out.
 *
 * Dates come from the evidence's `eventDate` when there is one, otherwise from
 * a date written in the claim itself ("in March 2026", "2026-03-14"), which is
 * how the qualifier is told to write them.
 */
import type { Confidence } from "./claims.ts";
import { groundableClaims, type Urgency, type WhyNow, type WhyNowInput } from "./tasks/explain-why-now.ts";
import type { QualificationEvidence } from "./tasks/qualify-opportunity.ts";

/** Evidence as the rules read it: the qualifier's shape, plus a date when the store has one. */
export type DatedEvidence = QualificationEvidence & { eventDate?: string | null };

export interface WhyNowRulesInput extends Omit<WhyNowInput, "evidence"> {
  evidence: DatedEvidence[];
}

/** Older than this, a change no longer makes contact urgent. */
const STALE_AFTER_DAYS = 120;

/** Words that mark a claim as describing a change rather than a standing fact. */
const CHANGE_WORDS = [
  "raised", "raises", "funding", "funded", "series a", "series b", "series c", "seed round",
  "hired", "hires", "hiring", "appointed", "appoints", "joined as", "new head", "new vp", "new cto", "new ceo",
  "launched", "launches", "launching", "announced", "announces", "unveiled", "introduced",
  "acquired", "acquires", "acquisition", "merged", "partnership", "partnered",
  "expanding", "expands", "expanded", "opened", "opens", "entering",
  "migrating", "migration", "replacing", "rfp", "tender", "request for proposal",
  "certification", "audit", "compliance deadline", "regulation", "deadline",
  "pilot", "production", "rollout", "rolling out", "scaling",
  "exploring", "evaluating", "considering", "plans to", "planning to", "looking for",
];

const STOP = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "their", "they", "have", "has", "been",
  "about", "over", "more", "than", "when", "what", "which", "who", "new", "company", "companies", "team",
]);

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const MONTH_NAMES = MONTHS.map((m) => m[0]!.toUpperCase() + m.slice(1));

interface Dated {
  date: Date;
  /** "14 March 2026" when the day is known, "March 2026" when only the month is. */
  label: string;
  precise: boolean;
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

function words(s: string): string[] {
  return norm(s)
    .replace(/[^a-z0-9 ]/g, " ")
    .split(" ")
    .filter((w) => w.length >= 4 && !STOP.has(w));
}

function labelOf(d: Date, precise: boolean): string {
  const month = MONTH_NAMES[d.getUTCMonth()]!;
  return precise ? `${d.getUTCDate()} ${month} ${d.getUTCFullYear()}` : `${month} ${d.getUTCFullYear()}`;
}

/** The date a claim's event happened, from the stored date or the claim's own words. */
export function eventDateOf(e: DatedEvidence): Dated | null {
  if (e.eventDate) {
    const d = new Date(e.eventDate);
    if (!Number.isNaN(d.getTime())) return { date: d, label: labelOf(d, true), precise: true };
  }
  const text = `${e.claim} ${e.excerpt ?? ""}`;
  const iso = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) {
    const d = new Date(Date.UTC(+iso[1]!, +iso[2]! - 1, +iso[3]!));
    if (!Number.isNaN(d.getTime()) && d.getUTCMonth() === +iso[2]! - 1) return { date: d, label: labelOf(d, true), precise: true };
  }
  const dayMonth = text.match(new RegExp(`\\b(\\d{1,2}) (${MONTHS.join("|")}) (20\\d{2})\\b`, "i"));
  if (dayMonth) {
    const d = new Date(Date.UTC(+dayMonth[3]!, MONTHS.indexOf(dayMonth[2]!.toLowerCase()), +dayMonth[1]!));
    return { date: d, label: labelOf(d, true), precise: true };
  }
  const monthDay = text.match(new RegExp(`\\b(${MONTHS.join("|")}) (\\d{1,2}),? (20\\d{2})\\b`, "i"));
  if (monthDay) {
    const d = new Date(Date.UTC(+monthDay[3]!, MONTHS.indexOf(monthDay[1]!.toLowerCase()), +monthDay[2]!));
    return { date: d, label: labelOf(d, true), precise: true };
  }
  const monthYear = text.match(new RegExp(`\\b(${MONTHS.join("|")}) (20\\d{2})\\b`, "i"));
  if (monthYear) {
    // Month only: the first of the month, so age is never understated.
    const d = new Date(Date.UTC(+monthYear[2]!, MONTHS.indexOf(monthYear[1]!.toLowerCase()), 1));
    return { date: d, label: labelOf(d, false), precise: false };
  }
  return null;
}

/** The tracked trigger a claim names, when it names one: most shared significant words wins, two at least (or one for a one-word trigger). */
export function matchedTrigger(claim: string, triggers: string[]): string | null {
  const have = new Set(words(claim));
  let best: { trigger: string; hits: number } | null = null;
  for (const trigger of triggers) {
    const want = [...new Set(words(trigger))];
    if (!want.length) continue;
    const hits = want.filter((w) => have.has(w) || [...have].some((h) => h.startsWith(w.slice(0, 5)) && w.length >= 5)).length;
    if (hits >= Math.min(2, want.length) && (!best || hits > best.hits)) best = { trigger, hits };
  }
  return best?.trigger ?? null;
}

function isChange(claim: string): boolean {
  const text = ` ${norm(claim)} `;
  return CHANGE_WORDS.some((w) => text.includes(` ${w}`));
}

function horizonOf(ageDays: number): Urgency {
  if (ageDays <= 10) return "this_week";
  if (ageDays <= 45) return "this_month";
  return "this_quarter";
}

const HORIZON_TEXT: Record<Urgency, string> = {
  this_week: "Worth contacting this week.",
  this_month: "Worth contacting this month.",
  this_quarter: "Worth contacting this quarter.",
};

function watchFor(input: WhyNowRulesInput): string {
  const triggers = input.icp.triggers.map((t) => t.trim()).filter(Boolean).slice(0, 3);
  return triggers.length
    ? `Watch for one of the triggers you track: ${triggers.join("; ")}.`
    : "Watch for a funding round, a senior hire in this area, or a public post naming the problem.";
}

interface Candidate {
  e: DatedEvidence;
  dated: Dated;
  ageDays: number;
  trigger: string | null;
}

/**
 * The answer, from the evidence alone. Same `WhyNow` shape the model task
 * returned, so every screen and the saved column read it unchanged.
 */
export function whyNowFromEvidence(input: WhyNowRulesInput, now: Date = new Date()): WhyNow {
  const none = (reason: string): WhyNow => ({ hasReason: false, reason, urgency: null, confidence: null, basedOn: [] });

  if (!groundableClaims(input as WhyNowInput).length) {
    return none("Nothing has been established about this company yet, so there is nothing that could make contacting them urgent today.");
  }
  if (input.priority === "ignore") {
    return none("Qualified as a poor fit, so timing does not apply: a change at a company that should not be contacted is not a reason to contact it.");
  }

  const day = 86_400_000;
  const candidates: Candidate[] = [];
  for (const e of input.evidence) {
    if (e.kind === "unknown" || !e.claim.trim()) continue;
    const trigger = matchedTrigger(`${e.claim} ${e.excerpt ?? ""}`, input.icp.triggers);
    if (!trigger && !isChange(e.claim)) continue;
    const dated = eventDateOf(e);
    if (!dated) continue;
    const ageDays = Math.floor((now.getTime() - dated.date.getTime()) / day);
    if (ageDays < -1) continue; // a date in the future is a plan, not a change
    candidates.push({ e, dated, ageDays: Math.max(0, ageDays), trigger });
  }

  const fresh = candidates.filter((c) => c.ageDays <= STALE_AFTER_DAYS);
  if (!fresh.length) {
    const latest = [...candidates].sort((a, b) => a.ageDays - b.ageDays)[0];
    if (latest) {
      return none(
        `The latest change on file is from ${latest.dated.label}: ${latest.e.claim.trim().replace(/\.$/, "")}. ` +
          `That is too old to make contact urgent now. ${watchFor(input)}`,
      );
    }
    return none(`Nothing on file is a dated change that makes the problem more pressing than before. ${input.priority === "hot" || input.priority === "warm" ? "The fit is there; the timing is not established. " : ""}${watchFor(input)}`);
  }

  // Strongest first: a tracked trigger beats a generic change, a fact beats an inference, newer beats older.
  fresh.sort(
    (a, b) =>
      Number(Boolean(b.trigger)) - Number(Boolean(a.trigger)) ||
      Number(b.e.kind === "fact") - Number(a.e.kind === "fact") ||
      a.ageDays - b.ageDays,
  );
  const lead = fresh[0]!;
  const confidence: Confidence =
    lead.e.kind !== "fact" ? "low" : lead.trigger && lead.dated.precise ? "high" : lead.trigger || lead.dated.precise ? "medium" : "low";

  const allowed = new Map(groundableClaims(input as WhyNowInput).map((c) => [norm(c), c]));
  const basedOn = [...new Set(fresh.slice(0, 3).map((c) => allowed.get(norm(c.e.claim))).filter((c): c is string => Boolean(c)))];

  const what = lead.e.claim.trim().replace(/\.$/, "");
  const why = lead.trigger
    ? `That is one of the buying triggers you track (${lead.trigger}), so the problem you solve is more pressing for them than it was before.`
    : "A change like this tends to open budget and attention for new tools.";
  const also = fresh.length > 1 ? ` ${fresh.length - 1} more recent change${fresh.length > 2 ? "s" : ""} on file point${fresh.length > 2 ? "" : "s"} the same way.` : "";
  const urgency = horizonOf(lead.ageDays);

  return {
    hasReason: true,
    reason: `${what} (${lead.dated.label}). ${why}${also} ${HORIZON_TEXT[urgency]}`,
    urgency,
    confidence,
    basedOn,
  };
}
