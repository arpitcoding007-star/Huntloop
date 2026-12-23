/**
 * `sync_mailbox` — read what has arrived, and work out what it is a reply to.
 *
 * ── Matching, in the order the signals are trustworthy ───────────────────
 *
 *   1. Provider thread id. Both Gmail and Graph thread on their own side, and
 *      when they say two messages are one conversation they are right.
 *   2. `In-Reply-To` against a `Message-ID` we recorded when sending. Works
 *      across providers and survives a reply arriving at a different mailbox.
 *   3. The sender's address against a thread's participants. The weakest, and
 *      it is here because the first two both fail on a reply sent from a
 *      phone that started a new message rather than replying — which is
 *      common, and which is still a person answering.
 *
 * A message that matches none of these is stored as an inbound message with no
 * thread, and the model never reads it (AI-103). It is not discarded: an unmatched reply is still a human being
 * answering, and the inbox shows it. Silently dropping it would make the
 * product look like it loses mail, which is the one thing an inbox cannot do.
 *
 * ── What a reply does ────────────────────────────────────────────────────
 *
 * Stops the sequence, moves the opportunity to `replied`, records an outcome
 * for the learning loop, and — where the classification says so — suppresses
 * the address or marks it undeliverable. §78: a reply is the signal the whole
 * campaign exists to produce, and a sequence that keeps sending after one is
 * the single most damaging bug this system can have.
 */
import { must, mustSave, optional, trySave } from "@huntloop/db/read";
import { classifyReply, type ReplyClassification } from "@huntloop/ai";
import { AiUnavailable, runForOrg } from "../ai.ts";
import { MailboxUnavailable, authorize, type IncomingMessage } from "../mailbox/index.ts";
import { preclassify } from "../mailbox/preclassify.ts";
import { statusAfterReply } from "@huntloop/db/contact";
import type { OrgScope } from "../scope.ts";
import type { JobContext, JobOutcome } from "../registry.ts";

export interface SyncPayload {
  mailboxId: string;
}

