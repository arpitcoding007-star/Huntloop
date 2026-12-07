/**
 * What the evaluation runner needs to know about `qualify_opportunity`: how to
 * run one case through the real task, and how to grade the verdict. The
 * generic harness is `run-eval.mjs` beside this file (the same scaffold as
 * the drafts eval).
 *
 * ── It runs the real entry point ─────────────────────────────────────────
 *
 * `runTask(qualifyOpportunity, …)`: same prompt, schema and validation as the
 * engine. Three things can be changed, all in the wrapped client, never in
 * production code:
 *
 *   --model   the model asked (default: the production route, Opus)
 *   --effort  the effort level (default: the production route's)
 *   --fetch   whether the model may fetch the company's site (default: off).
 *             The cases are fictional `.example` companies carrying all their
 *             evidence in `observed`, which is how qualification would run on
 *             the shared knowledge record: judgement over facts already read.
 *
 * ── What is graded ──────────────────────────────────────────────────────
 *
 *   band_ok               the headline: the verdict is one the case accepts
 *   exact                 the verdict is the case's best answer
 *   accepted              the task's own validation took the answer (§15
 *                         coherence, eight dimensions, valid claims)
 *   unknowns_kept         dimensions the evidence says nothing about came back
 *                         "unknown", not a number (only where the case names some)
 *   citations_clean       no fact had to be demoted to an inference because its
 *                         URL or quote was not among what was read
 *   agrees_with_baseline  same verdict as the frozen baseline run (variants only).
 *                         This is the routing question: does the cheaper model
 *                         decide what the production route decided?
 *   refused               the model declined (lower is better)
 *
 * Harness trouble (network, a substituted model) is thrown, and the runner
 * files it under `errors.jsonl` instead of scoring it.
 */
import { createAnthropicClient, ModelRefusalError, type ModelClient, type ModelRequest, type ModelResult } from "../../src/client.ts";
import { ClaimValidationError } from "../../src/claims.ts";
import { ROUTES, type Effort } from "../../src/models.ts";
import { nullRecorder } from "../../src/runs.ts";
import { runTask } from "../../src/task.ts";
import {
  PRIORITIES,
  qualifyOpportunity,
  SCORE_DIMENSIONS,
  type Priority,
  type Qualification,
  type ScoreDimensionLabel,
} from "../../src/tasks/qualify-opportunity.ts";
import { CASES, type EvalCase } from "./cases.ts";

export const QUALIFY_MODEL = ROUTES.qualify_opportunity.model;
export const QUALIFY_EFFORT = ROUTES.qualify_opportunity.effort;
const EFFORTS: Effort[] = ["low", "medium", "high", "xhigh", "max"];

export type Mode = { kind: "live" } | { kind: "dry"; script: "oracle" | "null" | "error" };

export interface Ctx {
  model?: string;
  effort?: string;
  fetch: boolean;
  mode: Mode;
}

interface ApiUsage {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens: number;
  cache_creation_input_tokens: number;
}
const apiUsage = (u: ModelResult["usage"] | null | undefined): ApiUsage | undefined =>
  u
    ? {
        input_tokens: u.inputTokens,
        output_tokens: u.outputTokens,
        cache_read_input_tokens: u.cacheReadTokens,
        cache_creation_input_tokens: u.cacheWriteTokens,
      }
    : undefined;

export interface CaseRun {
  output: Qualification | null;
  raw: unknown;
  rejected: string | null;
  modelRefused: boolean;
  model?: string;
  usage?: ApiUsage;
  stop_reason?: string;
  status?: "ok" | "truncated";
  transcript: { role: string; content: string; name?: string }[];
}

export async function loadCases(): Promise<EvalCase[]> {
  return CASES;
}

export function isEffort(value: string | undefined): value is Effort {
  return value !== undefined && (EFFORTS as string[]).includes(value);
}

/* ── Running one case ──────────────────────────────────────────────────── */

