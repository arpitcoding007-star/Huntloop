import { notFound } from "next/navigation";
import { PageHeader } from "@huntloop/ui";
import { canAdmin, currentViewer } from "../../../../../lib/data/membership";
import { listExperiments } from "../../../../../lib/data/experiments";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { DemoFigures } from "../../DemoFigures";
import { ExperimentsPanel } from "../ExperimentsPanel";

/**
 * Learn → Experiments (redesign, SPEC §5). The same panel that sat at the
 * foot of "What we've learned", given its own page in the Learn section.
 */
export default async function ExperimentsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const { data: experiments, source } = await listExperiments(org);

  return (
    <div className="hl-page max-w-[1120px] c-read">
      <PageHeader title="Experiments" description="Changes being tested against what you do now, and what they showed." />
      {source !== "live" && (
        <div className="mt-section">
          <DemoFigures what="These are example experiments, not ones run on your data." />
        </div>
      )}
      <div className="mt-section">
        <ExperimentsPanel
          org={org}
          experiments={experiments.experiments}
          settings={experiments.settings}
          canAdmin={source === "live" && canAdmin(viewer)}
        />
      </div>
    </div>
  );
}

export const metadata = routeMetadata("learn.experiments");