export async function syncMailbox(ctx: JobContext): Promise<JobOutcome> {
  const { scope, payload } = ctx;
  const mailboxId = String(payload.mailboxId ?? "");
  if (!mailboxId) {
    return { ok: false, permanent: true, error: "sync_mailbox: no mailboxId in payload." };
  }

  let mailbox;
  try {
    mailbox = await authorize(scope, mailboxId);
  } catch (e) {
    if (e instanceof MailboxUnavailable) return { ok: true, result: { skipped: e.message } };
    throw e;
  }

  let sync;
  try {
    sync = await mailbox.provider.sync(mailbox.accessToken, mailbox.syncCursor);
  } catch (e) {
    const reason = e instanceof Error ? e.message : String(e);
    await trySave(scope.update("mailboxes", { last_error: reason.slice(0, 1000) }).eq("id", mailboxId), "why a mailbox could not be read");
    return { ok: false, error: reason };
  }

  let stored = 0;
  let matched = 0;
  let replies = 0;
  let unmatched = 0;
  let skippedClassification: string | null = null;

  for (const incoming of sync.messages) {
    /* Our own sends come back through the sync on some providers. Storing them
       would create a second row for a message already recorded, and — worse —
       classify our own copy as a reply. */
    if (incoming.from === mailbox.email.toLowerCase()) continue;

    const { data: existing } = await must<any>(
      scope
        .select("messages", "id")
        .eq("provider_message_id", incoming.providerMessageId)
        .maybeSingle(),
      "the messages already stored",
    );
    /* Stored and acted on. One stored by a run that stopped before it was
       acted on (an opt-out not written down, a sequence not ended) is taken up
       again from here: skipped, it would never be. */
    if (existing && (await handled(scope, String(existing.id)))) continue;

    const threadId = await matchThread(ctx, mailboxId, incoming);
    /* Asked before the reply is stored. Once it is, the next sync skips it, so
       a failure after that would leave the sequence writing to somebody who
       has answered. */
    const opportunityId = threadId ? await opportunityFor(ctx, threadId) : null;
    if (threadId) matched++;

    let messageId = existing ? String(existing.id) : null;
    if (!messageId) {
      const { data: row, error: storeError } = await scope
        .insert("messages", {
          thread_id: threadId,
          mailbox_id: mailboxId,
          direction: "inbound",
          subject: incoming.subject,
          body_text: incoming.text,
          from_email: incoming.from,
          to_email: incoming.to,
          message_id_header: incoming.messageIdHeader,
          in_reply_to: incoming.inReplyTo,
          provider_message_id: incoming.providerMessageId,
          // Inbound: the send time is when *they* sent it, which is what the
          // inbox orders by and what "2h ago" means to the person reading it.
          sent_at: incoming.receivedAt,
        })
        .select("id")
        .maybeSingle();

      /* 23505: another sync stored it first. Anything else is a reply that was
         not kept, and going on would move the cursor past it for good. */
      if (storeError && storeError.code !== "23505") throw new Error(`sync_mailbox: a message could not be stored: ${storeError.message}`);
      if (!row) continue;
      messageId = String(row.id);
      stored++;
    }

    /* Opt-outs and bounces first, by rule (P0-1): a request to stop is
       honoured with no API key, no quota and no model outage in the way. */
    let classification: ReplyClassification | null = preclassify(incoming);
    /* AI-103: the model reads only replies on threads we started. The sync
       reads the whole inbox, and an unmatched message is somebody's other
       mail: classifying it spent the month's model runs on newsletters and
       sent unrelated correspondence to a model provider. It is stored and
       shown, unclassified, like any message nobody labelled. */
    if (!threadId && !classification) unmatched++;
    if (!classification && !skippedClassification && threadId) {
      try {
        const ourMessage = threadId ? await lastOutbound(ctx, threadId) : null;
        const run = await runForOrg(scope, classifyReply, {
          subject: incoming.subject,
          body: incoming.text,
          ourMessage,
        });
        classification = run.output;
      } catch (e) {
        if (e instanceof AiUnavailable) {
          /* Stop asking — every remaining message fails the same way for the
             same deployment-level reason. The messages are still stored and
             still visible; they are unclassified, and the inbox says so
             rather than showing a label nobody produced. */
          skippedClassification = e.message;
        }
      }
    }

    /* AI-009: an inbound message nobody could classify is still somebody
       answering. Any classification failure — a timeout, a refusal, no key —
       parks the sequence on that thread, so the next step never lands on top
       of a reply nobody read. Parked, not stopped (PANEL-309): a person who
       reads it and finds a machine answered can resume it under Outreach, and
       an approved message waits rather than being withdrawn. */
    if (!classification && threadId) {
      if (opportunityId) {
        await mustSave(
          scope
            .update("enrollments", {
              status: "parked",
              parked_reason: "They replied, and the reply could not be classified automatically. Read it in the inbox, then resume or stop the sequence.",
              next_action_at: null,
            })
            .eq("opportunity_id", opportunityId)
            .eq("status", "active"),
          "the pause after their reply",
        );
      }
    }

    if (classification) {
      await applyClassification(ctx, {
        messageId,
        threadId,
        opportunityId,
        from: incoming.from,
        classification,
      });
      if (["positive", "neutral", "negative", "wrong_person"].includes(classification.label)) {
        replies++;
      }
    }
  }

  /* OUT-202: "fresh" only once the provider had nothing left unread. A
     partial sync keeps its cursor and leaves the freshness gate closed, so a
     sequence step waits rather than sending past an unread reply. */
  await mustSave(
    scope
      .update("mailboxes", {
        sync_cursor: sync.cursor,
        ...(sync.complete === false ? {} : { last_sync_at: new Date().toISOString() }),
        last_error: null,
      })
      .eq("id", mailboxId),
    "how far the mailbox was read",
  );

  return {
    ok: true,
    result: {
      fetched: sync.messages.length,
      stored,
      matched,
      replies,
      ...(unmatched ? { unmatched_unclassified: unmatched } : {}),
      ...(skippedClassification ? { classification_skipped: skippedClassification } : {}),
    },
  };
}

/* ── Matching ────────────────────────────────────────────────────────────── */

