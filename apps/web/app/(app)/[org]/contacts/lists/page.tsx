import Link from "next/link";
import { notFound } from "next/navigation";
import { Note, PageHeader } from "@huntloop/ui";
import { currentViewer } from "../../../../../lib/data/membership";
import { listSavedViews } from "../../../../../lib/data/saved-views";
import { resolveDataSource } from "../../../../../lib/data/source";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { DemoFigures } from "../../DemoFigures";

/**
 * Contacts → Saved lists (redesign, screen 59).
 *
 * Until migration 0086 (`lists`, `list_members`) is applied, the lists that
 * exist are the saved filters people already keep on Opportunities and
 * Companies (`saved_views`, 0075). They are shown here, honestly labelled as
 * filters, and open on the page they filter. 0086 copies them across as
 * filter lists, so nothing made here is lost when hand-picked lists arrive.
 */
export default async function SavedListsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ source }, opportunities, companies] = await Promise.all([
    resolveDataSource(),
    listSavedViews(org, "opportunities"),
    listSavedViews(org, "companies"),
  ]);
  const groups = [
    { title: "Opportunity filters", href: `/${org}/opportunities`, views: opportunities },
    { title: "Company filters", href: `/${org}/companies`, views: companies },
  ];
  const none = opportunities.length + companies.length === 0;

  return (
    <div className="hl-page max-w-[880px]">
      <PageHeader title="Saved lists" description="Filters you've saved, kept in one place." />

      <div className="mt-section space-y-stack">
        {source !== "live" && <DemoFigures what="Saved lists are read from a connected workspace; this deployment has none." />}

        {source === "live" && none && (
          <Note>
            No saved lists yet. On Opportunities or Companies, filter the table and choose Save view; it appears here.
          </Note>
        )}

        {groups
          .filter((g) => g.views.length > 0)
          .map((g) => (
            <section key={g.title} aria-label={g.title} className="rounded-lg border border-line-subtle bg-surface">
              <h2 className="border-b border-line-subtle px-4 py-3 text-ui font-semibold text-fg">{g.title}</h2>
              <ul className="divide-y divide-line-subtle">
                {g.views.map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <span className="text-ui text-fg">{v.name}</span>
                    <Link href={g.href} className="hl-focusable rounded-sm text-caption text-brand-text hover:underline">
                      Open, then pick it from Views
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}

        <p className="text-caption text-fg-muted">
          Hand-picked lists (add people one by one, share with the team) arrive with the next database update.
        </p>
      </div>
    </div>
  );
}

export const metadata = routeMetadata("contacts.lists");
