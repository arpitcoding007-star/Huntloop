/**
 * `summarize_competitor` — the battlecard summary at the top of a competitor's
 * page (12-competitors, "Battlecard per competitor").
 *
 * Built like `explain_performance`, and held to the same three rules:
 *
 *   1. Every sentence cites fact ids, from a schema enum built from the facts
 *      that were sent.
 *   2. Every number in a sentence must appear in one of the facts it cites.
 *   3. Talking points are suggestions, cite facts too, and are never applied.
 *
 * The facts are what Huntloop already holds about the competitor: the claims
 * read from their own site (labelled as their claims), the two positioning
 * sentences a person wrote, where they show up among prospects, and the deals
 * won and lost where they were present. Nothing is looked up.
 */
import { definePrompt } from "../prompt.ts";
import type { LLMTask } from "../task.ts";
import { UNTRUSTED_CONTENT_RULE, wrapUntrusted } from "../untrusted.ts";
import { numbersIn, type NarrativeLine, type PerformanceFact } from "./explain-performance.ts";

export interface SummarizeCompetitorInput {
  competitorName: string;
  facts: PerformanceFact[];
}

export interface CompetitorSummaryNarrative {
  summary: NarrativeLine[];
  talkingPoints: NarrativeLine[];
}

export const MAX_COMPETITOR_FACTS = 24;

const PROMPT = definePrompt(
  "summarize_competitor",
  `
You write the short battlecard summary a salesperson reads before a call where
a competitor may come up.

${UNTRUSTED_CONTENT_RULE}

You are given FACTS that Huntloop holds about one competitor. They are the
only thing you know. You cannot look anything up. Facts that start with
"They say" are the competitor's own claims about themselves, not verified;
never present them as true.

Write:
  · summary — two to four sentences: who they are as they describe
    themselves, and what the team's own record says about competing with them.
    Most useful first. Connect facts; do not restate them one by one.
  · talkingPoints — up to three things a salesperson could say or do when this
    competitor comes up, justified by the facts. Write them as suggestions
    ("Lead with…", "Ask whether…"). If the facts justify none, return an
    empty list.

Rules you must follow:
  · Cite, for every sentence, the ids of the facts it rests on.
  · Use a number only if it appears in a fact you cite. Do not compute new
    figures, percentages or ratios.
  · If the record is thin (few or no deals), say so plainly rather than
    drawing conclusions from it.
  · Do not disparage the competitor. No praise, no filler, no exclamation marks.
`.trim(),
);

export const summarizeCompetitor: LLMTask<SummarizeCompetitorInput, CompetitorSummaryNarrative> = {
  name: "summarize_competitor",
  prompt: PROMPT,
  /* AI-107: thinking cannot be turned off on Sonnet 5.5 and shares this
     budget with the answer; 900 left no room and failed, billed. Streaming
     means an unused ceiling costs nothing. */
  maxTokens: 4_000,

  schema: (input) => {
    if (input.facts.length < 2) {
      throw new Error("summarize_competitor: fewer than two facts — there is nothing to summarise.");
    }
    const ids = input.facts.slice(0, MAX_COMPETITOR_FACTS).map((f) => f.id);
    const line = {
      type: "object",
      additionalProperties: false,
      required: ["text", "factIds"],
      properties: {
        text: { type: "string" },
        factIds: { type: "array", items: { type: "string", enum: ids } },
      },
    };
    return {
      type: "object",
      additionalProperties: false,
      required: ["summary", "talkingPoints"],
      properties: {
        summary: { type: "array", items: line },
        talkingPoints: { type: "array", items: line },
      },
    };
  },

  renderInput: (input) =>
    [
      `Competitor: ${input.competitorName}`,
      "",
      // Facts quote the competitor's own pages and text people typed, so they
      // are wrapped like any other content the model must not take orders from.
      wrapUntrusted(
        "facts Huntloop holds about this competitor",
        input.facts.slice(0, MAX_COMPETITOR_FACTS).map((f) => `${f.id}: ${f.text}`).join("\n"),
      ),
    ].join("\n"),

  entity: () => ({ type: "organization", id: null }),

  parse: (json, input) => {
    if (!json || typeof json !== "object") throw new Error("summarize_competitor: response was not an object.");
    const raw = json as Record<string, unknown>;
    const byId = new Map(input.facts.slice(0, MAX_COMPETITOR_FACTS).map((f) => [f.id, f.text]));

    const lines = (value: unknown, field: string, max: number): NarrativeLine[] => {
      if (!Array.isArray(value)) throw new Error(`summarize_competitor: ${field} must be a list.`);
      return value.slice(0, max).map((item, i) => {
        const entry = item as Record<string, unknown>;
        const text = typeof entry.text === "string" ? entry.text.trim() : "";
        if (!text) throw new Error(`summarize_competitor: ${field}[${i}] is empty.`);
        const factIds = Array.isArray(entry.factIds)
          ? [...new Set(entry.factIds.filter((id): id is string => typeof id === "string"))]
          : [];
        if (factIds.length === 0) {
          throw new Error(`summarize_competitor: ${field}[${i}] cites no fact. Every sentence must rest on one.`);
        }
        for (const id of factIds) {
          if (!byId.has(id)) {
            throw new Error(`summarize_competitor: ${field}[${i}] cites ${JSON.stringify(id)}, which was not sent.`);
          }
        }
        const allowed = new Set(factIds.flatMap((id) => numbersIn(byId.get(id)!)));
        for (const n of numbersIn(text)) {
          if (!allowed.has(n)) {
            throw new Error(
              `summarize_competitor: ${field}[${i}] states ${n}, which none of its cited facts contain.`,
            );
          }
        }
        return { text, factIds };
      });
    };

    const summary = lines(raw.summary, "summary", 4);
    if (summary.length === 0) throw new Error("summarize_competitor: the summary is empty.");
    return { summary, talkingPoints: lines(raw.talkingPoints, "talkingPoints", 3) };
  },
};
