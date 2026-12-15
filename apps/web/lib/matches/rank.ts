import type { Priority } from "@huntloop/ui";

/**
 * Which opportunities to start with, and why these: the order of the Matches
 * page.
 *
 * Not a second score. The qualifier's score is the base, and this moves a
 * company a little for four things the score does not weigh: how fresh the
 * reason is, whether there is a person to write to, whether it touches what
 * the project says is coming up, and whether meetings with companies like it
 * were worth it. Every move has a sentence, so the order can be checked.
 */

export interface MatchCandidate {
  id: string;
  company: string;
  domain: string;
  industry: string | null;
  place: string | null;
  priority: Priority;
  score: number | null;
  trigger: { label: string; date: string | null } | null;
  person: { name: string; title: string | null } | null;
  whyNow: string | null;
  problem: string | null;
  /** What this company would use it for, and get from talking (`potential_use_case`). */
  theyGet: string | null;
  priorityReason: string;
}

export interface MatchContext {
  /** The brief's "What's coming up" and "What you want next". */
  plans: string[];
  /** Per industry, how meetings went (`meeting-review`). */
  meetings: ReadonlyMap<string, MeetingTally>;
  now: Date;
}

export interface MeetingTally {
  worth: number;
  not: number;
}

export interface MatchReason {
  kind: "fit" | "timing" | "person" | "plan" | "history";
  text: string;
}

export interface Match extends MatchCandidate {
  reasons: MatchReason[];
  rank: number;
}

export const MAX_MATCHES = 10;
const FRESH_DAYS = 30;
const DAY = 24 * 3600_000;
/** An unscored company starts where its priority would put it. */
const BASE: Record<Priority, number> = { hot: 80, warm: 60, watch: 35, ignore: 0 };
const LIFT: Record<Priority, number> = { hot: 15, warm: 5, watch: 0, ignore: 0 };
/** Meetings with one kind of company before they say anything about the kind. */
export const MIN_MEETINGS = 2;

export const industryKey = (v: string | null | undefined) => (v ?? "").trim().toLowerCase();

/** Words too common in a business sentence to mean two texts are about one thing. */
const COMMON = new Set(
  ("about after again against before being between business businesses company companies could customer customers every first " +
    "from going have help into launch launching market markets meeting meetings month months more need needs next other product " +
    "products quarter sales selling service services should since soon start system systems team teams than that their them then " +
    "there these they this those through time using want week weeks what when where which while will with without work would year years your").split(" "),
);

/** The qualifier's "Not established." is an absence, not something to show as a conclusion. */
export const established = (text: string | null | undefined): string | null =>
  text && !/^\s*(not established|unknown|none|n\/a)\.?\s*$/i.test(text) ? text : null;

const words = (text: string) =>
  new Set(
    text
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length >= 5 && !COMMON.has(w)),
  );

/**
 * What a company shares with the project's plans, or null. A named place or
 * industry is enough by itself; in prose it takes two words, because one is
 * usually chance.
 */
export function planOverlap(c: MatchCandidate, plans: string[]): string | null {
  const plan = words(plans.join(" "));
  if (plan.size === 0) return null;
  const named = [...words([c.place, c.industry].filter(Boolean).join(" "))].find((w) => plan.has(w));
  if (named) return named;
  const shared = [...words([c.whyNow, c.problem, c.trigger?.label, c.theyGet].filter(Boolean).join(" "))].filter((w) => plan.has(w));
  return shared.length >= 2 ? shared.slice(0, 3).join(", ") : null;
}

export function rankMatches(candidates: readonly MatchCandidate[], context: MatchContext): Match[] {
  return candidates
    .filter((c) => c.priority !== "ignore")
    .map((c): Match => {
      const reasons: MatchReason[] = [{ kind: "fit", text: c.priorityReason }];
      let rank = (c.score ?? BASE[c.priority]) + LIFT[c.priority];

      const age = c.trigger?.date ? (context.now.getTime() - Date.parse(c.trigger.date)) / DAY : NaN;
      if (c.trigger && Number.isFinite(age) && age >= 0 && age <= FRESH_DAYS) {
        rank += 10;
        const days = Math.floor(age);
        reasons.push({ kind: "timing", text: `${c.trigger.label} ${days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`}.` });
      }
      if (c.person) {
        rank += 6;
        reasons.push({ kind: "person", text: `${c.person.name}${c.person.title ? `, ${c.person.title},` : ""} is the person to write to.` });
      }
      const shared = planOverlap(c, context.plans);
      if (shared) {
        rank += 8;
        reasons.push({ kind: "plan", text: `Touches what you said is coming up: ${shared}.` });
      }
      const tally = context.meetings.get(industryKey(c.industry));
      if (tally && tally.worth + tally.not >= MIN_MEETINGS && tally.worth !== tally.not) {
        const total = tally.worth + tally.not;
        const good = tally.worth > tally.not;
        rank += good ? 6 : -8;
        reasons.push({
          kind: "history",
          text: good
            ? `${tally.worth} of your ${total} meetings in ${c.industry} were worth it.`
            : `${tally.worth === 0 ? "None" : `Only ${tally.worth}`} of your ${total} meetings in ${c.industry} were worth it.`,
        });
      }
      return { ...c, reasons, rank: Math.round(rank * 10) / 10 };
    })
    .sort((a, b) => b.rank - a.rank || a.company.localeCompare(b.company) || a.id.localeCompare(b.id))
    .slice(0, MAX_MATCHES);
}