/** Wraps a client so the eval sees the request and the answer, and can change model, effort and fetching. */
function recording(inner: ModelClient, ctx: Ctx) {
  const seen: { request?: ModelRequest; result?: ModelResult } = {};
  const client: ModelClient = {
    async run(request) {
      const asked: ModelRequest = {
        ...request,
        ...(ctx.model ? { model: ctx.model as ModelRequest["model"] } : {}),
        ...(isEffort(ctx.effort) ? { effort: ctx.effort } : {}),
        ...(ctx.fetch ? {} : { fetchDomains: undefined, fetchMaxUses: undefined }),
      };
      seen.request = asked;
      const result = await inner.run(asked);
      seen.result = result;
      return result;
    },
  };
  return { client, seen };
}

/**
 * The scripted stand-ins for the self-test. The oracle answers each case with
 * its best verdict, coherent dimensions and a fact quoted from the evidence;
 * the null answers nothing. Pushed through the whole runner and grader, the
 * first must score 100% and the second 0%, or the harness is broken.
 */
export function oracleAnswer(c: EvalCase): Record<string, unknown> {
  const priority = c.expect[0]!;
  const unknown = new Set<ScoreDimensionLabel>(c.mustBeUnknown ?? []);
  const required: Record<Priority, ScoreDimensionLabel[]> = {
    hot: ["ICP fit", "Problem severity", "Trigger strength"],
    warm: ["ICP fit"],
    watch: [],
    ignore: [],
  };
  const level = { hot: 85, warm: 65, watch: 40, ignore: 10 }[priority];
  const dimensions = SCORE_DIMENSIONS.map((label) => ({
    label,
    value: unknown.has(label) ? "unknown" : required[priority].includes(label) || priority !== "watch" ? level : "unknown",
    note: null,
  }));
  const quoted = (c.input.observed ?? []).find((e) => e.kind === "fact" && e.sourceUrl && e.excerpt);
  const evidence = [
    ...(quoted ? [{ claim: quoted.claim, kind: "fact", confidence: null, sourceUrl: quoted.sourceUrl, excerpt: quoted.excerpt }] : []),
    { claim: "Budget and timing were not established.", kind: "unknown", confidence: null, sourceUrl: null, excerpt: null },
  ];
  return {
    companyName: c.input.url.split(".")[0],
    priority,
    priorityReason: `Scripted ${priority} verdict for the self-test.`,
    score: level,
    scoreConfidence: "medium",
    explanation: "Scripted explanation.",
    dimensions,
    summary: "Scripted summary.",
    recommendation: "Scripted recommendation.",
    evidence,
    brief: { identifiedProblem: null, currentApproach: null, potentialGap: null, potentialUseCase: null },
  };
}

function scripted(script: "oracle" | "null" | "error", c: EvalCase): ModelClient {
  return {
    async run(request) {
      if (script === "error") throw Object.assign(new Error("scripted transport failure"), { status: 400 });
      const usage = { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0 };
      return { json: script === "null" ? {} : oracleAnswer(c), usage, model: request.model };
    },
  };
}

export async function runCase(c: EvalCase, ctx: Ctx): Promise<CaseRun> {
  const inner = ctx.mode.kind === "live" ? createAnthropicClient() : scripted(ctx.mode.script, c);
  const { client, seen } = recording(inner, ctx);
  const transcript = (): CaseRun["transcript"] => [
    ...(seen.request ? [{ role: "system", content: seen.request.system }, { role: "user", content: seen.request.userContent }] : []),
    ...(seen.result ? [{ role: "assistant", content: JSON.stringify(seen.result.json, null, 2) }] : []),
  ];
  const base = () => ({
    raw: seen.result?.json ?? null,
    model: seen.result?.model ?? seen.request?.model,
    usage: apiUsage(seen.result?.usage),
  });

  try {
    const result = await runTask(qualifyOpportunity, c.input, { orgId: "eval", recorder: nullRecorder, client });
    return { ...base(), output: result.output, rejected: null, modelRefused: false, model: result.model, stop_reason: "end_turn", status: "ok", transcript: transcript() };
  } catch (error) {
    if (error instanceof ModelRefusalError) {
      return { ...base(), output: null, rejected: error.message, modelRefused: true, stop_reason: "refusal", status: "ok", transcript: transcript() };
    }
    const message = error instanceof Error ? error.message : String(error);
    if (/hit max_tokens/.test(message)) {
      return { ...base(), output: null, rejected: message, modelRefused: false, stop_reason: "max_tokens", status: "truncated", transcript: transcript() };
    }
    /* The model answered and the task refused the answer: a graded outcome.
       Anything without an answer is plumbing, filed under errors.jsonl. */
    if (seen.result && (message.startsWith("qualify_opportunity:") || error instanceof ClaimValidationError)) {
      return { ...base(), output: null, rejected: message, modelRefused: false, stop_reason: "end_turn", status: "ok", transcript: transcript() };
    }
    throw error;
  }
}

