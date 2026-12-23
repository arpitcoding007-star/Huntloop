import { must } from "@huntloop/db";
import { recordAudit } from "../../../../../../../lib/data/audit";
import { canAdmin, currentViewer } from "../../../../../../../lib/data/membership";
import { resolveDataSource } from "../../../../../../../lib/data/source";

/**
 * One project's work as JSON (0090): GET `/{org}/settings/projects/{id}/export`.
 *
 * Its products, ICPs, sources and searches, opportunities (with the company
 * named), campaigns and their sequences, competitors, lists, assistant
 * conversations (titles only) and its memory notes. Everything is read as
 * the caller through RLS, so a project they cannot see exports as a 404 and
 * a personal note of someone else's never appears. Shared records the
 * project only points at (companies, people, mailboxes) are named, not
 * copied: they belong to the workspace. The download is recorded.
 */

const LIMIT = 5000;

export async function GET(_request: Request, { params }: { params: Promise<{ org: string; id: string }> }) {
  const { org, id } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) return new Response("Not found", { status: 404 });
  if (viewer.kind !== "member") return new Response("The demo workspace has no project data to export.", { status: 409 });
  /* SEC-003: the same role workspace export needs (export_organization is admin-only). */
  if (!canAdmin(viewer)) return new Response("Only an admin can export a project.", { status: 403 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });

  const { db } = await resolveDataSource();
  if (!db) return new Response("This deployment has no database connected.", { status: 409 });
  const orgId = viewer.orgId;

  const { data: project } = await must(
    db
      .from("projects")
      .select("id, name, description, color, is_default, visibility, created_at, archived_at")
      .eq("org_id", orgId)
      .eq("id", id)
      .maybeSingle(),
    "your projects",
  );
  if (!project) return new Response("Not found", { status: 404 });

  const table = (name: string, columns: string) =>
    must(db.from(name).select(columns).eq("org_id", orgId).eq("project_id", id).limit(LIMIT), "this project");

  const [products, icps, sources, queries, opportunities, campaigns, sequences, competitors, lists, conversations, memories] =
    await Promise.all([
      table("products", "id, name, website, description, value_props, proof_points, audience, positioning, ai_notes, created_at, deleted_at"),
      table("icps", "id, product_id, name, criteria, negative_criteria, is_active, version, created_at, deleted_at"),
      table("sources", "id, icp_id, kind, name, url, is_enabled, status, created_at, deleted_at"),
      table("discovery_queries", "id, icp_id, name, filters, is_saved, is_enabled, created_at, deleted_at"),
      table(
        "opportunities",
        "id, icp_id, status, priority, priority_reason, why_this_company, why_now, outreach_angle, next_step, next_step_due_at, estimated_value_cents, estimated_value_currency, created_at, deleted_at, companies(name, canonical_domain)",
      ),
      table("campaigns", "id, name, icp_id, product_id, status, autonomy_level, started_at, created_at, deleted_at"),
      table("sequences", "id, campaign_id, name, version, created_at, deleted_at"),
      table("competitors", "id, name, domain, status, tier, our_advantage, their_advantage, created_at, deleted_at"),
      table("lists", "id, name, entity, kind, filter, created_at, deleted_at"),
      table("conversations", "id, title, scope, product_id, opportunity_id, last_message_at, created_at, deleted_at"),
      must(
        db
          .from("memories")
          .select("id, key, content, kind, source, created_at, deleted_at")
          .eq("org_id", orgId)
          .eq("scope", "project")
          .eq("scope_id", id)
          .limit(LIMIT),
        "this project",
      ),
    ]);

  const rows = (r: { data: unknown; error: unknown }) => (r.error ? [] : ((r.data ?? []) as Record<string, unknown>[]));
  const body = {
    exportedAt: new Date().toISOString(),
    workspace: org,
    project,
    products: rows(products),
    icps: rows(icps),
    sources: rows(sources),
    discoveryQueries: rows(queries),
    opportunities: rows(opportunities).map(({ companies, ...o }) => ({
      ...o,
      company: Array.isArray(companies) ? companies[0] ?? null : companies ?? null,
    })),
    campaigns: rows(campaigns),
    sequences: rows(sequences),
    competitors: rows(competitors),
    lists: rows(lists),
    conversations: rows(conversations),
    memories: rows(memories),
  };
  const counts = Object.fromEntries(
    Object.entries(body)
      .filter(([, v]) => Array.isArray(v))
      .map(([k, v]) => [k, (v as unknown[]).length]),
  );
  await recordAudit(db, orgId, { action: "data.exported", targetType: "project", targetId: id, meta: counts });

  const day = new Date().toISOString().slice(0, 10);
  const slug = String((project as { name: unknown }).name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";
  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="huntloop-${org}-${slug}-${day}.json"`,
      "cache-control": "no-store",
    },
  });
}
