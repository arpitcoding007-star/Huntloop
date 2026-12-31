import Link from "next/link";
import { notFound } from "next/navigation";
import { Group } from "@huntloop/ui";
import { canAdmin, currentViewer } from "../../../../lib/data/membership";
import { getOrganization } from "../../../../lib/data/organization";
import { parseOrgProfile } from "@huntloop/db/org-profile";
import { DemoFigures } from "../DemoFigures";
import { OrgSettingsForm } from "./OrgSettingsForm";
import { OrgVoiceForm } from "./OrgVoiceForm";
import { listUsage } from "../../../../lib/data/usage";
import { listPlans } from "../../../../lib/data/plans";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { usageLevel, usageText } from "../../../../lib/usage-level";

/** General: the workspace itself, its name, address and voice. */
export default async function SettingsPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;

  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data: organization, source }, { data: usage }, { data: plans }] = await Promise.all([
    getOrganization(org),
    listUsage(org),
    listPlans(),
  ]);
  const planName = plans.find((p) => p.id === organization?.planId)?.name ?? null;

  return (
    <div className="flex flex-col gap-[26px]">
      {source !== "live" && (
        <DemoFigures what="This is an example organisation, not the one on your account." />
      )}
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
      {/* ML-30. Notifications about a limit lead to `#usage`, so it stays here
          too: the ones that are close, and the page with the rest. */}
      <Group id="usage" title={planName ? `${planName} plan` : "Your plan"}>
        {usage
          .filter((r) => ["near", "at"].includes(usageLevel(r.used, r.limit, r.readable)))
          .map((r) => (
            <div key={r.metric} className="c-li !min-h-[52px]">
              <i aria-hidden className={`c-dot ${usageLevel(r.used, r.limit, r.readable) === "at" ? "bg-dot-hot" : "bg-dot-warm"}`} />
              <span className="min-w-0 flex-1">
                {r.label}
                <span className="c-sm c-sec block">{usageLevel(r.used, r.limit, r.readable) === "at" ? "At the limit" : "Close to the limit"}</span>
              </span>
              <span className="c-sec">{usageText(r.used, r.limit, r.readable)}</span>
            </div>
          ))}
        <Link href={`/${org}/settings/usage`} className="c-li hl-focusable text-brand-text">
          See what is left this month
        </Link>
      </Group>
      {/* The daily digest and its hour moved to Settings → You →
          Notifications (nav step 8): they are one person's, not the
          workspace's. */}
    </div>
  );
}

export const metadata = routeMetadata("settings");
