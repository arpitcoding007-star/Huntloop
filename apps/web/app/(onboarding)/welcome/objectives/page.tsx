import { redirect } from "next/navigation";
import { ObjectivesStep } from "./ObjectivesStep";
import { isExchangeEnabled } from "../../../../lib/exchange/flag";
import { captureForViewer } from "../../../../lib/analytics";
import { resolveDataSource } from "../../../../lib/data/source";
import { listMemberships } from "../../../../lib/data/destination";
import { getObjectives } from "../../../../lib/data/onboarding";
import { orgSlugSchema, parseInput } from "../../../../lib/validation";
import { getOnboardingConsent, type OnboardingChoice } from "../../../../lib/data/consent";

/**
 * Screen 2 of 2: "What do you want to do?" (redesign, screens 07–08). The
 * workspace already exists (About you made it); this only orders Home.
 */
export default async function ObjectivesPage({
  searchParams,
}: {
  searchParams: Promise<{ org?: string }>;
}) {
  const { org } = await searchParams;
  await captureForViewer("onboarding_step_viewed", { step: "objectives" });

  const { db } = await resolveDataSource();
  const parsed = org ? parseInput(orgSlugSchema, org, "organisation") : null;
  const asked = parsed && parsed.ok ? parsed.value : null;
  let value = asked ?? "demo";
  let consent: OnboardingChoice[] | null = null;

  if (db) {
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) redirect("/login?next=/welcome");
    const memberships = (await listMemberships()) ?? [];
    const target = asked ? memberships.find((m) => m.slug === asked) : memberships[0];
    if (!target) redirect("/welcome");
    value = target.slug;
    consent = await getOnboardingConsent(db, auth.user.id);
  }

  const initial = db ? await getObjectives(value) : [];

  return (
    <>
      <p className="text-caption text-fg-muted">2 of 2</p>
      <h1 className="hl-title mt-1 text-fg">What do you want Huntloop to help with?</h1>
      <p className="mt-1.5 max-w-lg text-body leading-prose text-fg-muted">
        Pick any. You still get everything; this only decides what you see first.
      </p>
      <div className="mt-6">
        <ObjectivesStep org={value} initial={initial} exchange={isExchangeEnabled()} consent={consent} />
      </div>
    </>
  );
}

export const metadata = { title: "What you want to do" };
