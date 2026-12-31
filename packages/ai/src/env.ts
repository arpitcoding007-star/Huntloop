import { AsyncLocalStorage } from "node:async_hooks";
/**
 * Environment access for the AI layer, in one place for the same reason
 * packages/db keeps it in one place: a missing key should fail with a sentence,
 * not with `undefined` reaching an HTTP header.
 *
 * Note the deliberate asymmetry with `required()` in @huntloop/db. There, a
 * missing key is always an error, because a configured Supabase project is the
 * only way the app works at all. Here, a missing key is a *normal* state — the
 * product has real screens that run without a model, and §7's rule against
 * presenting the unverified as established applies to ourselves: an app with no
 * key must say it has no key, not invent a company profile.
 */

/**
 * "Why now" asks a model when something recent is on file. Plan P1-3 had moved
 * it to rules alone; on the 100-company evidence they called a custody deal a
 * stablecoin launch and found nothing where a company had announced the very
 * change the seller helps with. HUNTLOOP_WHY_NOW_MODEL=off goes back to rules.
 */
export function whyNowUsesModel(): boolean {
  return process.env.HUNTLOOP_WHY_NOW_MODEL?.trim() !== "off" && isAiConfigured();
}

/** Plan P1-3. Sources come from the curated catalog unless HUNTLOOP_SOURCES_MODEL=on. */
export function sourcesUseModel(): boolean {
  return process.env.HUNTLOOP_SOURCES_MODEL === "on" && isAiConfigured();
}

/** True when a model can actually be called. Checked before every task. */
export function isAiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export function anthropicApiKey(): string {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    throw new Error(
      "Missing ANTHROPIC_API_KEY. Add it to apps/web/.env.local — see docs/developer/setup.md. " +
        "Callers that can degrade gracefully should check isAiConfigured() first " +
        "rather than catching this.",
    );
  }
  return key;
}

/**
 * How long one model request may take before it is abandoned.
 *
 * AI-001. The SDK's defaults are a 600 s timeout and two retries. Every caller
 * here runs inside a serverless function capped at 60 s, so a slow Opus run
 * with web_fetch was killed mid-request, then retried by the queue ten minutes
 * later and billed again — twice more if the SDK had already retried inside
 * the dead function. Just under the cap, so a slow run fails as a timeout the
 * job records instead of a function the platform kills. Override with
 * HUNTLOOP_AI_TIMEOUT_MS on a plan that allows longer functions.
 */
export function aiRequestTimeoutMs(): number {
  const raw = Number(process.env.HUNTLOOP_AI_TIMEOUT_MS);
  return Number.isFinite(raw) && raw >= 5_000 ? raw : 55_000;
}

/**
 * JOB-202. The deadline of the function a model call runs inside, when a job
 * runner knows it. A call started at 34s with a 55s timeout outlived a 60s
 * function: the platform killed every lane, sends included. Each request now
 * gets what is left (less a margin), and one that cannot fit is not started.
 */
const deadlines = new AsyncLocalStorage<number>();

export function withAiDeadline<T>(deadlineMs: number, run: () => Promise<T>): Promise<T> {
  return deadlines.run(deadlineMs, run);
}

/** Whether a caller (a job runner, a route) has already set a deadline. */
export function hasAiDeadline(): boolean {
  return deadlines.getStore() !== undefined;
}

/** Too little time left for a model call; the job is retried on a later tick. */
export class AiDeadlineError extends Error {
  constructor() {
    super("Too little time was left in this run for a model call. It is retried on the next run.");
    this.name = "AiDeadlineError";
  }
}

const DEADLINE_MARGIN_MS = 3_000;
const MIN_REQUEST_MS = 10_000;

export function requestTimeoutMs(): number {
  const base = aiRequestTimeoutMs();
  const deadline = deadlines.getStore();
  if (deadline === undefined) return base;
  const left = deadline - Date.now() - DEADLINE_MARGIN_MS;
  if (left < MIN_REQUEST_MS) throw new AiDeadlineError();
  return Math.min(base, left);
}
