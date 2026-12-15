import "server-only";
import { meetingToReview, readMeetingReview, type MeetingToReview } from "@huntloop/db/meeting-review";
import { currentViewer } from "./membership";
import { resolveDataSource } from "./source";

/**
 * The meeting to ask about on this opportunity, by the same rule as the Needs
 * you queue. Null when there is none or a read fails: a question that cannot
 * be checked is not asked.
 */
export async function getMeetingToReview(
  orgSlug: string,
  opportunityId: string,
  stage: string,
  nextStep: { text: string; dueAt: string | null } | null,
): Promise<MeetingToReview | null> {
  const { db } = await resolveDataSource();
  const viewer = await currentViewer(orgSlug);
  if (!db || viewer?.kind !== "member") return null;

  const [activities, outcomes] = await Promise.all([
    db
      .from("activities")
      .select("kind, occurred_at, payload")
      .eq("org_id", viewer.orgId)
      .eq("opportunity_id", opportunityId)
      .in("kind", ["meeting", "note"])
      .is("deleted_at", null)
      .order("occurred_at", { ascending: false })
      .limit(100),
    db
      .from("outcomes")
      .select("occurred_at")
      .eq("org_id", viewer.orgId)
      .eq("opportunity_id", opportunityId)
      .eq("kind", "meeting")
      .order("occurred_at", { ascending: false })
      .limit(5),
  ]);
  if (activities.error || outcomes.error) return null;
  const rows = (activities.data ?? []) as { kind: string; occurred_at: string; payload: unknown }[];
  return meetingToReview(
    {
      stage,
      loggedAt: rows.filter((r) => r.kind === "meeting").map((r) => r.occurred_at),
      bookedAt: ((outcomes.data ?? []) as { occurred_at: string }[]).map((r) => r.occurred_at),
      reviewedAt: rows.filter((r) => readMeetingReview(r.payload)).map((r) => r.occurred_at),
      nextStep: nextStep?.text ?? null,
      nextStepDueAt: nextStep?.dueAt ?? null,
    },
    new Date(),
  );
}
