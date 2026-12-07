/**
 * Facts a company publishes about itself in machine-readable form (plan P3-2).
 *
 * A homepage often states its name, founding year, size, country and social
 * profiles in JSON-LD, and its security contact in `/.well-known/security.txt`.
 * Reading those is parsing, not judgement, so no model runs here. Every fact
 * carries the exact text it was read from, which `kn_record_fact` requires.
 *
 * What this never collects: personal names, personal email addresses, phone
 * numbers. A `contactPoint` is kept only when it is a URL; the shared record
 * holds business channels, and a person's details need their own basis.
 */

export interface ParsedFact {
  attr: "org.description" | "org.founded_year" | "org.employee_range" | "org.hq_country" | "org.social_profiles" | "org.security_contact" | "org.sales_contact";
  value: unknown;
  /** The words the value was read from, at most 300 characters. */
  quote: string;
}

export interface ParsedSite {
  name: string | null;
  facts: ParsedFact[];
}

const SOCIAL: [RegExp, string][] = [
  [/^https?:\/\/([a-z]+\.)?linkedin\.com\/company\//i, "linkedin"],
  [/^https?:\/\/(www\.)?(twitter|x)\.com\//i, "x"],
  [/^https?:\/\/(www\.)?github\.com\//i, "github"],
  [/^https?:\/\/(www\.)?youtube\.com\//i, "youtube"],
  [/^https?:\/\/(www\.)?facebook\.com\//i, "facebook"],
  [/^https?:\/\/(www\.)?instagram\.com\//i, "instagram"],
];

/* Country names a JSON-LD address commonly uses instead of a code. */
const COUNTRY_NAMES: Record<string, string> = {
  "united states": "US", usa: "US", "united kingdom": "GB", uk: "GB", "great britain": "GB", india: "IN", germany: "DE",
  france: "FR", netherlands: "NL", spain: "ES", italy: "IT", canada: "CA", australia: "AU", singapore: "SG", ireland: "IE",
  switzerland: "CH", sweden: "SE", japan: "JP", china: "CN", israel: "IL", "united arab emirates": "AE", brazil: "BR",
};

const clip = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 300);
const decode = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** Every JSON-LD node in the page, flattened through `@graph` and arrays. Malformed blocks are skipped. */
export function jsonLdNodes(html: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  const visit = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(visit);
    else if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      out.push(o);
      if (o["@graph"]) visit(o["@graph"]);
    }
  };
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      visit(JSON.parse(m[1]!.trim()));
    } catch {
      /* A broken block is the site's problem, not a reason to stop reading. */
    }
  }
  return out;
}

const isOrg = (n: Record<string, unknown>) => {
  const t = n["@type"];
  const types = (Array.isArray(t) ? t : [t]).map(String);
  return types.some((x) => /^(Organization|Corporation|LocalBusiness|OnlineBusiness|OnlineStore|NGO|EducationalOrganization)$/.test(x));
};

function countryOf(address: unknown): string | null {
  const a = Array.isArray(address) ? address[0] : address;
  if (!a || typeof a !== "object") return null;
  const raw = (a as Record<string, unknown>).addressCountry;
  const value = typeof raw === "object" && raw ? (raw as Record<string, unknown>).name : raw;
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (/^[A-Za-z]{2}$/.test(v)) return v.toUpperCase();
  return COUNTRY_NAMES[v.toLowerCase()] ?? null;
}

function employeesOf(raw: unknown): { min: number; max: number } | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number" || typeof raw === "string") {
    const n = Number(String(raw).replace(/[,\s]/g, ""));
    return Number.isFinite(n) && n > 0 ? { min: n, max: n } : null;
  }
  if (typeof raw === "object") {
    const o = raw as Record<string, unknown>;
    const min = Number(o.minValue ?? o.value);
    const max = Number(o.maxValue ?? o.value);
    if (Number.isFinite(min) && Number.isFinite(max) && min > 0 && max >= min) return { min, max };
  }
  return null;
}

function metaContent(html: string, key: string): string | null {
  const re = new RegExp(`<meta[^>]+(?:name|property)=["']${key}["'][^>]*>`, "i");
  const tag = html.match(re)?.[0];
  const content = tag?.match(/content=["']([^"']*)["']/i)?.[1];
  return content ? decode(content).trim() || null : null;
}

/** The homepage's own statements about the company. */
export function parseHomepage(html: string): ParsedSite {
  const facts: ParsedFact[] = [];
  const org = jsonLdNodes(html).find(isOrg);
  let name: string | null = null;

  if (org) {
    name = typeof org.name === "string" ? clip(org.name) : typeof org.legalName === "string" ? clip(org.legalName) : null;
    const founded = typeof org.foundingDate === "string" ? org.foundingDate.match(/\b(1[89]\d\d|20\d\d)\b/)?.[1] : undefined;
    if (founded) facts.push({ attr: "org.founded_year", value: Number(founded), quote: clip(`foundingDate: ${org.foundingDate}`) });
    const employees = employeesOf(org.numberOfEmployees);
    if (employees) facts.push({ attr: "org.employee_range", value: employees, quote: clip(`numberOfEmployees: ${JSON.stringify(org.numberOfEmployees)}`) });
    const country = countryOf(org.address);
    if (country) facts.push({ attr: "org.hq_country", value: country, quote: clip(`addressCountry: ${JSON.stringify((Array.isArray(org.address) ? org.address[0] : org.address as Record<string, unknown>)?.addressCountry)}`) });
    const sameAs = (Array.isArray(org.sameAs) ? org.sameAs : [org.sameAs]).filter((u): u is string => typeof u === "string");
    const social = [...new Set(sameAs.flatMap((u) => SOCIAL.filter(([re]) => re.test(u)).map(([, k]) => k)))];
    if (social.length) facts.push({ attr: "org.social_profiles", value: social, quote: clip(`sameAs: ${sameAs.join(", ")}`) });
    const points = (Array.isArray(org.contactPoint) ? org.contactPoint : [org.contactPoint]).filter(Boolean) as Record<string, unknown>[];
    const sales = points.find((p) => /sales/i.test(String(p.contactType ?? "")) && typeof p.url === "string" && /^https:\/\//.test(p.url as string));
    if (sales) facts.push({ attr: "org.sales_contact", value: sales.url, quote: clip(`contactPoint ${sales.contactType}: ${sales.url}`) });
    if (typeof org.description === "string" && org.description.trim().length >= 20) {
      facts.push({ attr: "org.description", value: clip(org.description), quote: clip(org.description) });
    }
  }

  name ??= metaContent(html, "og:site_name");
  if (!facts.some((f) => f.attr === "org.description")) {
    const description = metaContent(html, "description") ?? metaContent(html, "og:description");
    if (description && description.length >= 20) facts.push({ attr: "org.description", value: clip(description), quote: clip(description) });
  }
  return { name, facts };
}

/** `security.txt`'s Contact lines: kept only when they are https URLs (an email is a person's address as often as not). */
export function parseSecurityTxt(text: string): ParsedFact[] {
  const contact = text
    .split(/\r?\n/)
    .map((l) => l.match(/^\s*Contact:\s*(\S+)/i)?.[1])
    .find((v): v is string => Boolean(v && /^https:\/\//i.test(v)));
  return contact ? [{ attr: "org.security_contact", value: contact, quote: clip(`Contact: ${contact}`) }] : [];
}
