import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, CardHeader, PageHeader } from "@huntloop/ui";
import { canWrite, currentViewer } from "../../../../../lib/data/membership";
import { listPeopleLists } from "../../../../../lib/data/lists";
import { listSavedViews } from "../../../../../lib/data/saved-views";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { DemoFigures } from "../../DemoFigures";
import { CreateListForm } from "./ListControls";

/**
 * Contacts → Saved lists (redesign, screen 59).
 *
 * Hand-picked lists of people (0086), shared with the workspace: made here,
 * filled from each person's page. Below them, the saved filters people keep on
 * Opportunities and Companies (`saved_views`, 0075), which open on the page
 * they filter.
 */
export default async function SavedListsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [lists, opportunities, companies] = await Promise.all([
    listPeopleLists(org),
    listSavedViews(org, "opportunities"),
    listSavedViews(org, "companies"),
  ]);
  const live = lists.source === "live";
  const filters = [
    { title: "Opportunity filters", href: `/${org}/opportunities`, views: opportunities },
    { title: "Company filters", href: `/${org}/companies`, views: companies },
  ].filter((g) => g.views.length > 0);

  return (
    <div className="hl-page max-w-[1120px] c-read">
      <PageHeader title="Saved lists" description="People you've picked by hand, and the filters you've saved." />

      <div className="mt-section space-y-stack">
        {!live && <DemoFigures what="Saved lists are read from a connected workspace; this deployment has none." />}

        <Card>
          <CardHeader title="Lists of people" description="Shared with everyone in the workspace. Add someone from their page." />
          <CardBody className="space-y-4">
            {lists.data.length === 0 ? (
              <p className="text-ui text-fg-muted">No lists yet.</p>
            ) : (
              <ul className="space-y-1">
                {lists.data.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-3 py-1.5 text-ui">
                    <Link href={`/${org}/contacts/lists/${l.id}`} className="hl-focusable min-w-0 truncate rounded-sm font-medium text-fg hover:underline">
                      {l.name}
                    </Link>
                    <span className="shrink-0 text-caption text-fg-muted">
                      {l.count} {l.count === 1 ? "person" : "people"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {canWrite(viewer) && <CreateListForm org={org} live={live} />}
          </CardBody>
        </Card>

        {filters.map((g) => (
          <Card key={g.title}>
            <CardHeader title={g.title} />
            <CardBody>
              <ul className="space-y-1">
                {g.views.map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-3 py-1.5">
                    <span className="text-ui text-fg">{v.name}</span>
                    <Link href={g.href} className="hl-focusable rounded-sm text-caption text-brand-text hover:underline">
                      Open, then pick it from Views
                    </Link>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        ))}
      </div>
    </div>
  );
}

export const metadata = routeMetadata("contacts.lists");
