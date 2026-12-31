/**
 * Task → model routing, and the price list used to attribute cost.
 *
 * This is plan §7.1 expressed as code rather than as a table in a document, so
 * that "which model ran this?" is answered by the thing that actually ran.
 *
 * The routing rule the plan states, and this file encodes: Haiku only where the
 * task is genuinely closed-set classification; everything whose output a
 * customer eventually reads runs on Opus. The failure cost of a bad
 * qualification or a tone-deaf opening line is far larger than the token delta,
 * and that is a judgement worth making once, here, rather than per call site.
 */

export const MODELS = {
  opus: "claude-opus-5-5",
  sonnet: "claude-sonnet-5-5",
  haiku: "claude-haiku-5-5",
} as const;

export type ModelId = (typeof MODELS)[keyof typeof MODELS];

/** Effort levels, per the API's `output_config.effort`. */
export type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export interface Route {
  model: ModelId;
  effort: Effort;
}

/**
 * Every task Huntloop runs. Adding a member here without adding a route is a
 * type error, which is the point — a task with no declared model would
 * otherwise silently inherit whatever the last caller passed.
 */
export type TaskName =
  | "research_company"
  | "recommend_sources"
  | "extract_signals"
  | "qualify_opportunity"
  | "explain_why_now"
  | "personalize_message"
  | "classify_reply"
  | "sales_agent"
  | "draft_scoring_rules"
  | "analyze_performance"
  | "research_competitor"
  | "draft_icp"
  | "explain_performance"
  | "summarize_competitor"
  | "workspace_assistant"
  | "cluster_demand"
  | "infer_preferences"
  | "intake_classify"
  | "intake_turn"
  | "brief_turn"
  | "map_business"
  | "describe_products"
  | "explain_match"
  | "read_supply_page";

