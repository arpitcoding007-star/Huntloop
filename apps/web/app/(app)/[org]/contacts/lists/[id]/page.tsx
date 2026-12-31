import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, PageHeader } from "@huntloop/ui";
import { canAdmin, canWrite, currentViewer } from "../../../../../../lib/data/membership";
import { getPeopleList } from "../../../../../../lib/data/lists";
import { uuidSchema } from "../../../../../../lib/validation";
import { routeMetadata } from "../../../../../../lib/navigation/registry";
import { DeleteListButton, RemoveMemberButton } from "../ListControls";

/**
 * One hand-picked list of people (0086). Anyone in the workspace can see it
 * and take people off; deleting it is its owner's or an admin's. People are
 * added from their own page, where the reason to add them is in view.
 */
export default async function ListPage({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org, id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const { data: list } = await getPeopleList(org, id);
  if (!list) notFound();
  const mayEdit = canWrite(viewer);
  const mayDelete = canAdmin(viewer) || list.mine;

  return (
    <div className="hl-page max-w-[1120px] c-read">
      <PageHeader
        title={list.name}
        meta={<span>{list.members.length} {list.members.length === 1 ? "person" : "people"}</span>}
      />
      <div className="mt-section space-y-stack">
        <Card>
          <CardBody>
            {list.members.length === 0 ? (
              <p className="text-ui text-fg-muted">
                Nobody on this list yet. Open someone in{" "}
                <Link href={`/${org}/contacts`} className="hl-focusable rounded-sm text-brand-text hover:underline">
                  People
                </Link>{" "}
                and choose Add to list.
              </p>
            ) : (
              <ul className="space-y-1">
                {list.members.map((m) => (
                  <li key={m.personId} className="flex items-center justify-between gap-3 py-1.5 text-ui">
                    <span className="min-w-0">
                      <Link href={`/${org}/contacts/${m.personId}`} className="hl-focusable rounded-sm font-medium text-fg hover:underline">
                        {m.name}
                      </Link>
                      <span className="block truncate text-caption text-fg-muted">
                        {[m.title, m.companyName].filter(Boolean).join(" · ") || "No title on file"}
                      </span>
                    </span>
                    {mayEdit && <RemoveMemberButton org={org} listId={list.id} personId={m.personId} name={m.name} />}
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
        {mayDelete && <DeleteListButton org={org} listId={list.id} />}
      </div>
    </div>
  );
}

export const metadata = routeMetadata("contacts.lists.detail");
