import { notFound } from "next/navigation";
import { PageHeader } from "@huntloop/ui";
import { listDuplicatePeople, listPersonMerges } from "../../../../../lib/data/duplicate-people";
import { canWrite, currentViewer } from "../../../../../lib/data/membership";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { DuplicateReview } from "./DuplicateReview";

/**
 * Contacts → People → Duplicates (0107). Reached from People when there is
 * something to decide, so it takes no place in the menu.
 */
export default async function DuplicatePeoplePage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data }, { data: merges }] = await Promise.all([listDuplicatePeople(org), listPersonMerges(org)]);

  return (
    <div className="hl-page max-w-[1200px]">
      <PageHeader
        title="Duplicate people"
        description="Contacts at one company who may be the same person. Merging puts their addresses, history and deals on the one you keep."
      />
      <div className="mt-section">
        <DuplicateReview org={org} pairs={data.pairs} more={data.more} merges={merges} canWrite={canWrite(viewer)} />
      </div>
    </div>
  );
}

export const metadata = routeMetadata("contacts.duplicates");