export const ROUTES: Record<TaskName, Route> = {
  // Multi-source synthesis whose quality propagates into every later step.
  research_company: { model: MODELS.opus, effort: "high" },
  recommend_sources: { model: MODELS.opus, effort: "medium" },
  // Deterministic extraction from fetched pages into §33's normalized event.
  extract_signals: { model: MODELS.haiku, effort: "medium" },
  // This decides where money goes, and must be willing to return IGNORE (§17).
  qualify_opportunity: { model: MODELS.opus, effort: "high" },
  /* A short argument over dated claims already on file, each citation checked
     in code. Asked from a screen, and only when something recent is on file. */
  explain_why_now: { model: MODELS.sonnet, effort: "medium" },
  // The customer-visible artifact. A bad opener burns the prospect permanently.
  personalize_message: { model: MODELS.opus, effort: "medium" },
  // Short input, fixed label set, high volume.
  classify_reply: { model: MODELS.haiku, effort: "low" },
  sales_agent: { model: MODELS.opus, effort: "medium" },
  // Writes executable policy. A rule a customer approves runs against every
  // company thereafter, so a plausible-but-wrong proposal is more expensive
  // than a wrong answer about one opportunity — and the review screen only
  // catches it if the proposal is coherent enough to be read.
  draft_scoring_rules: { model: MODELS.opus, effort: "high" },
  analyze_performance: { model: MODELS.opus, effort: "high" },
  // Reads a third party's site, and its output becomes sentences a
  // salesperson repeats out loud about a company that is not present to
  // correct them. High effort for the same reason `qualify_opportunity` has
  // it: the cost of a confident wrong answer is paid by somebody else.
  research_competitor: { model: MODELS.opus, effort: "high" },
  /* The profile every later judgement is made against. High effort for the
     same reason `draft_scoring_rules` has it: this output is not an answer
     about one company, it is the *policy* that decides which companies are
     ever looked at — and the review screen only catches a wrong draft if the
     draft is coherent enough to be read carefully.

     The specific failure high effort buys protection against is the generic
     answer. A model at low effort asked to draft a B2B ICP produces "Series A
     to C, 50–500 employees, North America" for everyone, and that answer is
     never obviously wrong enough for a user to reject it. */
  draft_icp: { model: MODELS.opus, effort: "high" },
  /* Connects figures that were already computed; it cannot produce one (its
     parser rejects any number its cited facts do not contain). Summarising a
     closed list is mid-tier work, and this runs on a screen people open
     weekly, so the cheaper model is the right default. */
  explain_performance: { model: MODELS.sonnet, effort: "medium" },
  /* The same closed-list summary as explain_performance, over one competitor's
     record; same parser rules, same tier. */
  summarize_competitor: { model: MODELS.sonnet, effort: "medium" },
  /* The workspace co-pilot (P4). Answers from tools over the workspace's own
     rows, with citations checked against what the tools returned. Mid-tier by
     default because it is conversational and frequent; nothing it says is
     acted on without a person pressing a button. */
  workspace_assistant: { model: MODELS.sonnet, effort: "medium" },
  /* Groups short paraphrases into themes. Every reference is closed over the
     ids sent and every new theme is a proposal a person accepts, so this is
     mid-tier work; it runs at most daily per workspace. */
  cluster_demand: { model: MODELS.sonnet, effort: "medium" },
  /* Groups one person's short notes into standing instructions, each citing
     three of them; style items apply with an undo, targeting ones wait for a
     yes. Mid-tier, and at most once a day per person. */
  infer_preferences: { model: MODELS.sonnet, effort: "medium" },
  /* Exchange intake: free text to direction plus one category id from the
     closed list sent. Closed-set classification, exactly what Haiku is for. */
  intake_classify: { model: MODELS.haiku, effort: "low" },
  /* Exchange intake, one questionnaire turn: extract answers into keys the
     category defines and phrase the next question. High volume and short;
     the code, not the model, decides what is still required and when to
     stop (intake.ts), so the judgement here is phrasing. Mid-tier, low. */
  intake_turn: { model: MODELS.sonnet, effort: "low" },
  /* The project brief's conversation: the same job as `intake_turn` about the
     person's own business, and as latency-bound. */
  brief_turn: { model: MODELS.sonnet, effort: "low" },
  /* The customer's own business, explained and listed, then each product in
     full. Rewriting pages Huntloop has already read, with names, numbers and
     prices checked by code afterwards, so mid-tier work; and somebody is
     looking at the screen while it runs, inside a 60-second function. */
  map_business: { model: MODELS.sonnet, effort: "medium" },
  describe_products: { model: MODELS.sonnet, effort: "low" },
  /* Exchange matching (DN-44): judge up to twenty candidates' published
     evidence against the buyer's must-haves, citing from a closed set, and
     write one reason each. Reading comprehension over short texts; the
     number it feeds is computed in code from the citations. */
  explain_match: { model: MODELS.sonnet, effort: "medium" },
  /* One fetched page, read into quoted fields that code checks against the
     page. Extraction, so mid-tier; the checking is not the model's. */
  read_supply_page: { model: MODELS.sonnet, effort: "medium" },
};

/**
 * Plan P1-2: the cheaper routes these five tasks move to once the eval shows
 * parity (qualify: priority-band agreement of at least 90% with Opus; drafts
 * at least level in a blind test). Off by default; `ROUTES` above stays the
 * route until then.
 *
 *   HUNTLOOP_AI_ROUTES=economy                      all five
 *   HUNTLOOP_AI_ROUTES=economy:qualify_opportunity  only the tasks listed
 *
 * Opus stays one flag away: a caller passes `escalate` to run a task on its
 * `ROUTES` entry, and `runTask` escalates once by itself when an economy
 * answer fails the task's own checks.
 */
export const ECONOMY_ROUTES: Partial<Record<TaskName, Route>> = {
  qualify_opportunity: { model: MODELS.sonnet, effort: "high" },
  personalize_message: { model: MODELS.sonnet, effort: "medium" },
  draft_icp: { model: MODELS.sonnet, effort: "high" },
  draft_scoring_rules: { model: MODELS.sonnet, effort: "high" },
  sales_agent: { model: MODELS.sonnet, effort: "medium" },
};

