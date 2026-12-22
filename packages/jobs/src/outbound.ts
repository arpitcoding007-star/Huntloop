/**
 * What a webhook or a Slack channel is told (0108), and how it is signed.
 *
 * Pure: no database, no network. The handler (`handlers/send-outbound.ts`)
 * claims a delivery, reads the opportunity as it is now, and passes it here.
 *
 * ── What is in a message ──────────────────────────────────────────────────
 *
 * The company and why it is worth a look, and a link back. Never a person:
 * a channel has readers the workspace does not choose one by one, and a name
 * sent there cannot be erased with the contact.
 */
import { createHmac } from "node:crypto";

export const OUTBOUND_EVENTS = ["opportunity.hot", "digest.daily"] as const;
export type OutboundEvent = (typeof OUTBOUND_EVENTS)[number];

export interface OutboundOpportunity {
  id: string;
  company: string;
  domain: string | null;
  priority: string;
  reason: string | null;
  url: string;
}

export interface OutboundDigest {
  date: string;
  workspace: string;
  url: string;
  hot: number;
  warm: number;
  top: OutboundOpportunity[];
}

export type OutboundSubject =
  | { event: "opportunity.hot"; opportunity: OutboundOpportunity }
  | { event: "digest.daily"; digest: OutboundDigest }
  /** An admin pressed "Send a test". Never queued, and names no company. */
  | { event: "test"; workspace: string; url: string };

/** Room for a reason without letting one fill a Slack screen. */
const REASON_MAX = 280;

function clip(text: string | null, max = REASON_MAX): string | null {
  if (!text) return null;
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** Slack's mrkdwn treats these three as markup; everything else is text. */
function slackEscape(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** The JSON a webhook receives. Stable field names: receivers parse this. */
export function webhookBody(deliveryId: string, subject: OutboundSubject, now: Date): string {
  const base = { id: deliveryId, event: subject.event, created_at: now.toISOString() };
  if (subject.event === "opportunity.hot") {
    const o = subject.opportunity;
    return JSON.stringify({
      ...base,
      opportunity: { id: o.id, company: o.company, domain: o.domain, priority: o.priority, reason: clip(o.reason), url: o.url },
    });
  }
  if (subject.event === "test") return JSON.stringify({ ...base, test: { workspace: subject.workspace, url: subject.url } });
  const d = subject.digest;
  return JSON.stringify({
    ...base,
    digest: {
      date: d.date,
      workspace: d.workspace,
      url: d.url,
      hot: d.hot,
      warm: d.warm,
      top: d.top.map((o) => ({ id: o.id, company: o.company, domain: o.domain, priority: o.priority, url: o.url })),
    },
  });
}

/** The body Slack's incoming webhook takes: plain text with links. */
export function slackBody(subject: OutboundSubject): string {
  if (subject.event === "opportunity.hot") {
    const o = subject.opportunity;
    const reason = clip(o.reason);
    const lines = [`*<${o.url}|${slackEscape(o.company)}>* is now a hot opportunity.`];
    if (reason) lines.push(slackEscape(reason));
    return JSON.stringify({ text: lines.join("\n"), unfurl_links: false, unfurl_media: false });
  }
  if (subject.event === "test") {
    const text = `*${slackEscape(subject.workspace)}* is connected. Alerts from <${subject.url}|Huntloop> will arrive here.`;
    return JSON.stringify({ text, unfurl_links: false, unfurl_media: false });
  }
  const d = subject.digest;
  const counts = `${d.hot} hot, ${d.warm} warm`;
  const lines = [`*${slackEscape(d.workspace)}*: ${counts} in the last day. <${d.url}|Open Huntloop>`];
  for (const o of d.top) lines.push(`• <${o.url}|${slackEscape(o.company)}> (${o.priority})`);
  return JSON.stringify({ text: lines.join("\n"), unfurl_links: false, unfurl_media: false });
}

/**
 * `t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body">`. The time is inside
 * what is signed, so a receiver that refuses old timestamps refuses a replay.
 */
export function signature(secret: string, body: string, now: Date): string {
  const t = Math.floor(now.getTime() / 1000);
  const v1 = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
  return `t=${t},v1=${v1}`;
}

/** Only Slack's own incoming-webhook host is accepted for a Slack channel. */
export const SLACK_HOST = "hooks.slack.com";

/**
 * Whether an address may be saved. The private-network check needs DNS and
 * is done separately (`assertFetchable`); this is what the text alone says.
 */
export function checkOutboundTarget(kind: "webhook" | "slack", raw: string): { ok: true; url: URL } | { ok: false; error: string } {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, error: "That is not a web address." };
  }
  if (url.protocol !== "https:") return { ok: false, error: "The address must start with https://." };
  if (url.username || url.password) return { ok: false, error: "Leave the user name and password out of the address." };
  if (url.port && url.port !== "443") return { ok: false, error: "Only the standard https port is allowed." };
  if (raw.trim().length > 2000) return { ok: false, error: "That address is too long." };
  if (kind === "slack" && (url.hostname !== SLACK_HOST || !url.pathname.startsWith("/services/"))) {
    return { ok: false, error: "Use the incoming webhook address Slack gives you, starting https://hooks.slack.com/services/." };
  }
  return { ok: true, url };
}
