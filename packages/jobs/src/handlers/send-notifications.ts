/**
 * `send_notifications` — the product's own email about join requests, and
 * the two usage-limit notices (ML-38).
 * A cross-tenant sweeper, every tick, and cheap: two indexed queries that
 * almost always return nothing.
 *
 *   · A pending request admins have not heard about → each admin and owner of
 *     that workspace gets one email.
 *   · An approved request the requester has not heard about → they get one.
 *
 * Markers are set after the send is attempted, whether or not every address
 * accepted it: a request is announced once, never once per tick. A deployment
 * without email (no `RESEND_API_KEY`) sends nothing and sets nothing, so the
 * week's requests are announced once it is configured.
 *
 * Why a job and not the request path: the admins' addresses are not readable
 * by the person asking to join, and the app may not use the service-role
 * client (`check-admin-imports`). The engine may.
 */
import { trySave } from "@huntloop/db/read";
import { isEmailConfigured, sendEmail } from "../email/resend.ts";
import { joinApprovedEmail, joinRequestEmail, quotaEmail } from "../email/templates.ts";
import { OrgScope } from "../scope.ts";
import { sendAddressCodes } from "./send-address-codes.ts";
import type { JobContext, JobOutcome } from "../registry.ts";

const WINDOW_MS = 7 * 24 * 3600_000;
const MAX_PER_TICK = 25;
/** The only notices emailed (ML-38): see the sweep at the end. */
interface QuotaRow {
  id: string;
  org_id: string;
  user_id: string;
  kind: string;
  title: string;
  body: string | null;
  href: string;
  organizations: { name: string; deleted_at: string | null } | { name: string; deleted_at: string | null }[] | null;
}
const QUOTA_KINDS = ["quota_warning", "quota_reached"];

