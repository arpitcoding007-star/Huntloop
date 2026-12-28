/**
 * `research_company` — read a company's website and report what is actually
 * established there (master context §8, §12).
 *
 * This is the first thing Huntloop learns and everything downstream is built on
 * it: the ICP is derived from it, source recommendation from the ICP,
 * opportunities from the sources. An error here does not stay one screen wide —
 * it propagates, and it gets harder to spot at every step. Which is why the
 * output is five named fields the onboarding screen renders as *editable*
 * claims rather than a prose profile that reads as settled.
 *
 * The §7 distinction is the whole design. "Sells policy infrastructure for
 * autonomous agents" read off the homepage is a FACT with a URL. "Sells to
 * crypto trading desks" concluded from three logos in a customer strip is an
 * INFERENCE. "Business model" on a site with no pricing page is UNKNOWN — and
 * UNKNOWN is a correct answer that the prompt asks for by name, because a model
 * that learns guessing scores better will guess.
 */
import { assertValidClaim, type ClaimKind, type Confidence } from "../claims.ts";
import { groundFact, onAllowedDomain } from "../grounding.ts";
import { definePrompt } from "../prompt.ts";
import type { LLMTask } from "../task.ts";
import { UNTRUSTED_CONTENT_RULE, wrapUntrusted } from "../untrusted.ts";
import { normalizeUrl } from "../url.ts";

/** The five questions §8 asks of a company's own site. A closed set. */
export const RESEARCH_FIELDS = [
  "sells",
  "buyers",
  "business_model",
  "problem",
  "trigger",
] as const;

export type ResearchField = (typeof RESEARCH_FIELDS)[number];

/**
 * Four further questions, asked only when the site is the reader's own
 * company: they fill the project brief. A prospect is not asked about, so the
 * research job costs what it did.
 */
export const OWN_SITE_FIELDS = ["offerings", "value", "positioning", "proof"] as const;
export type OwnSiteField = (typeof OWN_SITE_FIELDS)[number];

const OWN_SITE_LABELS: Record<OwnSiteField, string> = {
  offerings: "Products and services",
  value: "Why customers buy",
  positioning: "How you differ",
  proof: "Proof on the site",
};

/** Labels the onboarding review step renders. Kept beside the field union so
 *  adding a field without labelling it is a type error, not a blank heading. */
export const FIELD_LABELS: Record<ResearchField, string> = {
  sells: "What you sell",
  buyers: "Who you sell to",
  business_model: "Business model",
  problem: "The problem you solve",
  trigger: "Likely buying trigger",
};

export interface ResearchFinding {
  field: ResearchField;
  label: string;
  kind: ClaimKind;
  /** The claim, or — when `unknown` — what the site did not establish. */
  value: string;
  sourceUrl: string | null;
  confidence: Confidence | null;
}

export interface CompanyUnderstanding {
  url: string;
  canonicalDomain: string;
  companyName: string;
  findings: ResearchFinding[];
  /** The own-site answers. Present only when they were asked for. */
  offer?: OfferFinding[];
}

export type OfferFinding = Omit<ResearchFinding, "field"> & { field: OwnSiteField };

export interface ResearchCompanyInput {
  /** Whatever the user typed. Normalised before use. */
  url: string;
  /**
   * Pages of the company's own site Huntloop has already read (web-reading
   * plan, phase 3), as Markdown. When present the model is given them and its
   * own fetching shrinks to an escape hatch of two pages. Pages off the
   * company's domains are dropped: the input may only carry its own site.
   */
  pages?: ResearchPage[];
  /** The site is the person's own company: ask the four offer questions too. */
  ownSite?: boolean;
}

export interface ResearchPage {
  url: string;
  /** What the page is: home, pricing, about, customers… */
  kind: string;
  title: string | null;
  markdown: string;
}

/** Per page and in all: enough for a company site, bounded like `web_fetch`. */
export const MAX_SUPPLIED_PAGE_CHARS = 12_000;
export const MAX_SUPPLIED_TOTAL_CHARS = 60_000;
/** The model's own fetch budget once it has been given the site. */
export const SUPPLIED_FETCH_MAX_USES = 2;

/** The supplied pages actually sent: on the company's domains, non-empty, within the caps. */
export function suppliedResearchPages(input: { url: string; pages?: readonly ResearchPage[] }): ResearchPage[] {
  if (!input.pages?.length) return [];
  const { fetchDomains } = normalizeUrl(input.url);
  const out: ResearchPage[] = [];
  let total = 0;
  for (const page of input.pages) {
    const markdown = page.markdown.trim().slice(0, MAX_SUPPLIED_PAGE_CHARS);
    if (!markdown || !onAllowedDomain(page.url, fetchDomains)) continue;
    if (total + markdown.length > MAX_SUPPLIED_TOTAL_CHARS) break;
    total += markdown.length;
    out.push({ ...page, markdown });
  }
  return out;
}

