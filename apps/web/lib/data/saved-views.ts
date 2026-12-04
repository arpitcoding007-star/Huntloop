import { requireOrgId } from "./org";
import { load } from "./source";
import { projectMatchFor } from "./projects";

/**
 * ML-25 — saved views (`saved_views`, 0075). A person's own named filters on
 * the Opportunities and Companies screens.
 *
 * Read failures return no views rather than breaking the screen: a view is a
 * convenience, and the table it lives in may lag a deploy by a minute.
 */
export type SavedViewPage = "opportunities" | "companies";

export interface SavedView {
  id: string;
  name: string;
  state: Record<string, unknown>;
}

export async function listSavedViews(orgSlug: string, page: SavedViewPage): Promise<SavedView[]> {
  try {
    const { data } = await load(
      async (db) => {
        const orgId = await requireOrgId(orgSlug, "listSavedViews");
        const { data: rows, error } = await db
          .from("saved_views")
          .select("id, name, state")
          .eq("org_id", orgId)
          .match(await projectMatchFor(db, orgId))
          .eq("page", page)
          .order("name", { ascending: true })
          .limit(20);
        if (error) throw new Error(error.message);
        return ((rows ?? []) as { id: string; name: string; state: unknown }[]).map((r) => ({
          id: String(r.id),
          name: String(r.name),
          state: r.state && typeof r.state === "object" ? (r.state as Record<string, unknown>) : {},
        }));
      },
      () => [] as SavedView[],
    );
    return data;
  } catch {
    return [];
  }
}
