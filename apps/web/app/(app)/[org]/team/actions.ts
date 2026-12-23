"use server";

import { must, mustSave, optional, trySave, type TenantClient } from "@huntloop/db";
import { revalidatePath } from "next/cache";
import { recordAudit } from "../../../../lib/data/audit";
import { canOwn } from "../../../../lib/data/membership";
import { fail, mutate, ok, type ActionResult } from "../../../../lib/data/org";
import { checkQuota, quotaMessage } from "../../../../lib/data/usage";
import { siteUrl } from "../../../../lib/site-url";
import { inviteSchema, memberRoleSchema, parseForm, parseInput, uuidSchema } from "../../../../lib/validation";
import { approveJoinRequest, declineJoinRequest } from "../../../../lib/data/directory";
import { assignedEmail, invitationEmail, isEmailConfigured, sendEmail } from "@huntloop/jobs";

/**
 * Membership writes — master context §38, and the role enum from `0001`.
 *
 * Every action here asks for `minRole: "admin"`, because `0001` guards
 * `memberships` with `has_org_role(org_id, 'admin')` and nothing above the
 * database was enforcing it. A member changing a colleague's role was refused
 * by Postgres and by nothing else, which reaches the user as a policy error
 * rather than a sentence.
 *
 * ── How inviting avoids the service-role key ─────────────────────────────
 *
 * The backlog deferred invitations on the grounds that inviting a user means
 * *creating* one, which is `auth.admin` and needs the service-role key
 * `apps/web` may not import. That reasoning was half right, and the wrong
 * half is load-bearing.
 *
 * Creating a user is indeed privileged. Inviting one is not: an invitation is
 * a row in `invitations`, and acceptance is the invitee signing in through
 * the ordinary magic-link flow — which creates their account — and then
 * redeeming the token. The privileged step is the one Supabase Auth already
 * performs on its own.
 *
 * So the only thing this app holds is an unguessable token and the address it
 * was issued to, and `accept_invitation()` in `0007` refuses to redeem one
 * against a different address. Every action here asks for `minRole: "admin"`,
 * matching `0001`'s policy on `memberships`.
 *
 * ── Why the link is not emailed from here ────────────────────────────────
 *
 * There is no transactional sender configured, and a screen that says "invite
 * sent" when nothing was sent is the failure this codebase exists to avoid.
 * The action returns the link and the screen shows it to be copied. When a
 * mailbox is connected, sending it becomes an addition rather than a fix.
 */

export async function setMemberRoleAction(
  org: string,
  membershipId: string,
  role: string,
): Promise<ActionResult<undefined>> {
  const parsedRole = memberRoleSchema.safeParse(role);
  if (!parsedRole.success) return fail("That isn't a role this organisation has.");

  return mutate(
    org,
    "setMemberRole",
    async ({ db, orgId, viewer }) => {
      const id = uuidSchema.safeParse(membershipId);
      if (!id.success) return fail("That member reference isn't valid.");

      /* Read first, so the two rules below can be checked against the row
         rather than assumed. Both exist to stop an organisation locking
         itself out, which RLS cannot prevent — the policy asks "are you an
         admin", not "will an owner still exist afterwards". */
      const { data: target, error: readError } = await db
        .from("memberships")
        .select("id, user_id, role")
        .eq("id", id.data)
        .eq("org_id", orgId)
        .is("deleted_at", null)
        .maybeSingle();

      if (readError) return fail(`That role could not be changed: ${readError.message}`);
      if (!target) return fail("That member is no longer part of this organisation.");

      /* SEC-002. Granting, changing or removing the owner role is an owner's
         decision; otherwise an admin can promote themselves and then demote
         the owner, which makes every owner-only action (deleting the
         workspace) an admin action. 0031 enforces the same rule in Postgres;
         this is the readable half. */
      if ((target.role === "owner" || parsedRole.data === "owner") && !canOwn(viewer)) {
        return fail("Only an owner can grant, change or remove the owner role.");
      }

      if (target.role === "owner" && parsedRole.data !== "owner") {
        const remaining = await countOwners(db, orgId);
        if (remaining <= 1) {
          return fail(
            "This is the last owner. Promote somebody else to owner first. An organisation with none cannot change its own settings or membership again.",
          );
        }
      }

      const { error } = await db
        .from("memberships")
        .update({ role: parsedRole.data })
        .eq("id", id.data)
        .eq("org_id", orgId)
        .is("deleted_at", null);

      if (error) return fail(`That role could not be changed: ${error.message}`);

      await recordAudit(db, orgId, {
        action: "member.role_changed",
        targetType: "membership",
        targetId: id.data,
        /* The previous role is the half that matters. "X is now an admin" is
           recoverable from the current row; "X was a viewer an hour ago" is
           not, and is the question an incident actually asks. */
        meta: { user_id: target.user_id, from: target.role, to: parsedRole.data },
      });

      revalidatePath(`/${org}/team`);
      return ok(undefined, `Role changed to ${parsedRole.data}.`);
    },
    { minRole: "admin" },
  );
}

