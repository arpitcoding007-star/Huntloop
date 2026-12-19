import type { LoopActivity } from "./manifest.generated";
import { request, type MachineState } from "./machine";
import type { LoopOutcome, LoopRequest } from "./sequence";

/**
 * What Loop is showing, in words: the text status that stands beside the
 * art, so the art is never the only signal (screen readers, Static mode,
 * a hidden Loop's page). Kept apart from the art on purpose.
 */

const DOING: Record<LoopActivity, string> = {
  searching: "Looking for leads",
  discovering: "Discovering",
  researching: "Researching",
  processing: "Working on it",
  websiteScanning: "Reading the website",
  findingContacts: "Finding contacts",
  verifying: "Checking",
  emailVerification: "Checking the email address",
  matching: "Matching",
  addingToCrm: "Adding to the CRM",
  outreach: "Sending",
  thinking: "Thinking",
  loading: "Loading",
  walking: "On the move",
  inactive: "Resting",
};

const ENDED: Record<LoopOutcome, string> = {
  done: "Done",
  gold: "Found a strong match",
  queued: "Queued — it will carry on in the background",
  empty: "Finished — nothing found",
  error: "Something went wrong",
  cancel: "Stopped",
  rejected: "Set aside",
};

export function describe(r: LoopRequest): string {
  if (r.action === "idle") return "Ready";
  if (r.outcome) return ENDED[r.outcome];
  if (r.action in DOING) return DOING[r.action as LoopActivity];
  return (
    {
      welcome: "Hello",
      goodbye: "Goodbye",
      success: "Done",
      achievement: "Milestone reached",
      error: "Something went wrong",
      noResults: "Nothing found",
      notification: "Something new",
    } as Record<string, string>
  )[r.action] ?? "Ready";
}

export const loopStatus = (s: MachineState): string => describe(request(s));
