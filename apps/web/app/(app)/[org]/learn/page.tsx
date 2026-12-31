import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@huntloop/ui";
import { getActivation } from "../../../../lib/data/activation";
import { engineReadiness } from "../../../../lib/data/engine";
import { listExperiments } from "../../../../lib/data/experiments";
import { listLearningRuns } from "../../../../lib/data/learning";
import { canWrite, currentViewer } from "../../../../lib/data/membership";
import { getPerformance } from "../../../../lib/data/performance";
import { scoreHealth } from "../../../../lib/data/score-health";
import { getDb } from "../../../../lib/data/source";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { DemoFigures } from "../DemoFigures";
import { LearningReview } from "./LearningReview";
import { ScoreHealthCard } from "./ScoreHealthCard";
import { Stories } from "./Stories";

/**
 * What we've learned: first what the records say on their own, a sentence and
 * a picture each; then what an analysis suggests changing, which a person
 * accepts or declines one at a time.
 *
 * Requesting an analysis waits for the engine, so where nothing drives it the
 * request would queue forever and the button would report success.
 * `engineReadiness()` is what lets the screen say so.
 */
export default async function LearnPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data: runs, source }, { data: experiments }, { data: health }, { data: month }, { data: quarter }, { data: activation }] = await Promise.all([
    listLearningRuns(org),
    listExperiments(org),
    scoreHealth(org),
    getPerformance(org, "30d", "everyone"),
    getPerformance(org, "90d", "everyone"),
    getActivation(org),
  ]);
  const db = source === "live" && viewer.kind === "member" ? await getDb() : null;
  const engine = await engineReadiness(db, viewer.kind === "member" ? viewer.orgId : null);
  const found = quarter.performance.funnel.discovered;
  const born = activation?.steps.find((s) => s.key === "signup")?.at ?? null;

  return (
    <div className="c-page">
      <PageHeader title={<>What we&rsquo;ve learned</>} description={found > 0 ? `From ${found} ${found === 1 ? "company" : "companies"} over the last 90 days` : "Nothing was found in the last 90 days, so there is little to learn from yet"} />
      {source !== "live" && (
        <div className="mb-[18px]">
          <DemoFigures what="This is an example analysis, not one run on your data." />
        </div>
      )}
      <Stories org={org} month={month.performance} quarter={quarter.performance} comparable={born !== null && Date.now() - Date.parse(born) >= 60 * 86_400_000} />

      <h2 className="c-t2 mt-[52px] mb-[18px]">What it suggests changing</h2>
      <LearningReview org={org} runs={runs} canWrite={canWrite(viewer)} engineRunning={engine.driven} />
      <div className="mt-[18px]">
        <ScoreHealthCard health={health} enabled={experiments.settings.driftAlerts} />
      </div>
      <p className="c-gf">
        Changes being tested on your scoring and messages are in{" "}
        <Link href={`/${org}/learn/experiments`} className="hl-focusable rounded-sm text-brand-text hover:underline">
          Experiments
        </Link>
        .
      </p>
    </div>
  );
}

export const metadata = routeMetadata("learn");
