import { IDENTITY } from "./legal";

/**
 * Whether anybody can be reached, and how.
 *
 * Two ways, and either opens /contact:
 *
 *   the form      needs an inbox (`CONTACT_INBOX`, or the published address)
 *                 and product email (Resend) to carry the message to it.
 *   the address   `IDENTITY.contactEmail` in `legal.ts`, printed on the page.
 *
 * `CONTACT_INBOX` is a deployment setting rather than a line in `legal.ts`
 * because this repository is public and the inbox need not be: the form can
 * open before there is an address anybody wants printed on a website.
 *
 * With neither, the page does not exist and nothing links to it. A contact
 * page that cannot deliver a message is worse than none: the visitor writes,
 * waits, and is never answered.
 */
const set = (name: string): string | null => process.env[name]?.trim() || null;

/** Where the form's messages go. Never shown to a visitor. */
export function contactInbox(): string | null {
  return set("CONTACT_INBOX") ?? IDENTITY.contactEmail;
}

export function contactFormOpen(): boolean {
  return Boolean(contactInbox() && set("RESEND_API_KEY") && set("EMAIL_FROM"));
}

/** Whether /contact exists: the page, its links and its sitemap entry all ask this. */
export function contactOpen(): boolean {
  return contactFormOpen() || Boolean(IDENTITY.contactEmail);
}

const HOUR = 3_600_000;
/** A person writes once, and perhaps again to correct it. */
export const PER_VISITOR_PER_HOUR = 3;
/** Every message spends the same daily sending allowance as invitations do. */
export const PER_DAY = 40;

/**
 * How many messages one visitor, and everybody together, may send.
 *
 * Counted in this process's memory. The counters in Postgres need a workspace
 * or belong to paid research, and there is no table for this one. So a restart
 * forgets, and two running copies count separately: it stops a loop or a
 * child's script, not a determined flood. What it guards is an inbox and a
 * sending allowance, never data. Addresses are kept only until they expire and
 * are written nowhere.
 */
export function createContactLimiter(now: () => number = Date.now) {
  let sent: { from: string; at: number }[] = [];
  return {
    /** Takes one place, or says no. */
    take(from: string): boolean {
      const t = now();
      sent = sent.filter((s) => t - s.at < 24 * HOUR);
      const recent = sent.filter((s) => s.from === from && t - s.at < HOUR);
      if (recent.length >= PER_VISITOR_PER_HOUR || sent.length >= PER_DAY) return false;
      sent.push({ from, at: t });
      return true;
    },
    /** Gives the place back when nothing was sent, so a retry is not punished for our fault. */
    giveBack(from: string): void {
      const i = sent.map((s) => s.from).lastIndexOf(from);
      if (i >= 0) sent.splice(i, 1);
    },
  };
}
