/**
 * The one place in Huntloop that talks to a model.
 *
 * Everything above this file works against `ModelClient`, which is a four-field
 * interface. That indirection buys two specific things and is not there for
 * abstraction's sake:
 *
 *   · The task tests run with a scripted client, so §7's rules are proven
 *     without a key, without a network, and without spending money on CI.
 *   · Plan D5 accepts a single-provider dependency but asks that the swap be
 *     *possible*. This is the seam. It is ~40 lines, not a provider framework.
 */
import Anthropic from "@anthropic-ai/sdk";
import { transformJSONSchema } from "@anthropic-ai/sdk/lib/transform-json-schema";
import { aiRequestTimeoutMs, anthropicApiKey, hasAiDeadline, requestTimeoutMs, withAiDeadline } from "./env.ts";
import { capabilities, type Effort, type ModelId, type TokenUsage } from "./models.ts";

export interface ModelRequest {
  model: ModelId;
  effort: Effort;
  maxTokens: number;
  /** Stable, cached prefix. Never interpolate per-call values into this. */
  system: string;
  /** The per-call payload. Placed after the cache breakpoint. */
  userContent: string;
  /** JSON Schema the response is constrained to (`output_config.format`). */
  schema: Record<string, unknown>;
  /**
   * When set, the model may fetch pages — restricted to these hosts.
   *
   * The allow-list is the point. `web_fetch` will only retrieve URLs already
   * present in the conversation, but "already present" includes URLs the model
   * read on a page it just fetched, so an untrusted page can otherwise walk the
   * model to a host we never intended it to visit.
   */
  fetchDomains?: string[];
  /**
   * How many pages the model may fetch. Default 5. A task that already
   * supplies the site's pages in `userContent` lowers it to an escape hatch
   * (web-reading plan, phase 3).
   */
  fetchMaxUses?: number;
}

/** A page the model read with `web_fetch` during the call, as the API returned it. */
export interface FetchedPage {
  url: string;
  /** The page's text; empty for a PDF or a page the API returned as binary. */
  text: string;
}

export interface ModelResult {
  /** The structured output, already parsed. Validation is the caller's job. */
  json: unknown;
  usage: TokenUsage;
  model: string;
  /**
   * AI-104: every page `web_fetch` returned, across all continuations. A task
   * that cites sources checks each cited URL and quote against these, so a
   * fact can only claim a page the model actually read and words it says.
   */
  fetched?: FetchedPage[];
}

export interface ModelClient {
  run(request: ModelRequest): Promise<ModelResult>;
}

export class ModelRefusalError extends Error {
  /** The policy category, when the API reports one. */
  category: string | null;

  constructor(category: string | null) {
    super(
      `The model declined this request${category ? ` (${category})` : ""}. ` +
        "This is an answer, not an outage — surface it rather than retrying.",
    );
    this.name = "ModelRefusalError";
    this.category = category;
  }
}

const USAGE = Symbol("usage");

/** Attaches the tokens spent so far to an error thrown after the call. */
function withUsage(error: unknown, usage: TokenUsage): unknown {
  const spent = usage.inputTokens + usage.outputTokens + usage.cacheReadTokens + usage.cacheWriteTokens;
  if (spent > 0 && error instanceof Error) {
    (error as Error & { [USAGE]?: TokenUsage })[USAGE] = { ...usage };
  }
  return error;
}

/** The tokens a failed call was billed for, when it got far enough to be. */
export function usageOf(error: unknown): TokenUsage | null {
  if (!(error instanceof Error)) return null;
  return (error as Error & { [USAGE]?: TokenUsage })[USAGE] ?? null;
}

/** A server tool paused the turn more times than we are willing to resume. */
const MAX_CONTINUATIONS = 5;

export function createAnthropicClient(): ModelClient {
  /* AI-001: a timeout inside the function limit, and no SDK retries — the job
     queue retries with backoff, and a retry inside a function about to be
     killed is a second bill for nothing. */
  const anthropic = new Anthropic({
    apiKey: anthropicApiKey(),
    timeout: aiRequestTimeoutMs(),
    maxRetries: 0,
  });

  return {
    run(request: ModelRequest): Promise<ModelResult> {
      /* AI-102: one deadline for the whole run. A job runner sets its own;
         a Server Action set none, so each pause_turn continuation got a
         fresh timeout and one research run could take five minutes. Now
         every continuation shares what is left of the first one's. */
      if (hasAiDeadline()) return runOnce(request);
      return withAiDeadline(Date.now() + aiRequestTimeoutMs(), () => runOnce(request));
    },
  };

  async function runOnce(request: ModelRequest): Promise<ModelResult> {
    const params = messageParams(request);
    const messages = params.messages;

    const usage: TokenUsage = {
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
    };
    let message: Anthropic.Beta.BetaMessage | undefined;
    const fetched: FetchedPage[] = [];

    try {
      for (let attempt = 0; attempt <= MAX_CONTINUATIONS; attempt++) {
        const stream = anthropic.beta.messages.stream({ ...params, messages }, { timeout: requestTimeoutMs() });

        message = await stream.finalMessage();
        accumulate(usage, message.usage);
        collectFetched(message, fetched);

        if (message.stop_reason === "refusal") {
          throw new ModelRefusalError(message.stop_details?.category ?? null);
        }
        // A server tool hit its per-turn iteration cap. Re-send with the
        // assistant turn appended and the server resumes where it stopped; do
        // not add a "continue" message, which the API does not expect here.
        if (message.stop_reason === "pause_turn") {
          messages.push({ role: "assistant", content: message.content });
          continue;
        }
        if (message.stop_reason === "max_tokens") {
          throw new Error(
            `Response hit max_tokens (${request.maxTokens}) before finishing. ` +
              "On this model max_tokens caps thinking and output together, so " +
              "raise it or lower the effort rather than parsing a truncated answer.",
          );
        }
        break;
      }

      if (!message) throw new Error("No response from the model.");
      if (message.stop_reason === "pause_turn") {
        throw new Error(
          `Still paused after ${MAX_CONTINUATIONS} continuations — the fetch ` +
            "loop is not converging. Failing rather than billing indefinitely.",
        );
      }

      return { json: parseStructuredOutput(message), usage, model: message.model, fetched };
    } catch (error) {
      /* AI-010: the tokens of a refused, truncated or unparseable answer
         were billed. The error carries them so the run records the cost. */
      throw withUsage(error, usage);
    }
  }
}

