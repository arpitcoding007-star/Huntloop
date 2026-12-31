import { notFound } from "next/navigation";
import { listDrafts, listThreads, MAX_THREADS } from "../../../../lib/data/inbox";
import { canSpend, canWrite, currentViewer } from "../../../../lib/data/membership";
import { getQuestionFor } from "../../../../lib/data/questions";
import { listMembers } from "../../../../lib/data/team";
import { rowsFromInbox } from "../../../../lib/inbox/rows";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { WorkSplit } from "../_work/WorkSplit";
import { QuestionCard } from "../QuestionCard";

/**
 * Inbox: every conversation and every draft, whether or not it is waiting.
 * What waits for a person is first; the rest is newest first. The same
 * screen as Needs you, so a draft is approved the same way in both.
 */
export default async function InboxPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();
  const [{ data: threads }, { data: drafts }, { data: members }, questionKey] = await Promise.all([listThreads(org), listDrafts(org), listMembers(org), getQuestionFor(org, "inbox")]);
  const now = new Date();
  const failed = threads.filter((t) => t.hasFailure).length;
  const waiting = threads.filter((t) => t.awaitingUs && t.status === "open").length;

  return (
    <WorkSplit
      org={org}
      title="Inbox"
      subtitle={`${threads.length === 1 ? "1 conversation" : `${threads.length} conversations`}, ${waiting} waiting for you`}
      rows={rowsFromInbox(drafts, threads, now)}
      filters={[
        { value: "all", label: "All", kinds: null },
        { value: "replies", label: "Conversations", kinds: ["reply"] },
        { value: "drafts", label: "Drafts", kinds: ["draft"] },
      ]}
      places={[
        { label: "Needs you", icon: "needs", href: `/${org}/needs-you` },
        { label: "Drafts & campaigns", icon: "send", href: `/${org}/outreach` },
        { label: "Outreach log", icon: "log", href: `/${org}/outreach/log` },
      ]}
      members={members.map((m) => ({ userId: m.userId, label: m.isYou ? "You" : (m.name ?? m.email ?? "A teammate") }))}
      canWrite={canWrite(viewer)}
      canAsk={canSpend(viewer)}
      now={now.toISOString()}
      notice={
        failed > 0 || threads.length >= MAX_THREADS ? (
          <>
            {failed > 0 && (
              <span className="block text-danger-text">
                {failed === 1 ? "1 conversation has" : `${failed} conversations have`} a message that didn’t arrive. Treat it as unsent: the address may be wrong.
              </span>
            )}
            {threads.length >= MAX_THREADS && <span className="block">The {MAX_THREADS} most recent conversations.</span>}
          </>
        ) : undefined
      }
      empty={{ title: "Nothing here yet.", text: "Answers to what you send arrive here." }}
      /* K4: asked where the answer matters, while reviewing drafts. */
      after={drafts.length > 0 && questionKey ? <QuestionCard org={org} questionKey={questionKey} /> : undefined}
    />
  );
}

export const metadata = routeMetadata("inbox");
