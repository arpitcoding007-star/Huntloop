"use server";

import { revalidatePath } from "next/cache";
import { engineReadiness, enqueueScan } from "../../../../lib/data/engine";
import { getActiveIcp } from "../../../../lib/data/icp";
import { canSpend, currentViewer } from "../../../../lib/data/membership";
import { fail, mutate, ok, type ActionResult } from "../../../../lib/data/org";
import { recommend } from "../../../../lib/ai/sources";
import {
  parseForm,
  scanIntervalSchema,
  sourceSchema,
  uuidSchema,
} from "../../../../lib/validation";
import type { TenantClient } from "@huntloop/db";
import { recordAudit, type AuditAction } from "../../../../lib/data/audit";
import { projectForWriteFor } from "../../../../lib/data/projects";

/**
 * Source writes — master context §10, §58.
 *
 * §10 puts the user in control of what a hunt reads: Huntloop recommends, the
 * user accepts, removes or adds. Each of those is an action here, and each
 * maps to one column rather than to a new concept — see the note in
 * `lib/data/hunt-source.ts` on why a pending recommendation is
 * `is_enabled = false`.
 */

export interface SourceInput {
  id?: string;
  name: string;
  kind:
    | "news"
    | "blog"
    | "jobs"
    | "social"
    | "github"
    | "funding"
    | "regulatory"
    | "community"
    | "podcast"
    | "custom";
  url: string;
  icpId: string;
}

/**
 * Read a feed the scanner found on this source's page instead of the page
 * (PANEL-214). Only a feed on the recorded list: the address is never the
 * caller's to choose, and nothing else about the source changes.
 */
