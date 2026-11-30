import { MIN_SEGMENT } from "../performance/compute";

/**
 * Mailbox health — ML-11.
 *
 * One line per connected mailbox: what the last 30 days of its sends led to,
 * against the lines the mailbox providers draw.
 *
 * ── The lines, and where they come from ──────────────────────────────────
 *
 * COMPLAINT_LINE (0.3%) is a rule: Gmail's and Yahoo's sender requirements
 * (February 2024) ask every sender to keep reported spam under 0.3%, and say
 * to aim for under 0.1%. Past it, mail starts landing in spam.
 *
 * BOUNCE_LINE (2%) is a convention, not a rule: it is the figure deliverability
 * guides converge on for "something is wrong with this list". It is shown as
 * "watch", never as "over".
 *
 * Separately, sending stops on its own: `bounceHealth` in the send job pauses
 * a mailbox whose bounces pass 5% of its last 14 days of sends
 * (`packages/jobs/src/handlers/send-message.ts`). This line is the earlier
 * warning a person can act on before that happens.
 *
 * ── What a personal mailbox cannot see ───────────────────────────────────
 *
 * Gmail and Outlook do not tell a sender's own mailbox when a recipient
 * presses "Report spam"; only bulk senders on a feedback loop hear about it.
 * So complaints are counted when a `complained` event exists, and otherwise
 * the line says nothing about them rather than printing a reassuring 0%.
 * Opt-outs and negative replies are what this product does see; they are
 * shown beside the rates, without a line of their own, because no provider
 * publishes one.
 *
 * ── Counting ─────────────────────────────────────────────────────────────
 *
 * Sends: outbound messages that left (`sent_at`) from this mailbox. Bounces:
 * a `bounced` event on a send, or a reply the classifier labelled `bounce`
 * (the bounce notice arrives as mail). Opt-outs: an `unsubscribed` event on a
 * send (the one-click link, `record_unsubscribe`) or a reply labelled
 * `unsubscribe`. Negative: a reply labelled `negative`. Below MIN_SEGMENT
 * sends there are counts and no verdict, the rule every rate here follows.
 */

export const COMPLAINT_LINE = 0.003;
export const BOUNCE_LINE = 0.02;
export const HEALTH_DAYS = 30;

export interface MailboxHealthInput {
  /** Sends from the window, each with the kinds of event recorded on it. */
  sends: { mailboxId: string; events: string[] }[];
  /** Replies from the window, with the classifier's label when there is one. */
  replies: { mailboxId: string; label: string | null }[];
}

export type HealthVerdict = "too_few" | "ok" | "watch" | "over";

export interface MailboxHealth {
  sent: number;
  bounced: number;
  optedOut: number;
  negative: number;
  /** null when no complaint was ever reported: unknown, not zero. */
  complained: number | null;
  /** Each ÷ sent, or null below MIN_SEGMENT sends. */
  bounceRate: number | null;
  optOutRate: number | null;
  negativeRate: number | null;
  complaintRate: number | null;
  verdict: HealthVerdict;
}

export function mailboxHealth(input: MailboxHealthInput): Map<string, MailboxHealth> {
  type Tally = { sent: number; bounced: number; optedOut: number; negative: number; complained: number };
  const tally = new Map<string, Tally>();
  const of = (id: string) => {
    let t = tally.get(id);
    if (!t) tally.set(id, (t = { sent: 0, bounced: 0, optedOut: 0, negative: 0, complained: 0 }));
    return t;
  };
  for (const s of input.sends) {
    const t = of(s.mailboxId);
    t.sent++;
    const kinds = new Set(s.events);
    if (kinds.has("bounced")) t.bounced++;
    if (kinds.has("unsubscribed")) t.optedOut++;
    if (kinds.has("complained")) t.complained++;
  }
  for (const r of input.replies) {
    const t = of(r.mailboxId);
    if (r.label === "bounce") t.bounced++;
    else if (r.label === "unsubscribe") t.optedOut++;
    else if (r.label === "negative") t.negative++;
  }

  const out = new Map<string, MailboxHealth>();
  for (const [id, t] of tally) {
    const enough = t.sent >= MIN_SEGMENT;
    const rate = (k: number) => (enough ? k / t.sent : null);
    const complaintRate = t.complained > 0 ? rate(t.complained) : null;
    const bounceRate = rate(t.bounced);
    const verdict: HealthVerdict = !enough
      ? "too_few"
      : complaintRate !== null && complaintRate >= COMPLAINT_LINE
        ? "over"
        : bounceRate !== null && bounceRate >= BOUNCE_LINE
          ? "watch"
          : "ok";
    out.set(id, {
      sent: t.sent,
      bounced: t.bounced,
      optedOut: t.optedOut,
      negative: t.negative,
      complained: t.complained > 0 ? t.complained : null,
      bounceRate,
      optOutRate: rate(t.optedOut),
      negativeRate: rate(t.negative),
      complaintRate,
      verdict,
    });
  }
  return out;
}
