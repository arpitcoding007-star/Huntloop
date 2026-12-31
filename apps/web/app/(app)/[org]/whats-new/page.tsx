import { notFound } from "next/navigation";
import { PageHeader } from "@huntloop/ui";
import { RELEASED_ON, VERSION } from "../../../../lib/changelog.generated";
import { currentViewer } from "../../../../lib/data/membership";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { ChangelogReleases, EarlierReleasesLink, RECENT_RELEASES } from "../../../_components/ChangelogReleases";

/**
 * What's new (design/navigation/PLAN.md D-7): the product changelog, newest
 * first, from CHANGELOG.md through a generated module — the same releases the
 * public /changelog page shows. Reached from the bar's More menu. It reads no
 * workspace data, so it says nothing that differs between workspaces.
 */
export default async function WhatsNewPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  if (!(await currentViewer(org))) notFound();

  return (
    <div className="hl-page max-w-[1120px] c-read">
      <PageHeader
        title="What’s new"
        description={
          <>
            Changes to Huntloop, newest first. You are on version {VERSION}
            {RELEASED_ON ? `, released ${RELEASED_ON}` : ""}.
          </>
        }
      />
      {/* Focusable, so a keyboard can scroll the page: nothing else on it
          takes focus (axe scrollable-region-focusable). */}
      <div className="hl-focusable mt-section rounded-sm" tabIndex={0} role="region" aria-label="Releases">
        <ChangelogReleases releases={RECENT_RELEASES} />
      </div>
      <EarlierReleasesLink />
    </div>
  );
}

export const metadata = routeMetadata("whats-new");