/**
 * Soft delete, not `delete from`.
 *
 * `user_org_ids()` and `has_org_role()` both filter on `deleted_at is null`,
 * so a soft-deleted membership stops granting access immediately — the
 * boundary is unchanged. What it keeps is the record that the person was
 * here, which `audit_logs.actor_id` and every `owner_id` on an opportunity
 * still refer to.
 */
export async function removeMemberAction(
  org: string,
  membershipId: string,
): Promise<ActionResult<undefined>> {
  return mutate(
    org,
    "removeMember",
    async ({ db, orgId, viewer }) => {
      const id = uuidSchema.safeParse(membershipId);
      if (!id.success) return fail("That member reference isn't valid.");

      const { data: target, error: readError } = await db
        .from("memberships")
        .select("id, role, user_id")
        .eq("id", id.data)
        .eq("org_id", orgId)
        .is("deleted_at", null)
        .maybeSingle();

      if (readError) return fail(`That member could not be removed: ${readError.message}`);
      if (!target) return fail("That member is no longer part of this organisation.");

      // SEC-002: only an owner removes an owner.
      if (target.role === "owner" && !canOwn(viewer)) {
        return fail("Only an owner can remove an owner.");
      }

      if (target.role === "owner" && (await countOwners(db, orgId)) <= 1) {
        return fail(
          "This is the last owner. Removing them would leave an organisation nobody can administer.",
        );
      }

      const { data: removed, error } = await db
        .from("memberships")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id.data)
        .eq("org_id", orgId)
        /* ML-59 (FLOW-002): a second admin removing the same person a moment
           later neither re-stamps the row nor logs it twice. */
        .is("deleted_at", null)
        .select("id")
        .maybeSingle();

      if (error) return fail(`That member could not be removed: ${error.message}`);
      if (!removed) return fail("That member is no longer part of this organisation.");

      /* ML-59: their open work goes back to the team. Left on them, it showed
         under a person who can no longer sign in, in nobody's "Mine" and
         never in the unassigned list anyone triages. Closed deals keep their
         owner: that is who won or lost them. */
      const userId = String(target.user_id);
      const { data: freedDeals, error: dealsError } = await optional(
        db
          .from("opportunities")
          .update({ owner_id: null })
          .eq("org_id", orgId)
          .eq("owner_id", userId)
          .not("status", "in", "(won,lost,archived)")
          .is("deleted_at", null)
          .select("id"),
        "open work of a removed member",
      );
      const { data: freedThreads, error: threadsError } = await optional(
        db
          .from("threads")
          .update({ assignee_id: null })
          .eq("org_id", orgId)
          .eq("assignee_id", userId)
          .neq("status", "closed")
          .is("deleted_at", null)
          .select("id"),
        "the conversation",
      );
      const deals = freedDeals?.length ?? 0;
      const threads = freedThreads?.length ?? 0;

      await recordAudit(db, orgId, {
        action: "member.removed",
        targetType: "membership",
        targetId: id.data,
        meta: { role: target.role, user_id: userId, unassigned_opportunities: deals, unassigned_threads: threads },
      });

      revalidatePath(`/${org}/team`);
      revalidatePath(`/${org}/pipeline`);
      revalidatePath(`/${org}/inbox`);
      const freed = [
        deals ? `${deals} open ${deals === 1 ? "opportunity" : "opportunities"}` : "",
        threads ? `${threads} open ${threads === 1 ? "conversation" : "conversations"}` : "",
      ].filter(Boolean);
      if (dealsError || threadsError) {
        return ok(undefined, "Member removed. Some of their open work could not be handed back, so check Assignments and the Inbox for it.");
      }
      return ok(
        undefined,
        freed.length ? `Member removed. ${freed.join(" and ")} they owned ${deals + threads === 1 ? "is" : "are"} now unassigned.` : "Member removed.",
      );
    },
    { minRole: "admin" },
  );
}

