/**
 * `profile_company` — facts a page states about itself, without a model (P2-4).
 *
 * A company's site carries checkable facts in its markup: which marketing stack it
 * runs, whether it advertises, whether it takes bookings, whether it sells
 * online. A regex finds each one for free, where asking a model costs a call
 * and returns an inference. Each detection becomes a `first_party` fact citing
 * the page it was read from, so the evidence behind a score gets stronger at
 * near-zero marginal cost.
 *
 * Deliberately conservative: a detector matches a vendor's own script or
 * embed host, never a word on the page, so "we integrate with HubSpot" in a
 * paragraph is not "runs HubSpot".
 */
import { refusesExchange } from "../firewall.ts";
import { readSite, type SitePage, type SiteRead } from "../web/site.ts";
import { databaseSiteCache } from "../web/site-cache.ts";
import type { JobContext, JobOutcome } from "../registry.ts";
import { requestSharedRead, shareSiteRead } from "../ingest/kn-ingest.ts";

export interface SiteFact {
  key: string;
  claim: string;
  /** `fact` only where the markup cannot mean anything else; `inference` where it can. */
  kind: "fact" | "inference";
}

/* TRUST-101: each claim says only what the markup shows. A vendor script on
   the page is a fact about the page; what the company does with it (takes
   payments, sells online) is not, so those are worded as what was loaded and
   stored as inference. Calendly counts only as an embed, never a link. */
