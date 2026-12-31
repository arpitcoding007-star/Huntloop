import { notFound } from "next/navigation";
import { canWrite, currentViewer } from "../../../../lib/data/membership";
import { listMemories } from "../../../../lib/data/memory";
import { listMemorySubjects } from "../../../../lib/data/memory-subjects";
import { DemoFigures } from "../DemoFigures";
import { MemoryManager } from "./MemoryManager";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { Button, PageHeader } from "@huntloop/ui";
import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";

/**
 * Memory — master context §20, §21, §37.
 *
 * What the product has been told, and what it has worked out, kept apart on
 * screen because §7 makes that distinction the thing that must stay visible —
 * including when the subject is the user's own preferences.
 */
export default async function MemoryPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;

  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data: memories, source }, { data: subjects }] = await Promise.all([
    listMemories(org),
    listMemorySubjects(org),
  ]);

  return (
    <div className="hl-page max-w-[1120px] c-read">
      <PageHeader
        title="Memory"
        description={<>Standing instructions, and what Huntloop has concluded</>}
        actions={
          <Button variant="neutral" icon={SlidersHorizontal} href={`/${org}/memory/settings`} linkComponent={Link}>
            Memory settings
          </Button>
        }
      />

      {source !== "live" && (
        <div className="mt-section">
          <DemoFigures what="These are example memories, not instructions on your account." />
        </div>
      )}

      <div className="mt-section">
        <MemoryManager
          org={org}
          memories={memories}
          subjects={subjects}
          canWrite={canWrite(viewer)}
        />
      </div>
    </div>
  );
}

export const metadata = routeMetadata("memory");
