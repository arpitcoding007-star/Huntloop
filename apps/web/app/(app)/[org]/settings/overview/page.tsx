import Link from "next/link";
import { notFound } from "next/navigation";
import { canAdmin, currentViewer } from "../../../../../lib/data/membership";
import { getOrganization } from "../../../../../lib/data/organization";
import { listMailboxDomains } from "../../../../../lib/data/mailbox-domains";
import { listUsage } from "../../../../../lib/data/usage";
import { usageLevel } from "../../../../../lib/usage-level";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { DemoFigures } from "../../DemoFigures";
import { SettingsIndex, type SettingsEntry } from "./SettingsIndex";

/**
 * Settings overview (redesign, screen 54): where the Settings rail entry
 * opens. Two things only: what needs attention now, read from the same data
 * the pages below show, and a searchable map of every settings page. Nothing
 * here is required to start using Huntloop, and the page says so.
 */
export default async function SettingsOverviewPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();
  const admin = canAdmin(viewer);

  const [{ data: organization, source }, { data: mailboxes }, { data: usage }] = await Promise.all([
    getOrganization(org),
    listMailboxDomains(org),
    listUsage(org),
  ]);

  const attention: { text: string; href: string; action: string }[] = [];
  if (source === "live") {
    if (mailboxes.length > 0 && !organization?.postalAddress) {
      attention.push({
        text: "Sending is paused until the workspace has a postal address for message footers.",
        href: `/${org}/settings`,
        action: "Add the address",
      });
    }
    const failing = [...new Set(mailboxes.filter((m) => m.domainStatus === "fail").map((m) => m.report?.domain ?? m.email))];
    if (failing.length > 0) {
      attention.push({
        text: `${failing.join(", ")} is missing DNS records inboxes check for, so mail may land in spam.`,
        href: `/${org}/settings/mailboxes`,
        action: "See what to fix",
      });
    }
    for (const row of usage) {
      const level = usageLevel(row.used, row.limit, row.readable);
      if (row.metric !== "seats" && (level === "near" || level === "at")) {
        attention.push({
          text:
            level === "at"
              ? `${row.label} has reached this month's limit. That action waits until the 1st or a plan change.`
              : `${row.label} is close to this month's limit.`,
          href: `/${org}/settings/usage`,
          action: "See usage",
        });
      }
    }
  }

  const p = (path: string) => `/${org}${path}`;
  const entries: SettingsEntry[] = [
    { href: p("/settings"), label: "General", group: "Workspace", description: "Name, postal address, data retention and the voice Huntloop writes in.", keywords: "tone voice address retention name" },
    { href: p("/settings/you"), label: "You", group: "Workspace", description: "Your notifications and how you like to work. Private to you.", keywords: "profile notifications digest email me" },
    { href: p("/team"), label: "Team", group: "Workspace", description: "Members, invitations and roles.", keywords: "invite members roles seats people users" },
    { href: p("/settings/usage"), label: "Usage & activity", group: "Workspace", description: "This month's usage against the plan, and who changed what.", keywords: "plan limits quota billing activity log audit credits" },
    { href: p("/settings/projects"), label: "Projects", group: "Workspace", description: "Separate efforts inside the workspace, who can see each, and their export.", keywords: "project projects access export separate" },
    { href: p("/settings/product"), label: "What you sell", group: "Your market", description: "Your products and the problems they solve.", keywords: "product offer company pricing solution" },
    { href: p("/settings/icp"), label: "Who buys it", group: "Your market", description: "The companies and people you sell to. Every score starts here.", keywords: "icp ideal customer profile persona segment buyer" },
    { href: p("/settings/scoring"), label: "Scoring", group: "Your market", description: "How opportunities are weighed against each other.", keywords: "score weights priority fit intent" },
    { href: p("/settings/mailboxes"), label: "Mailboxes & domains", group: "Outbound", description: "Connected mailboxes and their DNS checks.", keywords: "dns spf dkim dmarc mx deliverability inbox spam warmup" },
    { href: p("/settings/sending"), label: "Sending rules", group: "Outbound", description: "Footer address, follow-up timing, daily limits and what is always on.", keywords: "address footer unsubscribe follow-up quiet limit approval" },
    { href: p("/settings/integrations"), label: "Integrations", group: "Data", description: "Your CRM, and alerts to Slack or a webhook.", keywords: "crm hubspot salesforce sync connect slack webhook alerts zapier" },
    { href: p("/settings/privacy"), label: "Data & privacy", group: "Data", description: "What is kept, for how long, and how to take it back.", keywords: "export delete erasure gdpr retention" },
    { href: p("/assistant/settings"), label: "What it can do", group: "AI Assistant", description: "What the assistant does, what it reads, and what it never touches.", keywords: "ai permissions assistant ask" },
    { href: p("/assistant/knowledge"), label: "Business knowledge", group: "AI Assistant", description: "What the assistant knows about your business, and where each part is edited.", keywords: "product icp company offer customers" },
  ];
  if (admin) {
    entries.push(
      { href: p("/ops"), label: "Engine", group: "Admin", description: "Background jobs and their health.", keywords: "jobs queue worker engine status" },
      { href: p("/analytics"), label: "AI spend", group: "Admin", description: "What AI work cost, by feature.", keywords: "cost tokens spend ai budget" },
    );
  }

  return (
    <div className="space-y-section">
      {source !== "live" && <DemoFigures what="This is an example workspace, so nothing below is flagged for attention." />}

      {attention.length > 0 ? (
        <section aria-label="Needs attention" className="rounded-lg border border-warning-border bg-warning-surface">
          <h2 className="px-4 pt-3 text-ui font-semibold text-fg">Needs attention</h2>
          <ul>
            {attention.map((a) => (
              <li key={a.text} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                <span className="min-w-0 flex-1 text-ui text-fg-secondary">{a.text}</span>
                <Link href={a.href} className="hl-focusable shrink-0 rounded-sm text-ui font-medium text-brand-text hover:underline">
                  {a.action}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        source === "live" && <p className="text-ui text-fg-secondary">Nothing needs your attention. Everything below is optional.</p>
      )}

      <SettingsIndex entries={entries} />
    </div>
  );
}

export const metadata = routeMetadata("settings.overview");
