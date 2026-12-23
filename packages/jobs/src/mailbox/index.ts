/**
 * Getting a usable access token for a mailbox row.
 *
 * ── The refresh, and where it belongs ────────────────────────────────────
 *
 * An access token lives about an hour. Every send and every sync therefore
 * starts by asking "is this still valid, and if not, can I get a new one?",
 * and the answer has to be written back — otherwise every call refreshes,
 * which is both slow and a good way to be rate-limited by the provider.
 *
 * That makes this the one place that decrypts a token, and the one place that
 * writes an encrypted one. Every caller works against `authorize()` and never
 * touches `oauth_token_enc` directly, so a handler cannot accidentally hold a
 * decrypted refresh token or store a plain one.
 *
 * ── Why a failed refresh disconnects the mailbox ─────────────────────────
 *
 * Because it is not transient. A refresh token stops working when the user
 * revokes access, changes their password, or an admin removes the app — and
 * none of those resolve by waiting. Marking the row `disconnected` is what
 * makes the outreach screen say "reconnect this mailbox" instead of showing a
 * healthy mailbox whose every send fails.
 */
import { must, trySave } from "@huntloop/db/read";
import { decryptSecret, encryptSecret, rotateSecret } from "@huntloop/db";
import type { OrgScope } from "../scope.ts";
import { gmail } from "./gmail.ts";
import { outlook } from "./outlook.ts";
import type { MailboxProvider, ProviderId } from "./provider.ts";

export * from "./provider.ts";
export { gmail } from "./gmail.ts";
export { outlook } from "./outlook.ts";

export function providerFor(id: string): MailboxProvider {
  if (id === "gmail") return gmail;
  if (id === "outlook") return outlook;
  throw new Error(
    `${id} is not a mailbox provider this product implements. SMTP has no way ` +
      `to read replies, so a mailbox connected that way would send into a ` +
      `thread nobody could follow.`,
  );
}

export class MailboxUnavailable extends Error {
  readonly mailboxId: string;

  constructor(mailboxId: string, reason: string) {
    super(reason);
    this.name = "MailboxUnavailable";
    this.mailboxId = mailboxId;
  }
}

export interface AuthorizedMailbox {
  id: string;
  email: string;
  provider: MailboxProvider;
  accessToken: string;
  syncCursor: string | null;
  /** When the inbox was last read; null if never. Sequence sends wait for a fresh read. */
  lastSyncAt: string | null;
  dailyLimit: number;
}

/**
 * A mailbox with a token that is good right now.
 *
 * Refreshes with two minutes to spare. A token that expires mid-request is a
 * 401 in the middle of a send, and the send is the one operation here that
 * must not be retried blindly — a retry after a partial success sends twice.
 */
export async function authorize(
  scope: OrgScope,
  mailboxId: string,
): Promise<AuthorizedMailbox> {
  const { data: row, error } = await scope
    .select(
      "mailboxes",
      "id, email, provider, status, oauth_token_enc, refresh_token_enc, token_expires_at, sync_cursor, daily_limit, last_sync_at",
    )
    .eq("id", mailboxId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) throw new MailboxUnavailable(mailboxId, `That mailbox could not be read: ${error.message}`);
  if (!row) throw new MailboxUnavailable(mailboxId, "That mailbox no longer exists.");
  if (row.status !== "connected") {
    throw new MailboxUnavailable(
      mailboxId,
      `${row.email} is ${row.status}. Reconnect it before anything can be sent from it.`,
    );
  }

  /* OUT-003: a token sealed with the previous key is written back under the
     current one, so a key rotation finishes as mailboxes are used. */
  const rotated = {
    oauth_token_enc: rotateSecret(row.oauth_token_enc ? String(row.oauth_token_enc) : null),
    refresh_token_enc: rotateSecret(row.refresh_token_enc ? String(row.refresh_token_enc) : null),
  };
  if (rotated.oauth_token_enc || rotated.refresh_token_enc) {
    await trySave(
      scope
        .update("mailboxes", {
          ...(rotated.oauth_token_enc ? { oauth_token_enc: rotated.oauth_token_enc } : {}),
          ...(rotated.refresh_token_enc ? { refresh_token_enc: rotated.refresh_token_enc } : {}),
        })
        .eq("id", mailboxId),
      "a mailbox’s token under the new key",
    );
  }

  const provider = providerFor(String(row.provider));
  const expiresAt = row.token_expires_at ? new Date(String(row.token_expires_at)) : null;
  const stillGood = expiresAt !== null && expiresAt.getTime() - Date.now() > 120_000;

  if (stillGood && row.oauth_token_enc) {
    return {
      id: String(row.id),
      email: String(row.email),
      provider,
      accessToken: decryptSecret(String(row.oauth_token_enc)),
      syncCursor: row.sync_cursor ?? null,
      lastSyncAt: row.last_sync_at ? String(row.last_sync_at) : null,
      dailyLimit: Number(row.daily_limit ?? 0),
    };
  }

  if (!row.refresh_token_enc) {
    await disconnect(
      scope,
      mailboxId,
      "This mailbox has no refresh token, so its access cannot be renewed. Reconnect it.",
    );
    throw new MailboxUnavailable(mailboxId, `${row.email} needs reconnecting.`);
  }

  let refreshed;
  try {
    refreshed = await provider.refresh(decryptSecret(String(row.refresh_token_enc)));
  } catch (e) {
    const reason = e instanceof Error ? e.message : String(e);
    /* OUT-012: only the provider saying the grant is no good — a 400 or 401
       from its token endpoint — means a person has to reconnect. A timeout or
       a 5xx is the provider's weather; disconnecting on it stopped every
       mailbox in the org during one outage. Those stay a retryable error. */
    if (!isRevokedGrant(reason)) {
      await trySave(scope.update("mailboxes", { last_error: reason.slice(0, 1000) }).eq("id", mailboxId), "why a mailbox could not be renewed");
      throw new Error(`${row.email} could not be renewed just now and will be retried: ${reason}`);
    }
    await disconnect(scope, mailboxId, reason);
    throw new MailboxUnavailable(
      mailboxId,
      `${row.email} could not be renewed and has been marked disconnected: ${reason}`,
    );
  }

  await trySave(
    scope
      .update("mailboxes", {
        oauth_token_enc: encryptSecret(refreshed.accessToken),
        // Google omits the refresh token on a refresh. Storing null over the one
        // we have would break the mailbox permanently, one hour later.
        ...(refreshed.refreshToken
          ? { refresh_token_enc: encryptSecret(refreshed.refreshToken) }
          : {}),
        token_expires_at: refreshed.expiresAt.toISOString(),
        last_error: null,
      })
      .eq("id", mailboxId),
    "a mailbox’s renewed token",
  );

  return {
    id: String(row.id),
    email: String(row.email),
    provider,
    accessToken: refreshed.accessToken,
    syncCursor: row.sync_cursor ?? null,
    lastSyncAt: row.last_sync_at ? String(row.last_sync_at) : null,
    dailyLimit: Number(row.daily_limit ?? 0),
  };
}

