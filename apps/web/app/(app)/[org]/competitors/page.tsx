import { notFound } from "next/navigation";
import { listCompetitors } from "../../../../lib/data/competitor-intel";
import { canWrite, currentViewer } from "../../../../lib/data/membership";
import { DemoFigures } from "../DemoFigures";
import { CompetitorList } from "./CompetitorList";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { PageHeader } from "@huntloop/ui";

/**
 * Competitors — COMMAND.md §16.3-D.
 *
 * The list a person keeps: who they compete with, how directly, and what the
 * evidence says about each one's footprint among their prospects. Proposed
 * competitors (found in what sources said about prospects) wait here for a
 * person to accept or dismiss them; only accepted ones count anywhere else.
 */
export default async function CompetitorsPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const { data: competitors, source } = await listCompetitors(org);

  return (
    <div className="hl-page max-w-[1100px]">
      <PageHeader
        title="Competitors"
        description={<>Who you compete with, where they show up among your prospects, and the deals they won</>}
      />

      {source !== "live" && (
        <div className="mt-section">
          <DemoFigures what="These are example competitors, not the ones on your account." />
        </div>
      )}

      <div className="mt-section">
        <CompetitorList org={org} competitors={competitors} canWrite={canWrite(viewer)} />
      </div>
    </div>
  );
}

export const metadata = routeMetadata("competitors");
