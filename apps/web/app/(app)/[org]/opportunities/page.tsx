import { Button, type Priority } from "@huntloop/ui";
import Link from "next/link";
import { headers } from "next/headers";
import { LIST_LIMIT, listOpportunities } from "../../../../lib/data/opportunities";
import { hasHubspot, listCampaignTargets } from "../../../../lib/data/outreach";
import { listSavedViews } from "../../../../lib/data/saved-views";
import { canWrite, currentViewer } from "../../../../lib/data/membership";
import { OpportunityTable } from "./OpportunityTable";
import { defaultListFilter } from "../../../../lib/data/opportunity-default";
import { listInOrder, parseFilter } from "../../../../lib/opportunities/list";
import { OpportunityRecord } from "./OpportunityRecord";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { clockFor } from "../../../../lib/data/source";

/**
 * Opportunities. The list is the layout's; this page is what sits beside it
 * before a row is chosen: the first one, so the page opens on the best
 * company to read, not on an empty half. A phone shows only the list, so the
 * record is not drawn for it. `?view=table` is the table instead.
 *
 * Server component, so the query stays off the client; the table itself is
 * interactive and lives in ./OpportunityTable. The demo-data banner is
 * rendered by the org layout.
 */

const PRIORITIES = ["hot", "warm", "watch", "ignore"] as const;

/**
 * `?priority=hot` seeds the filter.
 *
 * It exists because the Command Center's four priority cards had nowhere to
 * link: the filter was client state only, so any link to this page landed on
 * "All" regardless of which card was clicked. Rather than leave four cards
 * pointing at `href="#"` — the §7 failure the nav had — the filter became
 * addressable.
 *
 * Parsed here rather than with `useSearchParams` in the table so that no
 * Suspense boundary is needed and an unrecognised value cannot reach client
 * state. Anything not one of the four buckets is ignored, which is also what
 * makes this safe to accept from a URL: the parameter can only ever select
 * among values the component already renders.
 */
function parsePriority(raw: string | string[] | undefined): Priority | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return PRIORITIES.find((p) => p === value);
}

/**
 * `?company=Acme` seeds the search box.
 *
 * Capped at 160 characters — the same bound `name` carries in `validation.ts`
 * — because an unbounded query parameter rendered back into an input is a
 * cheap way to put a megabyte of someone else's text on the page.
 */
function parseCompany(raw: string | string[] | undefined): string | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value ? value.slice(0, 160) : undefined;
}

export default async function OpportunitiesPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ org }, query] = await Promise.all([params, searchParams]);
  if (query.view === "table") return <TablePage org={org} query={query} />;

  /* The browser says it is a phone; one that does not say gets the record, hidden by its width. */
  if ((await headers()).get("sec-ch-ua-mobile") === "?1") return null;
  const [{ data }, fallback] = await Promise.all([listOpportunities(org), defaultListFilter(org)]);
  const company = parseCompany(query.company) ?? "";
  const raw = Array.isArray(query.priority) ? query.priority[0] : query.priority;
  const first = listInOrder(data, parseFilter(raw) ?? (company ? "all" : fallback), company)[0];
  if (first) return <OpportunityRecord org={org} id={first.id} heading="h2" />;
  /* Nothing at all yet: say what fills this, rather than leave half the page blank. */
  if (data.length === 0) {
    return (
      <div className="mx-auto max-w-[420px] pt-28 text-center">
        <h2 className="c-t2">Let’s find your first companies.</h2>
        <p className="c-body c-sec mt-2">When a search or a scan turns up a company that fits, it appears here with the reason to write to it.</p>
        {canWrite(await currentViewer(org)) && (
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="primary" href={`/${org}/sources`} linkComponent={Link}>
              Add a source to watch
            </Button>
            <Button href={`/${org}/analyze`} linkComponent={Link}>
              Research a company
            </Button>
          </div>
        )}
      </div>
    );
  }
  return null;
}

async function TablePage({ org, query }: { org: string; query: Record<string, string | string[] | undefined> }) {
  const [{ data, source }, { data: campaigns }, savedViews, { data: crmConnected }] = await Promise.all([
    listOpportunities(org),
    /* Loaded here rather than in the table, because whether there is anything
       to add a selection to is a fact about the workspace and not a fact the
       browser should go and ask for after the button is pressed. */
    listCampaignTargets(org),
    listSavedViews(org, "opportunities"),
    /* Whether "Push to HubSpot" is offered on a selection at all. */
    hasHubspot(org),
  ]);

  const explicit = parsePriority(query.priority);

  return (
    <>
      {data.length >= LIST_LIMIT && (
        <p role="status" className="mt-section w-full mx-auto max-w-[1120px] px-9 text-ui text-fg-muted">
          Showing the {LIST_LIMIT} highest-priority opportunities. Search and filters look only within
          these; archive or close some to bring the next ones in.
        </p>
      )}
      <OpportunityTable
        org={org}
        rows={data}
        /* The server's clock, resolved once per request and passed down, so
           every relative age on the page is measured from the same instant.
           Reading `new Date()` inside the client component instead would make
           the ages drift against the data they describe. */
        now={clockFor(source).toISOString()}
        initialPriority={explicit}
        /* `?company=` seeds the search box, which already defaults to the
           company scope. Bounded and coerced to a single string here for the
           same reason `parsePriority` is strict: it arrives from a URL, and the
           only thing it may do downstream is filter rows already rendered. */
        initialQuery={parseCompany(query.company)}
        /* `?product=` only ever selects among products the rows carry; the
           table ignores an id it has no row for. */
        initialProduct={typeof query.product === "string" ? query.product.slice(0, 64) : undefined}
        // Resolved on the server and passed down, rather than read in the client
        // component: the role is not something the browser should be asked to
        // determine, even for a rendering decision. See lib/data/membership.ts.
        canWrite={canWrite(await currentViewer(org))}
        campaigns={campaigns}
        savedViews={savedViews}
        crmConnected={crmConnected}
      />
    </>
  );
}

export const metadata = routeMetadata("opportunities");
