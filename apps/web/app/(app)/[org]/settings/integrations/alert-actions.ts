"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { assertFetchable, checkOutboundTarget, FetchRefused, OUTBOUND_EVENTS, sendOutboundTest, type OutboundEvent } from "@huntloop/jobs";
import { EncryptionUnavailable, encryptSecret, optional } from "@huntloop/db";
import { recordAudit } from "../../../../../lib/data/audit";
import { currentUserId, fail, mutate, ok, type ActionResult } from "../../../../../lib/data/org";
import { limitRefusal } from "../../../../../lib/rate-limit";
import { siteUrl } from "../../../../../lib/site-url";
import { parseInput } from "../../../../../lib/validation";
import { z } from "zod";

/**
 * A signed webhook and a Slack channel (0108): saved, switched on and off,
 * removed. The engine's `send_outbound` posts to them.
 *
 * Admin-only, as 0108's policies are: the address reaches outside the
 * workspace and, for Slack, is a password in itself.
 *
 * ── Why the address is checked here and again when sending ───────────────
 *
 * Here, so the person who pasted a private-network address is told now.
 * Again in the engine, because a name can resolve somewhere else tomorrow.
 */

type Kind = "webhook" | "slack";
const NAMES: Record<Kind, string> = { webhook: "Webhook", slack: "Slack" };

const kindSchema = z.enum(["webhook", "slack"]);
const eventsSchema = z.array(z.string().max(40)).max(10);
const saveSchema = z.object({ kind: kindSchema, address: z.string().max(2000), events: eventsSchema });
const updateSchema = z.object({ kind: kindSchema, events: eventsSchema.optional(), enabled: z.boolean().optional() });

function cleanEvents(events: string[]): OutboundEvent[] {
  return OUTBOUND_EVENTS.filter((e) => events.includes(e));
}

export async function saveAlertTargetAction(
  org: string,
  kind: Kind,
  address: string,
  events: string[],
): Promise<ActionResult<{ secret: string | null }>> {
  const input = parseInput(saveSchema, { kind, address, events }, "alert");
  if (!input.ok) return fail(input.error);
  const chosen = cleanEvents(input.value.events);
  if (chosen.length === 0) return fail("Choose at least one thing to be told about.", { events: "Choose one." });
  const checked = checkOutboundTarget(input.value.kind, input.value.address);
  if (!checked.ok) return fail(checked.error, { address: checked.error });

  return mutate(
    org,
    "saveAlertTarget",
    async ({ db, orgId }) => {
      try {
        await assertFetchable(checked.url.toString());
      } catch (e) {
        if (e instanceof FetchRefused) {
          const msg = e.message.includes("private network")
            ? "That address points inside a private network, which Huntloop does not post to."
            : "That address does not resolve. Check it was copied in full.";
          return fail(msg, { address: msg });
        }
        throw e;
      }

      /* A new signing secret with every saved webhook address, shown once. */
      const secret = kind === "webhook" ? `whsec_${randomBytes(32).toString("base64url")}` : null;
      let targetEnc: string;
      let secretEnc: string | null;
      try {
        targetEnc = encryptSecret(checked.url.toString());
        secretEnc = secret ? encryptSecret(secret) : null;
      } catch (e) {
        if (e instanceof EncryptionUnavailable) return fail("Alerts can't be saved yet: Huntloop has nowhere encrypted to keep the address, and won't keep it unencrypted.");
        throw e;
      }

      const { error } = await db.from("outbound_endpoints").upsert(
        {
          org_id: orgId,
          kind,
          target_enc: targetEnc,
          target_host: checked.url.hostname,
          secret_enc: secretEnc,
          events: chosen,
          is_enabled: true,
          consecutive_failures: 0,
          last_error: null,
          disabled_reason: null,
          created_by: await currentUserId(db),
        },
        { onConflict: "org_id,kind" },
      );
      if (error) return fail(`${NAMES[kind]} could not be saved: ${error.message}`);
      await recordAudit(db, orgId, { action: "integration.connected", targetType: "integration", meta: { provider: kind, host: checked.url.hostname } });

      revalidatePath(`/${org}/settings/integrations`);
      return ok(
        { secret },
        kind === "webhook" ? "Webhook saved. Copy the signing secret now: it is not shown again." : "Slack saved.",
      );
    },
    { minRole: "admin" },
  );
}

