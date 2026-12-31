import type { DatedEvidence } from "./why-now-rules.ts";

export const bulletList = (values: string[]) =>
  values.length ? values.map((v) => `  - ${v}`).join("\n") : "  (none given)";

/** Evidence as the model reads it. The kind leads, so a guess never reads as a fact. */
export const evidenceText = (evidence: DatedEvidence[]) =>
  evidence.length
    ? evidence
        .map((e) => {
          const parts = [`[${e.kind.toUpperCase()}] ${e.claim}`];
          if (e.eventDate) parts.push(`    happened: ${e.eventDate.slice(0, 10)}`);
          if (e.confidence) parts.push(`    confidence: ${e.confidence}`);
          if (e.sourceUrl) parts.push(`    source: ${e.sourceUrl}`);
          if (e.excerpt) parts.push(`    excerpt: ${e.excerpt}`);
          return parts.join("\n");
        })
        .join("\n\n")
    : "(no evidence on file)";
