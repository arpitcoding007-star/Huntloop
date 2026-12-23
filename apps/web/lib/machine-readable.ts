/**
 * The site described for machines: JSON-LD for search engines, `llms.txt`
 * for AI assistants, `security.txt` for security researchers (ML-17, ML-18,
 * ML-8).
 *
 * ── The rule for everything in this file ─────────────────────────────────
 *
 * It may say only what the human-readable site already says. A machine-
 * readable claim is still a claim, and one an assistant will repeat without
 * the page around it; this product's whole position is that a claim needs a
 * source. So the descriptions are the pages' own sentences, the lists are
 * built from the same arrays that render the pages, and nothing here names a
 * price, a customer or a competitor.
 *
 * Pure: the routes pass in the base URL, the lists and the date, which is
 * what lets the tests check every case without a server.
 */

/** The positioning line the Open Graph card already uses. */
export const SITE_DESCRIPTION =
  "Know who needs you before you reach out. Qualified opportunities with evidence, not lead lists.";

export interface PageRef {
  slug: string;
  title: string;
  headline: string;
}

/**
 * JSON-LD for the home page: the organisation, the product and, when given,
 * the questions the page answers (ML-32).
 *
 * The questions are the help section's own, every one of them, word for word
 * (`_home/help-items.ts`): the page lists them all under "All", so nothing
 * here is absent from the page. The use-case pages answer no questions, so
 * they carry none; writing questions for them is a content decision.
 *
 * Since August 2023 Google shows FAQ results only for well-known government
 * and health sites, so this earns no rich result there. It is for the
 * engines and assistants that still read `FAQPage`.
 */
export function homeStructuredData(
  base: string,
  questions: readonly { q: string; a: string }[] = [],
): Record<string, unknown> {
  const url = new URL("/", base).toString();
  const faq = questions.length
    ? [
        {
          "@type": "FAQPage",
          "@id": `${url}#faq`,
          url,
          mainEntity: questions.map(({ q, a }) => ({
            "@type": "Question",
            name: q,
            acceptedAnswer: { "@type": "Answer", text: a },
          })),
        },
      ]
    : [];
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${url}#organization`, name: "Huntloop", url },
      {
        "@type": "SoftwareApplication",
        "@id": `${url}#software`,
        name: "Huntloop",
        url,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        description: SITE_DESCRIPTION,
        publisher: { "@id": `${url}#organization` },
      },
      ...faq,
    ],
  };
}

/**
 * JSON for a `<script type="application/ld+json">` body. `<` is escaped so a
 * string can never close the script element, whatever it contains.
 */
export function jsonLdText(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/**
 * `/llms.txt`, in the shape the llms.txt proposal describes: a title, a
 * one-paragraph summary, then sections of links with a line each. The
 * proposal is not a standard, so this is deliberately the minimum: what the
 * site is, and where its public pages are.
 */
export function llmsTxt(base: string, useCases: readonly PageRef[], approaches: readonly PageRef[]): string {
  const link = (path: string) => new URL(path, base).toString();
  const lines = [
    "# Huntloop",
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    "Huntloop is sales intelligence built around one unit: a qualified opportunity with evidence. " +
      "Every claim it shows is labelled as a sourced fact, an inference or unknown; scores are explained " +
      "dimension by dimension, with unmeasured ones shown as unknown; and an opportunity carries the dated " +
      "trigger that makes it worth contacting now. Email is drafted from that evidence and, by default, " +
      "sent only after a person approves it.",
    "",
    "## Who it is for",
    "",
    ...useCases.map((u) => `- [${u.title}](${link(`/for/${u.slug}`)}): ${u.headline}`),
    "",
    "## Compared with other approaches",
    "",
    ...approaches.map((a) => `- [${a.title}](${link(`/compare/${a.slug}`)}): ${a.headline}`),
    "",
    "## Start",
    "",
    `- [Home](${link("/")})`,
    `- [What it costs](${link("/pricing")}): free today, with what a free workspace includes`,
    `- [Create an account](${link("/signup")})`,
    "",
  ];
  return lines.join("\n");
}

/** How long a published `security.txt` stays valid. RFC 9116 asks for under a year. */
export const SECURITY_TXT_DAYS = 180;

/**
 * `/.well-known/security.txt` (RFC 9116), or null while there is no contact
 * address to publish: a security.txt without a `Contact` is invalid, and an
 * invented address would be worse than none. The contact is the one the
 * legal pages and the footer use (`IDENTITY.contactEmail` in `legal.ts`).
 *
 * `Expires` is computed per request, a fixed window ahead, so the file never
 * goes stale on its own; the commitment it renews is that the address is
 * read.
 */
export function securityTxt(contactEmail: string | null, base: string, now: Date): string | null {
  if (!contactEmail) return null;
  const expires = new Date(now.getTime() + SECURITY_TXT_DAYS * 24 * 3600_000);
  return [
    `Contact: mailto:${contactEmail}`,
    `Expires: ${expires.toISOString().replace(/\.\d{3}Z$/, "Z")}`,
    "Preferred-Languages: en",
    `Canonical: ${new URL("/.well-known/security.txt", base).toString()}`,
    "",
  ].join("\n");
}
