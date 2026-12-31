"use client";

import { RecordPager } from "../../../../../lib/record-pager";

/** "‹ 3 of 12 ›" through the list this opportunity was opened from. */
export function OpportunityPager({ org, id }: { org: string; id: string }) {
  return (
    <RecordPager
      list="opportunities"
      id={id}
      label="Opportunities"
      hrefFor={(i) => `/${org}/opportunities/${i}`}
      /* The list beside it is the pager; the keys still work. */
      className="sr-only"
    />
  );
}