export async function updateAlertTargetAction(
  org: string,
  kind: Kind,
  change: { events?: string[]; enabled?: boolean },
): Promise<ActionResult<undefined>> {
  const input = parseInput(updateSchema, { kind, ...change }, "alert");
  if (!input.ok) return fail(input.error);
  change = input.value;
  const patch: Record<string, unknown> = {};
  if (change.events) {
    const chosen = cleanEvents(change.events);
    if (chosen.length === 0) return fail("Choose at least one thing to be told about.");
    patch.events = chosen;
  }
  if (typeof change.enabled === "boolean") {
    patch.is_enabled = change.enabled;
    /* Switched back on: the reason it was switched off no longer stands. */
    if (change.enabled) Object.assign(patch, { disabled_reason: null, consecutive_failures: 0 });
  }
  if (Object.keys(patch).length === 0) return fail("Nothing to change.");

  return mutate(
    org,
    "updateAlertTarget",
    async ({ db, orgId }) => {
      const { data, error } = await db.from("outbound_endpoints").update(patch).eq("org_id", orgId).eq("kind", kind).select("id");
      if (error) return fail(`${NAMES[kind]} could not be changed: ${error.message}`);
      if (!data || data.length === 0) return fail(`${NAMES[kind]} is not set up.`);
      await recordAudit(db, orgId, {
        /* 0101 fixes the names: on and off read as connected and disconnected. */
        action: typeof change.enabled === "boolean" ? (change.enabled ? "integration.connected" : "integration.disconnected") : "organization.updated",
        targetType: "integration",
        meta: { provider: kind, ...(patch.events ? { events: patch.events } : {}), ...(typeof change.enabled === "boolean" ? { enabled: change.enabled } : {}) },
      });
      revalidatePath(`/${org}/settings/integrations`);
      return ok(
        undefined,
        typeof change.enabled === "boolean" ? `${NAMES[kind]} is ${change.enabled ? "on" : "off"}.` : "Saved.",
      );
    },
    { minRole: "admin" },
  );
}

/**
 * Posts one test message now. Works before the engine has ever run, so an
 * admin learns today whether the channel they pasted is the right one.
 */
export async function testAlertTargetAction(org: string, kind: Kind): Promise<ActionResult<undefined>> {
  const input = parseInput(kindSchema, kind, "alert");
  if (!input.ok) return fail(input.error);
  return mutate(
    org,
    "testAlertTarget",
    async ({ db, orgId }) => {
      const [{ data: target, error }, { data: workspace }] = await Promise.all([
        db.from("outbound_endpoints").select("kind, target_enc, secret_enc").eq("org_id", orgId).eq("kind", kind).maybeSingle(),
        optional(db.from("organizations").select("name").eq("id", orgId).maybeSingle(), "this workspace"),
      ]);
      if (error) return fail(`${NAMES[kind]} could not be read: ${error.message}`);
      if (!target) return fail(`${NAMES[kind]} is not set up.`);
      const refused = await limitRefusal(orgId, "test_alert");
      if (refused) return fail(refused);

      const sent = await sendOutboundTest(target, String(workspace?.name ?? org), new URL(`/${org}/dashboard`, siteUrl()).toString());
      /* Something left the workspace, so it is on the record, arrived or not.
         0101 fixes the names and has none for a test. */
      await recordAudit(db, orgId, { action: "organization.updated", targetType: "integration", meta: { provider: kind, test: true, arrived: sent.ok } });
      if (!sent.ok) return fail(`The test did not arrive. ${sent.error}`);
      return ok(undefined, kind === "slack" ? "Test sent. Look for it in your Slack channel." : "Test sent, and your address accepted it.");
    },
    { minRole: "admin" },
  );
}

export async function removeAlertTargetAction(org: string, kind: Kind): Promise<ActionResult<undefined>> {
  const input = parseInput(kindSchema, kind, "alert");
  if (!input.ok) return fail(input.error);
  return mutate(
    org,
    "removeAlertTarget",
    async ({ db, orgId }) => {
      /* A delete, so the sealed address leaves the database. Its deliveries go with it. */
      const { error } = await db.from("outbound_endpoints").delete().eq("org_id", orgId).eq("kind", kind);
      if (error) return fail(`${NAMES[kind]} could not be removed: ${error.message}`);
      await recordAudit(db, orgId, { action: "integration.disconnected", targetType: "integration", meta: { provider: kind } });
      revalidatePath(`/${org}/settings/integrations`);
      return ok(undefined, `${NAMES[kind]} removed.`);
    },
    { minRole: "admin" },
  );
}