export async function disconnect(
  scope: OrgScope,
  mailboxId: string,
  reason: string,
): Promise<void> {
  await trySave(
    scope
      .update("mailboxes", { status: "disconnected", last_error: reason.slice(0, 1000) })
      .eq("id", mailboxId),
    "that a mailbox is disconnected",
  );
}

/**
 * Which mailbox should send this message.
 *
 * The one with the most allowance left today, among those that are connected
 * and have any. Spreading sends across mailboxes rather than exhausting one at
 * a time is a deliverability decision, not a load-balancing one: a domain
 * whose entire day's volume comes from one address at 09:00 looks like exactly
 * what it is.
 *
 * Returns null when every mailbox is full, which is a normal end to a day's
 * sending and is reported as one — the enrollment is parked until tomorrow
 * rather than failed.
 */
export async function pickMailbox(scope: OrgScope): Promise<string | null> {
  const { data } = await must<any>(
    scope
      .select("mailboxes", "id, daily_limit, sent_today, sent_today_on, warmup_started_at, warmup_target")
      .eq("status", "connected")
      .is("deleted_at", null),
    "your mailboxes",
  );

  const today = new Date().toISOString().slice(0, 10);
  /* Cast once, here: `scope.select` returns PostgREST's untyped row bag (see the
     note on `Query` in scope.ts), and one annotated boundary is what lets the
     map, filter and sort below infer rather than each taking an `any`. */
  const rows = (data ?? []) as Record<string, unknown>[];
  const candidates = rows
    .map((row) => {
      const usedToday = String(row.sent_today_on ?? "").slice(0, 10) === today
        ? Number(row.sent_today ?? 0)
        : 0;
      /* OUT-010: the same cap `claim_mailbox_send` enforces (0048), so a
         warming mailbox is not picked over a warm one and then refused. */
      return { id: String(row.id), remaining: dailyCap(row) - usedToday };
    })
    .filter((m) => m.remaining > 0)
    .sort((a, b) => b.remaining - a.remaining);

  return candidates[0]?.id ?? null;
}

/** A token-endpoint refusal (400/401: `invalid_grant`, revoked consent), as both adapters word it. */
export function isRevokedGrant(reason: string): boolean {
  return /refused the token request \((400|401)\)/.test(reason) || /invalid_grant/.test(reason);
}

/** `mailbox_daily_cap` (0048) in TypeScript: the limit, lowered during warm-up to 10 + 5 a day. */
export function dailyCap(row: Record<string, unknown>, now: Date = new Date()): number {
  const limit = Number(row.daily_limit ?? 0);
  const target = row.warmup_target == null ? limit : Number(row.warmup_target);
  const started = row.warmup_started_at ? new Date(String(row.warmup_started_at)).getTime() : null;
  const ramp = started === null ? limit : 10 + 5 * Math.max(0, Math.floor((now.getTime() - started) / 86_400_000));
  return Math.min(limit, target, ramp);
}

export type { ProviderId };
