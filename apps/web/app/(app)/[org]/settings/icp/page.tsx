import { notFound } from "next/navigation";
import { listIcps } from "../../../../../lib/data/icp";
import { canWrite, currentViewer } from "../../../../../lib/data/membership";
import { listProducts } from "../../../../../lib/data/product";
import { DemoFigures } from "../../DemoFigures";
import { IcpEditor } from "./IcpEditor";
import { SearchPreview } from "./SearchPreview";
import { getDiscoveryPreview } from "../../../../../lib/data/discovery-preview";
import { getIcpProposal } from "../../../../../lib/data/icp-proposal";
import { ProfileProposal } from "./ProfileProposal";
import { CriterionOutcomes } from "./CriterionOutcomes";
import { getProjectBrief } from "../../../../../lib/data/brief";
import { getIcpOutcomes } from "../../../../../lib/data/icp-outcomes";
import { routeMetadata } from "../../../../../lib/navigation/registry";

/**
 * ICP — master context §9.
 *
 * Loads products alongside the ICPs because the form links one to the other,
 * and a select with no options would make "which product does this profile
 * buy?" unanswerable on a screen that asks it. Both loaders report their own
 * source; they cannot disagree in practice — `resolveDataSource` is one
 * decision per request — so the ICP's is the one that decides the banner.
 */
export default async function IcpPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;

  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data: icps, source }, { data: products }, searchPreview, proposal, outcomes, { data: brief }] =
    await Promise.all([
      listIcps(org),
      listProducts(org),
      getDiscoveryPreview(org),
      getIcpProposal(org),
      getIcpOutcomes(org),
      getProjectBrief(org),
    ]);

  return (
    <div className="flex flex-col gap-[26px]">
      {source !== "live" && (
        <DemoFigures what="This is an example profile, not the one on your account." />
      )}
      <IcpEditor
        org={org}
        icps={icps}
        products={products}
        business={{
          proofPoints: (brief.values.proof ?? "").split("\n").filter(Boolean),
          otherSide: brief.values.other_side ?? null,
        }}
        canWrite={canWrite(viewer)}
      />
      {/* Under the editor, because it describes the consequence of what is
          above it: which criteria a provider can act on, which are applied at
          qualification instead, and what the example companies added. Renders
          nothing when there is no saved search. */}
      <SearchPreview preview={searchPreview} />
      {/* What the companies this workspace took on have in common (M-12).
          Absent until there are enough decisions to count. */}
      {proposal && <ProfileProposal org={org} view={proposal} canWrite={canWrite(viewer)} />}
      {/* ML-20: what happened to the deals this profile found. Absent until one closed. */}
      {outcomes && <CriterionOutcomes view={outcomes} />}
    </div>
  );
}

export const metadata = routeMetadata("settings.icp");