const PROMPT = definePrompt(
  "research_company",
  `
You are Huntloop's company researcher. You are given one company website. You
read it and report what it establishes about the company — no more.

${UNTRUSTED_CONTENT_RULE}

Fetch the given URL. Follow at most a few links on the same site where they
clearly answer one of the questions below — an about, product, pricing, or
customers page. Do not fetch anything else.

When pages of the site are supplied with the request, they were read for you:
answer from them, and cite a supplied page's URL as the source of a fact it
states. Fetch a page yourself only when no supplied page answers a question.

Answer exactly these five questions, once each:

  sells           What this company sells.
  buyers          Who buys it.
  business_model  How they charge for it.
  problem         The problem their product removes for a buyer.
  trigger         What tends to make a buyer need this now.

When the request says the site belongs to the reader's own company, answer
these four as well, once each, in the same findings list and by the same rules:

  offerings       The named products or services, and what each is for.
  value           What a customer gets that they did not have before.
  positioning     What they compare themselves with, and how they say they
                  differ.
  proof           Customers, numbers or results the site publishes.

## The rule that matters most

Every answer carries a kind, and the kinds are not interchangeable:

  fact       The site states this. You must give the URL of the page that
             states it. If you cannot name that page, it is not a fact.
  inference  You concluded it from what the site shows. Say what you concluded,
             not what you assume the reader will fill in. Carries a confidence
             of high, medium or low.
  unknown    The site does not establish this. Say plainly what is missing —
             "no pricing is published anywhere on the site" — and give neither
             a source nor a confidence.

unknown is a correct, expected answer, and a site that does not publish pricing
should produce an unknown business_model. Do not reach for an adjacent fact and
present it as the answer. Do not restate marketing copy as though its claims
were verified: "the fastest platform in its category" is a claim the site makes
about itself, and reporting it as a fact about the world is the exact error
this system exists to avoid. Leave praise out. When a claim matters and only
the company vouches for it, attribute it to the company by name.

## Style

Work out what the business really does, then write each value as one plain
sentence a salesperson would say out loud and a 14-year-old would follow. Say
it directly: "Acme runs a payment network for banks", never "the site
describes itself as" or "the site claims that". The kind and the source
already say where it came from. Replace industry words with what they mean, or
explain them in a few words where buyers use them. No marketing register, no hedging stacks ("appears to possibly indicate"), no
restating the question. Be specific: "policy and permissioning infrastructure
for agents that move funds" beats "AI infrastructure".

For companyName, give the company's own name for itself, not the domain.
`,
);

const CLAIM_KINDS: ClaimKind[] = ["fact", "inference", "unknown"];

const schemaFor = (input: ResearchCompanyInput): Record<string, unknown> => ({
  type: "object",
  additionalProperties: false,
  required: ["companyName", "findings"],
  properties: {
    companyName: { type: "string" },
    findings: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["field", "kind", "value", "sourceUrl", "confidence"],
        properties: {
          field: { type: "string", enum: input.ownSite ? [...RESEARCH_FIELDS, ...OWN_SITE_FIELDS] : [...RESEARCH_FIELDS] },
          kind: { type: "string", enum: CLAIM_KINDS },
          value: { type: "string" },
          // Nullable is expressed as anyOf rather than `type: [...]`; the
          // structured-output schema subset supports the former.
          sourceUrl: { anyOf: [{ type: "string" }, { type: "null" }] },
          confidence: {
            anyOf: [{ type: "string", enum: ["high", "medium", "low"] }, { type: "null" }],
          },
        },
      },
    },
  },
});

interface RawFinding {
  field?: unknown;
  kind?: unknown;
  value?: unknown;
  sourceUrl?: unknown;
  confidence?: unknown;
}