async function matchThread(
  ctx: JobContext,
  mailboxId: string,
  incoming: IncomingMessage,
): Promise<string | null> {
  const { scope } = ctx;

  // 1. The provider's own answer.
  if (incoming.providerThreadId) {
    const { data } = await must<any>(
      scope
        .select("threads", "id")
        .eq("mailbox_id", mailboxId)
        .eq("provider_thread_id", incoming.providerThreadId)
        .maybeSingle(),
      "the conversation this answers",
    );
    if (data) return String(data.id);
  }

  // 2. The header chain, which crosses mailboxes and providers.
  if (incoming.inReplyTo) {
    const { data } = await must<any>(
      scope
        .select("messages", "thread_id")
        .eq("message_id_header", incoming.inReplyTo)
        .not("thread_id", "is", null)
        .maybeSingle(),
      "the conversation this answers",
    );
    if (data?.thread_id) return String(data.thread_id);
  }

  /* 3. The sender, against threads this mailbox has open with them. Ordered
     newest-first and limited to one, because a person we have emailed twice
     has two threads and the recent one is the conversation they are in.

     Deliberately last and deliberately narrow: matching on address alone
     would attach an unrelated email from the same person to whichever thread
     happened to be found. Restricting to open threads on this mailbox is what
     keeps that acceptable. */
  const { data: byParticipant } = await must<any>(
    scope
      .select("threads", "id")
      .eq("mailbox_id", mailboxId)
      .eq("status", "open")
      .contains("participants", [incoming.from])
      .order("last_message_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    "the conversation this answers",
  );

  return byParticipant ? String(byParticipant.id) : null;
}

async function lastOutbound(ctx: JobContext, threadId: string): Promise<string | null> {
  const { data } = await optional<any>(
    ctx.scope
      .select("messages", "body_text")
      .eq("thread_id", threadId)
      .eq("direction", "outbound")
      .not("sent_at", "is", null)
      .order("sent_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    "our last message on this conversation",
  );
  return data?.body_text ?? null;
}

/* ── What a classification changes ───────────────────────────────────────── */

/**
 * What a classified reply does to the rest of the system.
 *
 * Exported for the test suite, and only for it — nothing else imports this.
 * The same reason `groundableClaims` and `citableClaims` are exported from the
 * AI tasks: the branch that stops a sequence when somebody replies is the one
 * §78 calls the most damaging bug this product can have, and reaching it
 * through the whole handler means reaching it through a model call, which the
 * test suite deliberately cannot make.
 */
interface Classified {
  messageId: string;
  threadId: string | null;
  /** The thread's opportunity, when the caller already read it. */
  opportunityId?: string | null;
  from: string;
  classification: ReplyClassification;
}

export async function applyClassification(ctx: JobContext, input: Classified): Promise<void> {
  await actOn(ctx, input);
  /* Last, because it is what `handled` looks for: a reply with an event has
     had everything below done for it. */
  const { label, summary, confidence } = input.classification;
  await mustSave(
    ctx.scope.insert("message_events", {
      message_id: input.messageId,
      kind: label === "bounce" ? "bounced" : label === "unsubscribe" ? "unsubscribed" : "replied",
      payload: { label, summary, confidence },
    }),
    "what happened to a reply",
  );
}

/** Whether a stored message was already acted on. */
async function handled(scope: OrgScope, messageId: string): Promise<boolean> {
  const { data } = await must<any>(
    scope.select("message_events", "id").eq("message_id", messageId).limit(1).maybeSingle(),
    "whether a reply was already acted on",
  );
  return Boolean(data);
}

async function actOn(ctx: JobContext, input: Classified): Promise<void> {
  const { scope } = ctx;
  const { label, summary, needsHuman } = input.classification;

  if (input.threadId) {
    await mustSave(
      scope
        .update("threads", {
          classification: label,
          last_message_at: new Date().toISOString(),
          /* An auto-reply does not reopen a closed thread and does not keep an
             open one at the top of somebody's list. `needsHuman` is the field
             that decides what a person sees, and the classifier is explicit that
             a machine answering is never that. */
          ...(needsHuman ? { status: "open" } : {}),
        })
        .eq("id", input.threadId),
      "how a reply was read",
    );
  }

  /* A bounce is a fact about the address, and the most useful one this system
     ever learns: it stops every future send to it, across every campaign. */
  if (label === "bounce") {
    /* OUT-005. A bounce comes *from* mailer-daemon@…; the address that failed
       is the one we sent to. This marked the daemon undeliverable and left
       the prospect's address live, so the next step mailed it again. */
    const bounced = await bouncedRecipient(scope, input.threadId);
    if (bounced) {
      await mustSave(
        scope
          .update("contact_points", { verification_status: "undeliverable" })
          .eq("kind", "email")
          .eq("value", bounced),
        "that an address bounced",
      );
      await mustSave(
        scope.upsert(
          "suppressions",
          { kind: "email", value: bounced, reason: summary.slice(0, 500), source: "bounce" },
          { onConflict: "org_id,kind,value", ignoreDuplicates: true },
        ),
        "that an address bounced",
      );
    }
  }

  /* The other half of that fact: an answer from the address proves it
     receives mail. Recorded on this workspace's own copy only; a signal from
     one workspace's mailbox never changes another's records. */
  if (label !== "bounce") await confirmByReply(scope, input.from);

  if (label === "unsubscribe") {
    await mustSave(
      scope.upsert(
        "suppressions",
        {
          kind: "email",
          value: input.from,
          reason: summary.slice(0, 500),
          source: "reply",
        },
        { onConflict: "org_id,kind,value", ignoreDuplicates: true },
      ),
      "their request not to be contacted",
    );
  }

  /* An out-of-office is not an answer and must not stop a sequence — the
     person is back next week and the follow-up is the point. Everything else
     from a human does stop it. */
  if (label === "out_of_office") return;

  /* `0017`'s cadence rule: a reply lifts the minimum gap between messages.
     Recorded here rather than in the enrollment branch below, because a person
     who answers is a person we may answer back whether or not the thread ever
     resolved to an opportunity — and the caps exist to stop cold outreach, not
     conversation.

     Deliberately after the `out_of_office` return and skipping bounces: an
     autoresponder and a mail server are not somebody replying, and letting
     either lift the cap would make the machine's answer the reason we sent
     again sooner. */
  if (label !== "bounce" && label !== "unsubscribe") {
    await trySave(scope.rpc("record_contact_reply", { p_org: scope.orgId, p_email: input.from }), "that this person answered");
  }

  const opportunityId =
    input.opportunityId !== undefined ? input.opportunityId : input.threadId ? await opportunityFor(ctx, input.threadId) : null;

  /* What they said they need or object to (0042, §16.3-I) — one short
     statement each, citing this message. Kept even without an opportunity:
     a stated need is worth counting whoever said it. */
  const demand = input.classification.demand ?? [];
  if (demand.length) {
    let companyId: string | null = null;
    if (opportunityId) {
      const { data: opp } = await optional<any>(scope.select("opportunities", "company_id").eq("id", opportunityId).maybeSingle(), "the company of a reply");
      companyId = opp?.company_id ? String(opp.company_id) : null;
    }
    await trySave(
      scope.upsert(
        "demand_signals",
        demand.map((d) => ({
          kind: d.kind,
          statement: d.statement,
          source_type: "reply",
          source_id: input.messageId,
          opportunity_id: opportunityId,
          company_id: companyId,
          claim_kind: "inference",
        })),
        { onConflict: "org_id,source_type,source_id,statement", ignoreDuplicates: true },
      ),
      "what a reply asked for",
    );
  }

  if (!opportunityId) return;

  await mustSave(
    scope
      .update("enrollments", {
        status: "stopped",
        parked_reason: `They replied: ${summary}`.slice(0, 500),
        next_action_at: null,
      })
      .eq("opportunity_id", opportunityId)
      .eq("status", "active"),
    "the end of the sequence they answered",
  );

  if (label === "bounce") return;

  await mustSave(
    scope
      .update("opportunities", { status: "replied" })
      .eq("id", opportunityId)
      .in("status", ["contacted", "assigned", "qualified"]),
    "that they replied",
  );

  /* The learning loop's raw material (`0004`). `positive` is recorded as its
     own outcome kind because "they answered" and "they answered warmly" are
     the two things a campaign's performance is actually measured on, and
     collapsing them loses the one that matters. */
  await mustSave(
    scope.insert("outcomes", {
      opportunity_id: opportunityId,
      kind: label === "positive" ? "positive" : "reply",
      occurred_at: new Date().toISOString(),
    }),
    "the result of a reply",
    { repeatIsFine: true },
  );
}

async function opportunityFor(ctx: JobContext, threadId: string): Promise<string | null> {
  const { data } = await must<any>(
    ctx.scope
      .select("threads", "opportunity_id")
      .eq("id", threadId)
      .maybeSingle(),
    "the opportunity of this conversation",
  );
  return data?.opportunity_id ?? null;
}

/** The recipient of our latest outbound message on this thread — the address a bounce is about. */
/**
 * Marks this workspace's copies of a replying address deliverable
 * (`statusAfterReply`). Best effort: a failed read or write leaves the
 * address as it was and never stops the rest of the reply's handling.
 */
async function confirmByReply(scope: OrgScope, from: string | null | undefined): Promise<void> {
  const email = from?.trim().toLowerCase();
  if (!email || !email.includes("@")) return;
  const { data, error } = await scope
    .select("contact_points", "id, verification_status")
    .eq("kind", "email")
    .eq("value", email)
    .is("deleted_at", null);
  if (error || !Array.isArray(data)) return;
  const ids = (data as { id: string; verification_status: string | null }[])
    .filter((p) => statusAfterReply(p.verification_status) !== null)
    .map((p) => p.id);
  if (!ids.length) return;
  await trySave(
    scope
      .update("contact_points", { verification_status: "deliverable", verified_at: new Date().toISOString() })
      .in("id", ids),
    "that an address works",
  );
}

async function bouncedRecipient(scope: OrgScope, threadId: string | null | undefined): Promise<string | null> {
  if (!threadId) return null;
  const { data } = await optional<any>(
    scope
      .select("messages", "to_email")
      .eq("thread_id", threadId)
      .eq("direction", "outbound")
      .not("sent_at", "is", null)
      .order("sent_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    "who a bounced message was for",
  );
  const to = (data as { to_email?: string | null } | null)?.to_email;
  return to ? String(to).toLowerCase() : null;
}