export async function adoptFeedAction(org: string, sourceId: string, feed: string): Promise<ActionResult<undefined>> {
  const id = uuidSchema.safeParse(sourceId);
  if (!id.success) return fail("That source reference isn't valid.");
  return mutate(org, "adoptFeed", async ({ db, orgId }) => {
    const { data: source, error: readError } = await db
      .from("sources")
      .select("id, config")
      .eq("id", id.data)
      .eq("org_id", orgId)
      .is("deleted_at", null)
      .maybeSingle();
    if (readError) return fail(`That source could not be read: ${readError.message}`);
    if (!source) return fail("That source no longer exists.");
    const config = (source.config ?? {}) as { discovered_feeds?: unknown };
    const feeds = Array.isArray(config.discovered_feeds) ? config.discovered_feeds.map(String) : [];
    if (!feeds.includes(feed) || !/^https?:\/\//.test(feed)) return fail("That feed is not one Huntloop found on this source.");
    const { error } = await db
      .from("sources")
      .update({ url: feed, config: { ...config, discovered_feeds: [] } })
      .eq("id", id.data)
      .eq("org_id", orgId);
    if (error) return fail(`That source could not be changed: ${error.message}`);
    revalidatePath(`/${org}/sources`);
    return ok(undefined, "It reads the feed from its next scan.");
  });
}

/**
 * Allow or stop page rendering for one source (web-reading plan, phase 5).
 * A source whose page is built in the browser is rendered on each scan by
 * default, at one rendered-page credit a scan; this is the switch.
 */
export async function setSourceRenderingAction(org: string, sourceId: string, allowed: boolean): Promise<ActionResult<undefined>> {
  const id = uuidSchema.safeParse(sourceId);
  if (!id.success) return fail("That source reference isn't valid.");
  return mutate(org, "setSourceRendering", async ({ db, orgId }) => {
    const { data: source, error: readError } = await db
      .from("sources")
      .select("id, name, config")
      .eq("id", id.data)
      .eq("org_id", orgId)
      .is("deleted_at", null)
      .maybeSingle();
    if (readError) return fail(`That source could not be read: ${readError.message}`);
    if (!source) return fail("That source no longer exists.");
    const config = (source.config ?? {}) as Record<string, unknown>;
    const { error } = await db
      .from("sources")
      .update({ config: { ...config, render: allowed } })
      .eq("id", id.data)
      .eq("org_id", orgId);
    if (error) return fail(`That source could not be changed: ${error.message}`);
    revalidatePath(`/${org}/sources`);
    return ok(
      undefined,
      allowed
        ? "Page rendering is on for this source. Each scan uses one rendered-page credit."
        : "Page rendering is off. Huntloop reads only what the page sends without a browser.",
    );
  });
}

export async function saveSourceAction(
  org: string,
  input: SourceInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = parseForm(sourceSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  const value = parsed.value;

  return mutate(org, "saveSource", async ({ db, orgId }) => {
    const row = {
      org_id: orgId,
      name: value.name,
      kind: value.kind,
      url: value.url || null,
      icp_id: value.icpId || null,
    };

    if (value.id) {
      const { error } = await db
        .from("sources")
        .update(row)
        .eq("id", value.id)
        .eq("org_id", orgId)
        .is("deleted_at", null);
      if (error) return fail(`That source could not be saved: ${error.message}`);

      revalidatePath(`/${org}/sources`);
      return ok({ id: value.id }, "Source saved.");
    }

    /* A source the user added themselves is enabled immediately — they asked
       for it, so there is nothing to accept. `recommended_by` records which
       it was, which is what lets the learning loop later ask whether system
       picks or user picks produced better opportunities (§10). */
    const { data, error } = await db
      .from("sources")
      .insert({ ...row, ...(row.icp_id ? {} : await projectForWriteFor(db, orgId)), is_enabled: true, recommended_by: "user" })
      .select("id")
      .single();
    if (error) return fail(`That source could not be added: ${error.message}`);
    await recordAudit(db, orgId, {
      action: "source.added",
      targetType: "source",
      targetId: String(data.id),
      meta: { name: value.name, kind: value.kind, url: value.url || null },
    });

    revalidatePath(`/${org}/sources`);
    return ok({ id: String(data.id) }, "Source added. It will be read on the next hunt.");
  });
}

/**
 * Accept a recommendation, or pause a monitored source.
 *
 * One action for both directions because it is one column, and because the
 * pair reads better as a toggle than as `acceptSource` / `pauseSource` — two
 * names for one flip is how the two ends drift apart.
 */
export async function setSourceEnabledAction(
  org: string,
  id: string,
  enabled: boolean,
): Promise<ActionResult<undefined>> {
  return mutate(org, "setSourceEnabled", async ({ db, orgId }) => {
    const parsed = uuidSchema.safeParse(id);
    if (!parsed.success) return fail("That source reference isn't valid.");

    const { data, error } = await db
      .from("sources")
      .update({ is_enabled: enabled })
      .eq("id", parsed.data)
      .eq("org_id", orgId)
      .is("deleted_at", null)
      .select("id, name")
      .maybeSingle();
    if (error) return fail(`That source could not be changed: ${error.message}`);
    /* ML-45: removed in another tab. Saying "Accepted" over no row is the
       button claiming a change that did not happen. */
    if (!data) return fail("That source is no longer on your list.");
    await auditSource(db, orgId, enabled ? "source.accepted" : "source.paused", data);

    revalidatePath(`/${org}/sources`);
    return ok(
      undefined,
      enabled
        ? "Accepted. It will be read on the next hunt."
        : "Paused. Nothing will be read from it until you turn it back on.",
    );
  });
}

/**
 * Soft delete.
 *
 * `evidence.source_id` references this row with `on delete set null`, so a
 * hard delete would strip the provenance from every claim the source
 * produced — turning a fact with a source into a fact with none, which §52's
 * whole check constraint exists to prevent.
 */
export async function deleteSourceAction(
  org: string,
  id: string,
): Promise<ActionResult<undefined>> {
  return mutate(org, "deleteSource", async ({ db, orgId }) => {
    const parsed = uuidSchema.safeParse(id);
    if (!parsed.success) return fail("That source reference isn't valid.");

    const { data, error } = await db
      .from("sources")
      .update({ deleted_at: new Date().toISOString(), is_enabled: false })
      .eq("id", parsed.data)
      .eq("org_id", orgId)
      /* Only a live one, so removing twice keeps the first removal's time. */
      .is("deleted_at", null)
      .select("id, name")
      .maybeSingle();
    if (error) return fail(`That source could not be removed: ${error.message}`);
    if (!data) return fail("That source was already removed.");
    await auditSource(db, orgId, "source.removed", data);

    revalidatePath(`/${org}/sources`);
    return ok(undefined, "Source removed.");
  });
}

/**
 * Suggest sources, and store them as pending.
 *
 * ── Why this is a button and not a page load ─────────────────────────────
 *
 * `recommend()` answers from the curated catalog by default (plan P1-3, no
 * model, nothing metered), but HUNTLOOP_SOURCES_MODEL=on makes it an Opus
 * call, and §77 Principle 7 wants the user to have asked either way.
 *
 * The rows are written with `is_enabled = false`, so a recommendation the
 * user never looks at still reads nothing. That is the difference between
 * recommending and enabling, and it has to be true in the database.
 */
export async function suggestSourcesAction(
  org: string,
): Promise<ActionResult<{ added: number; metered: boolean; aiConfigured: boolean }>> {
  // Checked before the model call rather than after: a viewer must not be able
  // to spend the org's budget, and `mutate` below would only refuse the write.
  const viewer = await currentViewer(org);
  if (!canSpend(viewer)) {
    return fail("Your role is read-only, so you cannot start a model run.");
  }

  return mutate(org, "suggestSources", async ({ db, orgId }) => {
    const { data: icp } = await getActiveIcp(orgId);
    if (!icp) {
      return fail(
        "There is no active ICP to recommend from yet. Define one under Settings → ICP first.",
      );
    }

    const outcome = await recommend(org, icp);
    if (!outcome.ok) return fail(outcome.error);
    /* DATA-C3: an illustration is never saved as a suggestion. The catalog
       answer (`rules`) and a model answer (`live`) are both real. */
    if (outcome.result.source === "unconfigured") {
      return fail("Nothing to save: these were illustrations, not suggestions for your ICP.");
    }

    const { recommendations, metered } = outcome.result;
    if (recommendations.length === 0) {
      return fail("No source in the catalog matches your ICP yet. Add one by hand with its feed address.");
    }

    /* Only what is not already on the list, matched on name. `sources` has no
       unique constraint — two feeds can legitimately share a URL — so this is
       the check that stops pressing the button twice doubling the list. */
    const { data: existing, error: existingError } = await db
      .from("sources")
      .select("name")
      .eq("org_id", orgId)
      .is("deleted_at", null);
    if (existingError) return fail(`The suggestions could not be saved: ${existingError.message}`);

    const known = new Set((existing ?? []).map((s) => String(s.name).toLowerCase()));
    const fresh = recommendations.filter((r) => !known.has(r.name.toLowerCase()));

    if (fresh.length === 0) {
      return ok(
        { added: 0, metered, aiConfigured: true },
        "Nothing new. Every source it suggested is already on your list.",
      );
    }

    const inProject = await projectForWriteFor(db, orgId);
    const { error } = await db.from("sources").insert(
      fresh.map((r) => ({
        ...inProject,
        org_id: orgId,
        name: r.name,
        kind: KINDS.includes(r.kind as Kind) ? r.kind : "custom",
        url: r.url ?? null,
        is_enabled: false,
        recommended_by: "system",
      })),
    );
    if (error) return fail(`The suggestions could not be saved: ${error.message}`);

    revalidatePath(`/${org}/sources`);
    return ok(
      { added: fresh.length, metered, aiConfigured: true },
      `${fresh.length} suggested. Nothing is read from them until you accept.`,
    );
  });
}

/**
 * The `source_kind` enum from 0002.
 *
 * Checked rather than trusted: `kind` arrives from a model, and a value
 * outside the enum fails the insert for the whole batch — so one unfamiliar
 * word would lose every other suggestion in the same call. `custom` is what
 * the enum has for exactly this.
 */
const KINDS = [
  "news",
  "blog",
  "jobs",
  "social",
  "github",
  "funding",
  "regulatory",
  "community",
  "podcast",
  "custom",
] as const;
type Kind = (typeof KINDS)[number];

/**
 * Scan now — put this source at the front of the queue.
 *
 * ── What "now" means, and why it is said out loud ────────────────────────
 *
 * It enqueues; it does not scan. The work happens in the runner, which the
 * cron tick invokes, so a source scanned "now" is read within one tick rather
 * than before this action returns. Fetching several pages and calling a model
 * inline would tie the result to a Server Action's timeout and give the user a
 * spinner that fails at 60 seconds having half-done the work.
 *
 * The message therefore says "queued", not "scanned". A button that claims to
 * have done something it has only scheduled is the same class of lie as an
 * invented figure, and the sources screen is where a user goes when they
 * already suspect nothing is running.
 *
 * ── When nothing is running ──────────────────────────────────────────────
 *
 * With no `CRON_SECRET` the tick endpoint refuses every request, so a queued
 * job would sit there forever. The action says so and does not enqueue, which
 * is the difference between "nothing happened" and "nothing will happen".
 */
export async function scanSourceNowAction(
  org: string,
  sourceId: string,
): Promise<ActionResult<{ queued: boolean }>> {
  const viewer = await currentViewer(org);
  if (!canSpend(viewer)) {
    return fail("Your role is read-only, so you cannot start a scan.");
  }

  return mutate(org, "scanSourceNow", async ({ db, orgId }) => {
    const parsed = uuidSchema.safeParse(sourceId);
    if (!parsed.success) return fail("That source reference isn't valid.");

    const engine = await engineReadiness(db, orgId);
    if (!engine.driven) {
      return fail(
        engine.configured
          ? "/api/jobs/tick would accept a caller, but nothing has called it for " +
              "this workspace, so a queued scan would sit in the queue. Connect " +
              "Inngest, or point a scheduler at it."
          : "Nothing is running the scanner on this deployment. Set CRON_SECRET in " +
              "the project's environment variables, the schedule at " +
              "/api/jobs/tick refuses every request without it, so a queued scan " +
              "would never be picked up.",
      );
    }

    const { data: source, error } = await db
      .from("sources")
      .select("id, name, url, is_enabled")
      .eq("id", parsed.data)
      .eq("org_id", orgId)
      .is("deleted_at", null)
      .maybeSingle();

    if (error) return fail(`That source could not be read: ${error.message}`);
    if (!source) return fail("That source is no longer on your list.");
    if (!source.url) {
      return fail("That source has no URL, so there is nothing to read.");
    }
    if (!source.is_enabled) {
      return fail("That source is paused. Accept it first and it will be read.");
    }

    /* Due now, rather than enqueued directly: the sweeper is the one thing
       that decides what gets scanned, and having two writers to the queue with
       different ideas of "due" is how a source ends up scanned twice a tick.
       Setting next_scan_at is the same instruction the scheduler already
       understands. */
    const queued = await enqueueScan(db, orgId, String(source.id));

    await recordAudit(db, orgId, {
      action: "source.scanned",
      targetType: "source",
      targetId: String(source.id),
      meta: { name: source.name, manual: true },
    });

    revalidatePath(`/${org}/sources`);
    return ok(
      { queued },
      queued
        ? `${source.name} is queued. It is read on the next tick, within about five minutes.`
        : `${source.name} was already queued.`,
    );
  });
}

/**
 * How often a source is re-read.
 *
 * Five minutes is the floor, enforced by a CHECK in `0008` as well as here.
 * The reason for a floor at all is that this is somebody else's server: a
 * source polled every thirty seconds is a source whose operator blocks us, and
 * the setting that does it is one number in a dropdown.
 */
export async function setScanIntervalAction(
  org: string,
  sourceId: string,
  minutes: number,
): Promise<ActionResult<undefined>> {
  const parsed = scanIntervalSchema.safeParse(minutes);
  if (!parsed.success) {
    return fail("That isn't one of the intervals a source can be read on.");
  }

  return mutate(org, "setScanInterval", async ({ db, orgId }) => {
    const id = uuidSchema.safeParse(sourceId);
    if (!id.success) return fail("That source reference isn't valid.");

    const { error } = await db
      .from("sources")
      .update({ scan_interval_minutes: parsed.data })
      .eq("id", id.data)
      .eq("org_id", orgId)
      .is("deleted_at", null);

    if (error) return fail(`That interval could not be saved: ${error.message}`);

    revalidatePath(`/${org}/sources`);
    return ok(undefined, "Saved. It takes effect after the next scan.");
  });
}

/**
 * Put a removed source back — the undo behind `Confirmed`.
 *
 * ── Why this can exist at all ────────────────────────────────────────────
 *
 * Because removal is a soft delete. `deleteSourceAction` sets `deleted_at` and
 * `is_enabled = false`; nothing is destroyed, so reversing it is setting both
 * back. An undo offered over a hard delete would be a button that cannot keep
 * its promise, which is worse than never offering one.
 *
 * ── What it deliberately does not restore ────────────────────────────────
 *
 * `next_scan_at`. A source that has been away for a week should not come back
 * with a scan time a week in the past and jump the queue ahead of everything
 * legitimately due — `schedule_scans` orders by exactly that column, and the
 * fairness it is trying to keep is per-org. Cleared, so the sweeper treats it
 * as never scanned, which is the truthful reading of a source nothing has read
 * since it came back.
 *
 * ── Why it re-enables rather than restoring the previous flag ────────────
 *
 * The previous value is gone — `deleteSourceAction` overwrites `is_enabled`
 * rather than remembering it — and inventing "it was probably enabled" would
 * be a guess. Enabled is the honest choice because it is what undo means here:
 * the user is taking back a removal they just made, and a source that came
 * back silently disabled would look like the undo had half-worked.
 */
export async function restoreSourceAction(
  org: string,
  id: string,
): Promise<ActionResult<undefined>> {
  return mutate(org, "restoreSource", async ({ db, orgId }) => {
    const parsed = uuidSchema.safeParse(id);
    if (!parsed.success) return fail("That source reference isn't valid.");

    const { data, error } = await db
      .from("sources")
      .update({ deleted_at: null, is_enabled: true, next_scan_at: null })
      .eq("id", parsed.data)
      .eq("org_id", orgId)
      /* Only a removed one. Without this the undo would silently re-enable a
         source somebody had deliberately paused, if they pressed it twice. */
      .not("deleted_at", "is", null)
      .select("id, name")
      .maybeSingle();

    if (error) return fail(`That source could not be restored: ${error.message}`);
    /* Pressed twice: the first press restored it, and that one was recorded. */
    if (data) await auditSource(db, orgId, "source.restored", data);

    revalidatePath(`/${org}/sources`);
    return ok(undefined, "Source restored.");
  });
}

/**
 * ML-45. What a hunt reads is a workspace decision, like its competitor list,
 * so a source added, accepted, paused, removed or restored is on the activity
 * log with its name: "who stopped us watching that feed" has an answer.
 */
async function auditSource(
  db: TenantClient,
  orgId: string,
  action: Extract<AuditAction, `source.${string}`>,
  source: { id: unknown; name: unknown },
): Promise<void> {
  await recordAudit(db, orgId, {
    action,
    targetType: "source",
    targetId: String(source.id),
    meta: { name: String(source.name ?? "") },
  });
}
