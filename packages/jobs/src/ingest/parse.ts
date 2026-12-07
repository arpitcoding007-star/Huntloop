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
import { hash } from "../extract.ts";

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

// ── Change detection (plan P3-1) ───────────────────────────────────────────


/** Visible text of a page: scripts, styles and tags removed, entities decoded, whitespace folded. */
export function visibleText(html: string): string {
  return decode(
    html
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;|&#160;/g, " ")
      .replace(/&#64;/g, "@"),
  )
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Hashes of the parts of a page the parsers read: its JSON-LD, its meta
 * tags, its footer-like tail and its mailto links. When these are unchanged,
 * nothing a parser (or a later model) would extract can have changed, even
 * if a timestamp or a nonce elsewhere in the page did.
 */
export function sectionHashes(html: string): Record<string, string> {
  const jsonld = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]!.trim()).join("\n");
  const meta = [...html.matchAll(/<meta[^>]+(?:name|property)=["'](?:description|og:[a-z_]+)["'][^>]*>/gi)].map((m) => m[0]).sort().join("\n");
  const text = visibleText(html);
  const tail = text.slice(-3000);
  const mailto = [...new Set([...html.matchAll(/mailto:([^"'?\s>]+)/gi)].map((m) => m[1]!.toLowerCase()))].sort().join(",");
  return { jsonld: hash(jsonld || "-"), meta: hash(meta || "-"), tail: hash(tail || "-"), mailto: hash(mailto || "-") };
}

// ── Site status ────────────────────────────────────────────────────────────

const PARKED: RegExp[] = [
  /\bthis domain (?:name )?(?:is|may be) for sale\b/i,
  /\bbuy this domain\b/i,
  /\bdomain (?:is )?parked\b/i,
  /\bparked (?:free|domain)\b/i,
  /\bthe domain [a-z0-9.-]+ is for sale\b/i,
  /\bsedoparking\.com|\bparkingcrew\.net|\bbodis\.com|\bhugedomains\.com|\bafternic\.com|\bdan\.com\/buy-domain/i,
];

/** A parked or for-sale page, with the words that show it; null for an ordinary site. */
export function parkedEvidence(html: string): string | null {
  const text = visibleText(html);
  for (const re of PARKED) {
    const m = text.match(re) ?? html.match(re);
    if (m) return clip(m[0]);
  }
  return null;
}

// ── Registry and tax numbers (KN-3) ────────────────────────────────────────

export type IdentifierScheme = "lei" | "uk_company" | "in_cin" | "in_gstin" | "eu_vat" | "gb_vat" | "duns";

export interface ParsedIdentifier {
  scheme: IdentifierScheme;
  value: string;
  quote: string;
}

/** ISO 17442: 18 characters then two check digits, mod 97 = 1 over the letters-as-numbers form. */
export function validLei(raw: string): boolean {
  const v = raw.toUpperCase();
  if (!/^[A-Z0-9]{18}\d{2}$/.test(v)) return false;
  const digits = v.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rem = 0;
  for (const ch of digits) rem = (rem * 10 + Number(ch)) % 97;
  return rem === 1;
}

const EU_VAT: Record<string, RegExp> = {
  AT: /^ATU\d{8}$/, BE: /^BE[01]\d{9}$/, BG: /^BG\d{9,10}$/, CY: /^CY\d{8}[A-Z]$/, CZ: /^CZ\d{8,10}$/, DE: /^DE\d{9}$/,
  DK: /^DK\d{8}$/, EE: /^EE\d{9}$/, EL: /^EL\d{9}$/, ES: /^ES[0-9A-Z]\d{7}[0-9A-Z]$/, FI: /^FI\d{8}$/, FR: /^FR[0-9A-Z]{2}\d{9}$/,
  HR: /^HR\d{11}$/, HU: /^HU\d{8}$/, IE: /^IE\d{7}[A-W][AH]?$|^IE\d[A-Z+*]\d{5}[A-W]$/, IT: /^IT\d{11}$/, LT: /^LT(\d{9}|\d{12})$/,
  LU: /^LU\d{8}$/, LV: /^LV\d{11}$/, MT: /^MT\d{8}$/, NL: /^NL\d{9}B\d{2}$/, PL: /^PL\d{10}$/, PT: /^PT\d{9}$/, RO: /^RO\d{2,10}$/,
  SE: /^SE\d{12}$/, SI: /^SI\d{8}$/, SK: /^SK\d{10}$/,
};

/** A VAT number as printed, or null when it is not one: GB numbers are `gb_vat`, EU member states `eu_vat`. */
export function classifyVat(raw: string): { scheme: "gb_vat" | "eu_vat"; value: string } | null {
  const v = raw.toUpperCase().replace(/[\s.-]/g, "");
  if (/^GB(\d{9}|\d{12})$/.test(v)) return { scheme: "gb_vat", value: v };
  const re = EU_VAT[v.slice(0, 2)];
  return re && re.test(v) ? { scheme: "eu_vat", value: v } : null;
}

/* The pattern that finds a VAT number is greedy and can run on into the next
   word ("GB 123 4567 89. LEI"); the longest prefix that is a valid number wins. */
function longestVat(raw: string): { scheme: "gb_vat" | "eu_vat"; value: string } | null {
  const chars = raw.toUpperCase();
  for (let end = chars.length; end >= 6; end--) {
    const vat = classifyVat(chars.slice(0, end));
    if (vat) return vat;
  }
  return null;
}

const UK_CONTEXT = /\b(england|wales|scotland|northern ireland|companies house|united kingdom|u\.k\.|uk|ltd|limited|llp|plc)\b/i;

function around(text: string, index: number, length: number): string {
  return clip(text.slice(Math.max(0, index - 80), index + length + 40));
}

/**
 * Registry and tax numbers a company prints about itself: in its JSON-LD
 * (`leiCode`, `vatID`, `duns`) or in its visible text, usually the footer.
 * Each pattern is narrow and, where numbers alone would be ambiguous, needs
 * the words around it (a UK company number needs a UK word nearby; a GSTIN
 * needs "GST"). An LEI must pass its check digits.
 */
export function parseIdentifiers(html: string): ParsedIdentifier[] {
  const out = new Map<string, ParsedIdentifier>();
  const add = (p: ParsedIdentifier) => {
    const key = `${p.scheme}:${p.value}`;
    if (!out.has(key)) out.set(key, p);
  };

  for (const node of jsonLdNodes(html)) {
    if (typeof node.leiCode === "string" && validLei(node.leiCode.trim())) add({ scheme: "lei", value: node.leiCode.trim().toUpperCase(), quote: clip(`leiCode: ${node.leiCode}`) });
    if (typeof node.vatID === "string") {
      const vat = classifyVat(node.vatID);
      if (vat) add({ ...vat, quote: clip(`vatID: ${node.vatID}`) });
    }
    if (typeof node.duns === "string" && /^\d{9}$/.test(node.duns.replace(/\D/g, "")) && node.duns.replace(/\D/g, "").length === 9) {
      add({ scheme: "duns", value: node.duns.replace(/\D/g, ""), quote: clip(`duns: ${node.duns}`) });
    }
  }

  const text = visibleText(html);
  for (const m of text.matchAll(/\b(?:company|registration|registered|reg\.?)\s*(?:no\.?|number|num\.?|#)\s*[:.]?\s*((?:SC|NI|OC|SO|NC|R0)?\d{6,8})\b/gi)) {
    const window = text.slice(Math.max(0, m.index! - 160), m.index! + m[0].length + 160);
    if (!UK_CONTEXT.test(window)) continue;
    let value = m[1]!.toUpperCase();
    if (/^\d{6,7}$/.test(value)) value = value.padStart(8, "0");
    if (/^([A-Z]{2}\d{6}|\d{8})$/.test(value)) add({ scheme: "uk_company", value, quote: around(text, m.index!, m[0].length) });
  }
  for (const m of text.matchAll(/\bregistered in (?:england(?: (?:and|&) wales)?|scotland|northern ireland)[^.]{0,40}?(?:no\.?|number)\s*[:.]?\s*((?:SC|NI)?\d{6,8})\b/gi)) {
    let value = m[1]!.toUpperCase();
    if (/^\d{6,7}$/.test(value)) value = value.padStart(8, "0");
    if (/^([A-Z]{2}\d{6}|\d{8})$/.test(value)) add({ scheme: "uk_company", value, quote: around(text, m.index!, m[0].length) });
  }
  for (const m of text.matchAll(/\b(?:VAT|USt-?IdNr\.?|TVA|IVA|BTW|NIF|NIP|MOMS|ALV)\b[^A-Za-z0-9]{0,6}(?:(?:reg(?:istration)?\.?|no\.?|number|num\.?|id|#|nr\.?)\s*){0,3}[:.]?\s*([A-Z]{2}[\s.]?[0-9A-Z][0-9A-Z\s.]{6,16}[0-9A-Z])/gi)) {
    const vat = longestVat(m[1]!);
    if (vat) add({ ...vat, quote: around(text, m.index!, m[0].length) });
  }
  for (const m of text.matchAll(/\b([LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6})\b/g)) {
    add({ scheme: "in_cin", value: m[1]!, quote: around(text, m.index!, m[0].length) });
  }
  for (const m of text.matchAll(/\bGST(?:IN)?\b[^A-Za-z0-9]{0,12}(?:no\.?|number|#)?\s*[:.]?\s*(\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z])\b/gi)) {
    add({ scheme: "in_gstin", value: m[1]!.toUpperCase(), quote: around(text, m.index!, m[0].length) });
  }
  for (const m of text.matchAll(/\bLEI\b[^A-Za-z0-9]{0,6}(?:code)?\s*[:.]?\s*([A-Z0-9]{18}\d{2})\b/gi)) {
    if (validLei(m[1]!)) add({ scheme: "lei", value: m[1]!.toUpperCase(), quote: around(text, m.index!, m[0].length) });
  }
  return [...out.values()];
}

// ── Company role addresses (KN-3) ──────────────────────────────────────────

/** Local parts a company uses for itself. Mirrors `kn_role_purpose` in 0104, which re-checks in SQL. */
export const ROLE_LOCAL_PARTS = new Set([
  "sales", "sell", "buy", "orders", "order", "quotes", "quote", "rfq", "enquiries", "enquiry", "inquiries", "inquiry", "business", "bd", "bizdev", "wholesale", "distribution", "distributors", "reseller", "resellers", "oem",
  "support", "help", "helpdesk", "service", "customerservice", "customer-service", "customercare", "care", "success",
  "partners", "partner", "partnerships", "partnership", "alliances", "integrations",
  "careers", "career", "jobs", "job", "hr", "recruiting", "recruitment", "talent", "hiring",
  "press", "media", "pr", "news", "communications", "comms",
  "procurement", "purchasing", "suppliers", "supplier", "vendors", "vendor",
  "security", "psirt", "abuse", "cert", "vuln", "vulnerability",
  "privacy", "dpo", "gdpr", "dataprotection", "data-protection", "legal", "compliance",
  "billing", "accounts", "invoices", "invoice", "finance", "payments", "ar", "ap",
  "info", "hello", "hi", "contact", "contactus", "contact-us", "office", "team", "mail", "general", "admin", "reception", "enquire",
]);

/** Cloudflare's email obfuscation: the first byte is the key, XORed over the rest. */
export function decodeCfEmail(hex: string): string | null {
  if (!/^[0-9a-f]{4,}$/i.test(hex) || hex.length % 2) return null;
  const key = parseInt(hex.slice(0, 2), 16);
  let out = "";
  for (let i = 2; i < hex.length; i += 2) out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key);
  return /^[^@\s]+@[^@\s]+$/.test(out) ? out : null;
}

export interface ParsedEmail {
  email: string;
  quote: string;
}

/**
 * Role addresses (sales@, info@, support@ …) at the company's own domain or a
 * subdomain. A person's address never leaves this function: anything whose
 * local part is not a role word is dropped here, before any write.
 */
export function parseRoleEmails(html: string, domain: string): ParsedEmail[] {
  const d = domain.toLowerCase().replace(/^www\./, "");
  const found = new Map<string, string>();
  const consider = (raw: string, quote: string) => {
    const email = raw.trim().toLowerCase().replace(/^mailto:/, "").split("?")[0]!;
    const m = email.match(/^([a-z0-9._%+-]+)@([a-z0-9.-]+\.[a-z]{2,})$/);
    if (!m) return;
    const [, local, host] = m;
    if (!ROLE_LOCAL_PARTS.has(local!)) return;
    if (host !== d && !host!.endsWith(`.${d}`)) return;
    if (!found.has(email)) found.set(email, clip(quote));
  };
  for (const m of html.matchAll(/href=["']mailto:([^"'>]+)["']/gi)) consider(decode(m[1]!), `mailto:${decode(m[1]!).split("?")[0]}`);
  for (const m of html.matchAll(/data-cfemail=["']([0-9a-f]+)["']/gi)) {
    const email = decodeCfEmail(m[1]!);
    if (email) consider(email, email);
  }
  const text = visibleText(html);
  for (const m of text.matchAll(/\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi)) consider(m[0], around(text, m.index!, m[0].length));
  return [...found.entries()].map(([email, quote]) => ({ email, quote }));
}
