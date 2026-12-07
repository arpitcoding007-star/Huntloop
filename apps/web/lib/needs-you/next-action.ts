/**
 * What to do next with one opportunity — derived, and showing its working.
 *
 * Replaces the four-case `recommendedAction(priority, hasBuyer, hasTrigger)`
 * (COMMAND.md §16.1 D6), which could tell a salesperson to "reach out now"
 * about a company that had replied two days earlier and was waiting for an
 * answer. Those four cases survive as the last fallback, because they are
 * still right when nothing has happened yet.
 *
 * Pure for the same reason `rank.ts` is: the recommendation is a claim, and a
 * claim has to be checkable against the facts on the same page. So it returns
 * the facts it used beside the sentence.
 */
import { TIMELY_TRIGGER_DAYS } from "../opportunities/stale";
import { businessDaysBetween, type Priority } from "./rank";

/** A contact the ranker scored this high is a decision maker (rank-contacts sets the flag the same way). */
export const DECISION_MAKER_FIT = 70;

/**
 * Whether anyone on file is somebody to reach out to (FLOW-001): flagged as a
 * decision maker, or ranked at or above the same fit. Anyone at all on file is
 * not that; a CSV import or an intern is a name, not a buyer.
 */
export function hasDecisionMaker(people: readonly { isDecisionMaker: boolean; fitScore: number | null }[]): boolean {
  return people.some((p) => p.isDecisionMaker || (p.fitScore ?? 0) >= DECISION_MAKER_FIT);
}

export interface NextActionInput {
  priority: Priority;
  status: string;
  hasBuyer: boolean;
  /** The newest live trigger's event date, or null when none is on file. */
  triggerDate: string | null;
  nextStep: { text: string; dueAt: string | null } | null;
  /** The latest touch on any channel, if there is one. */
  lastTouch: {
    direction: "outbound" | "inbound";
    channel: string;
    at: string;
  } | null;
  /** The latest reply classification on any thread for this opportunity. */
  replyClassification: string | null;
  /** True while a sequence is actively working this opportunity. */
  sequenceActive: boolean;
  now: Date;
  quietAfterBusinessDays: number;
}

export interface NextAction {
  text: string;
  /** The facts the sentence rests on, in the order a reader would check them. */
  inputs: string[];
  /** How the header should present it. */
  tone: "neutral" | "info" | "warning" | "success";
}

const CHANNEL: Record<string, string> = {
  email: "email",
  linkedin: "LinkedIn message",
  phone: "call",
  meeting: "meeting",
  chat: "message",
  other: "message",
};

function days(from: string, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - Date.parse(from)) / (24 * 3600_000)));
}

function ago(n: number): string {
  if (n === 0) return "today";
  return n === 1 ? "yesterday" : `${n} days ago`;
}

