/**
 * What Huntloop may do with each provider's answers: the licensing half of
 * the provider seam (data-intelligence plan, ingestion path 3).
 *
 * ── Why this is code and not a comment ───────────────────────────────────
 *
 * A standard API subscription almost never grants permanent storage, bulk
 * extraction, cross-customer reuse or redistribution. Assuming it does is how
 * a provider's data ends up in a shared record every workspace reads. So each
 * provider's terms, as Huntloop currently reads them, are declared here, and
 * the writers obey them:
 *
 *   · `enrich_person` stamps every licensed address with its provider and
 *     keeps it in the asking workspace only (`contact_points.licence`,
 *     `source_class = 'licensed'`).
 *   · No Knowledge Network writer accepts a licensed answer unless its entry
 *     says `sharedRecord: true`. None does today, so none can.
 *
 * `reviewed: false` means nobody has checked the clause against a signed
 * agreement yet. Until a person with the contract changes it, the strictest
 * reading applies. See docs/data-intelligence/HUNTLOOP_DATA_SOURCE_AND_PROVIDER_MATRIX.md.
 */

export interface ProviderLicence {
  /** The provider name the ledger and `enrichment_records.provider` use. */
  provider: string;
  /** Where an answer may be kept: only in the workspace that asked, or not at all beyond the call. */
  storage: "workspace" | "transient";
  /** May one workspace's paid answer be shown to another workspace? */
  crossWorkspaceReuse: boolean;
  /** May the answer enter the shared Knowledge Network? */
  sharedRecord: boolean;
  /** Days an answer may be kept before it must be re-fetched or dropped; null when the terms set no limit we rely on. */
  retentionDays: number | null;
  /** Whether a person with the signed agreement has confirmed the entries above. */
  reviewed: boolean;
  termsUrl: string;
}

export const PROVIDER_LICENCES: Record<string, ProviderLicence> = {
  apollo: {
    provider: "apollo",
    storage: "workspace",
    crossWorkspaceReuse: false,
    sharedRecord: false,
    retentionDays: null,
    reviewed: false,
    termsUrl: "https://www.apollo.io/terms",
  },
  hunter: {
    provider: "hunter",
    storage: "workspace",
    crossWorkspaceReuse: false,
    sharedRecord: false,
    retentionDays: null,
    reviewed: false,
    termsUrl: "https://hunter.io/terms-of-service",
  },
  zerobounce: {
    provider: "zerobounce",
    storage: "workspace",
    crossWorkspaceReuse: false,
    sharedRecord: false,
    retentionDays: null,
    reviewed: false,
    termsUrl: "https://www.zerobounce.net/terms-of-use/",
  },
  firecrawl: {
    provider: "firecrawl",
    /* Firecrawl returns the page; the facts are the site's own, read by Huntloop. */
    storage: "transient",
    crossWorkspaceReuse: false,
    sharedRecord: false,
    retentionDays: null,
    reviewed: false,
    termsUrl: "https://www.firecrawl.dev/terms-of-service",
  },
  overture: {
    provider: "overture",
    /* CDLA-Permissive-2.0 and Apache-2.0: keeping, sharing and selling are all
       allowed, with the source named (NOTICE). Not a signed agreement, so
       `reviewed` waits for a person, and nothing is shared until then. */
    storage: "workspace",
    crossWorkspaceReuse: true,
    sharedRecord: true,
    retentionDays: null,
    reviewed: false,
    termsUrl: "https://docs.overturemaps.org/attribution/",
  },
  exa: {
    provider: "exa",
    storage: "transient",
    crossWorkspaceReuse: false,
    sharedRecord: false,
    retentionDays: null,
    reviewed: false,
    termsUrl: "https://exa.ai/assets/Exa_Labs_Terms_of_Service.pdf",
  },
};

/** The strictest reading, for a provider nobody has declared. */
const UNKNOWN: Omit<ProviderLicence, "provider"> = {
  storage: "transient",
  crossWorkspaceReuse: false,
  sharedRecord: false,
  retentionDays: null,
  reviewed: false,
  termsUrl: "",
};

export function licenceFor(provider: string | null | undefined): ProviderLicence {
  const key = String(provider ?? "").toLowerCase();
  return PROVIDER_LICENCES[key] ?? { provider: key || "unknown", ...UNKNOWN };
}

/** Whether a provider's answer may be written to the shared record. False for every provider today. */
export function mayEnterSharedRecord(provider: string | null | undefined): boolean {
  const l = licenceFor(provider);
  return l.sharedRecord && l.reviewed;
}
