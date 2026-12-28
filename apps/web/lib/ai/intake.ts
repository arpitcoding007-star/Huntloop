import "server-only";
import {
  classifyIntake,
  intakeTurn,
  isAiConfigured,
  ModelRefusalError,
  parseIntake,
  runTask,
  type ClassifyIntakeInput,
  type ClassifyIntakeOutput,
  type IntakeTurnInput,
  type IntakeTurnOutput,
  type LLMTask,
  briefTurn,
  type BriefTurnInput,
  type BriefTurnOutput,
  readSupplyPage,
  type ReadSupplyPageInput,
  type ReadSupplyPageOutput,
} from "@huntloop/ai";
import { resolveRecorder } from "./recorder";
import { consumeRateLimit, refusal } from "../rate-limit";
import { budgetRefusal, countAiRun, withinAiBudget } from "./budget";
import { publicAiError, type AiFailure } from "./outcome";

/**
 * The Exchange questionnaire's two model calls (`intake_classify`,
 * `intake_turn`), wrapped with the same gates as every other paid call: the
 * monthly ceiling, then the rate limit, then the run, recorded to `ai_runs`.
 *
 * `unconfigured` is a real answer, not a failure: with no key the screen
 * falls back to the plain form, which asks the same fields in the same order
 * (`intake.ts` is deterministic). Nothing here invents an answer.
 */

export type IntakeAi<T> = { ok: true; live: true; output: T } | { ok: true; live: false } | AiFailure;

/** One model call for a screen, through every gate. Shared with `./business.ts`. */
export async function runForScreen<I, O>(
  orgSlug: string,
  name: "intake_classify" | "intake_turn" | "read_supply_page" | "brief_turn" | "map_business" | "describe_products",
  task: LLMTask<I, O>,
  input: I,
  refusedMessage: string,
  /** The caller has already counted this call against the limit. */
  counted = false,
  unreachable = "The questionnaire could not reach the model.",
): Promise<IntakeAi<O>> {
  if (!isAiConfigured()) return { ok: true, live: false };

  const resolved = await resolveRecorder(orgSlug);
  if (!resolved.ok) return { ok: false, error: resolved.error };
  const { recorder, orgId, db } = resolved;

  if (db) {
    const allowance = await withinAiBudget(db, orgId);
    if (!allowance.allowed) return budgetRefusal(allowance);
  }
  if (!counted) {
    const budget = await consumeRateLimit(orgId, name);
    if (!budget.allowed) return refusal(budget);
  }

  try {
    const { output } = await runTask(task, input, { orgId, recorder });
    if (db) await countAiRun(db, orgId);
    return { ok: true, live: true, output };
  } catch (error) {
    if (error instanceof ModelRefusalError) return { ok: false, error: refusedMessage };
    return { ok: false, error: publicAiError(error, unreachable) };
  }
}

/**
 * Plan P1-3: the request is read by a parser (`parseIntake`), with no model
 * call. Membership is still checked first. With no key the screen keeps its
 * form, as before, because the questions that follow are model turns.
 * HUNTLOOP_INTAKE_MODEL=on brings back `intake_classify` for a comparison.
 */
export async function classify(orgSlug: string, input: ClassifyIntakeInput): Promise<IntakeAi<ClassifyIntakeOutput>> {
  if (process.env.HUNTLOOP_INTAKE_MODEL !== "on") {
    if (!isAiConfigured()) return { ok: true, live: false };
    const resolved = await resolveRecorder(orgSlug);
    if (!resolved.ok) return { ok: false, error: resolved.error };
    return { ok: true, live: true, output: parseIntake(input) };
  }
  return runForScreen(
    orgSlug,
    "intake_classify",
    classifyIntake,
    input,
    "The model declined to read that request. You can describe it in the form below instead.",
  );
}

/** Counted before the page is fetched, so a refused call fetches nothing. */
export async function readPage(
  orgSlug: string,
  load: () => Promise<{ ok: true; input: ReadSupplyPageInput } | { ok: false; error: string }>,
): Promise<IntakeAi<ReadSupplyPageOutput>> {
  if (!isAiConfigured()) return { ok: true, live: false };
  const resolved = await resolveRecorder(orgSlug);
  if (!resolved.ok) return { ok: false, error: resolved.error };
  const gate = await consumeRateLimit(resolved.orgId, "read_supply_page");
  if (!gate.allowed) return refusal(gate);
  const page = await load();
  if (!page.ok) return page;
  return runForScreen(orgSlug, "read_supply_page", readSupplyPage, page.input, "The model declined to read that page.", true);
}

export function turn(orgSlug: string, input: IntakeTurnInput): Promise<IntakeAi<IntakeTurnOutput>> {
  return runForScreen(
    orgSlug,
    "intake_turn",
    intakeTurn,
    input,
    "The model declined that answer. You can fill in the rest in the form below.",
  );
}

/** One turn about the person's own business (`@huntloop/db/brief` decides what is asked). */
export function askBrief(orgSlug: string, input: BriefTurnInput): Promise<IntakeAi<BriefTurnOutput>> {
  return runForScreen(orgSlug, "brief_turn", briefTurn, input, "The model declined that answer. You can type it into the brief below.");
}