const DETECTORS: { key: string; claim: string; kind: "fact" | "inference"; pattern: RegExp }[] = [
  { key: "hubspot", kind: "fact", claim: "Loads HubSpot tracking or forms on its homepage.", pattern: /js(?:-[a-z0-9]+)?\.hs-scripts\.com|js\.hsforms\.net/i },
  { key: "marketo", kind: "fact", claim: "Loads Marketo tracking on its homepage.", pattern: /munchkin\.marketo\.net/i },
  { key: "pardot", kind: "fact", claim: "Loads Salesforce Pardot tracking on its homepage.", pattern: /pi\.pardot\.com/i },
  { key: "segment", kind: "fact", claim: "Loads Segment analytics on its homepage.", pattern: /cdn\.segment\.com\/analytics\.js/i },
  { key: "intercom", kind: "fact", claim: "Loads an Intercom chat widget on its homepage.", pattern: /widget\.intercom\.io|js\.intercomcdn\.com/i },
  { key: "drift", kind: "fact", claim: "Loads a Drift chat widget on its homepage.", pattern: /js\.driftt\.com/i },
  { key: "google_ads", kind: "fact", claim: "Has a Google Ads conversion tag on its homepage.", pattern: /gtag\([^)]*['"]AW-\d+|googleadservices\.com\/pagead\/conversion/i },
  { key: "meta_pixel", kind: "fact", claim: "Has a Meta (Facebook) pixel on its homepage.", pattern: /connect\.facebook\.net\/[a-z_]+\/fbevents\.js/i },
  { key: "linkedin_insight", kind: "fact", claim: "Has a LinkedIn Insight tag on its homepage.", pattern: /snap\.licdn\.com\/li\.lms-analytics/i },
  { key: "calendly", kind: "fact", claim: "Embeds a Calendly booking widget on its homepage.", pattern: /<(?:script|iframe|link)\b[^>]*\b(?:src|href)=["']https?:\/\/(?:assets\.)?calendly\.com\//i },
  { key: "chilipiper", kind: "fact", claim: "Loads Chili Piper meeting routing on its homepage.", pattern: /js\.chilipiper\.com/i },
  { key: "shopify", kind: "inference", claim: "Its homepage loads Shopify assets, which suggests a Shopify store.", pattern: /cdn\.shopify\.com|myshopify\.com/i },
  { key: "stripe", kind: "inference", claim: "Its homepage loads Stripe.js, used for payments and for fraud checks.", pattern: /js\.stripe\.com\/v3/i },
  { key: "wordpress", kind: "inference", claim: "Its homepage references WordPress paths, which suggests a WordPress site.", pattern: /\/wp-content\/|\/wp-includes\//i },
  { key: "webflow", kind: "fact", claim: "Its homepage is served with Webflow markup.", pattern: /assets(?:-global)?\.website-files\.com|data-wf-site=/i },
];

/** How a claim names the page it was read on. */
const PAGE_LABEL: Record<string, string> = {
  home: "its homepage",
  pricing: "its pricing page",
  contact: "its contact or demo page",
};

export function detectSiteFacts(html: string, kind: SitePage["kind"] = "home"): SiteFact[] {
  const label = PAGE_LABEL[kind] ?? "its website";
  const Label = label[0]!.toUpperCase() + label.slice(1);
  return DETECTORS.filter((d) => d.pattern.test(html)).map(({ key, claim, kind: k }) => ({
    key,
    claim: claim.replace("on its homepage", `on ${label}`).replace("Its homepage", Label),
    kind: k,
  }));
}

type SiteReader = (domain: string) => Promise<SiteRead>;

/* Web-reading plan, phase 3: the homepage, pricing and contact/demo pages,
   not the homepage alone. Tags a company loads only where it sells (a
   checkout, a booking widget) live on those pages. Read fresh, because the
   detectors need markup the 7-day cache does not keep, and the read
   refreshes that cache for the research jobs. */
const defaultReader: SiteReader = (domain) =>
  readSite(domain, { want: ["pricing", "contact"], maxPages: 3, html: true, cache: databaseSiteCache });

export async function profileCompany(ctx: JobContext, reader: SiteReader = defaultReader): Promise<JobOutcome> {
  const { scope, payload } = ctx;
  const companyId = String(payload.companyId ?? "");
  if (!companyId) return { ok: false, permanent: true, error: "profile_company: no companyId in payload." };

  const { data: company, error } = await scope
    .select("companies", "id, origin, canonical_domain")
    .eq("id", companyId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) return { ok: false, error: `profile_company: ${error.message}` };
  if (!company?.canonical_domain) return { ok: true, result: { skipped: "no company or no domain" } };

  /* Exchange firewall (0066): refused before a vendor, a model or the company's own site is read. */
  const refused = refusesExchange("profile_company", company, "company");
  if (refused) return refused;

  /* `readSite` refuses a homepage that redirected to another domain, which
     describes that domain, and a site that robots.txt closes to us. Either
     is a skip, not a failure. */
  let site: SiteRead;
  try {
    site = await reader(String(company.canonical_domain));
  } catch (e) {
    await requestSharedRead(ctx.scope, String(company.canonical_domain));
    return { ok: true, result: { skipped: `the site could not be read: ${e instanceof Error ? e.message : String(e)}` } };
  }

  /* Plan P2-4 / KN-1: the shared record (off unless HUNTLOOP_KN_INGEST=on).
     The pages just read are handed over rather than fetched again; only when
     none can be used (a cached read keeps no markup) is a separate read queued. */
  if (!(await shareSiteRead(ctx.scope, String(company.canonical_domain), site.pages))) {
    await requestSharedRead(ctx.scope, String(company.canonical_domain));
  }

  /* One fact per detector, cited to the first page it was found on (the homepage first). */
  const found = new Map<string, SiteFact & { url: string }>();
  for (const page of site.pages) {
    if (!page.html) continue;
    for (const fact of detectSiteFacts(page.html, page.kind)) {
      if (!found.has(fact.key)) found.set(fact.key, { ...fact, url: page.url });
    }
  }
  const facts = [...found.values()];
  if (!facts.length) return { ok: true, result: { found: 0, pages: site.pages.length } };

  const observedAt = new Date().toISOString();
  const { error: evidenceError } = await scope.upsert(
    "evidence",
    facts.map((f) => ({
      subject_type: "company",
      subject_id: companyId,
      claim: f.claim,
      kind: f.kind,
      confidence: f.kind === "fact" ? "high" : "medium",
      reliability: f.kind === "fact" ? "first_party" : "inferred",
      source_url: f.url,
      observed_at: observedAt,
      field: `site:${f.key}`,
    })),
    { onConflict: "org_id,subject_type,subject_id,field,live_source_key", ignoreDuplicates: false },
  );
  if (evidenceError) return { ok: false, error: `profile_company evidence: ${evidenceError.message}` };

  return { ok: true, result: { found: facts.length, facts: facts.map((f) => f.key), pages: site.pages.length } };
}