/** Which tasks the economy routes are switched on for (none by default). */
export function economyTasks(env: string | undefined = process.env.HUNTLOOP_AI_ROUTES): Set<TaskName> {
  const value = (env ?? "").trim();
  if (value === "economy") return new Set(Object.keys(ECONOMY_ROUTES) as TaskName[]);
  if (!value.startsWith("economy:")) return new Set();
  const listed = value.slice("economy:".length).split(",").map((t) => t.trim());
  return new Set(listed.filter((t): t is TaskName => t in ECONOMY_ROUTES));
}

/**
 * `HUNTLOOP_AI_ROUTES=lean`: the whole product for a few dollars a month.
 *
 * Haiku reads and judges, for about a cent a company where Opus costs about
 * sixty. That needs Huntloop to read the site itself, because Haiku has no web
 * tool, so lean turns that reader on (`leanRoutes`). Words a customer sees, and
 * policy that later judgements rest on, stay on Sonnet.
 *
 * An answer that fails its task's checks gets one try on `LEAN_SECOND`, never
 * Opus. A site Huntloop could not read goes there at once, with the web tool.
 *
 * Quality against Opus is not measured yet: run `npm run eval:qualify` with
 * `--model` before relying on the verdicts.
 */
const LEAN_ROUTES: Partial<Record<TaskName, Route>> = {
  research_company: { model: MODELS.haiku, effort: "medium" },
  qualify_opportunity: { model: MODELS.haiku, effort: "high" },
  research_competitor: { model: MODELS.haiku, effort: "medium" },
  explain_why_now: { model: MODELS.haiku, effort: "medium" },
  recommend_sources: { model: MODELS.haiku, effort: "medium" },
  explain_performance: { model: MODELS.haiku, effort: "medium" },
  summarize_competitor: { model: MODELS.haiku, effort: "medium" },
  cluster_demand: { model: MODELS.haiku, effort: "medium" },
  infer_preferences: { model: MODELS.haiku, effort: "medium" },
  intake_turn: { model: MODELS.haiku, effort: "low" },
  brief_turn: { model: MODELS.haiku, effort: "low" },
  explain_match: { model: MODELS.haiku, effort: "medium" },
  read_supply_page: { model: MODELS.haiku, effort: "medium" },
  map_business: { model: MODELS.sonnet, effort: "low" },
  describe_products: { model: MODELS.sonnet, effort: "low" },
  personalize_message: { model: MODELS.sonnet, effort: "low" },
  draft_icp: { model: MODELS.sonnet, effort: "medium" },
  draft_scoring_rules: { model: MODELS.sonnet, effort: "medium" },
  sales_agent: { model: MODELS.sonnet, effort: "low" },
  workspace_assistant: { model: MODELS.sonnet, effort: "low" },
  analyze_performance: { model: MODELS.sonnet, effort: "medium" },
};
const LEAN_SECOND: Route = { model: MODELS.sonnet, effort: "medium" };

export function leanRoutes(env: string | undefined = process.env.HUNTLOOP_AI_ROUTES): boolean {
  return (env ?? "").trim() === "lean";
}

/** The cheaper first route a task has now, if any: what the spend screen counts second tries against. */
export function firstRoute(task: TaskName): Route | undefined {
  return leanRoutes() ? LEAN_ROUTES[task] : economyTasks().has(task) ? ECONOMY_ROUTES[task] : undefined;
}

/**
 * The route a task runs on now: its economy or lean route when switched on and
 * not escalated. `needsWeb` is a task that must fetch pages itself.
 */
export function routeFor(task: TaskName, opts: { escalate?: boolean; needsWeb?: boolean } = {}): Route & { economy: boolean } {
  if (leanRoutes()) {
    const lean = LEAN_ROUTES[task];
    if (!lean) return { ...ROUTES[task], economy: false };
    if (opts.escalate || (opts.needsWeb && !capabilities(lean.model).webFetch)) return { ...LEAN_SECOND, economy: false };
    return { ...lean, economy: lean.model !== LEAN_SECOND.model };
  }
  const economy = !opts.escalate && economyTasks().has(task) ? ECONOMY_ROUTES[task] : undefined;
  return economy ? { ...economy, economy: true } : { ...ROUTES[task], economy: false };
}

