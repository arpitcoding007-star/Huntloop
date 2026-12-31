import { routeMetadata } from "../../../../../lib/navigation/registry";
import { OpportunityRecord } from "../OpportunityRecord";
import { BackToList } from "./BackToList";
import { OpportunityPager } from "./OpportunityPager";

/** One opportunity, beside its list (the layout's). */
export default async function OpportunityPage({ params, searchParams }: { params: Promise<{ org: string; id: string }>; searchParams: Promise<{ ask?: string | string[] }> }) {
  const [{ org, id }, query] = await Promise.all([params, searchParams]);
  return (
    <>
      <BackToList org={org} />
      <OpportunityPager org={org} id={id} />
      <OpportunityRecord org={org} id={id} heading="h1" ask={typeof query.ask === "string" ? query.ask : undefined} />
    </>
  );
}

export const metadata = routeMetadata("opportunities.detail");
