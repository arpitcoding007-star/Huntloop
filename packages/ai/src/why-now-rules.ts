/**
 * "Why now", worked out by rules instead of a model (plan P1-3).
 *
 * The rules decide whether there is anything recent to reason about
 * (`recentClaims`), check that a model's reason rests on it
 * (`restsOnRecentClaim`), and answer alone when no model can. They match words,
 * so they can say that something changed but not always why it matters: that is
 * the model's half (`apps/web/lib/ai/why-now.ts`).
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
 *   · "No reason today" is the default. A reason needs a fact filed with the
 *     date it happened, or a trigger-like claim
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

/** A month in full or cut short: "November", "Nov", "Nov.", "Sept". */
const MONTH = MONTHS.map((m) => (m === "may" ? m : `${m}|${m.slice(0, 3)}${m === "september" ? "t?" : ""}\\.?`)).join("|");
const monthIndex = (written: string) => MONTHS.findIndex((m) => m.slice(0, 3) === written.slice(0, 3).toLowerCase());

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
  const dayMonth = text.match(new RegExp(`\\b(\\d{1,2}) (${MONTH}),? (20\\d{2})\\b`, "i"));
  if (dayMonth) {
    const d = new Date(Date.UTC(+dayMonth[3]!, monthIndex(dayMonth[2]!), +dayMonth[1]!));
    return { date: d, label: labelOf(d, true), precise: true };
  }
  const monthDay = text.match(new RegExp(`\\b(${MONTH}) (\\d{1,2}),? (20\\d{2})\\b`, "i"));
  if (monthDay) {
    const d = new Date(Date.UTC(+monthDay[3]!, monthIndex(monthDay[1]!), +monthDay[2]!));
    return { date: d, label: labelOf(d, true), precise: true };
  }
  const monthYear = text.match(new RegExp(`\\b(${MONTH}) (20\\d{2})\\b`, "i"));
  if (monthYear) {
    // Month only: the first of the month, so age is never understated.
    const d = new Date(Date.UTC(+monthYear[2]!, monthIndex(monthYear[1]!), 1));
    return { date: d, label: labelOf(d, false), precise: false };
  }
  return null;
}

/**
 * What kind of thing happened, by the words that say so. A trigger and a claim
 * are about the same thing only when they share a kind: "Launching a
 * stablecoin" and "announced custody of its stablecoin reserves" share words
 * and nothing else.
 */
const KINDS: Record<string, RegExp> = {
  funding: /\b(rais(?:e|es|ed|ing)|fund(?:ing|ed)|series [a-f]|seed round|investment round)\b/,
  hiring: /\b(hir(?:e|es|ed|ing)|recruit\w*|vacanc\w*|job|jobs|posted a role|open role|headcount)\b/,
  leadership: /\b(appoint\w*|joins|joined as|new (?:ceo|cto|cfo|coo|ciso|vp|head|chief)|named|chief \w+ officer)\b/,
  launch: /\b(launch\w*|unveil\w*|introduc\w*|releas\w*|roll(?:s|ed|ing)? out|rollout|goes live|went live|now live|deploy\w*|issu(?:e|es|ed|ing))\b/,
  expansion: /\b(expan\w*|open(?:s|ed|ing)?|enter(?:s|ed|ing)?|extend\w*)\b/,
  partnership: /\b(partner\w*|collaborat\w*|alliance|teams? up|signed an? (?:mou|agreement))\b/,
  acquisition: /\b(acqui\w*|merg(?:e|es|ed|er|ing)|bought)\b/,
  regulatory: /\b(\w*licen[cs]\w*|approv\w*|authori[sz]\w*|certif\w*|accredit\w*)\b/,
  incident: /\b(breach\w*|incident|outage|hack\w*|exploit\w*|vulnerabilit\w*)\b/,
  replacing: /\b(replac\w*|migrat\w*|switch\w*|chang(?:e|es|ed|ing) of|moving (?:to|from))\b/,
  layoffs: /\b(layoffs?|laid off|cut(?:s|ting)? (?:staff|jobs)|redundanc\w*)\b/,
};
const kindsIn = (text: string): Set<string> => new Set(Object.keys(KINDS).filter((k) => KINDS[k]!.test(norm(text))));

/** A trigger's kinds. In "Hiring for compliance" the hiring is what happens and compliance is what for. */
function triggerKinds(trigger: string): Set<string> {
  const kinds = kindsIn(trigger);
  return kinds.has("hiring") ? new Set(["hiring"]) : kinds;
}

