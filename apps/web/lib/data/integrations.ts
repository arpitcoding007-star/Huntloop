import "server-only";
import { requireOrgId } from "./org";
import { load, type Loaded } from "./source";

/**
 * HubSpot connection status — never the token itself.
 *
 * `access_token` is not in the select list below, on purpose, and not merely
 * as a habit: this is a Server Component read that ends up serialized into
 * the page a browser receives. Leaving the column out of the query is a
 * stronger guarantee than trusting every caller to remember not to render
 * it — the same reasoning `packages/db/migrations/0028` gives for making the
 * row admin-only at the RLS layer in the first place.
 */
export interface HubspotConnection {
  connected: boolean;
  hubId: string | null;
  connectedAt: string | null;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  isEnabled: boolean;
}

const NOT_CONNECTED: HubspotConnection = {
  connected: false,
  hubId: null,
  connectedAt: null,
  lastSyncedAt: null,
  lastSyncError: null,
  isEnabled: false,
};

export async function getHubspotConnection(orgSlug: string): Promise<Loaded<HubspotConnection>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "getHubspotConnection");

      /* PANEL-407: the table is admin-only because it holds the token, so a
         member read "not connected" about a connection that exists.
         `hubspot_status` (0067) answers any member, without the token. */
      const { data: rows, error } = await db.rpc("hubspot_status", { p_org: orgId });
      if (error) throw new Error(`getHubspotConnection: ${error.message}`);
      const data = Array.isArray(rows) ? rows[0] : rows;
      if (!data) return NOT_CONNECTED;

      return {
        connected: true,
        hubId: data.hub_id ?? null,
        connectedAt: data.connected_at ?? null,
        lastSyncedAt: data.last_synced_at ?? null,
        lastSyncError: data.last_sync_error ?? null,
        isEnabled: Boolean(data.is_enabled),
      };
    },
    () => NOT_CONNECTED,
  );
}

/**
 * The webhook and the Slack channel (0108), never their addresses: the host
 * stands in for the address, which is sealed and, for Slack, a password in
 * itself. Admin-only at the database, so anyone else reads an empty list.
 */
export interface AlertTarget {
  kind: "webhook" | "slack";
  host: string;
  events: string[];
  isEnabled: boolean;
  lastDeliveredAt: string | null;
  lastError: string | null;
  disabledReason: string | null;
}

export async function getAlertTargets(orgSlug: string): Promise<Loaded<AlertTarget[]>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "getAlertTargets");
      const { data, error } = await db
        .from("outbound_endpoints")
        .select("kind, target_host, events, is_enabled, last_delivered_at, last_error, disabled_reason")
        .eq("org_id", orgId)
        .limit(2);
      if (error) throw new Error(`getAlertTargets: ${error.message}`);
      return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
        kind: r.kind === "slack" ? "slack" : "webhook",
        host: String(r.target_host),
        events: Array.isArray(r.events) ? r.events.map(String) : [],
        isEnabled: Boolean(r.is_enabled),
        lastDeliveredAt: (r.last_delivered_at as string | null) ?? null,
        lastError: (r.last_error as string | null) ?? null,
        disabledReason: (r.disabled_reason as string | null) ?? null,
      }));
    },
    () => [],
  );
}
