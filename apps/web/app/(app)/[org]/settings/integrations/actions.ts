"use server";

import { revalidatePath } from "next/cache";
import { recordAudit } from "../../../../../lib/data/audit";
import { getHubId, verifyHubspotToken } from "@huntloop/crm";
import { EncryptionUnavailable, encryptSecret } from "@huntloop/db";
import { fail, mutate, ok, type ActionResult } from "../../../../../lib/data/org";
import { currentUserId } from "../../../../../lib/data/org";
import { hubspotTokenSchema, parseForm } from "../../../../../lib/validation";

/**
 * HubSpot connect/disconnect.
 *
 * `minRole: "admin"` is not decorative — `0028`'s RLS policy on
 * `hubspot_connections` is admin-only in both directions, so a member-role
 * caller would fail at the database with a policy violation. Asking here
 * first turns that into the sentence `mutate` already writes for exactly
 * this case, rather than a raw Postgres error reaching the form.
 *
 * ── Why the token is verified before it is stored ─────────────────────────
 *
 * The same argument `PRV-01` makes for Apollo: a stored, unverified token
 * that turns out to be wrong fails silently on the first real sync, days
 * later, as "HubSpot returned 401" on a background job nobody is watching.
 * Verifying here, synchronously, in front of the person who just pasted it,
 * is the cheap moment to catch it.
 */

export async function connectHubspotAction(org: string, token: string): Promise<ActionResult<undefined>> {
  const parsed = parseForm(hubspotTokenSchema, { token });
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  const trimmed = parsed.value.token;

  return mutate(
    org,
    "connectHubspot",
    async ({ db, orgId }) => {
      /* CRM-006: the admin check in mutate() runs before the token is sent
         anywhere or encrypted, not after. */
      const check = await verifyHubspotToken(trimmed);
      if (!check.ok) {
        return fail(
          `HubSpot rejected that token: ${check.detail}. Check it was copied in full and that the private app has CRM read/write scopes.`,
          { token: "Rejected by HubSpot." },
        );
      }

      /* Encrypted before it reaches the database, and before `mutate` opens a
         write — a deployment with no encryption key must fail here with a
         sentence naming the variable, not store a bare token and look like it
         worked. Same module, same key and the same reasoning as the mailbox
         tokens in `0004`: these are the customer's credentials, not ours. */
      let sealed: string;
      try {
        sealed = encryptSecret(trimmed);
      } catch (e) {
        if (e instanceof EncryptionUnavailable) {
          return fail(`HubSpot cannot be connected on this deployment yet: ${e.message}`);
        }
        throw e;
      }

      const hubId = await getHubId(trimmed);
      const userId = await currentUserId(db);

      /* CRM-003: a different portal than before means every saved HubSpot id
         points into the old portal. Forget them, or the next sync PATCHes
         ids this portal has never seen. */
      const { data: previous } = await db
        .from("hubspot_connections")
        .select("hub_id")
        .eq("org_id", orgId)
        .maybeSingle();
      /* ML-60: disconnecting deletes the connection row, and its portal with
         it, so after a disconnect the only record of which portal the saved
         ids point into is the disconnection in the activity log. */
      const previousHub =
        (previous as { hub_id: string | number | null } | null)?.hub_id ?? (previous ? null : await lastDisconnectedHub(db, orgId));
      if (previousHub !== null && hubId !== null && String(previousHub) !== String(hubId)) {
        const { error: unmapError } = await db
          .from("external_ids")
          .delete()
          .eq("org_id", orgId)
          .eq("provider", "hubspot");
        if (unmapError) return fail(`The old HubSpot links could not be cleared: ${unmapError.message}`);
      }

      const { error } = await db.from("hubspot_connections").upsert(
        {
          org_id: orgId,
          access_token: sealed,
          hub_id: hubId,
          connected_by: userId,
          connected_at: new Date().toISOString(),
          is_enabled: true,
          last_sync_error: null,
        },
        { onConflict: "org_id" },
      );
      if (error) return fail(`The connection could not be saved: ${error.message}`);
      await recordAudit(db, orgId, { action: "integration.connected", targetType: "integration", meta: { provider: "hubspot" } });

      revalidatePath(`/${org}/settings/integrations`);
      return ok(undefined, "HubSpot connected.");
    },
    { minRole: "admin" },
  );
}

export async function disconnectHubspotAction(org: string): Promise<ActionResult<undefined>> {
  return mutate(
    org,
    "disconnectHubspot",
    async ({ db, orgId }) => {
      /* A real delete, not `is_enabled = false`. The row holds a live
         credential; "disconnect" should mean the token leaves this database,
         not that it stays and is merely ignored. */
      const { data: gone, error } = await db.from("hubspot_connections").delete().eq("org_id", orgId).select("hub_id");
      if (error) return fail(`HubSpot could not be disconnected: ${error.message}`);
      /* ML-60: which portal the saved HubSpot ids belong to, kept past the row. */
      const hubId = ((gone ?? []) as Array<{ hub_id: unknown }>)[0]?.hub_id;
      await recordAudit(db, orgId, {
        action: "integration.disconnected",
        targetType: "integration",
        meta: { provider: "hubspot", ...(hubId === null || hubId === undefined ? {} : { hub_id: String(hubId) }) },
      });

      revalidatePath(`/${org}/settings/integrations`);
      return ok(undefined, "HubSpot disconnected.");
    },
    { minRole: "admin" },
  );
}

/** The portal of the last HubSpot disconnection, from the activity log; null when none was recorded. */
async function lastDisconnectedHub(db: import("@huntloop/db").TenantClient, orgId: string): Promise<string | null> {
  const { data } = await db
    .from("audit_logs")
    .select("meta")
    .eq("org_id", orgId)
    .eq("action", "integration.disconnected")
    .eq("meta->>provider", "hubspot")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const hub = (data as { meta?: { hub_id?: unknown } } | null)?.meta?.hub_id;
  return hub === null || hub === undefined ? null : String(hub);
}
