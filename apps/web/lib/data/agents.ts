import "server-only";
import { listMemberships } from "./destination";
import { isMissingTable } from "./memory-settings";
import { requestUserId, requireOrgId, resolveDataSource } from "./org";
import { loadProfiles } from "./team";

/**
 * Connected assistants: what the settings page and the consent page read
 * (migration 0106). Row-level security decides who sees what: everybody the
 * switch, a person their own connections and calls, an admin the workspace's.
 */

export interface ConnectedAssistant {
  id: string;
  name: string;
  /** Where its sign-in went: the part of its identity that is checked. */
  returnsTo: string;
  person: string;
  mine: boolean;
  canWrite: boolean;
  connectedAt: string;
  lastUsedAt: string | null;
}

export interface AssistantCall {
  id: string;
  assistant: string;
  person: string;
  tool: string;
  outcome: string;
  at: string;
}

export interface AssistantAccess {
  available: boolean;
  enabled: boolean;
  allowWrites: boolean;
  connected: ConnectedAssistant[];
  calls: AssistantCall[];
}

const CALLS_SHOWN = 30;
const NONE: AssistantAccess = { available: false, enabled: false, allowWrites: true, connected: [], calls: [] };

export async function getAssistantAccess(orgSlug: string): Promise<AssistantAccess> {
  const { db } = await resolveDataSource();
  if (!db) return NONE;
  const orgId = await requireOrgId(orgSlug, "getAssistantAccess");
  const me = await requestUserId();
  const [settings, grants, requests] = await Promise.all([
    db.from("agent_settings").select("enabled, allow_writes").eq("org_id", orgId).maybeSingle(),
    db
      .from("agent_grants")
      .select("id, user_id, client_name, redirect_host, scopes, created_at, last_used_at")
      .eq("org_id", orgId)
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(200),
    db
      .from("agent_requests")
      .select("id, user_id, tool, outcome, created_at, agent_grants(client_name)")
      .eq("org_id", orgId)
      .order("created_at", { ascending: false })
      .limit(CALLS_SHOWN),
  ]);
  if (isMissingTable(settings.error)) return NONE;
  const failed = settings.error ?? grants.error ?? requests.error;
  if (failed) throw new Error(`getAssistantAccess: ${failed.message}`);

  const grantRows = (grants.data ?? []) as Record<string, unknown>[];
  const callRows = (requests.data ?? []) as Record<string, unknown>[];
  const people = await loadProfiles(db, [...grantRows, ...callRows].map((r) => String(r.user_id)));
  const nameOf = (id: string) => (id === me ? "You" : (people.get(id)?.name ?? people.get(id)?.email ?? "A teammate"));

  return {
    available: true,
    enabled: Boolean(settings.data?.enabled),
    allowWrites: settings.data ? Boolean(settings.data.allow_writes) : true,
    connected: grantRows.map((g) => ({
      id: String(g.id),
      name: String(g.client_name),
      returnsTo: String(g.redirect_host),
      person: nameOf(String(g.user_id)),
      mine: String(g.user_id) === me,
      canWrite: Array.isArray(g.scopes) && g.scopes.includes("write"),
      connectedAt: String(g.created_at),
      lastUsedAt: g.last_used_at ? String(g.last_used_at) : null,
    })),
    calls: callRows.map((r) => {
      const grant = (Array.isArray(r.agent_grants) ? r.agent_grants[0] : r.agent_grants) as { client_name?: string } | null;
      return {
        id: String(r.id),
        assistant: String(grant?.client_name ?? "An assistant"),
        person: nameOf(String(r.user_id)),
        tool: String(r.tool),
        outcome: String(r.outcome),
        at: String(r.created_at),
      };
    }),
  };
}

export interface ConnectableWorkspace {
  slug: string;
  name: string;
  enabled: boolean;
  /** The person's role and the workspace's setting both allow drafts and notes. */
  canWrite: boolean;
  isAdmin: boolean;
}

/** The workspaces a person could connect an assistant to, the ones that allow it first. */
export async function listConnectableWorkspaces(): Promise<ConnectableWorkspace[]> {
  const memberships = await listMemberships();
  const { db } = await resolveDataSource();
  if (!db || !memberships?.length) return [];
  const { data, error } = await db
    .from("agent_settings")
    .select("org_id, enabled, allow_writes")
    .in("org_id", memberships.map((m) => m.orgId));
  if (error && !isMissingTable(error)) throw new Error(`listConnectableWorkspaces: ${error.message}`);
  const byOrg = new Map((data ?? []).map((r) => [String(r.org_id), r]));
  return memberships
    .map((m) => {
      const s = byOrg.get(m.orgId);
      return {
        slug: m.slug,
        name: m.name,
        enabled: Boolean(s?.enabled),
        canWrite: Boolean(s?.allow_writes) && m.role !== "viewer",
        isAdmin: m.role === "owner" || m.role === "admin",
      };
    })
    .sort((a, b) => Number(b.enabled) - Number(a.enabled) || a.name.localeCompare(b.name));
}