function dueLabel(dueAt: string, now: Date): string {
  const due = new Date(dueAt);
  const sameDay = due.toISOString().slice(0, 10) === now.toISOString().slice(0, 10);
  if (sameDay) return "today";
  return due.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

/** Whole days since the trigger, or null when there is none (or its date will not parse). */
export function triggerAgeDays(triggerDate: string | null, now: Date): number | null {
  if (!triggerDate) return null;
  const at = Date.parse(triggerDate);
  return Number.isFinite(at) ? Math.max(0, Math.floor((now.getTime() - at) / (24 * 3600_000))) : null;
}

/**
 * The pre-activity rule: what the verdict alone supports.
 *
 * FLOW-001: "while the trigger is fresh" was said about any trigger at all,
 * two years old included. A trigger is timely only inside the window the
 * Stale view uses; past it, the sentence says how old it is.
 */
export function legacyRecommendation(priority: Priority, hasBuyer: boolean, triggerAge: number | null): string {
  if (priority === "ignore") return "No action. This one is out of scope.";
  if (priority === "watch") return "Keep monitoring. No reason to contact today.";
  if (!hasBuyer) return "Identify a decision maker before reaching out.";
  if (priority !== "hot") return "Research the current approach before contacting.";
  if (triggerAge === null) return "Reach out: the fit is strong, though no dated trigger is on file yet.";
  if (triggerAge <= TIMELY_TRIGGER_DAYS) return "Reach out now, while the trigger is recent.";
  return `Reach out: the fit is strong, but the latest trigger is ${triggerAge} days old. Look for a current reason first.`;
}

/** The trigger as the "Based on" line shows it: with its age, and whether it is still timely. */
function triggerInput(age: number | null): string {
  if (age === null) return "No dated trigger";
  const when = age === 0 ? "today" : age === 1 ? "1 day ago" : `${age} days ago`;
  return age <= TIMELY_TRIGGER_DAYS ? `Latest trigger ${when}` : `Latest trigger ${when}, past the ${TIMELY_TRIGGER_DAYS}-day window`;
}

export function nextAction(input: NextActionInput): NextAction {
  const { now } = input;

  if (input.status === "won") {
    return {
      text: "Won. Log check-ins here as they happen so the relationship keeps its history.",
      inputs: ["Stage: won"],
      tone: "success",
    };
  }
  if (input.status === "lost" || input.status === "archived") {
    return {
      text: "Closed. Nothing to do unless something changes at this company.",
      inputs: [`Stage: ${input.status}`],
      tone: "neutral",
    };
  }

  // A person's own plan outranks anything derived.
  if (input.nextStep) {
    const { text, dueAt } = input.nextStep;
    if (dueAt && Date.parse(dueAt) < now.getTime() && dueLabel(dueAt, now) !== "today") {
      const late = days(dueAt, now);
      return {
        text: `Overdue: ${text}`,
        inputs: [`Next step due ${late === 1 ? "1 day" : `${late} days`} ago`],
        tone: "warning",
      };
    }
    return {
      text: dueAt ? `Next: ${text}, due ${dueLabel(dueAt, now)}.` : `Next: ${text}`,
      inputs: [dueAt ? `Next step due ${dueLabel(dueAt, now)}` : "Next step set, no due date"],
      tone: "info",
    };
  }

  const touch = input.lastTouch;

  if (touch?.direction === "inbound") {
    const when = ago(days(touch.at, now));
    const via = touch.channel === "email" ? "" : ` on ${CHANNEL[touch.channel] === "LinkedIn message" ? "LinkedIn" : touch.channel}`;
    const inputs = [`They replied${via} ${when}`];
    if (input.replyClassification) inputs.push(`Read as ${input.replyClassification.replace(/_/g, " ")}`);
    if (input.replyClassification === "wrong_person") {
      return { text: "They say they are not the right person. Find who is before following up.", inputs, tone: "warning" };
    }
    if (input.replyClassification === "positive") {
      return { text: "They replied positively. Answer them and propose a time to talk.", inputs, tone: "success" };
    }
    return { text: "They replied and are waiting on you. Answer them.", inputs, tone: "info" };
  }

  if (input.status === "meeting" || input.status === "proposal") {
    return {
      text: "Set a next step. Deals at this stage stall when nobody owns what happens next.",
      inputs: [`Stage: ${input.status}`, "No next step set"],
      tone: "warning",
    };
  }

  if (input.sequenceActive) {
    return {
      text: "A sequence is following up on its own. Watch for replies.",
      inputs: ["Enrolled in an active sequence"],
      tone: "neutral",
    };
  }

  if (touch?.direction === "outbound") {
    const business = businessDaysBetween(new Date(touch.at), now);
    const what = CHANNEL[touch.channel] ?? "message";
    if (business >= input.quietAfterBusinessDays) {
      return {
        text: `No reply ${business} business days after your ${what}. Follow up, or try another channel.`,
        inputs: [`Last touch: ${what}, ${ago(days(touch.at, now))}`, "No reply since"],
        tone: "warning",
      };
    }
    return {
      text: `Waiting on them. Your ${what} went out ${ago(days(touch.at, now))}.`,
      inputs: [`Last touch: ${what}, ${ago(days(touch.at, now))}`],
      tone: "neutral",
    };
  }

  const inputs = [`Priority: ${input.priority.charAt(0).toUpperCase()}${input.priority.slice(1)}`, input.hasBuyer ? "Decision maker identified" : "No decision maker yet"];
  const age = triggerAgeDays(input.triggerDate, now);
  if (input.priority === "hot") inputs.push(triggerInput(age));
  return {
    text: legacyRecommendation(input.priority, input.hasBuyer, age),
    inputs,
    tone: input.priority === "hot" ? "info" : "neutral",
  };
}
