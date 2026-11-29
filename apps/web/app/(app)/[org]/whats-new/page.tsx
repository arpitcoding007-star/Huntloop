import { Fragment, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { PageHeader } from "@huntloop/ui";
import { CHANGELOG } from "../../../../lib/changelog.generated";
import { currentViewer } from "../../../../lib/data/membership";
import { routeMetadata } from "../../../../lib/navigation/registry";

/**
 * What's new (design/navigation/PLAN.md D-7): the product changelog, newest
 * first, from CHANGELOG.md through a generated module. Engineering and
 * documentation notes are left out; they are for the people building it.
 * Reached from the bar's More menu. It reads no workspace data, so it says
 * nothing that differs between workspaces.
 */
export default async function WhatsNewPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  if (!(await currentViewer(org))) notFound();

  return (
    <div className="hl-page max-w-[760px]">
      <PageHeader title="What’s new" description={<>Changes to Huntloop, newest first.</>} />
      <div className="mt-section space-y-section">
        {CHANGELOG.map((release) => (
          <section key={release.version} aria-labelledby={`v-${release.version}`}>
            <h2 id={`v-${release.version}`} className="text-subhead font-semibold text-fg">
              {release.version === "Unreleased" ? "Latest" : `Version ${release.version}`}
              {release.date && <span className="ml-2 text-ui font-normal text-fg-muted">{release.date}</span>}
            </h2>
            {release.sections.map((section, i) => (
              <div key={`${i}-${section.title}`} className="mt-stack">
                <h3 className="text-micro font-semibold tracking-label text-fg-muted uppercase">{section.title}</h3>
                <ul className="mt-2 list-disc space-y-2 pl-5 text-ui leading-prose text-fg-secondary marker:text-fg-faint">
                  {section.entries.map((entry, i) => (
                    <li key={i}>{inline(entry)}</li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}

/** The changelog's own markdown: `code`, **bold**, and [links](…) as their text. */
function inline(text: string): ReactNode {
  const parts = text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith("`") && p.endsWith("`") ? (
      <code key={i} className="rounded-xs bg-surface-hover px-1 font-mono text-caption text-fg">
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

export const metadata = routeMetadata("whats-new");
