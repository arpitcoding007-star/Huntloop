import { listSavedViews } from "../../../../lib/data/saved-views";
import { notFound } from "next/navigation";
import { COMPANY_LIST_LIMIT, listCompanies } from "../../../../lib/data/company";
import { canWrite, currentViewer } from "../../../../lib/data/membership";
import { DemoFigures } from "../DemoFigures";
import { CompanyManager } from "./CompanyManager";
import { MergeReview } from "./MergeReview";
import { RecentMerges } from "./RecentMerges";
import { listRecentMerges } from "../../../../lib/data/merge-history";
import { listMergeCandidates } from "../../../../lib/data/merge-candidates";
import { routeMetadata } from "../../../../lib/navigation/registry";

/**
 * Companies — master context §12.
 *
 * Server component, so the query stays off the client; the table and the form
 * are interactive and live in ./CompanyManager.
 */
export default async function CompaniesPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;

  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data: companies, source }, { data: duplicates }, { data: merges }, savedViews] = await Promise.all([
    listCompanies(org),
    listMergeCandidates(org),
    listRecentMerges(org),
    listSavedViews(org, "companies"),
  ]);

  return (
    <>
      {companies.length >= COMPANY_LIST_LIMIT && (
        <p role="status" className="px-4 pt-5 text-ui text-fg-muted @2xl:px-6 @2xl:pt-6 @4xl:px-8">
          Showing the first {COMPANY_LIST_LIMIT.toLocaleString("en")} companies by name. Search looks only within these.
        </p>
      )}
      {source !== "live" && (
        <div className="px-gutter pt-section">
          <DemoFigures what="These are example companies, not the ones on your account." />
        </div>
      )}
      <MergeReview org={org} candidates={duplicates} canWrite={canWrite(viewer)} />
      <RecentMerges org={org} merges={merges} />
      <CompanyManager org={org} companies={companies} canWrite={canWrite(viewer)} savedViews={savedViews} />
    </>
  );
}

export const metadata = routeMetadata("companies");
