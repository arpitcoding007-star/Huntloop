import type { Priority } from "@huntloop/ui";
import type { OpportunityRow } from "../data/opportunity-map";

/**
 * What the Opportunities list shows and in what order. Pure, and shared: the
 * list beside a record (in the browser) and the page that opens on the first
 * one (on the server) must agree on which one is first.
 */
export const LIST_FILTERS = ["all", "hot", "warm", "watch"] as const;
export type ListFilter = (typeof LIST_FILTERS)[number] | "ignore";

const RANK: Record<Priority, number> = { hot: 3, warm: 2, watch: 1, ignore: 0 };

/** Anything that is not one of the bands is "all": the value comes from a URL. */
export function parseFilter(raw: string | null | undefined): ListFilter | undefined {
  return raw === "all" || raw === "hot" || raw === "warm" || raw === "watch" || raw === "ignore" ? raw : undefined;
}

/** Best first: the verdict, then the score, an unscored one last in its band. */
export function listInOrder<T extends Pick<OpportunityRow, "priority" | "score" | "company">>(rows: readonly T[], filter: ListFilter, company = ""): T[] {
  const q = company.trim().toLowerCase();
  return rows
    .filter((o) => (filter === "all" || o.priority === filter) && (!q || o.company.toLowerCase().includes(q)))
    .sort((a, b) => RANK[b.priority] - RANK[a.priority] || (b.score ?? -1) - (a.score ?? -1));
}
