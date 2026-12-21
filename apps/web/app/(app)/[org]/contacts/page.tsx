import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { notFound } from "next/navigation";
import { Badge, Button, CompanyMark, EmptyState, Note, PageHeader } from "@huntloop/ui";
import { currentViewer } from "../../../../lib/data/membership";
import { countDuplicatePeople, PAIR_LIMIT } from "../../../../lib/data/duplicate-people";
import { listPeople } from "../../../../lib/data/people";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { DemoFigures } from "../DemoFigures";

/**
 * Contacts → People (redesign, SPEC §5, screen 58): everyone Huntloop has
 * found or you have added, across every company. Search and the
 * decision-maker filter are a plain GET form, so a filtered list is a link
 * you can share. A name opens the person's own page (UX-102); the company
 * opens the company.
 */
const EMAIL = {
  verified: { label: "Verified email", variant: "success" },
  unverified: { label: "Unverified email", variant: "warning" },
  none: { label: "No email yet", variant: "neutral" },
} as const;

export default async function PeoplePage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: Promise<{ q?: string; dm?: string }>;
}) {
  const { org } = await params;
  const { q = "", dm } = await searchParams;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const decisionMakers = dm === "1";
  const filtered = Boolean(q.trim()) || decisionMakers;
  const [{ data, source }, duplicates] = await Promise.all([
    listPeople(org, { q, decisionMakers }),
    filtered ? 0 : countDuplicatePeople(org),
  ]);

  return (
    <div className="hl-page max-w-[1200px]">
      <PageHeader
        title="People"
        description="Everyone found at the companies you're working, with whether Huntloop can reach them."
      />

      <div className="mt-section space-y-stack">
        {source !== "live" && (
          <DemoFigures what="People are read from a connected workspace; this deployment has none, so the list is empty." />
        )}

        {duplicates > 0 && (
          <Note>
            {duplicates > PAIR_LIMIT ? `More than ${PAIR_LIMIT}` : duplicates} {duplicates === 1 ? "pair" : "pairs"} of contacts may be
            the same person.{" "}
            <Link href={`/${org}/contacts/duplicates`} className="hl-focusable rounded-sm text-brand-text hover:underline">
              Review duplicates
            </Link>
          </Note>
        )}

        <form method="get" className="flex flex-wrap items-center gap-3" role="search">
          <label className="block w-full max-w-sm">
            <span className="sr-only">Search people</span>
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Name or title"
              className="hl-focusable h-9 w-full rounded-md border border-line bg-field px-3 text-ui text-fg placeholder:text-fg-muted"
            />
          </label>
          <label className="flex items-center gap-2 text-ui text-fg-secondary">
            <input type="checkbox" name="dm" value="1" defaultChecked={decisionMakers}  />
            Decision makers only
          </label>
          <button type="submit" className="hl-focusable h-9 rounded-control border border-line px-3 text-ui text-fg hover:bg-hover">
            Apply
          </button>
          {filtered && (
            <Link href={`/${org}/contacts`} className="hl-focusable rounded-sm text-ui text-brand-text hover:underline">
              Clear
            </Link>
          )}
        </form>

        {source === "live" && filtered && data.rows.length === 0 && (
          <Note>Nobody matches. Try a shorter search, or clear the filter.</Note>
        )}
        {!filtered && data.rows.length === 0 && (
          <EmptyState
            preview="list"
            title="No people yet"
            description="They are found when you research a company or import a list."
            action={
              <Button variant="secondary" href={`/${org}/analyze`} linkComponent={Link}>
                Research a company
              </Button>
            }
          />
        )}

        {data.rows.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-line-subtle bg-surface">
            <table className="w-full text-left text-ui">
              <caption className="sr-only">People</caption>
              <thead className="border-b border-line-subtle text-micro font-semibold tracking-label text-fg-muted uppercase">
                <tr>
                  <th scope="col" className="px-4 py-2.5">Name</th>
                  <th scope="col" className="px-4 py-2.5">Company</th>
                  <th scope="col" className="px-4 py-2.5">Reach</th>
                  <th aria-hidden className="w-10" />
                </tr>
              </thead>
              <tbody>
                {data.rows.map((p) => (
                  /* The whole row opens the person; the company link stays on
                     top of that cover (design/interaction-and-depth/SPEC.md §2). */
                  <tr key={p.id} className="group/row relative cursor-pointer hover:bg-hover">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                      <CompanyMark name={p.name} />
                      <div>
                      <span className="flex items-center gap-2 font-medium text-fg">
                        <Link href={`/${org}/contacts/${p.id}`} className="hl-focusable rounded-sm after:absolute after:inset-0 after:content-['']">
                          {p.name}
                        </Link>
                        {p.decisionMaker && <Badge variant="brand" size="sm">Decision maker</Badge>}
                      </span>
                      {p.title && <span className="block text-caption text-fg-muted">{p.title}</span>}
                      </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <Link href={`/${org}/companies/${p.companyId}`} className="hl-focusable relative z-(--hl-z-raised) rounded-sm text-fg underline decoration-fg-faint underline-offset-[3px] hover:decoration-current">
                        {p.companyName}
                      </Link>
                      {p.companyDomain && <span className="block text-caption text-fg-muted">{p.companyDomain}</span>}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge variant={EMAIL[p.email].variant} size="sm">{EMAIL[p.email].label}</Badge>
                      {p.hasLinkedIn && <span className="ml-2 text-caption text-fg-muted">LinkedIn</span>}
                    </td>
                    <td aria-hidden className="w-10 pr-4 text-fg-muted">
                      <ChevronRight className="ml-auto size-4 transition-transform group-hover/row:translate-x-0.5 group-hover/row:text-fg motion-reduce:transition-none" strokeWidth={1.75} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data.capped && (
          <p role="status" className="text-caption text-fg-muted">
            Showing the first 200. Search to narrow the list.
          </p>
        )}
      </div>
    </div>
  );
}

export const metadata = routeMetadata("contacts");
