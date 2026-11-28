import { findBannedPhrase } from "@huntloop/ai";
import { checkContent } from "@huntloop/jobs";

/**
 * What the person approving a draft should know before they press Approve
 * (ML-4). Two checks that already existed, shown where they were missing:
 *
 *   · The send gate (`packages/jobs/src/gate.ts`): an empty subject or body,
 *     a body over 5,000 characters, a placeholder nobody filled in, HTML, a
 *     link or address at a domain that is not the sender's, the recipient's
 *     or the organisation's own. It runs before every *unattended* send and
 *     holds the message back; at autonomy 0–1 nobody ran it, so the person
 *     approving got no help with exactly the mistakes it catches.
 *   · The banned phrases. `personalize-message.ts` exports the list "so the
 *     same list can be applied to a human-edited draft on the approval
 *     screen", and nothing did. Now it is.
 *
 * Warnings, not refusals. The person approving is the accountable one at
 * these levels, and their own words are theirs to send; the gate still holds
 * an unattended message back, and the AI task still fails on a banned phrase.
 *
 * `allowedDomains` is wider than the gate's at send time: the mailbox is not
 * chosen until then, so every connected mailbox's domain counts here.
 */
export function approverWarnings(input: { subject: string | null; body: string | null; allowedDomains: string[] }): string[] {
  const subject = input.subject ?? "";
  const body = input.body ?? "";
  const warnings = checkContent({ subject, body, allowedDomains: input.allowedDomains });
  const phrase = findBannedPhrase(`${subject}\n${body}`);
  if (phrase) warnings.push(`It says “${phrase}”, a phrase Huntloop’s own drafts are not allowed to use.`);
  return warnings;
}
