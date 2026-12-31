import Link from "next/link";
import { notFound } from "next/navigation";
import { Button, Card, CardBody, CardHeader, PageHeader } from "@huntloop/ui";
import { currentViewer } from "../../../../../lib/data/membership";
import { searchNetwork, type CompanyCard, type ProfessionalCard } from "../../../../../lib/data/consent";
import { routeMetadata } from "../../../../../lib/navigation/registry";

/**
 * Contacts → Find professionals (0105).
 *
 * Searches only the people and companies who turned on being found, with
 * only the fields they chose. A person's address is never listed here: a work
 * email is reached through Reveal on a person's page, which checks the same
 * live permission. Nothing a workspace imported appears, its own or anyone
 * else's.
 */
export default async function FindProfessionalsPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { org } = await params;
  const { q = "" } = await searchParams;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const query = q.trim().slice(0, 80);
  const result = await searchNetwork(query);
  const searched = query.length >= 2;

  return (
    <div className="hl-page max-w-[1120px] c-read">
      <PageHeader
        title="Find professionals"
        description="People and companies on Huntloop who chose to be found, showing only what they chose to show."
      />

      <div className="mt-section space-y-stack">
        {!result.available ? (
          <Card>
            <CardBody>
              <p className="text-ui text-fg-muted">Search switches on once the latest database update is applied.</p>
            </CardBody>
          </Card>
        ) : (
          <>
            <form role="search" action={`/${org}/contacts/network`} className="flex max-w-xl gap-2">
              <label htmlFor="network-q" className="sr-only">
                Name, job title or specialisation
              </label>
              <input
                id="network-q"
                name="q"
                type="search"
                defaultValue={query}
                minLength={2}
                maxLength={80}
                placeholder="Name, job title or specialisation"
                className="hl-focusable h-10 min-w-0 flex-1 rounded-md border border-line bg-field px-3 text-body text-fg placeholder:text-fg-muted hover:border-line-strong focus:bg-surface"
              />
              <Button type="submit" variant="primary" size="lg">
                Search
              </Button>
            </form>

            {result.error && (
              <p role="alert" className="text-ui text-danger">
                The search could not be finished. Try again.
              </p>
            )}

            {searched && !result.error && (
              <>
                <Card>
                  <CardHeader
                    title="People"
                    description={
                      result.people.length === 0
                        ? "Nobody who chose to be found matches that."
                        : `${result.people.length} ${result.people.length === 1 ? "match" : "matches"}${result.people.length === 25 ? ", the first 25" : ""}`
                    }
                  />
                  {result.people.length > 0 && (
                    <CardBody>
                      <ul className="space-y-4">
                        {result.people.map((p, i) => (
                          <PersonRow key={i} p={p} />
                        ))}
                      </ul>
                    </CardBody>
                  )}
                </Card>

                {result.companies.length > 0 && (
                  <Card>
                    <CardHeader title="Companies" description="Companies that chose to be listed." />
                    <CardBody>
                      <ul className="space-y-4">
                        {result.companies.map((c, i) => (
                          <CompanyRow key={i} c={c} />
                        ))}
                      </ul>
                    </CardBody>
                  </Card>
                )}
              </>
            )}

            <p className="max-w-prose text-caption leading-normal text-fg-muted">
              Want to be found yourself? Choose what to show in{" "}
              <Link href={`/${org}/settings/visibility`} className="hl-focusable rounded-sm underline underline-offset-2 hover:text-fg">
                Your data &amp; visibility
              </Link>
              .
            </p>
          </>
        )}
      </div>
    </div>
  );
}

const human = (s: string | null) => (s ? s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : null);

function PersonRow({ p }: { p: ProfessionalCard }) {
  const role = [p.jobTitle, p.company && `at ${p.company}`].filter(Boolean).join(" ");
  const facts = [human(p.department), human(p.seniority)].filter(Boolean).join(" · ");
  const offers = [
    p.workEmailAvailable && "Shares a confirmed work email on request",
    p.acceptsIntros && "Open to introductions",
  ].filter(Boolean) as string[];
  return (
    <li className="text-ui">
      <p className="font-medium text-fg">{p.name ?? "Name not shown"}</p>
      {role && (
        <p className="text-fg-secondary">
          {role}
          {p.company && p.companyVerified && <span className="text-caption text-fg-muted"> (confirmed by work email)</span>}
        </p>
      )}
      {facts && <p className="text-caption text-fg-muted">{facts}</p>}
      {p.specializations.length > 0 && <p className="text-caption text-fg-muted">{p.specializations.join(", ")}</p>}
      {offers.length > 0 && <p className="mt-0.5 text-caption text-brand-text">{offers.join(" · ")}</p>}
    </li>
  );
}

function CompanyRow({ c }: { c: CompanyCard }) {
  return (
    <li className="text-ui">
      <p className="font-medium text-fg">
        {c.name ?? "Name not shown"}
        {c.domainVerified && <span className="text-caption font-normal text-fg-muted"> · domain confirmed</span>}
      </p>
      {(c.website || c.industry) && <p className="text-fg-secondary">{[c.website, human(c.industry)].filter(Boolean).join(" · ")}</p>}
      {c.channels.length > 0 && <p className="text-caption text-fg-muted">{c.channels.map((ch) => ch.value).join(", ")}</p>}
    </li>
  );
}

export const metadata = routeMetadata("contacts.network");
