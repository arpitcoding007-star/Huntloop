import { getMyAuthenticators, getMyProfile, getMyProfileDetails } from "../../../../../lib/data/profile";
import { ProfileForm } from "./ProfileForm";
import { ProfileDetailsCard } from "./ProfileDetailsCard";
import { notFound } from "next/navigation";
import { currentViewer } from "../../../../../lib/data/membership";
import { getMyLearning } from "../../../../../lib/data/personal-learning";
import { DemoFigures } from "../../DemoFigures";
import Link from "next/link";
import { TwoStepCard } from "./TwoStepCard";
import { SessionsCard } from "./SessionsCard";
import { NotificationsCard } from "./NotificationsCard";
import { AppearanceCard, ColourVision } from "./AppearanceCard";
import { LoopCard } from "./LoopCard";
import { NotificationsForm } from "../NotificationsForm";
import { getNotificationPreferences, supportedTimeZones } from "../../../../../lib/data/notifications";
import { isEmailConfigured } from "@huntloop/jobs";
import { isExchangeEnabled } from "../../../../../lib/exchange/flag";
import { getExchangePrefs, listExchangeCategories } from "../../../../../lib/data/exchange";
import { NotificationSettings as ExchangeAlertSettings } from "../../exchange/notifications/NotificationSettings";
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

  const exchange = isExchangeEnabled();
  const [{ source }, profile, authenticators, { data: muted }, { data: digest }, exchangePrefs, exchangeCategories, details] = await Promise.all([
    getMyLearning(org),
    getMyProfile(),
    getMyAuthenticators(),
    getMutedCategories(org),
    getNotificationPreferences(org),
    exchange ? getExchangePrefs(org) : null,
    exchange ? listExchangeCategories() : null,
    getMyProfileDetails(),
  ]);

  return (
    <div className="flex flex-col gap-[26px]">
      {source !== "live" && (
        <DemoFigures what="These are example preferences. With a database connected this page shows what Huntloop knows about how you work." />
      )}
      <ProfileForm org={org} profile={profile} live={source === "live"}>
        <AppearanceCard />
        <NotificationsCard org={org} muted={muted} live={source === "live"} />
      </ProfileForm>
      <ColourVision />
      {details && <ProfileDetailsCard org={org} details={details} live={source === "live"} />}
      <LoopCard />
      <TwoStepCard org={org} authenticators={authenticators} live={source === "live"} />
      <SessionsCard org={org} live={source === "live"} />
      {/* Moved from Settings → General (nav step 8): one person's digest. */}
      <NotificationsForm
        org={org}
        preferences={digest}
        timeZones={supportedTimeZones()}
        emailConfigured={isEmailConfigured()}
        demo={source !== "live"}
      />
      {/* Moved from Exchange → Notifications, which now redirects here. */}
      {exchangePrefs && exchangeCategories && (
        <section id="exchange-alerts" aria-labelledby="exchange-alerts-heading" className="scroll-mt-4">
          <h2 id="exchange-alerts-heading" className="mb-2 text-body font-semibold text-fg">
            Exchange alerts
          </h2>
          <ExchangeAlertSettings
            org={org}
            prefs={exchangePrefs.data}
            categories={exchangeCategories.data.filter(
              (c) => exchangePrefs.data.offeredCategoryIds.includes(c.id) || exchangePrefs.data.categoryIds.includes(c.id),
            )}
          />
        </section>
      )}
      {/* What Huntloop has learned about how you work moved to Learn → AI Assistant →
          Preferences & instructions (redesign, screen 62): the assistant is what uses it. */}
      <p className="text-caption text-fg-muted">
        What Huntloop has learned about how you work is in{" "}
        <Link href={`/${org}/assistant/preferences`} className="text-brand-text hover:underline">
          AI Assistant → Preferences
        </Link>
        .
      </p>
    </div>
  );
}

export const metadata = routeMetadata("settings.you");
