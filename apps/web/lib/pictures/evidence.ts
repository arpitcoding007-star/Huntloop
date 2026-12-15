import type { EvidenceCounts } from "@huntloop/ui";

type Kind = keyof EvidenceCounts;

export function countKinds(rows: readonly { kind: Kind }[]): EvidenceCounts {
  const counts: EvidenceCounts = { fact: 0, inference: 0, unknown: 0 };
  for (const r of rows) counts[r.kind]++;
  return counts;
}

/** The same counts per company, the best-evidenced first. Claims about no named company are left out. */
export function countBySubject(
  rows: readonly { kind: Kind; subject?: string | null; subjectHref?: string | null }[],
): { subject: string; href: string | null; counts: EvidenceCounts }[] {
  const by = new Map<string, { subject: string; href: string | null; counts: EvidenceCounts }>();
  for (const r of rows) {
    if (!r.subject) continue;
    const at = by.get(r.subject) ?? { subject: r.subject, href: r.subjectHref ?? null, counts: { fact: 0, inference: 0, unknown: 0 } };
    at.counts[r.kind]++;
    by.set(r.subject, at);
  }
  const total = (c: EvidenceCounts) => c.fact + c.inference + c.unknown;
  return [...by.values()].sort((a, b) => b.counts.fact - a.counts.fact || total(b.counts) - total(a.counts) || a.subject.localeCompare(b.subject));
}