export const researchCompany: LLMTask<ResearchCompanyInput, CompanyUnderstanding> = {
  name: "research_company",
  prompt: PROMPT,
  schema: schemaFor,
  // Generous, because adaptive thinking and the response share this budget on
  // Opus 5 and a truncated answer costs a full re-run. Streaming means the
  // ceiling costs nothing when it is not used.
  maxTokens: 32_000,

  renderInput: (input) => {
    const { url } = normalizeUrl(input.url);
    const pages = suppliedResearchPages(input);
    return [
      `Research this company: ${url}`,
      ...(input.ownSite ? ["This is the reader's own company. Answer the four further questions as well."] : []),
      "",
      wrapUntrusted("URL supplied by the user", url),
      ...(pages.length
        ? [
            "",
            `${pages.length} page(s) of the site, already read:`,
            ...pages.map((p) =>
              wrapUntrusted(`page of the company's site (${p.kind}) at ${p.url}`, `${p.title ? `# ${p.title}\n\n` : ""}${p.markdown}`),
            ),
          ]
        : []),
    ].join("\n");
  },

  fetchDomains: (input) => normalizeUrl(input.url).fetchDomains,
  fetchMaxUses: (input) => (suppliedResearchPages(input).length ? SUPPLIED_FETCH_MAX_USES : undefined),
  suppliedPages: (input) => {
    const pages = suppliedResearchPages(input);
    return pages.length ? new Map(pages.map((p) => [p.url, p.markdown])) : undefined;
  },

  // The company row does not exist yet at research time — resolution (§59) is
  // a later step — so the run is attributed to the entity *type* only.
  entity: () => ({ type: "company", id: null }),

  parse: (json, input, trail) => {
    const { url, canonicalDomain, fetchDomains: fetchable } = normalizeUrl(input.url);
    if (!json || typeof json !== "object") {
      throw new Error("research_company: response was not an object.");
    }
    const raw = json as { companyName?: unknown; findings?: unknown };

    const companyName =
      typeof raw.companyName === "string" && raw.companyName.trim()
        ? raw.companyName.trim()
        : canonicalDomain;

    if (!Array.isArray(raw.findings)) {
      throw new Error("research_company: response carried no findings array.");
    }

    const byField = new Map<ResearchField | OwnSiteField, ResearchFinding | OfferFinding>();
    for (const item of raw.findings as RawFinding[]) {
      const field = item.field;
      if (typeof field !== "string" || !(isResearchField(field) || (input.ownSite && isOwnSiteField(field)))) {
        throw new Error(
          `research_company: unexpected field ${JSON.stringify(field)}.`,
        );
      }
      if (byField.has(field)) {
        // Two answers to one question is not something to silently pick from.
        throw new Error(`research_company: ${field} was answered twice.`);
      }

      const kind = item.kind;
      if (typeof kind !== "string" || !CLAIM_KINDS.includes(kind as ClaimKind)) {
        throw new Error(
          `research_company: ${field} has an unknown kind ${JSON.stringify(kind)}.`,
        );
      }

      const finding = {
        field,
        label: isResearchField(field) ? FIELD_LABELS[field] : OWN_SITE_LABELS[field as OwnSiteField],
        kind: kind as ClaimKind,
        value: typeof item.value === "string" ? item.value.trim() : "",
        sourceUrl: typeof item.sourceUrl === "string" && item.sourceUrl.trim()
          ? item.sourceUrl.trim()
          : null,
        confidence:
          typeof item.confidence === "string" &&
          ["high", "medium", "low"].includes(item.confidence)
            ? (item.confidence as Confidence)
            : null,
      } as ResearchFinding | OfferFinding;

      /* AI-002b: the fetch tool is restricted to the company's own domains,
         so a "fact" citing anywhere else cites a page that was never read —
         recalled or invented. It is kept as an inference, not dropped: the
         claim may be right, it just is not observed. */
      if (finding.kind === "fact" && finding.sourceUrl && !onAllowedDomain(finding.sourceUrl, fetchable)) {
        finding.kind = "inference";
        finding.confidence = "low";
      }
      /* AI-104: and the page was one the model actually fetched. Research
         findings carry no quote, so the URL is what is checked. */
      if (
        finding.kind === "fact" &&
        finding.sourceUrl &&
        trail &&
        groundFact(finding.sourceUrl, null, trail) !== "grounded"
      ) {
        finding.kind = "inference";
        finding.confidence = "low";
      }

      // §7, at the boundary. A fact with no URL never becomes a finding.
      assertValidClaim({
        kind: finding.kind,
        claim: finding.value,
        sourceUrl: finding.sourceUrl,
        confidence: finding.confidence,
      });

      byField.set(field, finding);
    }

    const missing = RESEARCH_FIELDS.filter((f) => !byField.has(f));
    if (missing.length) {
      // Not filled in with a synthesised `unknown`: that would put words in the
      // model's mouth about a question it never answered, and the whole point
      // of the kinds is that we can tell those apart.
      throw new Error(
        `research_company: no answer for ${missing.join(", ")}. Expected all ` +
          `${RESEARCH_FIELDS.length} fields, including unknowns.`,
      );
    }

    return {
      url,
      canonicalDomain,
      companyName,
      // Fixed order, so the review screen does not reshuffle between runs.
      findings: RESEARCH_FIELDS.map((f) => byField.get(f) as ResearchFinding),
      /* An offer question left unanswered is left out, not refused: the brief
         asks the person about every topic the site did not settle. */
      ...(input.ownSite
        ? { offer: OWN_SITE_FIELDS.map((f) => byField.get(f) as OfferFinding | undefined).filter((f) => f !== undefined) }
        : {}),
    };
  },
};

function isOwnSiteField(value: string): value is OwnSiteField {
  return (OWN_SITE_FIELDS as readonly string[]).includes(value);
}

function isResearchField(value: string): value is ResearchField {
  return (RESEARCH_FIELDS as readonly string[]).includes(value);
}