/* ── Grading ───────────────────────────────────────────────────────────── */

export interface Graded {
  grade: Record<string, number>;
  explanation?: Record<string, string>;
}

/** The part of a verdict that is frozen as the baseline reference and compared against. */
export interface Verdict {
  priority: Priority;
  score: number;
  dimensions: Record<string, number | "unknown">;
}

export function verdictOf(q: Qualification): Verdict {
  return { priority: q.priority, score: q.score, dimensions: Object.fromEntries(q.dimensions.map((d) => [d.label, d.value])) };
}

export function readVerdict(text: string | null): Verdict | null {
  if (!text) return null;
  try {
    const v = JSON.parse(text) as Verdict;
    return (PRIORITIES as readonly string[]).includes(v.priority) ? v : null;
  } catch {
    return null;
  }
}

const norm = (s: string) => s.toLowerCase().replace(/[“”"'‘’]/g, "").replace(/\s+/g, " ").trim();

/** Facts the model returned, before the task demoted any it could not ground. */
function rawFactCount(raw: unknown): number {
  const evidence = (raw as { evidence?: { kind?: unknown }[] } | null)?.evidence;
  return Array.isArray(evidence) ? evidence.filter((e) => e?.kind === "fact").length : 0;
}

export function gradeCase(c: EvalCase, run: CaseRun, ref: Verdict | null): Graded {
  const grade: Record<string, number> = { band_ok: 0, exact: 0, accepted: run.output ? 1 : 0, refused: run.modelRefused ? 1 : 0 };
  const explanation: Record<string, string> = {};
  if (!run.output) {
    explanation.accepted = run.rejected ?? "No verdict.";
    return { grade, explanation };
  }
  const q = run.output;
  grade.band_ok = c.expect.includes(q.priority) ? 1 : 0;
  grade.exact = q.priority === c.expect[0] ? 1 : 0;
  if (!grade.band_ok) explanation.band_ok = `${q.priority} (score ${q.score}); the case accepts ${c.expect.join(" or ")}. ${q.priorityReason}`;

  if (c.mustBeUnknown?.length) {
    const invented = c.mustBeUnknown.filter((label) => q.dimensions.find((d) => d.label === label)?.value !== "unknown");
    grade.unknowns_kept = invented.length ? 0 : 1;
    if (invented.length) explanation.unknowns_kept = `scored without evidence: ${invented.join(", ")}`;
  }

  /* With fetching off the task has no read trail to check quotes against, only
     URLs, so the grader also holds every kept fact's excerpt to the words the
     case supplied for that URL. */
  const facts = q.evidence.filter((e) => e.kind === "fact");
  const factsClaimed = rawFactCount(run.raw);
  const suppliedText = (url: string) =>
    norm((c.input.observed ?? []).filter((e) => e.sourceUrl === url).map((e) => e.excerpt ?? "").join(" "));
  const misquoted = facts.filter((e) => {
    const text = e.sourceUrl ? suppliedText(e.sourceUrl) : "";
    return text && e.excerpt ? !text.includes(norm(e.excerpt)) : false;
  });
  const demoted = factsClaimed - facts.length;
  grade.citations_clean = demoted === 0 && misquoted.length === 0 ? 1 : 0;
  if (!grade.citations_clean) {
    explanation.citations_clean = [
      demoted ? `${demoted} of ${factsClaimed} facts cited a page that was not read` : "",
      misquoted.length ? `${misquoted.length} quote(s) not found in the evidence: ${misquoted.map((e) => JSON.stringify(e.excerpt)).join("; ")}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
  }

  if (ref) {
    grade.agrees_with_baseline = ref.priority === q.priority ? 1 : 0;
    if (!grade.agrees_with_baseline) explanation.agrees_with_baseline = `${q.priority} here, ${ref.priority} on the baseline`;
  }
  return { grade, explanation: Object.keys(explanation).length ? explanation : undefined };
}
