import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@huntloop/ui";
import { canAdmin, currentViewer } from "../../../../../lib/data/membership";
import { routeMetadata } from "../../../../../lib/navigation/registry";

/**
 * Learn → AI Assistant → Assistant settings (redesign, screen 63; owner
 * decision O-6: write tools arrive in phases).
 *
 * Today the assistant answers questions from the workspace and does nothing
 * else, so this page states that plainly rather than showing switches for
 * abilities that do not exist. The table is the agreed policy each phase
 * ships under; the adjustable defaults live in
 * `organizations.assistant_permissions` (0087), read once the first write
 * ability ships; nothing reads them while the assistant only answers.
 */
const POLICY: { action: string; today: string; later: string; fixed?: boolean }[] = [
  { action: "Answer questions from your workspace", today: "On", later: "On" },
  { action: "Find companies and people", today: "Not yet", later: "Asks first when it spends credits over your limit" },
  { action: "Draft messages", today: "Not yet", later: "On: drafts wait for you" },
  { action: "Organise (lists, tags, stages)", today: "Not yet", later: "On, and every change can be undone" },
  { action: "Send email", today: "Never", later: "Always asks you", fixed: true },
  { action: "Change settings, members or billing", today: "Never", later: "Always asks you", fixed: true },
];

export default async function AssistantSettingsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  return (
    <div className="hl-page max-w-[880px]">
      <PageHeader
        title="Assistant settings"
        description="What the assistant may do by itself, and what it always asks you first."
      />
      <div className="mt-section space-y-stack">
        <p className="text-ui text-fg-secondary">
          The assistant uses the same actions and permission checks you do. It can never do something your role
          can&rsquo;t, in the panel or on the full page.
        </p>

        <div className="overflow-x-auto rounded-lg border border-line-subtle bg-surface">
          <table className="w-full text-left text-ui">
            <caption className="sr-only">What the assistant may do</caption>
            <thead className="border-b border-line-subtle text-micro font-semibold tracking-label text-fg-muted uppercase">
              <tr>
                <th scope="col" className="px-4 py-2.5">Action</th>
                <th scope="col" className="px-4 py-2.5">Today</th>
                <th scope="col" className="px-4 py-2.5">As abilities arrive</th>
              </tr>
            </thead>
            <tbody>
              {POLICY.map((p) => (
                <tr key={p.action}>
                  <th scope="row" className="px-4 py-2.5 font-medium text-fg">{p.action}</th>
                  <td className={["px-4 py-2.5", p.today === "On" ? "text-success-text" : "text-fg-muted"].join(" ")}>{p.today}</td>
                  <td className="px-4 py-2.5 text-fg-secondary">
                    {p.later}
                    {p.fixed && <span className="block text-caption text-fg-muted">No setting turns this off.</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-caption text-fg-muted">
          {canAdmin(viewer)
            ? "As each ability arrives, owners and admins can adjust its default here."
            : "Owners and admins will be able to adjust these defaults as each ability arrives."}{" "}
          What it reads is listed under{" "}
          <Link href={`/${org}/assistant/context`} className="text-brand-text underline underline-offset-2">
            AI context
          </Link>
          .
        </p>
      </div>
    </div>
  );
}

export const metadata = routeMetadata("assistant.settings");
