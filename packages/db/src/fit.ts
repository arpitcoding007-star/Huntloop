/**
 * Does this company look like the profile, from what is already on file?
 *
 * The free first pass. A listing, an import or a company's own homepage
 * usually says what it does, where it is and how big it is, and comparing
 * those with the profile is arithmetic. So every company is sorted here, and
 * a model reads only the ones worth reading (`depth.ts`).
 *
 * ── What it may and may not conclude ─────────────────────────────────────
 *
 * It can say a company *conflicts* only on place and size, where the profile
 * and the listing use the same measure. It never says so about what a company
 * does: a profile says "AI infrastructure", the listing says "agent
 * orchestration", and the two may well be the same thing. That is "possible",
 * and it waits behind the plain matches. Nothing is ever dropped without a
 * reason a person can read.
 *
 * It is not a score of the opportunity. It knows nothing about need or timing,
 * so it never writes to `opportunity_scores` and never calls anything hot.
 *
 * Pure: no I/O, no model, safe in the browser.
 */
import { bandsToRange, isExcluded, type Icp } from "./icp.ts";

export interface FitSubject {
  name: string | null;
  domain: string | null;
  industry: string | null;
  country: string | null;
  region: string | null;
  employeeCount: number | null;
  description: string | null;
  businessModel: string | null;
  techStack: readonly string[] | null;
}

export type FitBand = "likely" | "possible" | "unlikely";

export interface Fit {
  band: FitBand;
  /** 0–100, for ordering within a band. Not shown as a score. */
  rank: number;
  /** What matched, in words: "seafood", "in Delhi", "25 people". */
  matched: string[];
  /** What the profile asks and the file does not say. */
  unknown: string[];
  /** Why it is unlikely. Empty unless the band is. */
  conflicts: string[];
}

/** Words that say "a business" rather than which kind. */
export const GENERIC = new Set(
  ("agency agencies and app apps based brand brands business businesses co companies company consultancy corporate customers enterprise enterprises " +
    "firm firms for group in industry limited ltd market markets of office organisation organization organisations organizations platform platforms " +
    "product products provider providers sector seller sellers service services software solution solutions startup startups store stores " +
    "supplier suppliers team teams the tool tools vendor vendors with b2b b2c").split(" "),
);

