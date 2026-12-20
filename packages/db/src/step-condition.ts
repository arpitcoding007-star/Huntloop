/**
 * A sequence "condition" step: a gate, not a branch.
 *
 * Until 21 Dec 2026 the editor offered a condition step and the engine ran it
 * as a plain wait, because no condition was ever checked. This is the smallest
 * honest version: a condition step names one check, the engine evaluates it
 * when the enrollment reaches the step, and the sequence either continues (after
 * the step's delay) or stops with the reason written on the enrollment.
 *
 * Why a gate and not if/else: replies already stop a sequence, so the useful
 * question at a follow-up is only "is there still a reason to write?". A gate
 * answers it without a second path to design, show and test.
 *
 * Stored in `sequence_steps.conditions` (0004, jsonb, default '{}'), so no
 * migration. A step with empty or unreadable conditions stays a wait, which is
 * what every condition step saved before this date did.
 */

export type StepCheck = "fresh_evidence" | "still_priority" | "address_verified";

export type StepCondition =
  | { check: "fresh_evidence"; withinDays: number }
  | { check: "still_priority" }
  | { check: "address_verified" };

export const STEP_CHECKS: ReadonlyArray<{ check: StepCheck; label: string }> = [
  { check: "fresh_evidence", label: "There is a new signal at the company" },
  { check: "still_priority", label: "The opportunity is still hot or warm" },
  { check: "address_verified", label: "The recipient's address is verified" },
];

export const DEFAULT_FRESH_DAYS = 30;
const MAX_FRESH_DAYS = 365;

/** The stored JSON to a condition, or null when the step is a plain wait. */
export function readStepCondition(value: unknown): StepCondition | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  switch (v.check) {
    case "fresh_evidence": {
      const days = Number(v.withinDays);
      const withinDays = Number.isFinite(days) && days >= 1 ? Math.min(Math.round(days), MAX_FRESH_DAYS) : DEFAULT_FRESH_DAYS;
      return { check: "fresh_evidence", withinDays };
    }
    case "still_priority":
      return { check: "still_priority" };
    case "address_verified":
      return { check: "address_verified" };
    default:
      return null;
  }
}

/** One line for the step editor and the campaign screen. */
export function describeCondition(condition: StepCondition): string {
  switch (condition.check) {
    case "fresh_evidence":
      return `Continue only if the company has a signal from the last ${condition.withinDays} days`;
    case "still_priority":
      return "Continue only if the opportunity is still hot or warm";
    case "address_verified":
      return "Continue only if the recipient's address is verified";
  }
}

/** What the engine knows when the step is reached. Each may be unknown. */
export interface ConditionFacts {
  /** ISO date of the company's newest live trigger, or null when it has none. */
  newestSignalAt: string | null;
  priority: string | null;
  /** Whether the address the next email would go to is verified. Null when there is none. */
  recipientVerified: boolean | null;
}

export type ConditionResult = { holds: true } | { holds: false; reason: string };

/**
 * Whether the sequence may continue. A fact that is missing counts against
 * continuing: the gate exists to stop follow-ups that have no reason behind
 * them, and "we don't know" is not a reason.
 */
export function evaluateCondition(condition: StepCondition, facts: ConditionFacts, now: Date): ConditionResult {
  switch (condition.check) {
    case "fresh_evidence": {
      const at = facts.newestSignalAt ? Date.parse(facts.newestSignalAt) : NaN;
      const since = now.getTime() - condition.withinDays * 24 * 3600_000;
      if (Number.isFinite(at) && at >= since && at <= now.getTime()) return { holds: true };
      return {
        holds: false,
        reason: `Stopped at a condition: no new signal at the company in the last ${condition.withinDays} days, so there was no fresh reason to write again.`,
      };
    }
    case "still_priority":
      if (facts.priority === "hot" || facts.priority === "warm") return { holds: true };
      return {
        holds: false,
        reason: `Stopped at a condition: the opportunity is no longer hot or warm${facts.priority ? ` (it is ${facts.priority} now)` : ""}.`,
      };
    case "address_verified":
      if (facts.recipientVerified === true) return { holds: true };
      return {
        holds: false,
        reason:
          facts.recipientVerified === null
            ? "Stopped at a condition: there is no address to send the next email to."
            : "Stopped at a condition: the recipient's address is not verified.",
      };
  }
}
