import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Note } from "@huntloop/ui";
import { currentViewer } from "../../../../../lib/data/membership";
import {
  listMailboxDomains,
  type DomainReport,
  type MailboxDomainRow,
} from "../../../../../lib/data/mailbox-domains";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { DemoFigures } from "../../DemoFigures";

/**
 * Mailboxes & domains (redesign, screen 56).
 *
 * Gives the daily `check_mailbox_domain` result a place to be read: MX, SPF,
 * DKIM and DMARC per sending domain, each with what it means in plain words.
 * Connecting and pausing mailboxes stays in Outreach, where it already works;
 * this page links there rather than repeating it.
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

const TONE = { pass: "success", warn: "warning", fail: "danger" } as const;
const WORD = { pass: "Ready", warn: "Needs attention", fail: "Will hurt delivery" } as const;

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
    <div className="space-y-stack">
      {source !== "live" && (
        <DemoFigures what="Mailboxes are read from a connected workspace; this deployment has none, so nothing is shown." />
      )}

      {source === "live" && rows.length === 0 && (
        <Note>
          No mailbox connected yet. Huntloop can research and draft without one; sending needs one.{" "}
          <Link href={`/${org}/outreach`} className="text-brand-text hover:underline">
            Connect a mailbox in Outreach
          </Link>
        </Note>
      )}

      {[...domains.entries()].map(([domain, boxes]) => {
        const report = boxes.find((b) => b.report)?.report ?? null;
        const checkedAt =
          boxes
            .map((b) => b.checkedAt)
            .filter((v): v is string => Boolean(v))
            .sort()
            .at(-1) ?? null;
        return (
          <section key={domain} aria-label={domain} className="rounded-lg border border-line-subtle bg-surface">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle px-4 py-3">
              <div>
                <h2 className="text-body font-semibold text-fg">{domain}</h2>
                <p className="text-caption text-fg-muted">
                  {checkedAt
                    ? `Checked ${checkedAt.slice(0, 10)}. Rechecked daily.`
                    : "Not checked yet. The first check runs within a day of connecting."}
                </p>
              </div>
              {report?.status && <Badge variant={TONE[report.status]}>{WORD[report.status]}</Badge>}
            </header>

            {report && (
              <ul className="divide-y divide-line-subtle">
                {CHECKS.map((c) => {
                  const ok = passed(report, c.key);
                  return (
                    <li key={c.key} className="flex items-start gap-3 px-4 py-2.5">
                      <span className="w-14 shrink-0 text-ui font-medium text-fg">{c.label}</span>
                      <span className="min-w-0 flex-1 text-ui text-fg-secondary">{c.means}</span>
                      <span className={["shrink-0 text-ui font-medium", ok ? "text-success" : "text-danger"].join(" ")}>
                        {ok ? (c.key === "dkim" ? `Found (${report.dkim})` : "Found") : "Missing"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}

            {report && report.problems.length > 0 && (
              <div className="border-t border-line-subtle px-4 py-3">
                <p className="text-micro font-semibold tracking-label text-fg-muted uppercase">What to fix</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-ui text-fg-secondary">
                  {report.problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
                <p className="mt-2 text-caption text-fg-muted">
                  These are DNS records, changed wherever the domain is registered.
                </p>
              </div>
            )}

            <ul className="border-t border-line-subtle px-4 py-3 text-ui">
              {boxes.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-2 py-1">
                  <span className="truncate text-fg">{b.email}</span>
                  <span className="shrink-0 tabular-nums text-fg-muted">
                    {b.status} · {b.sentToday} / {b.dailyLimit} today
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {rows.length > 0 && (
        <p className="text-caption text-fg-muted">
          Connect, pause or remove mailboxes in{" "}
          <Link href={`/${org}/outreach`} className="text-brand-text hover:underline">
            Outreach
          </Link>
          .
        </p>
      )}
    </div>
  );
}

export const metadata = routeMetadata("settings.mailboxes");
