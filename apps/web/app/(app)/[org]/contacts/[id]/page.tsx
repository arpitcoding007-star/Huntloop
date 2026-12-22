import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge, Card, CardBody, CardHeader, PageHeader, PriorityBadge, type Priority } from "@huntloop/ui";
import { ExternalLink } from "lucide-react";
import { personMergedInto } from "../../../../../lib/data/duplicate-people";
import { getPerson } from "../../../../../lib/data/people";
import { getTimeline } from "../../../../../lib/data/activity";
import { canWrite, currentViewer } from "../../../../../lib/data/membership";
import { listIdsForPerson, listPeopleLists } from "../../../../../lib/data/lists";
import { PersonLists } from "../lists/ListControls";
import { statusLabel } from "../../../../../lib/data/opportunity-map";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { SOURCE_CLASS_LABEL } from "@huntloop/db/consent";
import { RevealWorkEmail } from "./RevealWorkEmail";

/**
 * One person (UX-102). A contact row used to lead only to their company, so
 * whether Huntloop can reach them, whether it may, and what has happened with
 * them had no page of their own. Read-only: their details are edited where
 * they are used, on the opportunity.
 */
export default async function PersonPage({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org, id } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data: person }, timelineResult, lists, onLists] = await Promise.all([
    getPerson(org, id),
    getTimeline(org, id, { scope: "person" }).then(
      (value) => ({ value }),
      (error: unknown) => ({ error }),
    ),
    /* Lists are a convenience: one that cannot be read leaves the card empty, not the page broken. */
    listPeopleLists(org).catch(() => ({ data: [], source: "unconfigured" as const })),
    listIdsForPerson(org, id).catch(() => ({ data: [] as string[], source: "unconfigured" as const })),
  ]);
  if (!person) {
    /* A link from before a merge goes to the contact that was kept. */
    const kept = await personMergedInto(org, id);
    if (kept) redirect(`/${org}/contacts/${kept}`);
    notFound();
  }
  if ("error" in timelineResult) throw timelineResult.error;
  const timeline = timelineResult.value.data;

  return (
    <div className="hl-page max-w-[1200px]">
      <PageHeader
        title={person.name}
        meta={
          <>
            {person.title && <span>{person.title}</span>}
            <Link href={`/${org}/companies/${person.companyId}`} className="hl-focusable rounded-sm hover:underline">
              {person.companyName}
            </Link>
            {person.decisionMaker && <Badge variant="brand" size="sm">Decision maker</Badge>}
          </>
        }
      />

      <div className="mt-section grid gap-grid lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-stack">
          <Card flush>
            <CardHeader title="How to reach them" description="Each address, whether it was checked, and whether outreach will use it." />
            <CardBody>
              {person.contactPoints.length === 0 && !person.linkedin ? (
                <p className="text-ui text-fg-muted">No address on file yet.</p>
              ) : (
                <ul className="space-y-3">
                  {person.contactPoints.map((c) => (
                    <li key={`${c.kind}:${c.value}`} className="text-ui">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-fg">{c.value}</span>
                        <span className="text-caption text-fg-muted">{c.kind}</span>
                        {c.kind === "email" && (
                          <Badge variant={c.unsendable ? "danger" : c.verified ? "success" : "warning"} size="sm">
                            {c.unsendable ? "Not used" : c.verification[0]?.toUpperCase() + c.verification.slice(1)}
                          </Badge>
                        )}
                      </span>
                      {c.unsendable && <p className="mt-0.5 text-caption text-fg-muted">{c.unsendable}</p>}
                      {c.origin && (
                        <p className="mt-0.5 text-caption text-fg-muted">
                          {SOURCE_CLASS_LABEL[c.origin] ?? c.origin}
                          {c.licence ? ` (${c.licence}, kept in this workspace only)` : ""}
                          {c.ownerConfirmed ? " · confirmed by the person" : ""}
                          {c.evidenceUrl && (
                            <>
                              {" · "}
                              <a href={c.evidenceUrl} target="_blank" rel="noopener noreferrer" className="hl-focusable rounded-sm hover:underline">
                                where it was printed
                              </a>
                            </>
                          )}
                        </p>
                      )}
                    </li>
                  ))}
                  {person.linkedin && (
                    <li className="text-ui">
                      <a
                        href={person.linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hl-focusable inline-flex items-center gap-1 rounded-sm text-fg hover:underline"
                      >
                        LinkedIn profile
                        <ExternalLink className="size-3" strokeWidth={1.75} aria-hidden />
                      </a>
                    </li>
                  )}
                </ul>
              )}
              {canWrite(viewer) && !person.contactPoints.some((c) => c.kind === "email" && !c.unsendable) && (
                <div className="mt-4">
                  <RevealWorkEmail org={org} personId={person.id} pending={person.revealPending} />
                </div>
              )}
            </CardBody>
          </Card>

          <Card flush>
            <CardHeader title="History" description="Every touch with this person, newest first." />
            <CardBody>
              {timeline.items.length === 0 ? (
                <p className="text-ui text-fg-muted">Nothing has happened with this person yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {timeline.items.map((item) => (
                    <li key={item.id} className="text-ui">
                      <span className="text-fg">{item.summary}</span>
                      <span className="text-fg-muted">
                        {" "}
                        · {item.actor ?? (item.actorType === "contact" ? "Them" : "Huntloop")} ·{" "}
                        {new Date(item.occurredAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                      </span>
                      {item.detail && <p className="text-caption text-fg-muted">{item.detail}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="min-w-0 space-y-stack">
          <Card flush>
            <CardHeader title="Opportunities" description={`At ${person.companyName}`} />
            <CardBody>
              {person.opportunities.length === 0 ? (
                <p className="text-ui text-fg-muted">No opportunity at this company yet.</p>
              ) : (
                <ul className="space-y-3">
                  {person.opportunities.map((o) => (
                    <li key={o.id} className="flex flex-wrap items-center gap-2 text-ui">
                      <PriorityBadge priority={o.priority as Priority} reason={o.reason || "The verdict on this opportunity. Open it for the evidence behind it."} />
                      <Link href={`/${org}/opportunities/${o.id}`} className="hl-focusable rounded-sm text-fg hover:underline">
                        {o.profile ?? "Opportunity"}
                      </Link>
                      <span className="text-caption text-fg-muted">{statusLabel(o.status)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Lists" />
            <CardBody>
              <PersonLists
                org={org}
                personId={person.id}
                personName={person.name}
                lists={lists.data}
                onLists={onLists.data}
                live={lists.source === "live" && canWrite(viewer)}
              />
            </CardBody>
          </Card>

          <Card>
            <CardBody className="space-y-1 text-caption text-fg-muted">
              {person.seniority && <p>Seniority: {person.seniority}</p>}
              {person.source && <p>Found by: {person.source.replace(/_/g, " ")}</p>}
              {person.companyDomain && <p>Company site: {person.companyDomain}</p>}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}

export const metadata = routeMetadata("contacts.detail");
