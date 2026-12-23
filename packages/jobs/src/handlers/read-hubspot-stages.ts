/**
 * HubSpot stages, read back once a day (audit pass 24, CRM-104).
 *
 * A rep moves a deal in HubSpot, not in Huntloop. Before this, the stage was
 * read only when someone pressed "push" again, so a deal won or lost in
 * HubSpot never reached the opportunity. Now:
 *
 *   `schedule_crm_readback` (daily sweeper) — one `read_hubspot_stages` job
 *   per org with HubSpot connected.
 *
 *   `read_hubspot_stages` (per org) — for each opportunity pushed before,
 *   GETs its deal's stage and records it as the same evidence row a push
 *   writes. Reads only: nothing is written to HubSpot, and nothing to
 *   `opportunities.status` (see `sync-hubspot.ts` for why a CRM stage is
 *   recorded, not obeyed).
 *
 * Bounded at `MAX_DEALS_PER_RUN` per org, oldest-seen first, so a large
 * portal is read a slice a day rather than in one burst against HubSpot's
 * rate limit. No provider spend: a HubSpot private-app read is free.
 */
import { trySave } from "@huntloop/db/read";
import { CrmError, getDealStage, getHubId, getStageLabels } from "@huntloop/crm";
import { decryptSecret, rotateSecret } from "@huntloop/db";
import { enqueue } from "../queue.ts";
import { OrgScope } from "../scope.ts";
import type { JobContext, JobOutcome } from "../registry.ts";
import { recordDealStage } from "./sync-hubspot.ts";

export const MAX_DEALS_PER_RUN = 100;

export async function scheduleCrmReadback(ctx: JobContext): Promise<JobOutcome> {
  const db = OrgScope.global();
  const { data, error } = await db.from("hubspot_connections").select("org_id").eq("is_enabled", true).limit(1000);
  if (error) return { ok: false, error: `schedule_crm_readback: ${error.message}` };
  const day = ctx.now.toISOString().slice(0, 10);
  let enqueued = 0;
  for (const row of (data ?? []) as { org_id: string }[]) {
    const result = await enqueue({
      orgId: String(row.org_id),
      name: "read_hubspot_stages",
      payload: {},
      idempotencyKey: `hubspot-stages:${row.org_id}:${day}`,
    });
    if (result.created) enqueued++;
  }
  return { ok: true, result: { orgs: data?.length ?? 0, enqueued } };
}

export async function readHubspotStages(ctx: JobContext): Promise<JobOutcome> {
  const { scope } = ctx;
  const { data: connection, error: connErr } = await scope
    .select("hubspot_connections", "access_token, hub_id, is_enabled")
    .maybeSingle();
  if (connErr) return { ok: false, error: `read_hubspot_stages: ${connErr.message}` };
  const conn = connection as { access_token: string; hub_id: string | null; is_enabled: boolean } | null;
  if (!conn?.is_enabled) return { ok: true, result: { skipped: "no HubSpot connection for this org" } };

  let token: string;
  try {
    token = decryptSecret(String(conn.access_token));
    const rotated = rotateSecret(String(conn.access_token));
    if (rotated) await trySave(scope.update("hubspot_connections", { access_token: rotated }), "the HubSpot token under the new key");
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await trySave(scope.update("hubspot_connections", { last_sync_error: message.slice(0, 1000) }), "HubSpot’s error");
    return { ok: false, permanent: true, error: `read_hubspot_stages: ${message}` };
  }
  const hubId = conn.hub_id ?? (await getHubId(token));

  const { data: mapped, error: mapErr } = await scope
    .select("external_ids", "entity_id, provider_id")
    .eq("provider", "hubspot")
    .eq("entity_type", "opportunity")
    .order("last_seen_at", { ascending: true })
    .limit(MAX_DEALS_PER_RUN);
  if (mapErr) return { ok: false, error: `read_hubspot_stages: ${mapErr.message}` };
  const deals = (mapped ?? []) as { entity_id: string; provider_id: string }[];
  if (deals.length === 0) return { ok: true, result: { read: 0 } };

  /* Only opportunities still here: a deleted one keeps its mapping until
     retention removes it, and evidence on it would be read by nobody. */
  const { data: live, error: liveErr } = await scope
    .select("opportunities", "id")
    .in("id", deals.map((d) => d.entity_id))
    .is("deleted_at", null);
  if (liveErr) return { ok: false, error: `read_hubspot_stages: ${liveErr.message}` };
  const liveIds = new Set(((live ?? []) as { id: string }[]).map((o) => String(o.id)));

  const labels = await getStageLabels(token);
  let read = 0;
  let gone = 0;
  try {
    for (const deal of deals) {
      if (!liveIds.has(String(deal.entity_id))) continue;
      const stage = await getDealStage(token, String(deal.provider_id), labels);
      if (!stage) {
        /* Deleted in HubSpot. The next push notices and makes a new deal
           (CRM-003); a read-back has nothing to record. */
        gone++;
        continue;
      }
      await recordDealStage(scope, String(deal.entity_id), String(deal.provider_id), hubId, stage);
      read++;
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await trySave(scope.update("hubspot_connections", { last_sync_error: message.slice(0, 1000) }), "HubSpot’s error");
    if (e instanceof CrmError && !e.retryable) return { ok: false, permanent: true, error: `read_hubspot_stages: ${message}` };
    return { ok: false, error: `read_hubspot_stages: ${message}`, };
  }
  return { ok: true, result: { read, gone } };
}
