import type { PerformanceFact } from "@huntloop/ai";
import type { CompetitorDetail, Relationship } from "../data/competitor-intel";

/**
 * One competitor's record, as the closed list of facts the battlecard summary
 * (`summarize_competitor`) may cite.
 *
 * Every sentence is written here from what the page already shows. Their own
 * claims start with "They say", so the model cannot mistake a claim read from
 * their site for something Huntloop verified. Ordered by usefulness on a call
 * — the team's own words and record first — so the first facts survive the
 * task's cap.
 */
const RELATIONSHIP_PHRASE: Record<Relationship, string> = {
  uses: "use them",
  evaluating: "are evaluating them",
  former: "left them",
  mentions: "mentioned them",
  partner: "partner with them",
};

const MAX_LOSS_REASONS = 5;

export function battlecardFacts(c: CompetitorDetail): PerformanceFact[] {
  const facts: string[] = [];

  if (c.ourAdvantage?.trim()) facts.push(`Your team wrote that you win when: ${c.ourAdvantage.trim()}`);
  if (c.theirAdvantage?.trim()) facts.push(`Your team wrote that they win when: ${c.theirAdvantage.trim()}`);

  const wins = c.winList?.length ?? c.wins ?? 0;
  const losses = c.lossList.length;
  facts.push(
    wins === 0 && losses === 0
      ? "No deal has yet been won where they were present or lost to them."
      : `Deals won where they were present: ${wins}. Deals recorded as lost to them: ${losses}.`,
  );
  const reasons = c.lossList.filter((l) => l.reason?.trim()).slice(0, MAX_LOSS_REASONS);
  for (const loss of reasons) {
    facts.push(`A deal${loss.companyName ? ` with ${loss.companyName}` : ""} was lost to them because: ${loss.reason!.trim()}`);
  }

  const evidenced = c.companies.filter((x) => x.hasEvidence && x.relationship !== "partner");
  const byRelationship = new Map<Relationship, number>();
  for (const x of evidenced) byRelationship.set(x.relationship, (byRelationship.get(x.relationship) ?? 0) + 1);
  if (byRelationship.size > 0) {
    const parts = [...byRelationship].map(([r, n]) => `${n} ${RELATIONSHIP_PHRASE[r]}`);
    facts.push(`Among your prospects, with evidence: ${parts.join(", ")}.`);
  }

  const p = c.profile;
  if (p) {
    if (p.positioning) facts.push(`They say they are: ${p.positioning}`);
    if (p.valueProp) facts.push(`They say their headline promise is: ${p.valueProp}`);
    if (p.targetMarkets.length) facts.push(`They say they sell to: ${p.targetMarkets.join(", ")}.`);
    if (p.differentiators.length) facts.push(`They say what sets them apart is: ${p.differentiators.join("; ")}.`);
    if (p.pricingModel) facts.push(`They say they charge: ${p.pricingModel}`);
    if (p.strengths.length) facts.push(`Research found they demonstrably do well: ${p.strengths.join("; ")}.`);
    if (p.icpOverlap.length) facts.push(`They overlap your ideal customer profile on: ${p.icpOverlap.join(", ")}.`);
  }

  return facts.map((text, i) => ({ id: `f${i + 1}`, text }));
}
