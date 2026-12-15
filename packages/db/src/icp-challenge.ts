/**
 * Questions a careful colleague would ask about a customer profile.
 *
 * `scoreIcp` says which fields are empty. This says when a filled-in profile
 * is too broad to act on, or narrower than the business has evidence for yet.
 * Counts and presence checks only, each with the thing it noticed, so a person
 * can see why it was raised and disagree. It never blocks a save, and it goes
 * quiet as soon as the profile answers it.
 */

export interface IcpForChallenge {
  segments: string[];
  industries?: string[];
  sizes: string[];
  regions: string[];
  triggers: string[];
  exclusions: string[];
  exampleCompanies: string[];
  /** How many buyer roles are on file. Null when the screen cannot know yet. */
  personas: number | null;
}

export interface BusinessForChallenge {
  /** Customers, numbers and results the product can point to. */
  proofPoints: string[];
  /** "What the other side gets", from the project brief. */
  otherSide: string | null;
}

export type ChallengeKind = "broad" | "early";

export interface IcpChallenge {
  id: string;
  kind: ChallengeKind;
  /** What was noticed, as a plain sentence. */
  finding: string;
  /** What to do about it. */
  suggestion: string;
  /** Where to do it. */
  fix: "profile" | "people" | "brief";
}

/** More markets than one message can speak to. */
export const MAX_FOCUSED_SEGMENTS = 4;
export const MAX_FOCUSED_SIZES = 3;
export const MAX_FOCUSED_REGIONS = 3;

/** The lower bound of a size band ("201–1,000", "5000+"), or null. */
function lowerBound(band: string): number | null {
  const m = /\d[\d,. ]*/.exec(band);
  if (!m) return null;
  const n = Number(m[0].replace(/[^\d]/g, ""));
  return Number.isFinite(n) ? n : null;
}

const list = (values: string[]) => values.map((v) => v.trim()).filter(Boolean);
const EVERYWHERE = /^(global|worldwide|anywhere|everywhere|all regions?)$/i;
const ANYONE = /^(any|all|every|everyone|anyone|any (company|business)|all (companies|businesses|industries)|b2b|companies|businesses|startups?|smbs?|enterprises?)$/i;

export function challengeIcp(icp: IcpForChallenge, business: BusinessForChallenge): IcpChallenge[] {
  const segments = list([...icp.segments, ...(icp.industries ?? [])]);
  const sizes = list(icp.sizes);
  const regions = list(icp.regions);
  const proof = list(business.proofPoints);
  const out: IcpChallenge[] = [];

  /* ── Too broad ── */
  const vague = segments.filter((s) => ANYONE.test(s));
  if (segments.length === 0) {
    out.push({
      id: "no-segment",
      kind: "broad",
      finding: "No market is named, so every company is a possible match.",
      suggestion: "Name the one market where you would most like ten conversations.",
      fix: "profile",
    });
  } else if (vague.length > 0) {
    out.push({
      id: "vague-segment",
      kind: "broad",
      finding: `“${vague[0]}” describes most companies.`,
      suggestion: "Say what they do, such as “freight brokers” or “payroll software”.",
      fix: "profile",
    });
  } else if (segments.length > MAX_FOCUSED_SEGMENTS) {
    out.push({
      id: "many-segments",
      kind: "broad",
      finding: `This names ${segments.length} markets. They rarely share a problem, so one message cannot speak to all of them.`,
      suggestion: "Keep the one or two you know best here, and add another profile for the rest.",
      fix: "profile",
    });
  }

  if (sizes.length === 0 || sizes.length > MAX_FOCUSED_SIZES) {
    out.push({
      id: "any-size",
      kind: "broad",
      finding: sizes.length === 0 ? "Any company size counts as a fit." : `${sizes.length} size bands are ticked, from very small to very large companies.`,
      suggestion: "Pick the bands where somebody has both the problem and the budget.",
      fix: "profile",
    });
  }

  if (regions.length === 0 || regions.some((r) => EVERYWHERE.test(r)) || regions.length > MAX_FOCUSED_REGIONS) {
    out.push({
      id: "any-region",
      kind: "broad",
      finding: regions.length > MAX_FOCUSED_REGIONS ? `${regions.length} regions are ticked.` : "Companies anywhere in the world count as a fit.",
      suggestion: "Start where you can sell, support and invoice today.",
      fix: "profile",
    });
  }

  if (list(icp.triggers).length === 0) {
    out.push({
      id: "no-trigger",
      kind: "broad",
      finding: "Nothing says when a company needs you, so Huntloop can find who fits but not who to contact now.",
      suggestion: "Add an event you have seen come before a purchase, such as a new law or a new office.",
      fix: "profile",
    });
  }

  if (icp.personas === 0) {
    out.push({
      id: "no-buyer",
      kind: "broad",
      finding: "No buyer is named, so Huntloop picks the person to contact by guesswork.",
      suggestion: "Add the job title of the person who feels the problem.",
      fix: "people",
    });
  }

  /* ── Too early ── */
  const largest = Math.max(0, ...sizes.map((s) => lowerBound(s) ?? 0));
  if (largest >= 1000 && proof.length === 0) {
    out.push({
      id: "large-without-proof",
      kind: "early",
      finding: "This aims at companies with over 1,000 people, and there is no customer or result on file to show them.",
      suggestion: "Add proof you can point to, or start with smaller companies that decide faster.",
      fix: "brief",
    });
  } else if (proof.length === 0 && list(icp.exampleCompanies).length === 0) {
    out.push({
      id: "untested",
      kind: "early",
      finding: "There is no customer, result or example company behind this profile yet, so treat it as a guess.",
      suggestion: "Name two or three companies that are obviously right. Huntloop widens the search from what they share.",
      fix: "profile",
    });
  }

  if (!business.otherSide?.trim()) {
    out.push({
      id: "no-other-side",
      kind: "early",
      finding: "Nothing says what a company gets from talking to you, so every message can only ask for time.",
      suggestion: "Say what they walk away with after a first conversation.",
      fix: "brief",
    });
  }

  return out;
}
