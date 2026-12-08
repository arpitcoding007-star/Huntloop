/**
 * The Data Consent & Contribution Engine's shared vocabulary (migration 0105).
 *
 * The rules themselves live in SQL (`consent_set`, `reveal_work_email`,
 * `network_*`), so no screen, route or job can skip them. This file only names
 * the values those functions accept and return, and holds the few pure
 * helpers the screens and the engine share. Nothing here grants anything.
 */

/** Who may see what a purpose discloses. Rank order matters: private < connections < network. */
export const CONSENT_SCOPES = ["private", "connections", "network"] as const;
export type ConsentScope = (typeof CONSENT_SCOPES)[number];

export const SCOPE_LABEL: Record<ConsentScope, string> = {
  private: "Only you",
  connections: "People in your workspaces",
  network: "Anyone signed in to Huntloop",
};

export function isConsentScope(v: unknown): v is ConsentScope {
  return typeof v === "string" && (CONSENT_SCOPES as readonly string[]).includes(v);
}

/** The purposes 0105 registers. The database is the source of truth; this list keeps types honest. */
export const PERSON_PURPOSES = [
  "profile_discoverable",
  "work_email_shareable",
  "business_phone_shareable",
  "matchmaking",
  "intro_requests",
  "kn_contribution",
  "commercial_reuse",
  "marketing_email",
] as const;
export const ORG_PURPOSES = [
  "business_discoverable",
  "org_contact_sharing",
  "org_kn_contribution",
  "site_crawl_authorized",
  "periodic_updates",
  "external_sync",
  "org_commercial_reuse",
] as const;
export type PersonPurpose = (typeof PERSON_PURPOSES)[number];
export type OrgPurpose = (typeof ORG_PURPOSES)[number];
export type ConsentPurposeKey = PersonPurpose | OrgPurpose;

export function isConsentPurpose(v: unknown): v is ConsentPurposeKey {
  return typeof v === "string" && ([...PERSON_PURPOSES, ...ORG_PURPOSES] as readonly string[]).includes(v);
}

/** Where a choice was made, recorded with every change. */
export const CONSENT_SURFACES = ["onboarding", "settings", "profile", "company", "import", "integration", "invite", "api"] as const;
export type ConsentSurface = (typeof CONSENT_SURFACES)[number];

/** A person's own contact methods, classified (0105 `contact_addresses.class`). */
export const ADDRESS_CLASSES = [
  "work",
  "business_designated",
  "personal",
  "company_email",
  "work_phone",
  "company_phone",
  "personal_phone",
] as const;
export type AddressClass = (typeof ADDRESS_CLASSES)[number];

export const ADDRESS_CLASS_LABEL: Record<AddressClass, string> = {
  work: "Work email",
  business_designated: "Personal address I use for business",
  personal: "Personal email (never shared)",
  company_email: "Company or department email",
  work_phone: "Work phone",
  company_phone: "Company phone",
  personal_phone: "Personal phone (never shared)",
};

export function isAddressClass(v: unknown): v is AddressClass {
  return typeof v === "string" && (ADDRESS_CLASSES as readonly string[]).includes(v);
}

export function addressKind(cls: AddressClass): "email" | "phone" {
  return cls.endsWith("_phone") ? "phone" : "email";
}

/** Classes no purpose can ever disclose. */
export const NEVER_SHARED: ReadonlySet<AddressClass> = new Set(["personal", "personal_phone"]);

/** The free-mail providers 0105's `consent_is_free_mail` knows. Kept equal by a test. */
export const FREE_MAIL_DOMAINS: ReadonlySet<string> = new Set([
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "msn.com",
  "yahoo.com", "ymail.com", "icloud.com", "me.com", "mac.com", "aol.com", "proton.me",
  "protonmail.com", "gmx.com", "gmx.de", "mail.com", "yandex.com", "zoho.com",
  "fastmail.com", "rediffmail.com", "hey.com", "tutanota.com",
]);

export function emailDomain(email: string): string {
  return email.trim().toLowerCase().split("@")[1] ?? "";
}

export function isFreeMail(email: string): boolean {
  return FREE_MAIL_DOMAINS.has(emailDomain(email));
}

/**
 * The class to suggest for an email the person types. A suggestion only: the
 * person picks, and the database refuses a free-mail address as "work".
 */
export function suggestEmailClass(email: string, companyDomain: string | null): AddressClass {
  const d = emailDomain(email);
  if (!d) return "personal";
  if (FREE_MAIL_DOMAINS.has(d)) return "business_designated";
  const company = (companyDomain ?? "").toLowerCase();
  if (company && (d === company || d.endsWith(`.${company}`))) return "work";
  return "work";
}

/* ── Reveal Work Email ─────────────────────────────────────────────────── */