const fold = (s: string | null | undefined) =>
  (s ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const wordsOf = (s: string) => fold(s).split(/[^\p{L}\p{N}+#.]+/u).map((w) => w.replace(/^\.+|\.+$/g, "")).filter(Boolean);
/** "suppliers", "supplies" and "supplier" are one word here; "bus" stays "bus". */
export const stem = (w: string) =>
  w.length > 4 ? w.replace(/ies$/, "y").replace(/(?<!s)s$/, "").replace(/(ing|er|ers)$/, "") : w;

/** Whether every telling word of `term` is in `have`. A term of generic words needs all of them. */
export function says(have: ReadonlySet<string>, term: string): boolean {
  const all = wordsOf(term).map((w) => [w, stem(w)] as const);
  if (!all.length) return false;
  const telling = all.filter(([w]) => !GENERIC.has(w));
  return (telling.length ? telling : all).every(([, s]) => have.has(s));
}

/* ── Places ──────────────────────────────────────────────────────────────── */

const EUROPE =
  "albania austria belgium bosnia bulgaria croatia cyprus czechia denmark estonia finland france germany greece hungary iceland ireland italy kosovo latvia liechtenstein lithuania luxembourg malta moldova monaco montenegro netherlands norway poland portugal romania serbia slovakia slovenia spain sweden switzerland ukraine united-kingdom";
const AREAS: Record<string, string> = {
  europe: EUROPE,
  eu: EUROPE.replace(/\b(albania|bosnia|iceland|kosovo|liechtenstein|moldova|monaco|montenegro|norway|serbia|switzerland|ukraine|united-kingdom)\b/g, ""),
  emea: `${EUROPE} bahrain egypt israel jordan kenya kuwait morocco nigeria oman qatar saudi-arabia south-africa turkey united-arab-emirates`,
  "north america": "united-states canada mexico",
  apac: "australia bangladesh china hong-kong india indonesia japan malaysia new-zealand pakistan philippines singapore south-korea sri-lanka taiwan thailand vietnam",
  asia: "bangladesh china hong-kong india indonesia japan malaysia pakistan philippines singapore south-korea sri-lanka taiwan thailand vietnam",
  "latin america": "argentina bolivia brazil chile colombia costa-rica ecuador guatemala mexico panama paraguay peru uruguay venezuela",
  "middle east": "bahrain egypt israel jordan kuwait lebanon oman qatar saudi-arabia turkey united-arab-emirates",
  africa: "algeria egypt ethiopia ghana ivory-coast kenya morocco nigeria rwanda senegal south-africa tanzania tunisia uganda",
};
const AREA_NAMES: Record<string, string> = { "european union": "eu", latam: "latin america", "south america": "latin america", mena: "middle east", "asia pacific": "apac", "asia-pacific": "apac" };
const ANYWHERE = new Set(["global", "worldwide", "anywhere", "international", "remote"]);
const COUNTRY_NAMES: Record<string, string> = {
  us: "united-states", usa: "united-states", "u.s": "united-states", "u.s.": "united-states", "united states of america": "united-states",
  uk: "united-kingdom", gb: "united-kingdom", "great britain": "united-kingdom", britain: "united-kingdom", england: "united-kingdom",
  uae: "united-arab-emirates", "czech republic": "czechia", holland: "netherlands", korea: "south-korea", "republic of korea": "south-korea",
  in: "india", de: "germany", fr: "france", es: "spain", it: "italy", nl: "netherlands", ie: "ireland", ca: "canada", au: "australia", sg: "singapore", ae: "united-arab-emirates", pt: "portugal", se: "sweden", ch: "switzerland",
};
const COUNTRIES = new Set(Object.values(AREAS).join(" ").split(/\s+/).filter(Boolean));

function countryKey(value: string | null | undefined): string | null {
  const v = fold(value).trim();
  if (!v) return null;
  const key = COUNTRY_NAMES[v] ?? v.replace(/\s+/g, "-");
  return COUNTRIES.has(key) ? key : null;
}

type Answer = "yes" | "no" | "unknown";

/** "Delhi, India", "Europe", "UK". "no" only when both sides name a country we know. */
function inPlace(subject: FitSubject, place: string): Answer {
  const wanted = fold(place).trim();
  if (!wanted) return "unknown";
  if (ANYWHERE.has(wanted)) return "yes";
  const country = countryKey(subject.country);
  const area = AREAS[AREA_NAMES[wanted] ?? wanted];
  if (area) return country ? (area.split(/\s+/).includes(country) ? "yes" : "no") : "unknown";

  const parts = wanted.split(",").map((p) => p.trim()).filter(Boolean);
  const wantedCountry = countryKey(parts.at(-1));
  if (wantedCountry && parts.length === 1) return country ? (country === wantedCountry ? "yes" : "no") : "unknown";

  /* A city or state. The listing rarely has the city, so only the country can rule it out. */
  const near = wordsOf([subject.region, subject.country].filter(Boolean).join(" ")).join(" ");
  if (near && ` ${near} `.includes(` ${wordsOf(parts[0]!).join(" ")} `)) return "yes";
  return wantedCountry && country && country !== wantedCountry ? "no" : "unknown";
}

/* ── The comparison ──────────────────────────────────────────────────────── */

/** A listed head count is an estimate, so a near miss is not a conflict. */
const SIZE_SLACK = 2;

const WEIGHT = { what: 50, where: 25, size: 15, tech: 10 } as const;

export function fitCompany(subject: FitSubject, icp: Icp): Fit {
  const out: Fit = { band: "possible", rank: 0, matched: [], unknown: [], conflicts: [] };
  const c = icp.criteria;

  const excluded = isExcluded({ ...subject, techStack: subject.techStack ?? [] }, icp.exclusions);
  if (excluded.excluded) return { ...out, band: "unlikely", conflicts: [excluded.reason ?? "On your not-a-fit list."] };

  let asked = 0;
  let earned = 0;
  const part = (weight: number, value: Answer) => {
    asked += weight;
    earned += value === "yes" ? weight : value === "unknown" ? weight * 0.4 : 0;
  };

  /* What it does. */
  const whats = [...(c.segments ?? []), ...(c.industries ?? []), ...(c.keywords ?? [])];
  let what: Answer = "unknown";
  if (whats.length) {
    const about = [subject.industry, subject.description, subject.businessModel].filter(Boolean).join(" ");
    const text = new Set(wordsOf([about, subject.name].filter(Boolean).join(" ")).map(stem));
    const hits = [...new Set(whats.filter((t) => says(text, t)).map((t) => t.trim()))];
    if (hits.length) {
      what = "yes";
      out.matched.push(...hits.slice(0, 3));
    } else {
      out.unknown.push(about ? "whether it does what you look for" : "what it does");
    }
    /* Words that differ rank below no words at all: something is known, and it isn't this. */
    part(WEIGHT.what, what);
    if (what === "unknown" && about) earned -= WEIGHT.what * 0.2;
  }

  /* Where it is. One place is enough; a conflict needs every place to say no. */
  const places = c.regions ?? [];
  if (places.length) {
    const answers = places.map((p) => inPlace(subject, p));
    const at = answers.indexOf("yes");
    const where: Answer = at >= 0 ? "yes" : answers.every((a) => a === "no") ? "no" : "unknown";
    if (where === "yes") out.matched.push(`in ${subject.region && !ANYWHERE.has(fold(places[at]).trim()) ? subject.region : (subject.country ?? places[at])}`);
    else if (where === "no") out.conflicts.push(`It is in ${subject.country}, not ${places.join(" or ")}.`);
    else out.unknown.push("where it is");
    part(WEIGHT.where, where);
  }

  /* How big it is. */
  const range = c.employeeRange ?? (c.sizes?.length ? bandsToRange(c.sizes) : null);
  if (range && (range.min !== null || range.max !== null)) {
    const n = subject.employeeCount;
    let size: Answer = "unknown";
    if (n === null) out.unknown.push("how big it is");
    else if ((range.min === null || n >= range.min) && (range.max === null || n <= range.max)) {
      size = "yes";
      out.matched.push(`${n.toLocaleString("en-US")} people`);
    } else if ((range.min !== null && n * SIZE_SLACK < range.min) || (range.max !== null && n > range.max * SIZE_SLACK)) {
      size = "no";
      out.conflicts.push(`It has about ${n.toLocaleString("en-US")} people; you look for ${span(range)}.`);
    } else out.unknown.push("its exact size");
    part(WEIGHT.size, size);
  }

  /* What it runs. Absent from a listing means unlisted, not unused. */
  if (c.technologies?.length) {
    const stack = new Set((subject.techStack ?? []).flatMap(wordsOf).map(stem));
    const hits = c.technologies.filter((t) => says(stack, t));
    if (hits.length) out.matched.push(`uses ${list(hits.slice(0, 3))}`);
    else out.unknown.push("what it runs");
    part(WEIGHT.tech, hits.length ? "yes" : "unknown");
  }

  out.rank = asked ? Math.max(0, Math.round((earned / asked) * 100)) : 0;
  if (out.conflicts.length) out.band = "unlikely";
  else if (asked && (whats.length ? what === "yes" : out.matched.length > 0)) out.band = "likely";
  return out;
}

/** A `companies` row, as this file reads one. */
export function subjectOf(c: Record<string, unknown>): FitSubject {
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
  return {
    name: text(c.name),
    domain: text(c.canonical_domain),
    industry: text(c.industry),
    country: text(c.country),
    region: text(c.region),
    employeeCount: typeof c.employee_count === "number" ? c.employee_count : null,
    description: text(c.description),
    businessModel: text(c.business_model),
    techStack: Array.isArray(c.tech_stack) ? c.tech_stack.map(String) : null,
  };
}

const BAND_ORDER: Record<FitBand, number> = { likely: 0, possible: 1, unlikely: 2 };

/** Best first; equal companies keep the order they came in. */
export function byFit<T extends { fit: Fit }>(a: T, b: T): number {
  return BAND_ORDER[a.fit.band] - BAND_ORDER[b.fit.band] || b.fit.rank - a.fit.rank;
}

/** One sentence a person can check: "Matches seafood, in Delhi, 25 people. Not known: what it runs." */
export function fitSentence(fit: Fit): string {
  if (fit.conflicts.length) return fit.conflicts.join(" ");
  const parts = [];
  if (fit.matched.length) parts.push(`Matches ${list(fit.matched)}.`);
  if (fit.unknown.length) parts.push(`Not known: ${list(fit.unknown)}.`);
  return parts.join(" ") || "Nothing on file to compare yet.";
}

function list(items: readonly string[]): string {
  return items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

function span(r: { min: number | null; max: number | null }): string {
  if (r.min !== null && r.max !== null) return `${r.min.toLocaleString("en-US")} to ${r.max.toLocaleString("en-US")}`;
  return r.min !== null ? `${r.min.toLocaleString("en-US")} or more` : `${r.max!.toLocaleString("en-US")} or fewer`;
}