/**
 * What each model's request surface accepts.
 *
 * This exists because the differences are 400 errors, not degradations.
 * Encoding them here means a routing change — moving `extract_signals` to a
 * cheaper model, say — cannot silently produce a request shape that model has
 * never accepted.
 *
 * The 5.5 family all run adaptive thinking and take `effort`; none accepts
 * disabled thinking or a forced `tool_choice`, and nothing here sends either.
 * Haiku 5.5 has no dynamic-filtering web tools and no server-side refusal
 * fallback, so neither is sent to it.
 */
export interface ModelCapabilities {
  adaptiveThinking: boolean;
  effort: boolean;
  webFetch: boolean;
  /** Accepts `fallbacks: "default"` (server-side refusal fallback). */
  serverFallback: boolean;
}

const CAPABILITIES: Record<ModelId, ModelCapabilities> = {
  [MODELS.opus]: { adaptiveThinking: true, effort: true, webFetch: true, serverFallback: true },
  [MODELS.sonnet]: { adaptiveThinking: true, effort: true, webFetch: true, serverFallback: true },
  [MODELS.haiku]: { adaptiveThinking: true, effort: true, webFetch: false, serverFallback: false },
};

export function capabilities(model: ModelId): ModelCapabilities {
  return CAPABILITIES[model];
}

/**
 * List price in USD per million tokens (Anthropic first-party, 2026-10).
 *
 * Cache reads are listed per model rather than derived, because they are not
 * one ratio: Opus 5.5 reads at $0.20 against $4.00 input (0.05×), Sonnet 5.5
 * at $0.20 against $2.00 (0.1×). Haiku 5.5 is priced by prompt length — the
 * `long` rate applies to a call whose prompt exceeds `long.above` tokens. Its
 * cache-read rate is not published in our reference and is assumed at 0.1×.
 */
interface Price {
  input: number;
  output: number;
  cacheRead: number;
  long?: { above: number; input: number; output: number };
}

const PRICES: Record<ModelId, Price> = {
  [MODELS.opus]: { input: 4.0, output: 20.0, cacheRead: 0.2 },
  // AI-112: Sonnet 5.5 cache reads list at $0.10, not the 0.1x-of-input rule.
  [MODELS.sonnet]: { input: 2.0, output: 10.0, cacheRead: 0.1 },
  [MODELS.haiku]: {
    input: 0.1,
    output: 0.5,
    cacheRead: 0.01,
    long: { above: 100_000, input: 0.5, output: 2.5 },
  },
};

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

/**
 * Cost of one call, in cents, to four decimal places.
 *
 * Cache reads bill at a small fraction of input and cache writes at ~1.25×, which is the
 * whole reason §7.2 calls caching the biggest lever: the ICP and product
 * context are byte-identical across every opportunity in a campaign, so almost
 * all of a mature campaign's input tokens should be arriving at the 0.1× rate.
 * If they are not, the cache is broken and this number is how you find out.
 */
/**
 * The model whose prices apply to a response (AI-004).
 *
 * A server-side fallback can answer with a different model than the one
 * routed, and the bill is at the served model's rate. A dated snapshot id
 * prices as its family; an id this table does not know prices as the route,
 * which is the best estimate available rather than a guess at zero.
 */
export function pricedModel(served: string | null | undefined, routed: ModelId): ModelId {
  if (!served) return routed;
  const known = Object.keys(PRICES) as ModelId[];
  return known.find((m) => served === m) ?? known.find((m) => served.startsWith(`${m}-`)) ?? routed;
}

export function estimateCostCents(model: ModelId, usage: TokenUsage): number {
  const base = PRICES[model];
  const prompt = usage.inputTokens + usage.cacheReadTokens + usage.cacheWriteTokens;
  const price = base.long && prompt > base.long.above ? { ...base, ...base.long } : base;
  const perToken = (n: number, rate: number) => (n / 1_000_000) * rate;
  const usd =
    perToken(usage.inputTokens, price.input) +
    perToken(usage.cacheReadTokens, price.cacheRead) +
    perToken(usage.cacheWriteTokens, price.input * 1.25) +
    perToken(usage.outputTokens, price.output);
  return Math.round(usd * 100 * 10_000) / 10_000;
}
