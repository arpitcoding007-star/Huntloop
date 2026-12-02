import { notFound } from "next/navigation";
import { canWrite, currentViewer } from "../../../../lib/data/membership";
import { listExperiments } from "../../../../lib/data/experiments";
import Link from "next/link";
import { scoreHealth } from "../../../../lib/data/score-health";
import { ScoreHealthCard } from "./ScoreHealthCard";
import { engineReadiness } from "../../../../lib/data/engine";
import { getDb } from "../../../../lib/data/source";
import { listLearningRuns } from "../../../../lib/data/learning";
import { DemoFigures } from "../DemoFigures";
import { LearningReview } from "./LearningReview";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { PageHeader } from "@huntloop/ui";

/**
 * Learn — the last stage of §4's loop, and the one that had no implementation.
 *
 * `outcomes` and `ai_decisions.human_override` have been written since `0004`
 * and read by nothing. This screen is where they are read back: an analysis
 * over what actually happened, turned into findings a person accepts or
 * declines one at a time.
 *
 * ── Why the engine state is loaded here ──────────────────────────────────
 *
 * Requesting an analysis writes a `learning_runs` row and waits for the
 * sweeper — so on a deployment where nothing drives the tick, the request is
 * queued into a queue nobody drains and the button reports success forever.
 * `engineReadiness()` is what lets the screen say so instead, and it is the
 * same check the Sources screen makes about "Scan now" for the same reason.
 */
export default async function LearnPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;

  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data: runs, source }, { data: experiments }, { data: health }] = await Promise.all([
    listLearningRuns(org),
    listExperiments(org),
    scoreHealth(org),
  ]);
  /* The same readiness Sources uses: configured is not driven. */
  const db = source === "live" && viewer.kind === "member" ? await getDb() : null;
  const engine = await engineReadiness(db, viewer.kind === "member" ? viewer.orgId : null);

  return (
    <div className="hl-page max-w-[880px]">
      <PageHeader
        title={<>What we&rsquo;ve learned</>}
        description={<>What happened, and what it suggests changing</>}
      />

      {source !== "live" && (
        <div className="mt-section">
          <DemoFigures what="This is an example analysis, not one run on your data." />
        </div>
      )}

      <div className="mt-section">
        <LearningReview
          org={org}
          runs={runs}
          canWrite={canWrite(viewer)}
          engineRunning={engine.driven}
          engineConfigured={engine.configured}
        />
      </div>

      {/* Experiments moved to Learn → Experiments (redesign, SPEC §5). */}
      <p className="mt-section text-caption text-fg-muted">
        Tests running on your scoring and messages are in{" "}
        <Link href={`/${org}/learn/experiments`} className="text-brand-text hover:underline">Experiments</Link>.
      </p>

      <div className="mt-section">
        <ScoreHealthCard health={health} enabled={experiments.settings.driftAlerts} />
      </div>
    </div>
  );
}

export const metadata = routeMetadata("learn");
