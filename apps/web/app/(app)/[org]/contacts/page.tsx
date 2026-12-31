import Link from "next/link";
import { notFound } from "next/navigation";
import { Button, EmptyState, PageHeader } from "@huntloop/ui";
import { countDuplicatePeople, PAIR_LIMIT } from "../../../../lib/data/duplicate-people";
import { currentViewer } from "../../../../lib/data/membership";
import { listPeople } from "../../../../lib/data/people";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { DemoFigures } from "../DemoFigures";
import { PeopleFilter } from "./PeopleFilter";

/**
 * People: everyone found or added, across every company, and whether Huntloop
 * can reach them. The row opens the person; the company opens the company.
 */
const EMAIL = {
  verified: { label: "Verified email", dot: "bg-dot-good" },
  unverified: { label: "Unverified email", dot: "bg-dot-warm" },
  none: { label: "No email yet", dot: "bg-fg-muted" },
} as const;

export default async function PeoplePage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ q?: string; dm?: string }> }) {
  const { org } = await params;
  const { q = "", dm } = await searchParams;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const decisionMakers = dm === "1";
  const filtered = Boolean(q.trim()) || decisionMakers;
  const [{ data, source }, duplicates] = await Promise.all([listPeople(org, { q, decisionMakers }), filtered ? 0 : countDuplicatePeople(org)]);

  return (
    <div className="c-page">
      <PageHeader title="People" description="At the companies you’re working" actions={<PeopleFilter key={`${q}${dm}`} org={org} q={q} decisionMakers={decisionMakers} />} />
      {source !== "live" && (
        <div className="mb-[18px]">
          <DemoFigures what="People are read from a connected workspace; this deployment has none, so the list is empty." />
        </div>
      )}
      {filtered && (
        <p className="c-sm c-sec mb-3 flex flex-wrap items-center gap-x-3" role="status">
          <span>
            {data.rows.length}
            {data.capped && " or more"} {data.rows.length === 1 ? "person" : "people"} for {[q.trim() && `“${q.trim()}”`, decisionMakers && "decision makers"].filter(Boolean).join(", ")}
          </span>
          <Link href={`/${org}/contacts`} className="hl-focusable hl-hit rounded-sm font-semibold text-brand-text hover:underline">
            Show all
          </Link>
        </p>
      )}

      {data.rows.length === 0 ? (
        <div className="c-card">
          <EmptyState
            preview="list"
            title={filtered ? "Nobody matches that" : "No people yet"}
            description={filtered ? "Try a shorter search, or show all." : "They are found when you research a company or import a list."}
            action={
              filtered ? undefined : (
                <Button variant="primary" href={`/${org}/analyze`} linkComponent={Link}>
                  Research a company
                </Button>
              )
            }
          />
        </div>
      ) : (
        <div className="c-list c-scr hl-focusable relative" role="region" aria-label="People" tabIndex={0}>
          <table className="c-tb">
            <caption className="sr-only">People</caption>
            <thead>
              <tr>
                <th scope="col" style={{ width: "30%" }}>
                  Name
                </th>
                <th scope="col" style={{ width: "30%" }}>
                  Company
                </th>
                <th scope="col" style={{ width: "40%" }}>
                  Can we reach them
                </th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((p) => (
                /* The whole row opens the person; the company link stays on top of it. */
                <tr key={p.id} className="relative">
                  <th scope="row">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span aria-hidden data-round className="c-mk">
                        {p.name
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((w) => w[0]?.toUpperCase() ?? "")
                          .join("")}
                      </span>
                      <span className="min-w-0">
                        <Link href={`/${org}/contacts/${p.id}`} className="hl-focusable block truncate rounded-sm font-semibold after:absolute after:inset-0 after:content-['']">
                          {p.name}
                        </Link>
                        <span className="c-sm c-sec block">{[p.title, p.decisionMaker && !p.title && "Decision maker"].filter(Boolean).join("") || "Title unknown"}</span>
                      </span>
                    </span>
                  </th>
                  <td>
                    <Link href={`/${org}/companies/${p.companyId}`} className="hl-focusable relative z-(--hl-z-raised) rounded-sm hover:underline">
                      {p.companyName}
                    </Link>
                  </td>
                  <td>
                    <span className="c-st">
                      <i aria-hidden className={`c-dot ${EMAIL[p.email].dot}`} />
                      {EMAIL[p.email].label}
                      {p.hasLinkedIn && <span className="c-sec">and LinkedIn</span>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data.rows.length > 0 && (
        <p className="c-gf">
          Showing {data.rows.length}
          {data.capped && ", the first there is room for. Filter to narrow it"}.{" "}
          {duplicates > 0 && (
            <>
              {duplicates > PAIR_LIMIT ? `More than ${PAIR_LIMIT}` : duplicates} {duplicates === 1 ? "pair" : "pairs"} of contacts may be the same person.{" "}
              <Link href={`/${org}/contacts/duplicates`} className="hl-focusable rounded-sm font-semibold text-brand-text hover:underline">
                Review duplicates
              </Link>
            </>
          )}
        </p>
      )}
    </div>
  );
}

export const metadata = routeMetadata("contacts");