const sameWord = (a: string, b: string) => a === b || (a.length >= 5 && b.length >= 5 && a.slice(0, 5) === b.slice(0, 5));

/**
 * The tracked trigger a claim names, when it names one: the same kind of
 * event, about the same thing. A trigger that is only a kind ("Raised a funding
 * round") needs no more than that. One that names no kind falls back to two
 * shared words. The most shared words win.
 */
export function matchedTrigger(claim: string, triggers: string[]): string | null {
  const have = words(claim);
  const happened = kindsIn(claim);
  let best: { trigger: string; hits: number } | null = null;
  for (const trigger of triggers) {
    const all = [...new Set(words(trigger))];
    if (!all.length) continue;
    const kinds = triggerKinds(trigger);
    if (kinds.size && ![...kinds].some((k) => happened.has(k))) continue;
    /* What the event is about: the words left when the ones naming its kind are taken out. */
    const about = kinds.size ? all.filter((w) => !GENERIC.has(w) && ![...kinds].some((k) => KINDS[k]!.test(w))) : all;
    const hits = about.filter((w) => have.some((h) => sameWord(h, w))).length;
    const needed = kinds.size ? Math.min(1, about.length) : Math.min(2, about.length);
    if (hits >= needed && (!best || hits > best.hits)) best = { trigger, hits };
  }
  return best?.trigger ?? null;
}

/** Words a trigger is padded with. Sharing one says nothing about the event. */
const GENERIC = new Set(["round", "another", "first", "major", "recent", "recently", "someone", "their", "market", "markets", "provider", "programme", "program", "asset", "assets", "digital", "product", "products", "platform", "service", "services", "solution", "solutions", "business", "manager", "senior", "director", "role", "regulatory", "official"]);

/** Whether a claim already gives its own date, so the answer does not say it twice. */
function says(claim: string, dated: Dated): boolean {
  const written = eventDateOf({ claim, kind: "fact", confidence: null, sourceUrl: null, excerpt: null });
  return written !== null && (written.precise || !dated.precise) && labelOf(written.date, dated.precise) === dated.label;
}

/**
 * A fact filed with its own event date is something that happened, whatever
 * words it uses. A job posting is dated too, and is a reason only when hiring
 * is something the workspace tracks.
 */
function isFiledEvent(e: DatedEvidence): boolean {
  return e.kind === "fact" && Boolean(e.eventDate) && !kindsIn(e.claim).has("hiring");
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

/** Whether a date is recent enough to be a reason today, and not still to come. */
function isRecent(dated: Dated | null, now: Date): dated is Dated {
  if (!dated) return false;
  const ageDays = Math.floor((now.getTime() - dated.date.getTime()) / 86_400_000);
  return ageDays >= -1 && ageDays <= STALE_AFTER_DAYS;
}

/** The established claims that say when something happened, and it was recently. With none, there is nothing to ask a model. */
export function recentClaims(evidence: DatedEvidence[], now: Date = new Date()): DatedEvidence[] {
  return evidence.filter((e) => e.kind !== "unknown" && Boolean(e.claim.trim()) && isRecent(eventDateOf(e), now));
}

/** Whether a reason cites at least one of them. Fit, undated facts and old news are not timing. */
export function restsOnRecentClaim(whyNow: WhyNow, evidence: DatedEvidence[], now: Date = new Date()): boolean {
  const recent = new Set(recentClaims(evidence, now).map((e) => norm(e.claim)));
  return whyNow.basedOn.some((c) => recent.has(norm(c)));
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
    const trigger = matchedTrigger(e.claim, input.icp.triggers);
    if (!trigger && !isChange(e.claim) && !isFiledEvent(e)) continue;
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
    : "It is not one of the buying triggers you track, so check that it matters for what you sell.";
  const also = fresh.length > 1 ? ` ${fresh.length - 1} more recent change${fresh.length > 2 ? "s" : ""} on file point${fresh.length > 2 ? "" : "s"} the same way.` : "";
  const urgency = horizonOf(lead.ageDays);

  return {
    hasReason: true,
    reason: `${what}${says(what, lead.dated) ? "" : ` (${lead.dated.label})`}. ${why}${also} ${HORIZON_TEXT[urgency]}`,
    urgency,
    confidence,
    basedOn,
  };
}