/** How many owners this org still has. The last-owner guard's whole basis. */
async function countOwners(
  db: import("@huntloop/db").TenantClient,
  orgId: string,
): Promise<number> {
  const { count } = await must(
    db
      .from("memberships")
      .select("id", { count: "exact", head: true })
      .eq("org_id", orgId)
      .eq("role", "owner")
      .is("deleted_at", null),
    "who is in this workspace",
  );
  return count ?? 0;
}

/* ── Assignments (master context §14) ────────────────────────────────────── */

/**
 * Who owns an opportunity.
 *
 * `minRole` stays at the default `"member"`, unlike everything above:
 * `opportunities` is guarded at `'member'` in `0003`, and picking up a piece
 * of work is the ordinary daily action of the role rather than an
 * administrative one.
 */
export async function assignOpportunityAction(
  org: string,
  opportunityId: string,
  ownerId: string | null,
): Promise<ActionResult<undefined>> {
  return mutate(org, "assignOpportunity", async ({ db, orgId }) => {
    const id = uuidSchema.safeParse(opportunityId);
    if (!id.success) return fail("That opportunity reference isn't valid.");

    if (ownerId !== null) {
      const owner = uuidSchema.safeParse(ownerId);
      if (!owner.success) return fail("That member reference isn't valid.");

      /* The owner must be a member of *this* org. `owner_id` references
         `auth.users` directly, so the foreign key would happily accept any
         real user id in the system — including one from another tenant. This
         is the only thing standing between that column and a cross-tenant
         write, so it is checked here rather than assumed from the UI having
         offered a list. */
      const { count } = await must(
        db
          .from("memberships")
          .select("id", { count: "exact", head: true })
          .eq("org_id", orgId)
          .eq("user_id", ownerId)
          .is("deleted_at", null),
        "who is in this workspace",
      );

      if ((count ?? 0) === 0) {
        return fail("That person is not a member of this organisation.");
      }
    }

    const { data: before, error: readError } = await db
      .from("opportunities")
      .select("id, owner_id, companies(name)")
      .eq("id", id.data)
      .eq("org_id", orgId)
      .is("deleted_at", null)
      .maybeSingle();
    if (readError) return fail(`That assignment could not be saved: ${readError.message}`);
    if (!before) return fail("That opportunity no longer exists.");

    const { data: saved, error } = await db
      .from("opportunities")
      .update({ owner_id: ownerId })
      .eq("id", id.data)
      .eq("org_id", orgId)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();

    if (error) return fail(`That assignment could not be saved: ${error.message}`);
    if (!saved) return fail("That opportunity no longer exists.");

    await recordAudit(db, orgId, {
      action: "opportunity.assigned",
      targetType: "opportunity",
      targetId: id.data,
      meta: { owner_id: ownerId },
    });

    /* `assigned` is a state in the `opportunity_status` enum, and an
       opportunity that has an owner while still reading `discovered` makes the
       pipeline lie about where the work is.

       A separate statement, with an `in` filter, because the move is only
       valid from the three states that precede assignment: reassigning a
       `contacted` or `meeting` opportunity must not drag it backwards down the
       board. Folding this into the update above would apply it unconditionally.
       A failure here is not reported — the assignment itself succeeded, and
       telling the user their assignment failed because a derived status did
       not follow would send them to redo work that is already done. */
    if (ownerId) {
      await trySave(
        db
          .from("opportunities")
          .update({ status: "assigned" })
          .eq("id", id.data)
          .eq("org_id", orgId)
          .in("status", ["discovered", "researching", "qualified"])
          .is("deleted_at", null),
        "the stage of an assigned opportunity",
      );
    }

    const { data: auth } = await db.auth.getUser();
    const assignerId = auth.user?.id ?? null;
    if (ownerId && ownerId !== before.owner_id && ownerId !== assignerId) {
      const company = Array.isArray(before.companies) ? before.companies[0] : before.companies;
      await emailAssignment(db, orgId, org, {
        opportunityId: id.data,
        ownerId,
        assignerId,
        companyName: String((company as { name?: unknown } | null)?.name ?? "An opportunity"),
      });
    }

    revalidatePath(`/${org}/team/assignments`);
    revalidatePath(`/${org}/opportunities`);
    revalidatePath(`/${org}/pipeline`);

    return ok(undefined, ownerId ? "Assigned." : "Unassigned.");
  });
}

