/**
 * "Describe what you need", read by a parser instead of a model (plan P1-3).
 *
 * `intake_classify` asked Haiku three things about one short request: is it
 * buying, selling or partnering; which listed category fits; and a one-line
 * restatement. The first is a handful of verbs, the second is word overlap
 * with category paths the database already holds, and the third is the
 * person's own words, trimmed. None needs a model.
 *
 * The rules the task enforced are kept: the category is one of the ids sent
 * or null, never invented, and "none fits" (null) is preferred to a weak
 * guess, because a wrong category sends the request to the wrong suppliers.
 * The restatement adds nothing the person did not say.
 */
import type { Confidence } from "./claims.ts";
import type { IntakeDirection } from "./intake.ts";
import type { ClassifyIntakeInput, ClassifyIntakeOutput } from "./tasks/intake-classify.ts";
import { MAX_INTAKE_CATEGORIES } from "./tasks/intake-classify.ts";

const SELL = [
  /\b(find|get|need|want|looking for|generate|more)\b.{0,30}\b(customers?|clients?|buyers?|leads?|distributors? for (my|our))\b/,
  /\b(sell|selling|market|marketing|promote|offer)\b.{0,20}\b(my|our)\b/,
  /\bwe (sell|offer|provide|make|manufacture|build)\b/,
  /\bi (sell|offer|provide|make|manufacture|build)\b/,
];
const PARTNER = [
  /\b(partner|partners|partnership|joint venture|collaborat\w*|co-?develop\w*|reseller|white[- ]label partner|channel partner|integration partner)\b/,
  /\b(distributor|distribution partner)s?\b(?!.{0,15}\bfor (my|our)\b)/,
];
const BUY = [
  /\b(buy|buying|purchase|purchasing|procure|procuring|source|sourcing|need|needs|looking for|want|require|requires|hire|hiring|rent|lease|quote|quotes|supplier|suppliers|vendor|vendors)\b/,
];

const STOP = new Set([
  "the", "and", "for", "with", "our", "your", "from", "that", "this", "need", "want", "looking", "some", "about",
  "buy", "sell", "find", "into", "other", "services", "service", "products", "product", "general", "misc",
]);

const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((w) => w.length >= 3 && !STOP.has(w));

/** "gpus" and "gpu", "laptops" and "laptop": a light plural fold, no stemmer dependency. */
const fold = (w: string) => (w.length > 4 && w.endsWith("ies") ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

export function directionOf(text: string): { direction: IntakeDirection; sure: boolean } {
  const t = ` ${text.toLowerCase().replace(/\s+/g, " ")} `;
  if (SELL.some((r) => r.test(t))) return { direction: "sell", sure: true };
  if (PARTNER.some((r) => r.test(t))) return { direction: "partner", sure: true };
  if (BUY.some((r) => r.test(t))) return { direction: "buy", sure: true };
  // Most requests on a discovery service are someone looking for something.
  return { direction: "buy", sure: false };
}

/**
 * The category whose path shares the most words with the request, weighted
 * toward the leaf ("Electronics > Components > GPUs": "gpu" counts most).
 * Null unless the best is clearly ahead, so a tie is "none fits", not a coin toss.
 */
export function categoryOf(text: string, categories: ClassifyIntakeInput["categories"]): { id: string | null; strength: number } {
  const said = new Set(words(text).map(fold));
  let best: { id: string; score: number } | null = null;
  let second = 0;
  for (const c of categories.slice(0, MAX_INTAKE_CATEGORIES)) {
    const parts = c.path.split(/\s*[>/›»]\s*/).filter(Boolean);
    let score = 0;
    parts.forEach((part, i) => {
      const weight = i === parts.length - 1 ? 3 : 1;
      for (const w of new Set(words(part).map(fold))) if (said.has(w)) score += weight;
    });
    if (!score) continue;
    if (!best || score > best.score) {
      second = best?.score ?? 0;
      best = { id: c.id, score };
    } else if (score > second) second = score;
  }
  if (!best || best.score === second) return { id: null, strength: 0 };
  return { id: best.id, strength: best.score };
}

/** The request in the person's own words, one line, at most 160 characters, cut at a word. */
export function summaryOf(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  if (line.length <= 160) return line;
  const cut = line.slice(0, 159);
  const at = cut.lastIndexOf(" ");
  return `${(at > 100 ? cut.slice(0, at) : cut).replace(/[,;:.\s]+$/, "")}…`;
}

export function parseIntake(input: ClassifyIntakeInput): ClassifyIntakeOutput {
  const { direction, sure } = directionOf(input.text);
  const category = categoryOf(input.text, input.categories);
  // A leaf match is 3 points; high needs the leaf plus a clear direction.
  const confidence: Confidence = sure && category.strength >= 3 ? "high" : sure || category.id ? "medium" : "low";
  return { direction, categoryId: category.id, confidence, summary: summaryOf(input.text) };
}
