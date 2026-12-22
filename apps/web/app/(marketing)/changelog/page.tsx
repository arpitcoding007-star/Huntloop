import type { Metadata } from "next";
import { RELEASED_ON, VERSION } from "../../../lib/changelog.generated";
import { SitePage } from "../_site/SiteChrome";
import { ChangelogReleases, EarlierReleasesLink, RECENT_RELEASES } from "../../_components/ChangelogReleases";

/**
 * The public changelog: every release by semantic version (MAJOR.MINOR.PATCH)
 * and date, split into new features, enhancements, UI and UX, performance,
 * security, fixes, deprecations, removals and breaking changes. Generated
 * from CHANGELOG.md; each deployment that carries a change cuts a release
 * (scripts/release.mjs, .github/workflows/release.yml). Drawn per request
 * like every page: prerendered, it could not read the theme cookie and was
 * dark for everyone.
 */

export const metadata: Metadata = {
  title: "Changelog",
  description: `Every Huntloop release: new features, improvements, fixes and security updates. Current version ${VERSION}.`,
  alternates: { canonical: "/changelog" },
};

export default function ChangelogPage() {
  return (
    <SitePage narrow>
      <h1 className="hl-heading text-fg">Changelog</h1>
      <p className="mt-2 text-ui text-fg-muted" data-testid="current-version">
        Current version <span className="font-medium text-fg">{VERSION}</span>
        {RELEASED_ON ? `, released ${RELEASED_ON}` : ""}. Versions follow{" "}
        <a
          href="https://semver.org"
          target="_blank"
          rel="noopener noreferrer"
          className="hl-focusable rounded-sm underline underline-offset-2"
        >
          semantic versioning
        </a>
        : the first number changes when something stops working the old way, the second for new features, the third
        for improvements and fixes. Until version 1.0, a change that stops something working moves the second number.
      </p>
      <div className="mt-section">
        <ChangelogReleases releases={RECENT_RELEASES} />
        <EarlierReleasesLink />
      </div>
    </SitePage>
  );
}
