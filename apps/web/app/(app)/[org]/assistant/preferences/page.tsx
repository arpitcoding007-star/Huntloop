import { notFound } from "next/navigation";
import { PageHeader } from "@huntloop/ui";
import { currentViewer } from "../../../../../lib/data/membership";
import { getLearningTrend, getMyLearning } from "../../../../../lib/data/personal-learning";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { DemoFigures } from "../../DemoFigures";
import { YouManager } from "../../settings/you/YouManager";
import { getAssistantInstructions } from "../../../../../lib/data/assistant-instructions";
import { InstructionsCard } from "./InstructionsCard";

/**
 * Learn → AI Assistant → Preferences & instructions (redesign, screen 62).
 *
 * What Huntloop has learned about how you work, moved here from Settings →
 * You because the assistant is what reads it. One store, one editor: the
 * panel and the full page both answer with these preferences.
 *
 * Written instructions ("always answer in bullet points") are stored in
 * `assistant_instructions` (0087): the person's own and, for admins, the
 * workspace's. The assistant reads them before its learned preferences.
 */
export default async function AssistantPreferencesPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data, source }, trend, instructions] = await Promise.all([
    getMyLearning(org),
    getLearningTrend(org),
    getAssistantInstructions(org),
  ]);

  return (
    <div className="hl-page max-w-[1120px] c-read">
      <PageHeader
        title="Preferences & instructions"
        description="How you like to work, as the assistant and every draft use it. Private to you."
      />
      <div className="mt-section space-y-stack">
        {source !== "live" && <DemoFigures what="These are example preferences, not what Huntloop has learned about you." />}
        <InstructionsCard
          org={org}
          mine={instructions.data.mine}
          workspace={instructions.data.workspace}
          canEditWorkspace={instructions.data.canEditWorkspace}
          live={instructions.source === "live"}
        />
        <YouManager org={org} learning={data} trend={trend} live={source === "live"} />
      </div>
    </div>
  );
}

export const metadata = routeMetadata("assistant.preferences");
