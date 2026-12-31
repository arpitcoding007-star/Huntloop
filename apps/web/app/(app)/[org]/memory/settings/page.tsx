import { notFound } from "next/navigation";
import Link from "next/link";
import { canAdmin, currentViewer } from "../../../../../lib/data/membership";
import { getMemorySettings } from "../../../../../lib/data/memory-settings";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { Note, PageHeader } from "@huntloop/ui";
import { MemorySettingsForm } from "./MemorySettingsForm";

/**
 * Learn → Memory → Memory settings (0089).
 *
 * How much each AI feature may remember: the workspace's limit, set by an
 * admin, and each person's own choice under it. `resolveAiContext` applies
 * both on every run; this page only stores them.
 */
export default async function MemorySettingsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const { data, source } = await getMemorySettings(org);
  const live = source === "live";

  return (
    <div className="hl-page max-w-[1120px] c-read">
      <PageHeader
        title="Memory settings"
        description={
          <>
            How much the AI may remember when it works. The notes themselves are on{" "}
            <Link href={`/${org}/memory`} className="text-brand-text underline underline-offset-2">
              Memory
            </Link>
            .
          </>
        }
      />

      {!live && (
        <div className="mt-section">
          <Note tone="info">This is a demo workspace, so these settings are shown but not saved.</Note>
        </div>
      )}
      {live && !data.available && (
        <div className="mt-section">
          <Note tone="warning">
            Memory settings need a database update that hasn&apos;t been applied yet. Until then every feature uses
            everything it knows, as before.
          </Note>
        </div>
      )}

      <div className="mt-section">
        <MemorySettingsForm
          org={org}
          workspace={data.workspace}
          personal={data.personal}
          isAdmin={canAdmin(viewer)}
          available={data.available}
          live={live}
        />
      </div>
    </div>
  );
}

export const metadata = routeMetadata("memory.settings");
