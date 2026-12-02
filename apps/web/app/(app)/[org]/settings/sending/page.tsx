import Link from "next/link";
import { notFound } from "next/navigation";
import { parseOrgProfile, DEFAULT_QUIET_AFTER_BUSINESS_DAYS } from "@huntloop/db/org-profile";
import { currentViewer } from "../../../../../lib/data/membership";
import { getOrganization } from "../../../../../lib/data/organization";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { DemoFigures } from "../../DemoFigures";

/**
 * Sending rules (redesign, SPEC §7.2): every rule that decides whether and
 * when Huntloop sends, gathered on one page and stated as it is enforced.
 *
 * Nothing is edited twice: each rule links to the one form that changes it
 * (General for the postal address, General → voice for follow-ups, Outreach
 * for mailbox limits). The fixed rules are the ones the send path enforces
 * in code and no setting turns off.
 */
export default async function SendingRulesPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const { data: organization, source } = await getOrganization(org);
  const profile = parseOrgProfile(organization?.settings);
  const postal = organization?.postalAddress ?? profile.compliance.postalAddress;
  const quiet = profile.followup.quietAfterBusinessDays;

  const rules: { title: string; value: string; detail: string; href?: string; edit?: string; warn?: boolean }[] = [
    {
      title: "Postal address in every footer",
      value: postal ? postal : "Not set",
      detail: postal
        ? "Added to the footer of every message, as anti-spam law requires."
        : "Nothing is sent until this is set: anti-spam law requires a physical address in commercial email.",
      href: `/${org}/settings`,
      edit: "Change in General",
      warn: !postal,
    },
    {
      title: "When an account counts as gone quiet",
      value: `${quiet ?? DEFAULT_QUIET_AFTER_BUSINESS_DAYS} business days${quiet === null ? " (default)" : ""}`,
      detail: "After this long without a reply, the account comes back to Needs you for a follow-up.",
      href: `/${org}/settings`,
      edit: "Change in General",
    },
    {
      title: "Daily limit per mailbox",
      value: "Set per mailbox",
      detail: "New mailboxes warm up: 10 a day, rising by 5 each day, until they reach their limit.",
      href: `/${org}/settings/mailboxes`,
      edit: "See mailboxes",
    },
  ];

  const fixed = [
    "The first message to anyone waits in Needs you until a person approves it.",
    "Every message carries an unsubscribe link, and anyone who opts out is never contacted again.",
    "A reply stops the rest of the sequence for that person.",
    "The assistant can draft, but it never sends on its own. Sending goes through the same approval.",
  ];

  return (
    <div className="space-y-stack">
      {source !== "live" && <DemoFigures what="These rules are an example workspace's, not yours." />}

      <section className="rounded-lg border border-line-subtle bg-surface">
        <h2 className="border-b border-line-subtle px-4 py-3 text-ui font-semibold text-fg">Your rules</h2>
        <ul className="divide-y divide-line-subtle">
          {rules.map((r) => (
            <li key={r.title} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-ui font-medium text-fg">{r.title}</p>
                <p className="mt-0.5 text-caption text-fg-muted">{r.detail}</p>
              </div>
              <div className="text-right">
                <p className={["text-ui", r.warn ? "font-medium text-warning-text" : "text-fg-secondary"].join(" ")}>
                  {r.value}
                </p>
                {r.href && (
                  <Link href={r.href} className="hl-focusable rounded-sm text-caption text-brand-text hover:underline">
                    {r.edit}
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-lg border border-line-subtle bg-surface p-4">
        <h2 className="text-ui font-semibold text-fg">Always on</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-ui text-fg-secondary">
          {fixed.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export const metadata = routeMetadata("settings.sending");
