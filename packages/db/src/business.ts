/**
 * What Huntloop understands about the business it works for: one account of
 * the whole company (how it works, who it serves, what sets it apart), and
 * every product and service it sells.
 *
 * It is kept inside the reading it came from (`products.research.business`,
 * 0026), beside the findings, so reading the site again replaces both and no
 * second store can disagree with the first.
 *
 * It fills in two steps, because one model call cannot describe fifteen
 * products inside a serverless function. `map_business` explains the company
 * and lists the products; `describe_products` then fills in a few products at
 * a time. A row that stopped half way carries on from where it is.
 *
 * Pure: the screens, the engine and the prompts share it, and it is tested
 * without a database or a model.
 */

/** More than this is a shop's stock list, not an offer: ranges are listed instead. */
export const MAX_BUSINESS_PRODUCTS = 24;
/** A product whose page cannot be read is shown with what is known after this many tries. */
export const MAX_DETAIL_TRIES = 2;
/** A list that could not be made is not retried by itself for ever. */
export const MAX_MAP_TRIES = 2;
/**
 * How deep a reading goes. A list made by an older version is read again by
 * itself, once, and stays on the screen until the new one is there.
 *   1  what it does, who buys, the products
 *   2  how it works, who it serves and why, what sets it apart
 */
export const BUSINESS_VERSION = 2;
/** Longer than one function may run, so a killed run frees itself. */
export const READING_LEASE_MS = 90_000;

export interface BusinessOverview {
  /** Its place in its industry, in a few words. */
  field: string | null;
  /** The whole company in a few sentences. */
  summary: string;
  /** What it sells, in one or two sentences: the short form prompts use. */
  sells: string | null;
  /** What happens from start to finish, and the mechanism behind it. */
  howItWorks: string | null;
  /** Who buys, and who in it: the short form prompts use. */
  customers: string | null;
  /** Each kind of customer, and what they come for. */
  audiences: { who: string; need: string }[];
  /** What goes wrong for them without it. */
  problem: string | null;
  /** Real differences from how it is usually done, and what each gives the customer. */
  different: { name: string; meaning: string }[];
  /** How the company earns money. */
  revenue: string | null;
  /** How the products work together. */
  together: string | null;
}

export interface ProductPrice {
  /** In plain words. */
  text: string;
  /** The site's own words, found on the page. */
  quote: string;
}

export interface ProductDetails {
  /** What it is and what changes for the person who uses it. */
  about: string;
  howItWorks: string | null;
  /** Against how the job is usually done. */
  different: string | null;
  /** Its place among the company's other products. */
  fits: string | null;
  problem: string | null;
  customers: string | null;
  features: { name: string; meaning: string }[];
  useCases: string[];
  price: ProductPrice | null;
  /** Live, in testing, planned: only when the site says. */
  availability: string | null;
  /** Limits, requirements, integrations, results. */
  goodToKnow: string[];
}

export interface BusinessProduct {
  id: string;
  name: string;
  kind: "product" | "service";
  /** A plain group, such as "Wallets and keys". */
  category: string;
  /** Empty when the site names it and never says what it does. */
  oneLine: string;
  /** Where on the site it is described. */
  pages: string[];
  details: ProductDetails | null;
  /** The details are from a shallower reading: shown until the new ones come. */
  outdated: boolean;
  tries: number;
  /** A person corrected it. */
  edited: boolean;
}

export interface Business {
  version: number;
  overview: BusinessOverview | null;
  products: BusinessProduct[];
  /** Ids a person took off the list: a new reading does not bring them back. */
  removed: string[];
  readAt: string | null;
  /** Another tab or request is reading until then. */
  leaseUntil: string | null;
  tries: number;
  /** Why the last try stopped, in words for a person. */
  error: string | null;
}

export type BusinessStage = "none" | "details" | "ready" | "failed";

export function emptyBusiness(): Business {
  return { version: BUSINESS_VERSION, overview: null, products: [], removed: [], readAt: null, leaseUntil: null, tries: 0, error: null };
}

const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const orNull = (v: unknown): string | null => text(v) || null;
const texts = (v: unknown): string[] => (Array.isArray(v) ? v.map(text).filter(Boolean) : []);
const record = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const pairs = (v: unknown, label: string, said: string): [string, string][] =>
  (Array.isArray(v) ? v : []).flatMap((item): [string, string][] => {
    const row = record(item);
    return text(row[label]) ? [[text(row[label]), text(row[said])]] : [];
  });
const count = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