function siteUrl(path: string): string | null {
  const base = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return base ? new URL(path, base).toString() : null;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- untyped admin rows. */

export async function sendNotifications(ctx: JobContext): Promise<JobOutcome> {
  if (!isEmailConfigured()) return { ok: true, result: { skipped: "email is not configured" } };
  if (!siteUrl("/")) return { ok: true, result: { skipped: "NEXT_PUBLIC_SITE_URL is not set, so links cannot be built" } };

  const db = OrgScope.global();
  const since = new Date(ctx.now.getTime() - WINDOW_MS).toISOString();

  // ── Requests admins have not heard about ────────────────────────────────
  const { data: pending, error } = await db
    .from("join_requests")
    .select("id, org_id, email, organizations!inner(name, slug, deleted_at)")
    .eq("status", "pending")
    .is("admins_notified_at", null)
    .gte("created_at", since)
    .order("created_at", { ascending: true })
    .limit(MAX_PER_TICK);
  if (error) return { ok: false, error: `send_notifications: ${error.message}` };

  /* Email that did not go out keeps its row unmarked, so the next tick tries
     again (Resend's idempotency key makes a second try safe) until the row
     ages out of the window. Marked anyway, one bad minute lost it for good. */
  let unsent = 0;
  let requests = 0;
  for (const row of (pending ?? []) as any[]) {
    const org = Array.isArray(row.organizations) ? row.organizations[0] : row.organizations;
    if (org && !org.deleted_at) {
      // Admins of *this* org only — the explicit org filter is the tenant boundary here.
      const { data: admins, error: adminsError } = await db
        .from("memberships")
        .select("user_id")
        .eq("org_id", row.org_id)
        .in("role", ["owner", "admin"])
        .is("deleted_at", null)
        .limit(20);
      const ids = ((admins ?? []) as any[]).map((a) => String(a.user_id));
      const { data: profiles, error: profilesError } = ids.length
        ? await db.from("profiles").select("id, email").in("id", ids)
        : { data: [], error: null };
      if (adminsError || profilesError) {
        unsent++;
        continue;
      }
      const email = joinRequestEmail({
        orgName: String(org.name),
        requesterEmail: String(row.email),
        url: siteUrl(`/${org.slug}/team`)!,
      });
      const addressed = ((profiles ?? []) as any[]).filter((p) => p.email);
      let told = 0;
      for (const p of addressed) {
        const result = await sendEmail({
          to: String(p.email),
          ...email,
          idempotencyKey: `join-request:${row.id}:${p.id}`,
          tags: { kind: "join_request" },
        });
        if (result.ok) told++;
      }
      if (addressed.length > 0 && told === 0) {
        unsent++;
        continue;
      }
    }
    await trySave(db.from("join_requests").update({ admins_notified_at: ctx.now.toISOString() }).eq("id", row.id), "that a join request was announced");
    requests++;
  }

  // ── Approvals the requester has not heard about ─────────────────────────
  const { data: approved, error: approvedError } = await db
    .from("join_requests")
    .select("id, org_id, email, organizations!inner(name, slug, deleted_at)")
    .eq("status", "approved")
    .is("requester_notified_at", null)
    .gte("decided_at", since)
    .order("decided_at", { ascending: true })
    .limit(MAX_PER_TICK);
  if (approvedError) return { ok: false, error: `send_notifications: ${approvedError.message}` };

  let approvals = 0;
  for (const row of (approved ?? []) as any[]) {
    const org = Array.isArray(row.organizations) ? row.organizations[0] : row.organizations;
    if (org && !org.deleted_at) {
      const result = await sendEmail({
        to: String(row.email),
        ...joinApprovedEmail({ orgName: String(org.name), url: siteUrl(`/${org.slug}/dashboard`)! }),
        idempotencyKey: `join-approved:${row.id}`,
        tags: { kind: "join_approved" },
      });
      if (!result.ok) {
        unsent++;
        continue;
      }
    }
    await trySave(db.from("join_requests").update({ requester_notified_at: ctx.now.toISOString() }).eq("id", row.id), "that an approval was announced");
    approvals++;
  }

  // ── Usage-limit notices (ML-38, 0076) ───────────────────────────────────
  // Only `quota_warning` and `quota_reached` are emailed: a reached limit
  // stops the engine for the month, which is worth more than a visit to the
  // feed. Every other notice stays in-app. notify_quota (0073) already chose
  // the recipients (owners and admins); here a person who muted "system" or
  // is no longer an admin of that workspace is skipped. The marker is set
  // either way, so a notice is handled once.
  const { data: quotaRows, error: quotaError } = await db
    .from("notifications")
    .select("id, org_id, user_id, kind, title, body, href, organizations!inner(name, deleted_at)")
    .in("kind", QUOTA_KINDS)
    .is("emailed_at", null)
    .gte("created_at", since)
    .order("created_at", { ascending: true })
    .limit(MAX_PER_TICK);
  if (quotaError) return { ok: false, error: `send_notifications: ${quotaError.message}` };

  let quota = 0;
  const quotaList = (quotaRows ?? []) as unknown as QuotaRow[];
  if (quotaList.length > 0) {
    const userIds = [...new Set(quotaList.map((r) => String(r.user_id)))];
    const orgIds = [...new Set(quotaList.map((r) => String(r.org_id)))];
    const [{ data: profiles, error: e1 }, { data: prefs, error: e2 }, { data: admins, error: e3 }] = await Promise.all([
      db.from("profiles").select("id, email").in("id", userIds),
      db.from("notification_preferences").select("org_id, user_id, muted_categories").in("user_id", userIds),
      db
        .from("memberships")
        .select("org_id, user_id")
        .in("org_id", orgIds)
        .in("user_id", userIds)
        .in("role", ["owner", "admin"])
        .is("deleted_at", null),
    ]);
    const unread = e1 ?? e2 ?? e3;
    if (unread) return { ok: false, error: `send_notifications: ${unread.message}` };
    const emailOf = new Map(((profiles ?? []) as { id: string; email: string | null }[]).map((p) => [String(p.id), p.email]));
    const muted = new Set(
      ((prefs ?? []) as { org_id: string; user_id: string; muted_categories: string[] | null }[])
        .filter((p) => Array.isArray(p.muted_categories) && p.muted_categories.includes("system"))
        .map((p) => `${p.org_id}:${p.user_id}`),
    );
    const isAdmin = new Set(((admins ?? []) as { org_id: string; user_id: string }[]).map((m) => `${m.org_id}:${m.user_id}`));

    for (const row of quotaList) {
      const key = `${row.org_id}:${row.user_id}`;
      const org = Array.isArray(row.organizations) ? row.organizations[0] : row.organizations;
      const to = emailOf.get(String(row.user_id));
      const url = siteUrl(String(row.href));
      if (org && !org.deleted_at && to && url && isAdmin.has(key) && !muted.has(key)) {
        const result = await sendEmail({
          to,
          ...quotaEmail({ orgName: String(org.name), title: String(row.title), detail: row.body ?? null, url }),
          idempotencyKey: `notification:${row.id}`,
          tags: { kind: String(row.kind) },
        });
        if (!result.ok) {
          unsent++;
          continue;
        }
        quota++;
      }
      await trySave(db.from("notifications").update({ emailed_at: ctx.now.toISOString() }).eq("id", row.id), "that a usage notice was sent");
    }
  }

  /* 0105: verification codes people asked for. */
  const addressCodes = await sendAddressCodes();

  return { ok: true, result: { requests, approvals, quota, addressCodes, unsent } };
}

/* eslint-enable @typescript-eslint/no-explicit-any */
