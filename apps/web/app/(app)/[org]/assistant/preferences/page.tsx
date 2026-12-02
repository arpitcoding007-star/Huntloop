import { notFound } from "next/navigation";
import { PageHeader } from "@huntloop/ui";
import { currentViewer } from "../../../../../lib/data/membership";
import { getLearningTrend, getMyLearning } from "../../../../../lib/data/personal-learning";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { DemoFigures } from "../../DemoFigures";
import { YouManager } from "../../settings/you/YouManager";

/**
 * Learn → AI Assistant → Preferences & instructions (redesign, screen 62).
 *
 * What Huntloop has learned about how you work, moved here from Settings →
 * You because the assistant is what reads it. One store, one editor: the
 * panel and the full page both answer with these preferences.
 *
 * Written instructions ("always answer in bullet points") need
 * `assistant_instructions` (migration 0087), which is not applied yet; the
 * page says so instead of offering a box that saves nowhere.
 */
export default async function AssistantPreferencesPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data, source }, trend] = await Promise.all([getMyLearning(org), getLearningTrend(org)]);

  return (
    <div className="hl-page max-w-[880px]">
      <PageHeader
        title="Preferences & instructions"
        description="How you like to work, as the assistant and every draft use it. Private to you."
      />
      <div className="mt-section space-y-stack">
        {source !== "live" && <DemoFigures what="These are example preferences, not what Huntloop has learned about you." />}
        <section className="rounded-lg border border-line-subtle bg-surface p-4">
          <h2 className="text-ui font-semibold text-fg">Your instructions</h2>
          <p className="mt-1 text-ui text-fg-secondary">
            Written instructions the assistant follows every time arrive with the next database update. Until then,
            tell the assistant in a conversation and correct its drafts: it learns the preferences below from that.
          </p>
        </section>
        <YouManager org={org} learning={data} trend={trend} live={source === "live"} />
      </div>
    </div>
  );
}

export const metadata = routeMetadata("assistant.preferences");
