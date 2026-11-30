import type { RuleExpression, RulePriority } from "@huntloop/db/rules";

/**
 * Rules suggested by repeated corrections — ML-23.
 *
 * Nudges already say "you've overruled five of our verdicts" and send the
 * person to Learn, where the weekly analysis (an AI task) may propose
 * something. Without a model key that analysis never runs, and even with one
 * the pattern a person can see for themselves — "I keep marking fintech
 * down" — waits a week. This finds that pattern deterministically and offers
 * the rule it implies, saved inactive like every proposal, so the person
 * previews it against their pipeline before anything changes.
 *
 * ── The pattern ──────────────────────────────────────────────────────────
 *
 * MIN_CORRECTIONS or more priority corrections on companies in the same
 * industry, all in the same direction (a person moved them down, or up,
 * from what the scorer said). Mixed directions in one industry are not a
 * pattern and propose nothing. Industries are compared as written,
 * case-insensitively; one an active or proposed rule already names is
 * skipped, so accepting a suggestion makes it go away.
 *
 * ── The rule it proposes ─────────────────────────────────────────────────
 *
 * Down: an `adjust` of DOWN_WEIGHT points — enough to move a company one
 * priority band on the scorer's scale, small enough to be overruled by
 * strong evidence; the preview shows exactly which opportunities it moves.
 * Up: a `floor` at the priority people most often chose. Both are a starting
 * point for a person to edit, which the rule form allows.
 */

export const MIN_CORRECTIONS = 3;
export const DOWN_WEIGHT = -15;

const RANK: Record<string, number> = { ignore: 0, watch: 1, warm: 2, hot: 3 };

export interface Correction {
  industry: string | null;
  system: string | null;
  human: string;
}

export interface RuleSuggestion {
  industry: string;
  direction: "down" | "up";
  count: number;
  name: string;
  rationale: string;
  expression: RuleExpression;
  effect: "adjust" | "floor";
  weight: number | null;
  floorPriority: Exclude<RulePriority, "ignore"> | null;
  intent: "penalty" | "prioritize";
}

export function suggestRules(corrections: readonly Correction[], existingRuleText: readonly string[] = []): RuleSuggestion[] {
  const covered = existingRuleText.join("\n").toLowerCase();
  const groups = new Map<string, { label: string; down: number; up: number; chosenUp: string[] }>();
  for (const c of corrections) {
    const industry = c.industry?.trim();
    if (!industry || c.system === null || !(c.system in RANK) || !(c.human in RANK)) continue;
    const delta = RANK[c.human]! - RANK[c.system]!;
    if (delta === 0) continue;
    const key = industry.toLowerCase();
    const g = groups.get(key) ?? { label: industry, down: 0, up: 0, chosenUp: [] };
    if (delta < 0) g.down++;
    else {
      g.up++;
      g.chosenUp.push(c.human);
    }
    groups.set(key, g);
  }

  const out: RuleSuggestion[] = [];
  for (const [key, g] of groups) {
    if (covered.includes(key)) continue;
    const expression: RuleExpression = { field: "company.industry", op: "includes", value: g.label };
    if (g.down >= MIN_CORRECTIONS && g.up === 0) {
      out.push({
        industry: g.label,
        direction: "down",
        count: g.down,
        name: `Lower ${g.label} companies`,
        rationale: `You moved ${g.down} ${g.label} companies below the priority the scoring gave them.`,
        expression,
        effect: "adjust",
        weight: DOWN_WEIGHT,
        floorPriority: null,
        intent: "penalty",
      });
    } else if (g.up >= MIN_CORRECTIONS && g.down === 0) {
      const counts = new Map<string, number>();
      for (const p of g.chosenUp) counts.set(p, (counts.get(p) ?? 0) + 1);
      const floor = [...counts.entries()].sort((a, b) => b[1] - a[1] || RANK[a[0]]! - RANK[b[0]]!)[0]![0] as "hot" | "warm" | "watch";
      out.push({
        industry: g.label,
        direction: "up",
        count: g.up,
        name: `Keep ${g.label} companies at ${floor} or above`,
        rationale: `You moved ${g.up} ${g.label} companies above the priority the scoring gave them, most often to ${floor}.`,
        expression,
        effect: "floor",
        weight: null,
        floorPriority: floor,
        intent: "prioritize",
      });
    }
  }
  return out.sort((a, b) => b.count - a.count || a.industry.localeCompare(b.industry));
}
