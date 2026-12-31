import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail } from "lucide-react";
import { Group } from "@huntloop/ui";
import { currentViewer } from "../../../../../lib/data/membership";
import {
  listMailboxDomains,
  type DomainReport,
  type MailboxDomainRow,
} from "../../../../../lib/data/mailbox-domains";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { sentenceCase } from "../../../../../lib/sentence-case";
import { DemoFigures } from "../../DemoFigures";

/**
 * Mailboxes: where mail goes out from, how much of today's limit is used, and
 * whether inboxes will trust it (the daily `check_mailbox_domain` result, each
 * record in plain words). Connecting and pausing stay in Drafts & campaigns,
 * where they already work.
 */
const CHECKS: { key: "mx" | "spf" | "dkim" | "dmarc"; label: string; means: string }[] = [
  { key: "mx", label: "MX", means: "The domain can receive mail, so replies reach you." },
  { key: "spf", label: "SPF", means: "Lists which servers may send as this domain." },
  { key: "dkim", label: "DKIM", means: "Signs each message so inboxes can tell it wasn't altered." },
  { key: "dmarc", label: "DMARC", means: "Tells inboxes what to do with mail that fails the checks above." },
];

function passed(report: DomainReport, key: (typeof CHECKS)[number]["key"]): boolean {
  return key === "dkim" ? report.dkim !== null : report[key];
}

const WORD = { pass: "Yes.", warn: "Mostly.", fail: "Not yet." } as const;

export default async function MailboxesPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const { data: rows, source } = await listMailboxDomains(org);
  const domains = new Map<string, MailboxDomainRow[]>();
  for (const row of rows) {
    const domain = row.report?.domain ?? row.email.split("@")[1] ?? row.email;
    domains.set(domain, [...(domains.get(domain) ?? []), row]);
  }

  return (
    <>
      {source !== "live" && <DemoFigures what="Mailboxes are read from a connected workspace; this deployment has none, so nothing is shown." />}

      <div className="c-list">
        {rows.map((b) => {
          const full = b.sentToday >= b.dailyLimit;
          const [dot, word] = STATUS[b.status] ?? ["bg-fg-muted", sentenceCase(b.status)];
          return (
            <div key={b.id} className="c-li !min-h-[92px]">
              <span aria-hidden className="c-gi !size-10 !rounded-[11px]" style={{ background: "var(--hl-tile-1)" }}>
                <Mail className="size-[23px]" strokeWidth={2} />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-[9px]">
                <p className="flex items-center gap-3">
                  <span className="truncate font-semibold">{b.email}</span>
                  <span className="c-sm c-sec c-st ml-auto">
                    <i aria-hidden className={`c-dot ${dot}`} />
                    {word}
                  </span>
                </p>
                <span aria-hidden className="c-bar">
                  <i style={{ width: `${Math.min(100, (b.sentToday / Math.max(1, b.dailyLimit)) * 100)}%`, background: full ? "var(--hl-dot-warm)" : undefined }} />
                </span>
                <p className="c-sm c-sec">{full ? `${b.sentToday} of ${b.dailyLimit} sent. Full until tomorrow.` : `${b.sentToday} of ${b.dailyLimit} sent today`}</p>
              </div>
            </div>
          );
        })}
        {rows.length === 0 && <p className="c-li c-sec">No mailbox yet. Huntloop can find companies and write drafts without one; sending needs one.</p>}
        {/* Connecting, pausing and removing already work there, so this leads there. */}
        <Link href={`/${org}/outreach`} className="c-li hl-focusable text-brand-text">
          {rows.length === 0 ? "Connect a mailbox" : "Connect, pause or remove a mailbox"}
        </Link>
      </div>

      <Group title="Sending rules" note="When and how much Huntloop sends is under Sending rules.">
        {RULES.map((r) => (
          <div key={r.title} className="c-fld !min-h-[62px]">
            <div className="min-w-0 flex-1">
              <p>{r.title}</p>
              <p className="c-sm c-sec">{r.detail}</p>
            </div>
            {/* Not a switch: nobody can turn these off. */}
            <span className="c-sm c-sec shrink-0">Always on</span>
          </div>
        ))}
        <Link href={`/${org}/settings/sending`} className="c-li hl-focusable text-brand-text">
          Open sending rules
        </Link>
      </Group>

      {[...domains.entries()].map(([domain, boxes]) => {
        const report = boxes.find((b) => b.report)?.report ?? null;
        const checkedAt =
          boxes
            .map((b) => b.checkedAt)
            .filter((v): v is string => Boolean(v))
            .sort()
            .at(-1) ?? null;
        return (
          <Group
            key={domain}
            title={`Will inboxes trust ${domain}?${report?.status ? ` ${WORD[report.status]}` : ""}`}
            note={
              checkedAt
                ? `Checked ${new Date(checkedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })}, and again every day. These are DNS records, changed wherever the domain is registered.`
                : "Not checked yet. The first check runs within a day of connecting."
            }
          >
            {report ? (
              <>
                {CHECKS.map((c) => {
                  const ok = passed(report, c.key);
                  return (
                    <div key={c.key} className="c-li !min-h-[52px]">
                      <i aria-hidden className={`c-dot ${ok ? "bg-dot-good" : "bg-dot-hot"}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block">{c.label}</span>
                        <span className="c-sm c-sec block">{c.means}</span>
                      </span>
                      <span className="c-sec shrink-0">{ok ? (c.key === "dkim" ? `Found (${report.dkim})` : "Found") : "Missing"}</span>
                    </div>
                  );
                })}
                {report.problems.map((p) => (
                  <p key={p} className="c-li !min-h-[52px]">
                    <span>
                      <span className="font-semibold">To fix: </span>
                      {p}
                    </span>
                  </p>
                ))}
              </>
            ) : (
              <p className="c-li c-sec">Waiting for its first check.</p>
            )}
          </Group>
        );
      })}
    </>
  );
}

const STATUS: Record<string, [dot: string, word: string]> = {
  active: ["bg-dot-good", "Connected"],
  connected: ["bg-dot-good", "Connected"],
  warming: ["bg-dot-good", "Warming up"],
  paused: ["bg-fg-muted", "Paused"],
  error: ["bg-dot-hot", "Needs you"],
  disconnected: ["bg-dot-hot", "Disconnected"],
};
const RULES = [
  { title: "Ask before the first message", detail: "Nothing goes to anyone new without a person" },
  { title: "Stop when someone replies", detail: "The rest of the sequence ends for them" },
  { title: "Never write to someone who opted out", detail: "Every message carries a way to" },
];

export const metadata = routeMetadata("settings.mailboxes");