/** Tells the new owner. Never fails the assignment: that is already saved. */
async function emailAssignment(
  db: TenantClient,
  orgId: string,
  org: string,
  a: { opportunityId: string; ownerId: string; assignerId: string | null; companyName: string },
): Promise<void> {
  if (!isEmailConfigured()) return;
  try {
    /* Their choice (0071). Before it is applied nobody can have opted out. */
    const wanted = await db.rpc("assignment_email_wanted", { p_org: orgId, p_user: a.ownerId });
    if (wanted.error && wanted.error.code !== "PGRST202" && wanted.error.code !== "42883") throw new Error(wanted.error.message);
    if (!wanted.error && wanted.data !== true) return;

    const ids = [a.ownerId, ...(a.assignerId ? [a.assignerId] : [])];
    const [{ data: people, error }, { data: workspace }] = await Promise.all([
      db.from("profiles").select("id, email, full_name").in("id", ids),
      optional(db.from("organizations").select("name").eq("id", orgId).maybeSingle(), "this workspace"),
    ]);
    if (error) throw new Error(error.message);
    const owner = people?.find((p) => p.id === a.ownerId);
    if (!owner?.email) return;
    const assigner = people?.find((p) => p.id === a.assignerId);
    const result = await sendEmail({
      to: String(owner.email),
      ...assignedEmail({
        orgName: String(workspace?.name ?? "Huntloop"),
        companyName: a.companyName,
        assignerName: assigner?.full_name ? String(assigner.full_name) : null,
        url: new URL(`/${org}/opportunities/${a.opportunityId}`, siteUrl()).toString(),
      }),
      /* A double click within a minute is one email. */
      idempotencyKey: `assigned:${a.opportunityId}:${a.ownerId}:${new Date().toISOString().slice(0, 16)}`,
      tags: { kind: "assigned" },
    });
    if (!result.ok) console.error("[team] assignment email was not sent");
  } catch (e) {
    console.error("[team] assignment email was not sent:", e instanceof Error ? e.message : e);
  }
}

/* ── Invitations (0007) ──────────────────────────────────────────────────── */

export interface InviteResult {
  /** The URL to hand to the invitee — emailed too when email is configured. */
  url: string;
  email: string;
  /** Whether the invitation email went out. False without an email service. */
  emailed: boolean;
}

/**
 * The invitation email, from the inviter, through Resend. Best-effort: the
 * invitation exists either way and its link is shown to the admin, so a send
 * that fails is reported, never fatal.
 */
