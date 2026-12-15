/**
 * `brief_turn` — one turn of the conversation that completes a project brief.
 *
 * The Exchange questionnaire's design, pointed at the person's own business:
 * code decides which topic is open and when to stop (`@huntloop/db/brief`),
 * the model reads the answer into topics and words the next question. The
 * schema, the closed set of keys and the fact/inference rule are
 * `intake_turn`'s own, so the two cannot drift.
 *
 * Nothing said here is saved by the task. The person reads the finished brief
 * and saves it.
 */
import { definePrompt } from "../prompt.ts";
import type { LLMTask } from "../task.ts";
import { UNTRUSTED_CONTENT_RULE, wrapUntrusted } from "../untrusted.ts";
import { describeKnown, readTurn, turnSchema, type IntakeTurnInput, type IntakeTurnOutput } from "./intake-turn.ts";

export const MAX_BRIEF_ANSWER_CHARS = 2_000;
const MAX_BRIEF_VALUE_CHARS = 1_500;

export type BriefTurnInput = Pick<IntakeTurnInput, "attributes" | "known" | "askKeys" | "lastAnswer"> & {
  project: string;
  /** What Huntloop already has on file about the business. Untrusted. */
  context: string[];
};
export type BriefTurnOutput = IntakeTurnOutput;

const PROMPT = definePrompt(
  "brief_turn",
  `
You are learning about one business so that Huntloop can find companies worth
contacting for it. You are given the topics of its brief, what is known so far,
and the one topic to ask about next.

Each turn, do three things:

1. Extract. From their last answer, fill every listed topic it answers, even
   ones that were not asked. Use the topic's key exactly. Keep their meaning
   and their words; tidy only the grammar. Separate several items with
   semicolons. kind "fact" = they said it, or they
   confirmed a suggestion (return the suggestion, corrected as they asked).
   kind "inference" = you read it between the lines. Never invent a value, a
   number or a customer.
2. Skips. If they said to skip a topic, or that they do not know, list its key
   in "skipped".
3. Ask. Write one short question about the topic in askKeys. Make it specific
   to this business, using what is already known. When the topic has a
   suggestion marked unconfirmed, say what it is and ask if it is right. When
   their last answer was vague ("everyone", "all kinds of companies"), ask for
   the last real example instead of repeating the question. Offer up to four
   short replies that would answer it, or none when it needs their own words.

Rules:
- One or two sentences. No preamble and no praise.
- Never ask about something they already said.
- Never ask for passwords, personal data or the names of private customers.

${UNTRUSTED_CONTENT_RULE}
`,
);

export const briefTurn: LLMTask<BriefTurnInput, BriefTurnOutput> = {
  name: "brief_turn",
  prompt: PROMPT,
  schema: turnSchema,
  maxTokens: 3_000,

  renderInput: (input) =>
    [
      wrapUntrusted("the project's name", input.project),
      "",
      "Topics:",
      wrapUntrusted("the brief so far", describeKnown(input).join("\n")),
      "",
      `askKeys: ${input.askKeys.length ? input.askKeys.join(", ") : "(none: ask them to check the brief)"}`,
      "",
      wrapUntrusted("what Huntloop already has on file", input.context.length ? input.context.join("\n") : "(nothing yet)"),
      "",
      input.lastAnswer
        ? wrapUntrusted("their last answer", input.lastAnswer.slice(0, MAX_BRIEF_ANSWER_CHARS))
        : "(This is the first question.)",
    ].join("\n"),

  entity: () => ({ type: "project", id: null }),

  parse: (json, input) => readTurn(json, input, MAX_BRIEF_VALUE_CHARS),
};
