import { notFound } from "next/navigation";
import { canAdmin, currentViewer } from "../../../../lib/data/membership";
import { getOrganization } from "../../../../lib/data/organization";
import { parseOrgProfile } from "@huntloop/db/org-profile";
import { DemoFigures } from "../DemoFigures";
import { OrgSettingsForm } from "./OrgSettingsForm";
import { OrgVoiceForm } from "./OrgVoiceForm";
import { NotificationsForm } from "./NotificationsForm";
import { getNotificationPreferences, supportedTimeZones } from "../../../../lib/data/notifications";
import { isEmailConfigured } from "@huntloop/jobs";
import { listUsage } from "../../../../lib/data/usage";
import { listPlans } from "../../../../lib/data/plans";
import { UsageCard } from "./UsageCard";
import { routeMetadata } from "../../../../lib/navigation/registry";

/**
 * Settings root — the organisation itself.
 *
 * The Settings rail entry and the first row of its panel both point here.
 * Until this page existed both 404'd, which `NAV-01` missed while the
 * settings tabs were a separate component it never read. They are sidebar
 * items in OrgShell now, which it does read.
 */
export default async function SettingsPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;

  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data: organization, source }, { data: notifications }, { data: usage }, { data: plans }] = await Promise.all([
    getOrganization(org),
    getNotificationPreferences(org),
    listUsage(org),
    listPlans(),
  ]);
  const planName = plans.find((p) => p.id === organization?.planId)?.name ?? null;

  return (
    <div className="space-y-stack">
      {source !== "live" && (
        <DemoFigures what="This is an example organisation, not the one on your account." />
      )}
      {/* ML-30: every limit the plan sets, before one is reached. Read-only,
          so every member sees it. */}
      <UsageCard rows={usage} planName={planName} />
      <OrgSettingsForm
        org={org}
        organization={organization}
        canAdmin={canAdmin(viewer)}
      />
      {/* Parsed here rather than in the loader, because `organizations.settings`
          is deliberately carried through as an opaque object — see the note in
          `lib/data/organization.ts`. This screen is the one that knows what the
          keys mean, and `parseOrgProfile` is the shared definition of that. */}
      <OrgVoiceForm
        org={org}
        profile={parseOrgProfile(organization?.settings)}
        canAdmin={canAdmin(viewer)}
      />
      {/* Personal, so every member sees it — not only admins. */}
      <NotificationsForm
        org={org}
        preferences={notifications}
        timeZones={supportedTimeZones()}
        emailConfigured={isEmailConfigured()}
        demo={source !== "live"}
      />
    </div>
  );
}

export const metadata = routeMetadata("settings");
