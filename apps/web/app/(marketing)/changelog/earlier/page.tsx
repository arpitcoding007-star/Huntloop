import type { Metadata } from "next";
import Link from "next/link";
import { SitePage } from "../../_site/SiteChrome";
import { ChangelogReleases, EARLIER_RELEASES } from "../../../_components/ChangelogReleases";

/** Every release before the ones /changelog prints. Static, like that page. */
export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Earlier versions",
  description: "Huntloop's earlier releases: what was added, improved and fixed in each.",
  alternates: { canonical: "/changelog/earlier" },
};

export default function EarlierReleasesPage() {
  return (
    <SitePage narrow>
      <h1 className="hl-heading text-fg">Earlier versions</h1>
      <p className="mt-2 text-ui text-fg-muted">
        For the newest releases, see the{" "}
        <Link href="/changelog" className="hl-focusable rounded-sm underline underline-offset-2">
          changelog
        </Link>
        .
      </p>
      <div className="mt-section">
        <ChangelogReleases releases={EARLIER_RELEASES} />
      </div>
    </SitePage>
  );
}
