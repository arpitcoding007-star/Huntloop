"use server";

import { createHash } from "node:crypto";
import { contactEmail, sendEmail } from "@huntloop/jobs";
import { callerIp } from "../../../lib/caller-ip";
import { contactFormOpen, contactInbox, createContactLimiter } from "../../../lib/contact";
import { CONTACT_TOPICS } from "../../../lib/contact-topics";
import { IDENTITY } from "../../../lib/legal";
import { contactMessageSchema, parseForm } from "../../../lib/validation";

export type ContactState =
  | { ok: true; email: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

const limiter = createContactLimiter();

/** Only an address that is already public is offered as the other way. */
const elsewhere = () => (IDENTITY.contactEmail ? ` You can also write to ${IDENTITY.contactEmail}.` : "");

/**
 * Emails a visitor's message to our own inbox.
 *
 * It writes only to that inbox. There is no "we got your message" email to the
 * visitor, because the address is whatever was typed: a confirmation would let
 * anyone use this form to send our mail to somebody else.
 *
 * "Sent" is said only once the email service has accepted the message.
 */
// public-action: a visitor with no account writes to us; it reaches only our own inbox, and is limited per visitor and per day
export async function sendContactMessage(input: {
  email: string;
  topic: string;
  message: string;
  /** Hidden from people. Something in it means a script filled in every field. */
  extra: string;
}): Promise<ContactState> {
  const parsed = parseForm(contactMessageSchema, input);
  if (!parsed.ok) return { ok: false, error: "Not sent yet. Check the fields marked above.", fieldErrors: parsed.fieldErrors };
  const { email, topic, message, extra } = parsed.value;
  const inbox = contactInbox();
  if (!contactFormOpen() || !inbox || extra) {
    return { ok: false, error: `Your message could not be sent from here.${elsewhere()}` };
  }

  const from = await callerIp();
  if (!limiter.take(from)) {
    return { ok: false, error: `We can't take another message right now. Yours is still here; try again in an hour.${elsewhere()}` };
  }

  const label = CONTACT_TOPICS.find((t) => t.value === topic)!.label;
  const sent = await sendEmail({
    to: inbox,
    replyTo: email,
    ...contactEmail({ topic: label, from: email, message }),
    /* The same words pressed twice, or sent again after a lost answer, arrive once. */
    idempotencyKey: `contact-${createHash("sha256").update(JSON.stringify([email, topic, message])).digest("hex")}`,
    tags: { kind: "contact" },
  });
  if (!sent.ok) {
    limiter.giveBack(from);
    return { ok: false, error: `Your message was not sent. It is still here; try again in a moment.${elsewhere()}` };
  }
  return { ok: true, email };
}
