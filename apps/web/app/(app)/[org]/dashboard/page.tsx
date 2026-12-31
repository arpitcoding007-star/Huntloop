import { cookies } from "next/headers";
import Link from "next/link";
import { Button } from "@huntloop/ui";
import { resolveWindow, seenCookieName } from "../../../../lib/changes-window";
import { getChangesSince } from "../../../../lib/data/changes";
import { getDashboard } from "../../../../lib/data/dashboard";
import { getIcpQuality } from "../../../../lib/data/icp-quality";
import { canAdmin, canSpend, canWrite, currentViewer } from "../../../../lib/data/membership";
import { getDefaultNeedsYou, getReachOutProgress } from "../../../../lib/data/needs-you";
import { getNudge } from "../../../../lib/data/nudges";
import { getOnboardingState } from "../../../../lib/data/onboarding";
import { getLearningNews } from "../../../../lib/data/personal-learning";
import { personalize } from "../../../../lib/data/personalization";
import { getQuestionFor } from "../../../../lib/data/questions";
import { clockFor } from "../../../../lib/data/source";
import { getStartHub } from "../../../../lib/data/start-hub";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { PageCommands } from "../../../../lib/page-commands";
import { QuestionCard } from "../QuestionCard";
import { IcpQualityCard } from "./IcpQualityCard";
import { LearningNewsCard } from "./LearningNewsCard";
import { LearningNudge } from "./LearningNudge";
import { MarkSeen } from "./MarkSeen";
import { PersonalStartCard } from "./PersonalStartCard";
import { StartHub } from "./StartHub";
import { ChangedTiles, PaceCard, SignalsAndSending } from "./TodayCards";
import { NextUp, TodayHero } from "./TodayHero";

/** How many of the queue follow the first item. The rest are one tap away. */
const NEXT_UP = 4;

/**
 * Today (design/calm/mock/1-screens.jpg): one thing to do, how you are
 * keeping up, what is next, and what changed. It answers "what now?" and
 * leaves the rest to the page each part opens.
 *
 * Every figure comes from a query, and a part with nothing behind it is
 * absent rather than drawn empty: no mailbox means no sending list, not a bar
 * at 0 of 0. A new workspace opens on getting started instead.
 */
export default async function TodayPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  /* The window "What changed" counts over when it has no daily figures: from this browser's last visit. */
  const changesWindow = resolveWindow((await cookies()).get(seenCookieName(org))?.value ?? null, new Date());
  const [viewer, { data, source }, onboarding, icpQuality, nudge, learningNews, questionKey, { data: changes }, hub, { data: needsYou }, { data: progress }] = await Promise.all([
    currentViewer(org),
    getDashboard(org),
    getOnboardingState(org),
    getIcpQuality(org),
    getNudge(org),
    getLearningNews(org),
    getQuestionFor(org, "dashboard"),
    getChangesSince(org, changesWindow.since),
    getStartHub(org),
    /* The queue the way this role works by default: an SDR's own, a founder's everything. */
    getDefaultNeedsYou(org),
    getReachOutProgress(org),
  ]);
  const layout = personalize(onboarding?.role ?? null, onboarding?.goals ?? [], org);
  /* One instant for every age on the page. */
  const now = clockFor(source);
  const at = now.toISOString();
  const { counts, capacity } = data;
  const known = counts.hot + counts.warm + counts.watch + counts.ignore;
  const queue = needsYou.items;
  const mayHunt = canSpend(viewer);

  return (
    <div className="c-page">
      <header className="c-head">
        <div className="min-w-0 flex-1">
          <p className="c-sm c-sec font-semibold">{now.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" })}, {now.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })}</p>
          <h1 className="c-t1">Today</h1>
        </div>
      </header>
      <PageCommands
        commands={[
          { label: "Open Needs you", href: `/${org}/needs-you` },
          { label: "Research a company", href: `/${org}/analyze` },
          { label: "Review sources", href: `/${org}/sources` },
        ]}
      />
      <MarkSeen org={org} at={at} />

      {/* First run: what to do first, until every milestone is done. */}
      <StartHub org={org} actions={hub.actions} milestones={hub.milestones} research={hub.research} business={hub.business} mayRead={mayHunt} />
      {onboarding?.workspaceKind === "personal" && !onboarding.hasIcp && <PersonalStartCard org={org} />}

      <div className="c-hero">
        {queue.length > 0 || known > 0 ? (
          <TodayHero org={org} items={queue} canWrite={canWrite(viewer)} now={at} />
        ) : (
          <section aria-label="Needs you" className="c-card flex min-h-[312px] flex-col gap-3.5 !p-8 max-md:!p-[22px]">
            <h2 className="c-t1 max-w-[17ch]">Let’s find your first companies.</h2>
            <p className="c-body c-sec max-w-[46ch]">When a search or a scan turns up a company that fits, it appears here with the reason to write to it.</p>
            <div className="mt-auto pt-3">
              <Button variant="primary" size="lg" href={layout.firstAction.href} linkComponent={Link}>
                {layout.firstAction.label}
              </Button>
            </div>
          </section>
        )}
        <PaceCard org={org} progress={progress} canSetGoals={canAdmin(viewer)} />
      </div>

      {queue.length > 1 && <NextUp org={org} items={queue.slice(1, 1 + NEXT_UP)} total={queue.length} now={at} />}
      <ChangedTiles org={org} changes={changes} window={changesWindow} />
      <SignalsAndSending org={org} changes={changes} capacity={capacity} now={now} />

      {/* One thing to answer or consider at most, under the work: news of what
          was learned, else a question, else advice about the profile. */}
      <div className="mt-9 empty:hidden">
        {learningNews ? (
          <LearningNewsCard org={org} news={learningNews} />
        ) : questionKey ? (
          <QuestionCard org={org} questionKey={questionKey} />
        ) : nudge ? (
          <LearningNudge org={org} nudge={nudge} />
        ) : icpQuality ? (
          <IcpQualityCard org={org} quality={icpQuality} />
        ) : null}
      </div>
    </div>
  );
}

export const metadata = routeMetadata("dashboard");
