import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { CHANGELOG, type ChangelogRelease } from "../../lib/changelog.generated";

/**
 * How many releases the changelog and What's new print. All 48 of them came to
 * half a megabyte of HTML and a page 55,000px long on a phone; the rest are at
 * /changelog/earlier.
 */
const RECENT = 5;
export const RECENT_RELEASES = CHANGELOG.slice(0, RECENT);
export const EARLIER_RELEASES = CHANGELOG.slice(RECENT);

/** The way to the releases before the ones shown. Absent when there are none. */
export function EarlierReleasesLink() {
  if (EARLIER_RELEASES.length === 0) return null;
  return (
    <p className="mt-section text-ui">
      <Link href="/changelog/earlier" className="hl-focusable rounded-sm text-brand-text underline underline-offset-2">
        Earlier versions, {EARLIER_RELEASES[0]!.version} and before
      </Link>
    </p>
  );
}

/**
 * The changelog's releases, newest first — one renderer for the public
 * /changelog page and the in-app What's new, so the two never disagree.
 * Engineering, documentation and database notes are already left out by
 * scripts/changelog-data.mjs.
 */
export function ChangelogReleases({ releases }: { releases: readonly ChangelogRelease[] }) {
  return (
    <div className="space-y-section">
      {releases.map((release) => (
        <section key={release.version} aria-labelledby={`v-${release.version}`} data-testid="changelog-release">
          <h2 id={`v-${release.version}`} className="text-subhead font-semibold text-fg">
            {release.version === "Unreleased" ? "Deployed, not yet numbered" : `Version ${release.version}`}
            {release.date && (
              <time dateTime={release.date} className="ml-2 text-ui font-normal text-fg-muted">
                {release.date}
              </time>
            )}
          </h2>
          {release.sections.map((section, i) => (
            <div key={`${i}-${section.title}`} className="mt-stack">
              <h3 className="text-micro font-semibold tracking-label text-fg-muted uppercase">{section.title}</h3>
              <ul className="mt-2 list-disc space-y-2 pl-5 text-ui leading-prose text-fg-secondary marker:text-fg-faint">
                {section.entries.map((entry, j) => (
                  <li key={j}>{inline(entry)}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

/** The changelog's own markdown: `code`, **bold**, and [links](…) as their text. */
function inline(text: string): ReactNode {
  const parts = text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith("`") && p.endsWith("`") ? (
      <code key={i} className="[overflow-wrap:anywhere] rounded-xs bg-surface-hover px-1 font-mono text-caption text-fg">
        {p.slice(1, -1)}
      </code>
    ) : p.startsWith("**") && p.endsWith("**") ? (
      <strong key={i} className="font-semibold text-fg">
        {p.slice(2, -2)}
      </strong>
    ) : (
      <Fragment key={i}>{p}</Fragment>
    ),
  );
}
