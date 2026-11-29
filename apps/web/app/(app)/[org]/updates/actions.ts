"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { listFeed } from "../../../../lib/data/feed";
import { currentViewer } from "../../../../lib/data/membership";
import { fail, mutate, ok, type ActionResult } from "../../../../lib/data/org";
import { isExchangeEnabled } from "../../../../lib/exchange/flag";
import { MUTABLE_CATEGORIES, isCategory, splitIds, type FeedItem } from "../../../../lib/notifications/model";
import { orgSlugSchema, parseInput } from "../../../../lib/validation";

/*
 * A person's own notification state. Every role may change it, viewers
 * included (`minRole: "viewer"`): it is about nobody but themselves, and the
 * database functions check the caller and the workspace again (0073).
 */

const idsSchema = z.array(z.string().max(80)).max(200);
const mutedSchema = z.array(z.enum(MUTABLE_CATEGORIES as [string, ...string[]])).max(MUTABLE_CATEGORIES.length);

/** Marks the given feed items read, or all of them when `ids` is null. */
export async function markNotificationsReadAction(org: string, ids: string[] | null): Promise<ActionResult<number>> {
  const slug = parseInput(orgSlugSchema, org, "organisation");
  if (!slug.ok) return fail(slug.error);
  const parsed = ids === null ? null : parseInput(idsSchema, ids, "notifications");
  if (parsed && !parsed.ok) return fail(parsed.error);
  const split = parsed ? splitIds(parsed.value) : null;

  const res = await mutate(
    slug.value,
    "markNotificationsRead",
    async ({ db, orgId }) => {
      let changed = 0;
      if (!split || split.app.length > 0) {
        const { data, error } = await db.rpc("notifications_mark_read", {
          p_org: orgId,
          p_ids: split ? split.app : null,
        });
        if (error) return fail(error.message);
        changed += Number(data ?? 0);
      }
      /* Exchange rows: the ones named (0074), or the whole feed for "Mark all
         read" (0064). Until 0074 is applied the named ones fall back to the
         whole feed, which is what opening one did before. */
      if (isExchangeEnabled() && (!split || split.exchange.length > 0)) {
        if (split) {
          const one = await db.rpc("exchange_mark_notification_read", { p_org: orgId, p_ids: split.exchange });
          if (!one.error) changed += Number(one.data ?? 0);
          else {
            const all = await db.rpc("exchange_mark_notifications_read", { p_org: orgId });
            if (!all.error) changed += Number(all.data ?? 0);
          }
        } else {
          const { data, error } = await db.rpc("exchange_mark_notifications_read", { p_org: orgId });
          if (!error) changed += Number(data ?? 0);
        }
      }
      return ok(changed);
    },
    { minRole: "viewer" },
  );
  if (res.ok) revalidatePath(`/${slug.value}/updates`);
  return res;
}

/** Archives the given feed items. The Exchange's rows are not archived. */
export async function archiveNotificationsAction(org: string, ids: string[]): Promise<ActionResult<number>> {
  const slug = parseInput(orgSlugSchema, org, "organisation");
  if (!slug.ok) return fail(slug.error);
  const parsed = parseInput(idsSchema, ids, "notifications");
  if (!parsed.ok) return fail(parsed.error);
  const { app } = splitIds(parsed.value);
  if (app.length === 0) return ok(0);

  const res = await mutate(
    slug.value,
    "archiveNotifications",
    async ({ db, orgId }) => {
      const { data, error } = await db.rpc("notifications_archive", { p_org: orgId, p_ids: app });
      if (error) return fail(error.message);
      return ok(Number(data ?? 0));
    },
    { minRole: "viewer" },
  );
  if (res.ok) revalidatePath(`/${slug.value}/updates`);
  return res;
}

/** Which categories this person hears nothing about. Settings → You. */
export async function setMutedCategoriesAction(org: string, categories: string[]): Promise<ActionResult<null>> {
  const slug = parseInput(orgSlugSchema, org, "organisation");
  if (!slug.ok) return fail(slug.error);
  const parsed = parseInput(mutedSchema, categories, "categories");
  if (!parsed.ok) return fail(parsed.error);

  const res = await mutate(
    slug.value,
    "setMutedCategories",
    async ({ db, orgId }) => {
      const { error } = await db.rpc("notifications_set_muted", { p_org: orgId, p_categories: parsed.value });
      if (error) return fail(error.message);
      return ok(null);
    },
    { minRole: "viewer" },
  );
  if (res.ok) revalidatePath(`/${slug.value}/settings/you`);
  return res;
}

const feedQuerySchema = z.object({
  category: z.string().max(32).optional(),
  unread: z.boolean().optional(),
});

/** The bell's popover: the newest 30, read when it opens. Any member. */
export async function listFeedAction(
  org: string,
  query: { category?: string; unread?: boolean },
): Promise<ActionResult<FeedItem[]>> {
  const slug = parseInput(orgSlugSchema, org, "organisation");
  if (!slug.ok) return fail(slug.error);
  const parsed = parseInput(feedQuerySchema, query, "filter");
  if (!parsed.ok) return fail(parsed.error);
  if (!(await currentViewer(slug.value))) return fail("You are not a member of this organisation.");
  const category = isCategory(parsed.value.category) ? parsed.value.category : undefined;
  const { data } = await listFeed(slug.value, { category, unread: parsed.value.unread, limit: 30 });
  return ok(data);
}