async function emailInvitation(
  db: TenantClient,
  orgId: string,
  invitation: { id: string; email: string; role: string; token: string; expiresAt: string },
): Promise<boolean> {
  if (!isEmailConfigured()) return false;
  const [{ data: org }, { data: auth }] = await Promise.all([
    optional(db.from("organizations").select("name").eq("id", orgId).maybeSingle(), "this workspace"),
    db.auth.getUser(),
  ]);
  let inviterName: string | null = null;
  if (auth.user) {
    const { data: profile } = await optional(
      db
        .from("profiles")
        .select("full_name, email")
        .eq("id", auth.user.id)
        .maybeSingle(),
      "your profile",
    );
    inviterName = (profile?.full_name as string | null) ?? (profile?.email as string | null) ?? null;
  }
  const result = await sendEmail({
    to: invitation.email,
    ...invitationEmail({
      orgName: String(org?.name ?? "a workspace"),
      inviterName,
      role: invitation.role,
      url: new URL(`/invite/${invitation.token}`, siteUrl()).toString(),
      expiresAt: invitation.expiresAt,
    }),
    idempotencyKey: `invitation:${invitation.id}:${Date.now() - (Date.now() % 60_000)}`,
    tags: { kind: "invitation" },
  });
  return result.ok;
}

export async function inviteMemberAction(
  org: string,
  input: { email: string; role: string },
): Promise<ActionResult<InviteResult>> {
  const parsed = parseForm(inviteSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  const { email, role } = parsed.value;

  return mutate(
    org,
    "inviteMember",
    async ({ db, orgId }) => {
      /* Seats are a plan limit, not a rate limit, so this is checked against
         `plans.limits` rather than against the hourly window — and the message
         has to say which, because "try again later" is false here: waiting
         changes nothing. */
      const seats = await checkQuota(db, orgId, "seats");
      if (!seats.allowed) {
        /* ML-62. Inviting an address that already has a live invitation
           replaces it below, so the seat it holds is the one it keeps. At the
           limit, that replacement (a new role, a fresh link) was refused as if
           it were one more person. */
        const { count: replacing } = await must(
          db
            .from("invitations")
            .select("id", { count: "exact", head: true })
            .eq("org_id", orgId)
            .eq("email", email)
            .is("accepted_at", null)
            .is("revoked_at", null)
            .gt("expires_at", new Date().toISOString()),
          "the invitations",
        );
        if ((replacing ?? 0) === 0) return fail(quotaMessage("seats", seats));
      }

      /* Already here is not a failure worth a red message — it is the most
         likely reason for pressing the button twice. */
      const { data: existingProfile } = await must(
        db
          .from("profiles")
          .select("id")
          .eq("email", email)
          .maybeSingle(),
        "your profile",
      );

      if (existingProfile) {
        const { count } = await must(
          db
            .from("memberships")
            .select("id", { count: "exact", head: true })
            .eq("org_id", orgId)
            .eq("user_id", existingProfile.id)
            .is("deleted_at", null),
          "who is in this workspace",
        );
        if ((count ?? 0) > 0) {
          return fail(`${email} is already a member of this organisation.`);
        }
      }

      /* Re-inviting replaces rather than collides. `invitations_pending_idx`
         treats "not accepted and not revoked" as pending regardless of expiry
         — a partial index predicate cannot call now() — so an invitation that
         lapsed would otherwise block the address forever. Revoking first is
         also the right behaviour for a live one: the old link stops working,
         which is what an admin re-sending an invite expects. */
      await mustSave(
        db
          .from("invitations")
          .update({ revoked_at: new Date().toISOString() })
          .eq("org_id", orgId)
          .eq("email", email)
          .is("accepted_at", null)
          .is("revoked_at", null),
        "the end of the earlier invitation",
      );

      const { data: viewer } = await db.auth.getUser();

      const { data, error } = await db
        .from("invitations")
        .insert({
          org_id: orgId,
          email,
          role,
          invited_by: viewer.user?.id ?? null,
        })
        .select("id, token, expires_at")
        .single();

      if (error) return fail(`That invitation could not be created: ${error.message}`);

      await recordAudit(db, orgId, {
        action: "member.invited",
        targetType: "invitation",
        targetId: String(data.id),
        /* The address, not the token. An audit record is readable by every
           admin in the org and the token is a credential — one that joins the
           holder to this organisation if their address matches. */
        meta: { email, role },
      });

      const emailed = await emailInvitation(db, orgId, {
        id: String(data.id),
        email,
        role,
        token: String(data.token),
        expiresAt: String(data.expires_at),
      });

      revalidatePath(`/${org}/team`);
      return ok(
        { url: new URL(`/invite/${data.token}`, siteUrl()).toString(), email, emailed },
        emailed
          ? `Invitation emailed to ${email}. The link is below too, if you'd rather send it yourself.`
          : isEmailConfigured()
            ? `Invitation created for ${email}, but the email could not be sent. Send them the link below.`
            : `Invitation created for ${email}. Email isn't switched on yet, so send them the link below.`,
      );
    },
    { minRole: "admin" },
  );
}

/** Send a pending invitation's email again — the same link, not a new one. */
export async function resendInvitationAction(
  org: string,
  invitationId: string,
): Promise<ActionResult<undefined>> {
  return mutate(
    org,
    "resendInvitation",
    async ({ db, orgId }) => {
      const id = uuidSchema.safeParse(invitationId);
      if (!id.success) return fail("That invitation reference isn't valid.");
      if (!isEmailConfigured()) {
        return fail("Email isn't switched on yet. Copy the link and send it yourself.");
      }

      const { data: inv } = await must(
        db
          .from("invitations")
          .select("id, email, role, token, expires_at")
          .eq("id", id.data)
          .eq("org_id", orgId)
          .is("accepted_at", null)
          .is("revoked_at", null)
          .maybeSingle(),
        "the invitations",
      );
      if (!inv) return fail("That invitation is no longer pending.");
      if (new Date(String(inv.expires_at)).getTime() < Date.now()) {
        return fail("That invitation has expired. Revoke it and invite them again.");
      }

      const sent = await emailInvitation(db, orgId, {
        id: String(inv.id),
        email: String(inv.email),
        role: String(inv.role),
        token: String(inv.token),
        expiresAt: String(inv.expires_at),
      });
      if (sent) await recordAudit(db, orgId, { action: "member.invite_resent", targetType: "invitation", targetId: String(inv.id) });
      return sent
        ? ok(undefined, `Sent again to ${inv.email}.`)
        : fail("The email could not be sent. Copy the link and send it yourself.");
    },
    { minRole: "admin" },
  );
}

export async function revokeInvitationAction(
  org: string,
  invitationId: string,
): Promise<ActionResult<undefined>> {
  return mutate(
    org,
    "revokeInvitation",
    async ({ db, orgId }) => {
      const id = uuidSchema.safeParse(invitationId);
      if (!id.success) return fail("That invitation reference isn't valid.");

      const { error } = await db
        .from("invitations")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", id.data)
        .eq("org_id", orgId)
        .is("accepted_at", null);

      if (error) return fail(`That invitation could not be revoked: ${error.message}`);

      await recordAudit(db, orgId, {
        action: "member.invite_revoked",
        targetType: "invitation",
        targetId: id.data,
      });

      revalidatePath(`/${org}/team`);
      return ok(undefined, "Invitation revoked. That link no longer works.");
    },
    { minRole: "admin" },
  );
}

/* ── Join requests (0027) ────────────────────────────────────────────────── */

/**
 * Let somebody in, or don't.
 *
 * Both are thin wrappers: `lib/data/directory.ts` holds the writes and asks
 * `mutate` for `minRole: "admin"`, which matches `0027`'s `join_request_admin`
 * policy. Deciding who may see the pipeline is an administrative act, and a
 * member reaching these gets a sentence rather than a silent no-op.
 *
 * The id is bounded here for the same reason every id crossing this boundary
 * is: a tampered value becomes a message instead of Postgres error `22P02`.
 */
export async function approveJoinAction(
  org: string,
  requestId: string,
): Promise<ActionResult<undefined>> {
  const parsed = parseInput(uuidSchema, requestId, "request");
  if (!parsed.ok) return fail(parsed.error);

  const result = await approveJoinRequest(org, parsed.value);
  if (result.ok) revalidatePath(`/${org}/team`);
  return result;
}

export async function declineJoinAction(
  org: string,
  requestId: string,
): Promise<ActionResult<undefined>> {
  const parsed = parseInput(uuidSchema, requestId, "request");
  if (!parsed.ok) return fail(parsed.error);

  const result = await declineJoinRequest(org, parsed.value);
  if (result.ok) revalidatePath(`/${org}/team`);
  return result;
}