export const REVEAL_OUTCOMES = ["workspace", "member", "public_site", "licensed", "pending", "not_found", "refused", "limited"] as const;
export type RevealOutcome = (typeof REVEAL_OUTCOMES)[number];

export interface RevealAlternative {
  kind: "email" | "form" | "booking";
  purpose: string;
  value: string;
}

export interface RevealResult {
  outcome: RevealOutcome;
  email: string | null;
  verification: string | null;
  source: string | null;
  ownerConfirmed: boolean;
  alreadyRequested: boolean;
  reason: string | null;
  alternatives: RevealAlternative[];
}

/** Reads `reveal_work_email`'s JSON defensively: an unknown shape is "not found", never a guess. */
export function parseRevealResult(raw: unknown): RevealResult {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const outcome = (REVEAL_OUTCOMES as readonly string[]).includes(String(r.outcome)) ? (r.outcome as RevealOutcome) : "not_found";
  const alternatives = Array.isArray(r.alternatives)
    ? r.alternatives.flatMap((a): RevealAlternative[] => {
        const x = (a ?? {}) as Record<string, unknown>;
        const kind = x.kind === "email" || x.kind === "form" || x.kind === "booking" ? x.kind : null;
        return kind && typeof x.value === "string" ? [{ kind, purpose: String(x.purpose ?? "general"), value: x.value }] : [];
      })
    : [];
  const email = typeof r.email === "string" && r.email.includes("@") ? r.email : null;
  return {
    outcome: email || !["workspace", "member", "public_site", "licensed"].includes(outcome) ? outcome : "not_found",
    email,
    verification: typeof r.verification === "string" ? r.verification : null,
    source: typeof r.source === "string" ? r.source : null,
    ownerConfirmed: r.owner_confirmed === true,
    alreadyRequested: r.already_requested === true,
    reason: typeof r.reason === "string" ? r.reason : null,
    alternatives,
  };
}

/** Plain words for where a workspace's address came from (`contact_points.source_class`). */
export const SOURCE_CLASS_LABEL: Record<string, string> = {
  workspace: "Added in this workspace",
  import: "Imported by your team",
  engine: "Found by Huntloop",
  licensed: "From a licensed data provider",
  public_site: "Published on the company's own site",
  member_shared: "Shared by the person on Huntloop",
  company_published: "Published by the company",
};

/* ── Finding a person's published address on their company's own pages ── */

/**
 * The local parts a person's own address commonly takes. Used only to
 * recognise an address that is printed on the company's site next to the
 * person, never to make one up: a candidate must appear verbatim on a page.
 */
export function nameLocalParts(first: string, last: string): string[] {
  const f = first.trim().toLowerCase().normalize("NFKD").replace(/[^a-z]/g, "");
  const l = last.trim().toLowerCase().normalize("NFKD").replace(/[^a-z]/g, "");
  if (!f || !l) return [];
  return [...new Set([`${f}.${l}`, `${f}${l}`, `${f}_${l}`, `${f}-${l}`, `${f[0]}${l}`, `${f[0]}.${l}`, `${f}`, `${f}${l[0]}`, `${l}.${f}`, `${l}`])];
}

export interface PublishedAddress {
  email: string;
  quote: string;
}

/**
 * Addresses for this person printed in a page's text, at the company's domain
 * (or a subdomain). A bare first-name address (`jane@`) counts only when the
 * last name is printed within 120 characters of it, so a different Jane at
 * the same company is not taken for this one.
 */
export function findPublishedAddress(text: string, domain: string, first: string, last: string): PublishedAddress | null {
  const d = domain.trim().toLowerCase();
  if (!d || !text) return null;
  const locals = nameLocalParts(first, last);
  if (locals.length === 0) return null;
  const lastLower = last.trim().toLowerCase();
  const f = first.trim().toLowerCase().normalize("NFKD").replace(/[^a-z]/g, "");
  const l = last.trim().toLowerCase().normalize("NFKD").replace(/[^a-z]/g, "");
  /* A local part that names only one of the two is weak: it needs the other name printed beside it. */
  const weak = new Set([f, l, `${f}${l[0] ?? ""}`]);
  const re = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const email = m[0].toLowerCase().replace(/\.$/, "");
    const [local, host] = email.split("@") as [string, string];
    if (!(host === d || host.endsWith(`.${d}`))) continue;
    if (!locals.includes(local)) continue;
    const start = Math.max(0, m.index - 120);
    const quote = text.slice(start, Math.min(text.length, m.index + email.length + 120)).replace(/\s+/g, " ").trim();
    const around = quote.toLowerCase();
    if (weak.has(local) && !(around.includes(lastLower) && around.includes(first.trim().toLowerCase()))) continue;
    return { email, quote: quote.slice(0, 300) };
  }
  return null;
}
