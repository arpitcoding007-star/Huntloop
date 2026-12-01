import type { Metadata } from "next";
import { ThemeToggle } from "@huntloop/ui";
import { CHANGELOG, RELEASED_ON, VERSION } from "../../../lib/changelog.generated";
import { BrandLink } from "../../BrandLink";
import { ChangelogReleases } from "../../_components/ChangelogReleases";

/**
 * The public changelog: every release by semantic version (MAJOR.MINOR.PATCH)
 * and date, split into new features, enhancements, UI and UX, performance,
 * security, fixes, deprecations, removals and breaking changes. Generated
 * from CHANGELOG.md; each deployment that carries a change cuts a release
 * (scripts/release.mjs, .github/workflows/release.yml). Static: it changes
 * only when a new build ships.
 */
export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Changelog",
  description: `Every Huntloop release: new features, improvements, fixes and security updates. Current version ${VERSION}.`,
  alternates: { canonical: "/changelog" },
};

export default function ChangelogPage() {
  return (
    <main id="main" className="mx-auto max-w-[760px] px-6 py-12">
      <div className="flex items-center justify-between gap-4">
        <BrandLink href="/" />
        <ThemeToggle />
      </div>
      <h1 className="hl-heading mt-6 text-fg">Changelog</h1>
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
        <ChangelogReleases releases={CHANGELOG} />
      </div>
    </main>
  );
}
