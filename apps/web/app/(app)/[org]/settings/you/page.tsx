import { getMyAuthenticators, getMyProfile } from "../../../../../lib/data/profile";
import { ProfileForm } from "./ProfileForm";
import { notFound } from "next/navigation";
import { currentViewer } from "../../../../../lib/data/membership";
import { getLearningTrend, getMyLearning } from "../../../../../lib/data/personal-learning";
import { DemoFigures } from "../../DemoFigures";
import { YouManager } from "./YouManager";
import { TwoStepCard } from "./TwoStepCard";
import { NotificationsCard } from "./NotificationsCard";
import { getMutedCategories } from "../../../../../lib/data/feed";
import { routeMetadata } from "../../../../../lib/navigation/registry";

/**
 * Settings → You — what Huntloop knows about how you work, and your control
 * over it (K2, COMMAND.md §10.8).
 *
 * Kept apart from Memory on purpose. Memory is the workspace's knowledge —
 * documents, account notes, house style — and everyone in it shares that.
 * This page is one person's: what they told Huntloop, what it concluded from
 * what they did (with the observations behind each conclusion), what it is
 * waiting for them to confirm, and the switch that stops it learning.
 */
export default async function YouPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data, source }, trend, profile, authenticators, { data: muted }] = await Promise.all([
    getMyLearning(org),
    getLearningTrend(org),
    getMyProfile(),
    getMyAuthenticators(),
    getMutedCategories(org),
  ]);

  return (
    <div className="space-y-stack">
      {source !== "live" && (
        <DemoFigures what="These are example preferences. With a database connected this page shows what Huntloop knows about how you work." />
      )}
      <ProfileForm org={org} profile={profile} live={source === "live"} />
      <TwoStepCard org={org} authenticators={authenticators} live={source === "live"} />
      <NotificationsCard org={org} muted={muted} live={source === "live"} />
      <YouManager org={org} learning={data} trend={trend} live={source === "live"} />
    </div>
  );
}

export const metadata = routeMetadata("settings.you");