/**
 * The Messages API parameters for one request (plan P1-5): shared by the
 * streaming client and the Batch API, so a batched request is the same
 * request, at half the price. Everything the comments in `runOnce` used to
 * explain is here: bounded `web_fetch`, server-side fallback, the cached
 * system block, adaptive thinking, and the supported schema.
 */
export function messageParams(request: ModelRequest): Anthropic.Beta.MessageCreateParamsNonStreaming & { messages: Anthropic.Beta.BetaMessageParam[] } {
  const caps = capabilities(request.model);
  const tools =
    request.fetchDomains && caps.webFetch
      ? [
          {
            type: "web_fetch_20260209" as const,
            name: "web_fetch" as const,
            /* AI-011: bounded. Every fetched page is input tokens on this
               request and again on each pause_turn continuation. */
            max_uses: Math.max(1, Math.min(request.fetchMaxUses ?? 5, 5)),
            max_content_tokens: 20_000,
            allowed_domains: request.fetchDomains,
            /* Only the model calls it, never code execution, which keeps the
               request eligible for zero data retention (audit pass 24). */
            allowed_callers: ["direct"] as Array<"direct">,
          },
        ]
      : undefined;
  return {
    model: request.model,
    max_tokens: request.maxTokens,
    /* Server-side fallback: Anthropic routes a classifier refusal by
       category instead of us pinning a substitute model. */
    ...(caps.serverFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    system: [
      {
        type: "text",
        text: request.system,
        /* §7.2: the system prompt is byte-identical across calls, so it bills
           at 0.1x from the second call on. Nothing per-call may reach it. */
        cache_control: { type: "ephemeral" },
      },
    ],
    ...(caps.adaptiveThinking ? { thinking: { type: "adaptive" as const } } : {}),
    output_config: {
      ...(caps.effort ? { effort: request.effort } : {}),
      /* AI-101: the SDK's transform keeps what structured outputs support. */
      format: { type: "json_schema" as const, schema: supportedSchema(request.schema) },
    },
    ...(tools ? { tools } : {}),
    messages: [{ role: "user", content: request.userContent }],
  } as Anthropic.Beta.MessageCreateParamsNonStreaming & { messages: Anthropic.Beta.BetaMessageParam[] };
}

/** Exported for the batch path: the same JSON extraction and usage tally. */
export { accumulate as accumulateUsage, parseStructuredOutput };

/**
 * The schema as structured outputs accepts it (AI-101). Exported so the task
 * tests can prove every task's schema survives the transform.
 */
export function supportedSchema(schema: Record<string, unknown>): Record<string, unknown> {
  return transformJSONSchema(schema) as Record<string, unknown>;
}

function collectFetched(message: Anthropic.Beta.BetaMessage, into: FetchedPage[]): void {
  for (const block of message.content) {
    if (block.type !== "web_fetch_tool_result") continue;
    const result = block.content;
    if (result.type !== "web_fetch_result") continue;
    const source = result.content.source;
    into.push({ url: result.url, text: source.type === "text" ? source.data : "" });
  }
}

function accumulate(into: TokenUsage, usage: Anthropic.Beta.BetaUsage): void {
  into.inputTokens += usage.input_tokens ?? 0;
  into.outputTokens += usage.output_tokens ?? 0;
  into.cacheReadTokens += usage.cache_read_input_tokens ?? 0;
  into.cacheWriteTokens += usage.cache_creation_input_tokens ?? 0;
}

/**
 * Pulls the JSON out of a constrained response.
 *
 * With `output_config.format` the model cannot emit invalid JSON, so a parse
 * failure here means something structural changed — not that the model had a
 * bad day. Saying so in the error saves the next person an hour.
 */
function parseStructuredOutput(message: Anthropic.Beta.BetaMessage): unknown {
  const text = message.content
    .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === "text")
    .map((block) => block.text)
    .join("");

  if (!text.trim()) {
    throw new Error(
      `The response carried no text block (stop_reason: ${message.stop_reason}).`,
    );
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      "A schema-constrained response did not parse as JSON. The request was " +
        "not constrained the way this code assumes — check output_config.format.",
    );
  }
}