function readDetails(value: unknown): ProductDetails | null {
  const d = record(value);
  const about = text(d.about);
  if (!about) return null;
  const price = record(d.price);
  return {
    about,
    howItWorks: orNull(d.howItWorks),
    different: orNull(d.different),
    fits: orNull(d.fits),
    problem: orNull(d.problem),
    customers: orNull(d.customers),
    features: pairs(d.features, "name", "meaning").map(([name, meaning]) => ({ name, meaning })),
    useCases: texts(d.useCases),
    price: text(price.text) ? { text: text(price.text), quote: text(price.quote) } : null,
    availability: orNull(d.availability),
    goodToKnow: texts(d.goodToKnow),
  };
}

/**
 * The business out of a stored reading, or null when none was made. Read
 * defensively: an older or damaged shape gives less, never a throw.
 */
export function readBusiness(research: unknown): Business | null {
  const stored = record(research).business;
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return null;
  const b = stored as Record<string, unknown>;
  const o = record(b.overview);
  return {
    version: count(b.version) || 1,
    overview: text(o.summary)
      ? {
          field: orNull(o.field),
          summary: text(o.summary),
          sells: orNull(o.sells),
          howItWorks: orNull(o.howItWorks),
          customers: orNull(o.customers),
          audiences: pairs(o.audiences, "who", "need").map(([who, need]) => ({ who, need })),
          problem: orNull(o.problem),
          different: pairs(o.different, "name", "meaning").map(([name, meaning]) => ({ name, meaning })),
          revenue: orNull(o.revenue),
          together: orNull(o.together),
        }
      : null,
    products: (Array.isArray(b.products) ? b.products : []).flatMap((item): BusinessProduct[] => {
      const p = record(item);
      if (!text(p.id) || !text(p.name)) return [];
      return [
        {
          id: text(p.id),
          name: text(p.name),
          kind: p.kind === "service" ? "service" : "product",
          category: text(p.category) || "Other",
          oneLine: text(p.oneLine),
          /* These become links, so nothing but a web address gets through. */
          pages: texts(p.pages).filter((u) => /^https?:\/\//i.test(u)),
          details: readDetails(p.details),
          outdated: p.outdated === true,
          tries: count(p.tries),
          edited: p.edited === true,
        },
      ];
    }),
    removed: texts(b.removed),
    readAt: orNull(b.readAt),
    leaseUntil: orNull(b.leaseUntil),
    tries: count(b.tries),
    error: orNull(b.error),
  };
}

/** Products whose own pages have not been read yet. */
export function pendingProducts(business: Business): BusinessProduct[] {
  return business.products.filter((p) => (!p.details || p.outdated) && !p.edited && p.tries < MAX_DETAIL_TRIES);
}

/**
 * Made by a shallower reading, and still worth reading again. It counted one
 * or two tries when it was made, so it gets one more than a first list; after
 * that the old one stays as it is.
 */
export function isOutdated(business: Business): boolean {
  return Boolean(business.overview) && business.version < BUSINESS_VERSION && business.tries <= MAX_MAP_TRIES;
}

export function businessStage(business: Business | null): BusinessStage {
  if (!business) return "none";
  if (isOutdated(business)) return "none";
  if (business.overview) return pendingProducts(business).length ? "details" : "ready";
  return business.tries >= MAX_MAP_TRIES ? "failed" : "none";
}

export function isLeased(business: Business | null, now: Date): boolean {
  return Boolean(business?.leaseUntil && new Date(business.leaseUntil).getTime() > now.getTime());
}

/** Compared by letters and digits, so "AER-Key™" and "AERKEY" are one product. */
export function productKey(name: string): string {
  return name
    /* Before normalising, which would spell the mark out as "tm". */
    .replace(/[™®©]/g, "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

export type MappedProduct = Pick<BusinessProduct, "name" | "kind" | "category" | "oneLine" | "pages">;

/**
 * A fresh list as stored products: one per name, with ids that stay the same
 * between readings. What a person corrected is kept as they left it, and what
 * they removed stays removed. Details from an older version stay until the
 * product has been read again.
 */
export function productsFromMap(mapped: readonly MappedProduct[], before: Pick<Business, "products" | "removed"> = emptyBusiness()): BusinessProduct[] {
  const corrected = new Map(before.products.filter((p) => p.edited).map((p) => [p.id, p]));
  const known = new Map(before.products.map((p) => [p.id, p]));
  const seen = new Set(before.removed);
  const out: BusinessProduct[] = [];
  for (const p of mapped) {
    const id = productKey(p.name);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(
      corrected.get(id) ?? {
        id,
        name: p.name,
        kind: p.kind,
        category: p.category,
        oneLine: p.oneLine,
        pages: p.pages,
        details: known.get(id)?.details ?? null,
        outdated: Boolean(known.get(id)?.details),
        tries: 0,
        edited: false,
      },
    );
  }
  for (const p of corrected.values()) if (!seen.has(p.id)) out.push(p);
  return out.slice(0, MAX_BUSINESS_PRODUCTS);
}

/** What a new reading of the same site starts from: only what a person decided. */
export function restartBusiness(before: Business | null): Business {
  return { ...emptyBusiness(), products: before?.products.filter((p) => p.edited) ?? [], removed: before?.removed ?? [] };
}

/** The products in groups, each group where its first product is. */
export function byCategory(products: readonly BusinessProduct[]): { category: string; products: BusinessProduct[] }[] {
  const groups = new Map<string, { category: string; products: BusinessProduct[] }>();
  for (const p of products) {
    const key = p.category.toLowerCase();
    const group = groups.get(key) ?? { category: p.category, products: [] };
    group.products.push(p);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/* ── For the prompts ─────────────────────────────────────────────────────── */

/** One product as one line: what it is, who for, what it costs. */
export function productLine(p: BusinessProduct): string {
  const end = (s: string) => s.replace(/[\s.]+$/, "");
  return [
    `${p.name}: ${end(p.oneLine || p.details?.about || `${p.category}, not explained on the website`)}`,
    p.details?.customers ? `For: ${end(p.details.customers)}` : null,
    p.details?.price ? `Price: ${end(p.details.price.text)}` : null,
    p.details?.availability ? `Status: ${end(p.details.availability)}` : null,
  ]
    .filter(Boolean)
    .join(". ")
    .slice(0, 420);
}

/** What sets the company apart, in one string, for a prompt that has to argue for it. */
export function differenceLine(research: unknown): string | null {
  const different = readBusiness(research)?.overview?.different ?? [];
  return different.map((d) => `${d.name}: ${d.meaning}`).join(" ").slice(0, 1_500) || null;
}

/** Who buys and what each of them comes for, for a prompt that has to find more of them. */
export function buyersLine(research: unknown): string | null {
  const o = readBusiness(research)?.overview;
  return [o?.customers, ...(o?.audiences ?? []).map((a) => `${a.who}: ${a.need}`)].filter(Boolean).join(" ").slice(0, 1_500) || null;
}

/** Every product as a line, for a prompt that judges or writes about the offer. */
export function productLines(research: unknown, limit = MAX_BUSINESS_PRODUCTS): string[] {
  return (readBusiness(research)?.products ?? []).slice(0, limit).map(productLine);
}

/** Everything known about one product, as short facts the assistant can cite. */
export function productFacts(p: BusinessProduct): string[] {
  const d = p.details;
  return [
    `${p.kind === "service" ? "Service" : "Product"}, ${p.category}: ${p.oneLine || "named on the website, not explained there"}`,
    d?.about ?? null,
    d?.howItWorks ? `How it works: ${d.howItWorks}` : null,
    d?.different ? `What sets it apart: ${d.different}` : null,
    d?.fits ? `Its place in the range: ${d.fits}` : null,
    d?.problem ? `Problem it solves: ${d.problem}` : null,
    d?.customers ? `Who it is for: ${d.customers}` : null,
    ...(d?.features ?? []).map((f) => `Feature, ${f.name}: ${f.meaning}`),
    d?.useCases.length ? `Used for: ${d.useCases.join("; ")}` : null,
    d ? (d.price ? `Price: ${d.price.text}` : "Price: not published on the website") : null,
    d?.availability ? `Availability: ${d.availability}` : null,
    ...(d?.goodToKnow ?? []),
  ].filter((f): f is string => Boolean(f?.trim()));
}

/** The company as short facts. */
export function overviewFacts(b: Business): string[] {
  const o = b.overview;
  if (!o) return [];
  return [
    o.field ? `Kind of company: ${o.field}` : null,
    o.summary,
    o.howItWorks ? `How it works: ${o.howItWorks}` : null,
    o.customers ? `Customers: ${o.customers}` : null,
    ...o.audiences.map((a) => `Serves ${a.who}: ${a.need}`),
    o.problem ? `The problem: ${o.problem}` : null,
    ...o.different.map((d) => `What sets it apart, ${d.name}: ${d.meaning}`),
    o.revenue ? `How it earns money: ${o.revenue}` : null,
    o.together ? `How the products fit together: ${o.together}` : null,
    b.products.length ? `Everything it sells (${b.products.length}): ${b.products.map((p) => p.name).join(", ")}` : null,
  ].filter((f): f is string => Boolean(f));
}
