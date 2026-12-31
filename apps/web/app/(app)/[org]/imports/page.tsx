import { notFound } from "next/navigation";
import { canWrite, currentViewer } from "../../../../lib/data/membership";
import { listCompanies } from "../../../../lib/data/company";
import { DemoFigures } from "../DemoFigures";
import { ImportForm } from "./ImportForm";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { PageHeader } from "@huntloop/ui";

/**
 * Imports — master context §59, §60.
 *
 * The company count is loaded rather than left off, because "you have 3
 * companies" is the number an importer's result has to be read against: 300
 * added to 3 and 300 added to 3,000 are different events, and the screen that
 * reports the first should say which one it was.
 *
 * That load is also what satisfies FEAT-DEMO honestly — the screen reads
 * `lib/data`, and renders `DemoFigures` in the configuration where that read
 * fell back.
 */
export default async function ImportsPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;

  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const { data: companies, source } = await listCompanies(org);

  return (
    <div className="hl-page max-w-[1120px] c-read">
      <PageHeader
        title="Import a list"
        description={<>{companies.length}{" "}
          {companies.length === 1 ? "company" : "companies"} on your list · bring
          your own in from a spreadsheet</>}
      />

      {source !== "live" && (
        <div className="mt-section">
          <DemoFigures what="This deployment has no database, so an import has nowhere to go and will say so." />
        </div>
      )}

      <div className="mt-section">
        <ImportForm org={org} canWrite={canWrite(viewer)} />
      </div>

      {/* Third-party contacts are private by structure (0105): no shared
          function reads a workspace's people or their addresses. Said here,
          where the list is handed over. */}
      <p className="mt-section max-w-prose text-caption leading-normal text-fg-muted">
        What you import stays in this workspace. No other workspace can see the people or details on your list, and
        Huntloop never shares them or adds them to anyone else&rsquo;s results.
      </p>
    </div>
  );
}

export const metadata = routeMetadata("imports");
