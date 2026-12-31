import { optional } from "@huntloop/db";
import "server-only";
import { cache } from "react";
import { requestUser, requireOrgId } from "./org";
import { getOrganization } from "./organization";
import { listPlans } from "./plans";
import { countDefaultNeedsYou } from "./needs-you";
import { load } from "./source";
import { isExchangeEnabled } from "../exchange/flag";
import { isRenderableAvatar } from "../avatar";
import { countUnread } from "./feed";
import { menuHolds } from "./menu";
import { checkQuota, type Quota } from "./usage";
import type { HoldKey } from "../navigation/registry";
import type { UnreadCounts } from "../notifications/model";

/**
 * What the app shell itself needs to render — as opposed to what any one
 * page needs.
 *
 * The redesigned sidebar ends in a plan readout and an account row, and both
 * are facts about the signed-in session rather than decoration. That is the
 * whole reason this module exists: the alternative was a footer with
 * "Growth plan · 8 / 1,000" typed into JSX, which is a number that can
 * disagree with the product, and the first person to notice the
 * disagreement would be a customer who has just hit a limit the sidebar said
 * they were nowhere near.
 *
 * Everything here is optional on purpose. In demo mode there is no session
 * and no usage, so the fields come back null and the footer renders the
 * pieces it has rather than inventing the ones it does not — same rule as
 * the `unbuilt` nav flag, applied to data.
 */

export interface ShellChrome {
  /** Display name of the workspace. Falls back to the slug. */
  orgName: string;
  /** e.g. "Growth plan". Null when no plan is resolvable. */
  planLabel: string | null;
  /**
   * The one quota worth putting in permanent chrome. Opportunities, because
   * it is the unit of the product (§1) and the limit a user actually runs
   * into; the rest live on the billing screen where they can be read
   * together. Null when unlimited or unknown — a meter with no maximum is a
   * bar that can only ever be empty.
   */
  quota: { label: string; used: number; limit: number } | null;
  /** The signed-in person. Null in demo mode, where there is nobody. */
  account: { name: string; email: string; avatarUrl: string | null } | null;
  /**
   * Null when it could not be read (PANEL-106): no badge, never a false zero.
   * How many "Needs you" items this person has, with their default filter.
   * The same number the dashboard rail shows, from the same cached call.
   */
  needsYou: number | null;
  /** Opportunities the workspace holds. Null when it could not be read. */
  opportunities: number | null;
  /** Unread notifications for the bell (0073). Null when they could not be read. */
  unread: UnreadCounts | null;
  /** The Exchange section is shown only when the deployment flag is on. */
  exchange: boolean;
  /** What the workspace holds, for the menu. Null shows every page. */
  holds: HoldKey[] | null;
}

/**
 * Cached per request. The org layout renders on every navigation and this is
 * the only caller, but `cache` costs nothing and makes it safe for a page
 * inside the layout to ask the same question without paying twice.
 */
export const getShellChrome = cache(async (orgSlug: string): Promise<ShellChrome> => {
  /* PERF-101: one wave. The badge needs a count, so it uses the count-only
     gather (no context read); the opportunity count runs alongside rather
     than after. */
  const [{ data: org }, { data: plans }, session, needsYou, unread, opportunityCount, metered, holds] = await Promise.all([
    getOrganization(orgSlug),
    listPlans(),
    loadSession(),
    /* A failure here costs the badge, never the shell: chrome renders on every
       page, and a sidebar that threw because a count did would take the whole
       workspace down with it. */
    countDefaultNeedsYou(orgSlug).catch(() => null),
    countUnread(orgSlug).catch(() => null),
    countOpportunities(orgSlug).catch(() => null),
    loadQuota(orgSlug).catch(() => null),
    menuHolds(orgSlug).catch(() => null),
  ]);

  const plan = org?.planId ? plans.find((p) => p.id === org.planId) : undefined;

  return {
    orgName: org?.name ?? orgSlug,
    planLabel: plan ? `${plan.name} plan` : null,
    /* Null for unlimited, and for a count that could not be read: neither is
       a number of opportunities left. */
    quota: org && metered?.limit ? { label: "Opportunities", used: metered.used, limit: metered.limit } : null,
    account: session,
    needsYou,
    opportunities: org ? opportunityCount : null,
    unread,
    exchange: isExchangeEnabled(),
    holds,
  };
});

/**
 * Head count rather than a page of rows: the footer needs the number, and
 * selecting the opportunities themselves to call `.length` on them is the
 * shape of query that is fine at 8 rows and a problem at 10,000.
 *
 * What the workspace holds, for the menu's count. What is left of the plan is
 * `loadQuota` below: a different number, since a plan counts by the month.
 */
async function countOpportunities(orgSlug: string): Promise<number> {
  const { data } = await load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "countOpportunities");

      /* `head: true` sends no rows at all — PostgREST answers with the
         Content-Range header and nothing else. Scoped by `org_id` as well
         as by RLS, because RLS admits every org the caller belongs to and
         this number is about one of them. */
      const { count, error } = await db
        .from("opportunities")
        .select("id", { count: "exact", head: true })
        .eq("org_id", orgId)
        .is("deleted_at", null);

      if (error) throw new Error(`countOpportunities: ${error.message}`);
      return count ?? 0;
    },
    () => 0,
  );
  return data;
}

/**
 * What is left of the plan's opportunities this month, by the function that
 * enforces it, so the line under the person's name, Usage and spend and the
 * refusal itself always agree.
 */
async function loadQuota(orgSlug: string): Promise<Quota | null> {
  const { data } = await load(
    async (db): Promise<Quota | null> => checkQuota(db, await requireOrgId(orgSlug, "loadQuota"), "opportunities"),
    () => null,
  );
  return data;
}

/**
 * The signed-in user, as a name and an address.
 *
 * Supabase puts whatever the identity provider supplied in `user_metadata`,
 * so `full_name` is present for a Google sign-in and absent for an
 * email/password one. The local part of the address is the fallback rather
 * than "User" — it is at least something the person recognises as theirs.
 */
async function loadSession(): Promise<ShellChrome["account"]> {
  const { data } = await load(
    async (db) => {
      const user = await requestUser();
      if (!user?.email) return null;

      const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
      const named = typeof metadata.full_name === "string" ? metadata.full_name.trim() : "";
      /* The profile row holds the name edited in Settings → You and the
         picture (V-18); the sign-in metadata is the fallback. A failed read
         costs the picture, never the menu. */
      const { data: profile } = await optional(
        db
          .from("profiles")
          .select("full_name, avatar_url")
          .eq("id", user.id)
          .maybeSingle(),
        "your profile",
      );
      const edited = typeof profile?.full_name === "string" ? profile.full_name.trim() : "";
      const avatar = typeof profile?.avatar_url === "string" ? profile.avatar_url : null;

      return {
        name: edited || named || user.email.split("@")[0],
        email: user.email,
        avatarUrl: isRenderableAvatar(avatar) ? avatar : null,
      };
    },
    () => null,
  );
  return data;
}
