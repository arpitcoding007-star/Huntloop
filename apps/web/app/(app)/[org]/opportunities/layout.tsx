import type { ReactNode } from "react";
import { canWrite, currentViewer } from "../../../../lib/data/membership";
import { LIST_LIMIT, listOpportunities } from "../../../../lib/data/opportunities";
import { defaultListFilter } from "../../../../lib/data/opportunity-default";
import { clockFor } from "../../../../lib/data/source";
import { OpportunitySplit } from "./OpportunityList";

/** The list, kept on screen by both addresses under it. */
export default async function OpportunitiesLayout({ children, params }: { children: ReactNode; params: Promise<{ org: string }> }) {
  const { org } = await params;
  const [{ data, source }, defaultFilter, viewer] = await Promise.all([listOpportunities(org), defaultListFilter(org), currentViewer(org)]);
  return (
    <OpportunitySplit
      org={org}
      /* Only what a row shows: five hundred full rows would be a megabyte of page. */
      rows={data.map(({ id, company, priority, score, trigger, triggerDate }) => ({ id, company, priority, score, trigger, triggerDate }))}
      now={clockFor(source).toISOString()}
      defaultFilter={defaultFilter}
      limited={data.length >= LIST_LIMIT}
      canWrite={canWrite(viewer)}
    >
      {children}
    </OpportunitySplit>
  );
}
