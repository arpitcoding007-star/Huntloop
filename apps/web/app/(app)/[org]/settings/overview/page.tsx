import Link from "next/link";
import { notFound } from "next/navigation";
import { Group } from "@huntloop/ui";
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
    { href: p("/settings/you"), label: "You", group: "", description: "Your notifications and how you like to work. Private to you.", keywords: "profile notifications digest email me" },
    { href: p("/team"), label: "Team", group: "", description: "Members, invitations and roles.", keywords: "invite members roles seats people users" },
    { href: p("/settings/icp"), label: "Who buys it", group: "", description: "The companies and people you sell to. Every score starts here.", keywords: "icp ideal customer profile persona segment buyer" },
    { href: p("/settings/mailboxes"), label: "Mailboxes", group: "", description: "Connected mailboxes and their DNS checks.", keywords: "dns spf dkim dmarc mx deliverability inbox spam warmup" },
    { href: p("/settings/usage"), label: "Usage and spend", group: "", description: "What is left this month, what the AI cost, and who changed what.", keywords: "plan limits quota billing activity log audit credits" },
    ...(admin ? [{ href: p("/ops"), label: "Engine", group: "", description: "Background work and its health.", keywords: "jobs queue worker engine status" }] : []),
    { href: p("/settings"), label: "General", group: "Workspace", description: "Name, postal address, data retention and the voice Huntloop writes in.", keywords: "tone voice address retention name" },
    { href: p("/settings/projects"), label: "Projects", group: "Workspace", description: "Separate efforts inside the workspace, who can see each, and their export.", keywords: "project projects access export separate" },
    { href: p("/settings/product"), label: "What you sell", group: "Your market", description: "Your products and the problems they solve.", keywords: "product offer company pricing solution" },
    { href: p("/settings/scoring"), label: "Scoring", group: "Your market", description: "How opportunities are weighed against each other.", keywords: "score weights priority fit intent" },
    { href: p("/settings/sending"), label: "Sending rules", group: "Outbound", description: "Footer address, follow-up timing, daily limits and what is always on.", keywords: "address footer unsubscribe follow-up quiet limit approval" },
    { href: p("/settings/integrations"), label: "Integrations", group: "Data", description: "Your CRM, and alerts to Slack or a webhook.", keywords: "crm hubspot salesforce sync connect slack webhook alerts zapier" },
    { href: p("/settings/privacy"), label: "Data & privacy", group: "Data", description: "What is kept, for how long, and how to take it back.", keywords: "export delete erasure gdpr retention" },
    { href: p("/assistant/settings"), label: "What it can do", group: "AI Assistant", description: "What the assistant does, what it reads, and what it never touches.", keywords: "ai permissions assistant ask" },
    { href: p("/assistant/knowledge"), label: "Business knowledge", group: "AI Assistant", description: "What the assistant knows about your business, and where each part is edited.", keywords: "product icp company offer customers" },
    { href: p("/sources"), label: "Searches & sources", group: "Your market", description: "Where Huntloop looks, how often and how closely.", keywords: "source hunt search depth schedule" },
    { href: p("/settings/visibility"), label: "Your data & visibility", group: "Workspace", description: "What may be shared about you, and who can see it.", keywords: "privacy consent share visible" },
    { href: p("/settings/assistants"), label: "Connected assistants", group: "Data", description: "Use Claude, ChatGPT or another assistant with this workspace.", keywords: "mcp claude chatgpt connect" },
    { href: p("/assistant/preferences"), label: "Preferences & instructions", group: "AI Assistant", description: "How you like to work, and what was learned about it.", keywords: "learned instructions preferences habits" },
    { href: p("/assistant"), label: "Conversations", group: "AI Assistant", description: "What you asked before.", keywords: "history chat" },
  ];
  if (admin) {
    entries.push(
      { href: p("/analytics"), label: "AI spend", group: "Admin", description: "What AI work cost, by feature.", keywords: "cost tokens spend ai budget" },
    );
  }

  return (
    <div className="flex flex-col gap-[26px]">
      {source !== "live" && <DemoFigures what="This is an example workspace, so nothing below is flagged for attention." />}

      {attention.length > 0 && (
        <Group title="Needs you">
          {attention.map((a) => (
            <Link key={a.text} href={a.href} className="c-li hl-focusable">
              <i aria-hidden className="c-dot bg-dot-warm" />
              <span className="min-w-0 flex-1">{a.text}</span>
              <span className="shrink-0 text-brand-text">{a.action}</span>
            </Link>
          ))}
        </Group>
      )}

      <SettingsIndex entries={entries} />
    </div>
  );
}

export const metadata = routeMetadata("settings.overview");
