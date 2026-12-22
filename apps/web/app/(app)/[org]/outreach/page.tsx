import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { isEncryptionConfigured } from "@huntloop/db";
import { configuredProviders } from "@huntloop/jobs";
import { canWrite, currentViewer } from "../../../../lib/data/membership";
import { getOutreach } from "../../../../lib/data/outreach";
import { MAILBOX_NOTICE_COOKIE, MAILBOX_NOTICE_PARAM, readMailboxNotice } from "../../../../lib/mailbox-notice";
import { DemoFigures } from "../DemoFigures";
import { OutreachManager } from "./OutreachManager";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { PageHeader } from "@huntloop/ui";
import { OutreachTabs } from "./OutreachTabs";

/**
 * Outreach — master context §46.
 *
 * Campaigns, their sequences and the mailboxes they would send from, on one
 * screen because they are one question: what would go out, to whom, and does
 * anybody read it first.
 *
 * ── Why the connect control's availability is decided here ───────────────
 *
 * Three separate things have to be true before a mailbox can be connected: a
 * database to store it in, OAuth credentials for at least one provider, and an
 * encryption key for the tokens. All three are deployment facts, none is
 * knowable in the browser, and a button that starts a flow which cannot finish
 * is worse than one that explains itself — §7. So the page works out which of
 * them is missing and hands the client the sentence to show.
 */
export default async function OutreachPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { org } = await params;
  const query = await searchParams;

  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const { data: outreach, source } = await getOutreach(org);

  const providers = source === "live" ? configuredProviders() : [];
  const unavailable =
    source !== "live"
      ? "This deployment has no database connected, so there is nowhere to store a mailbox connection."
      : providers.length === 0
        ? "Connecting Gmail or Outlook isn't switched on yet. You can write and approve drafts now."
        : !isEncryptionConfigured()
          ? "A mailbox can't be connected yet: Huntloop has nowhere encrypted to keep its access, and won't keep it unencrypted."
          : null;

  /* The OAuth routes are redirects, so what they have to say arrives in a
     cookie of ours. Never from the address: anyone can write one. */
  const notice = readMailboxNotice(
    query[MAILBOX_NOTICE_PARAM],
    (await cookies()).get(MAILBOX_NOTICE_COOKIE)?.value,
  );

  return (
    <div className="hl-page max-w-[1200px]">
      <PageHeader
        title="Drafts & campaigns"
        description={<>What would go out, and who approves it first</>}
      />
      <OutreachTabs org={org} current="campaigns" />

      {source !== "live" && (
        <div className="mt-section">
          <DemoFigures what="This is an example campaign, not one on your account." />
        </div>
      )}

      <div className="mt-section">
        <OutreachManager
          org={org}
          outreach={outreach}
          canWrite={canWrite(viewer)}
          providers={providers}
          connectUnavailable={unavailable}
          notice={notice}
        />
      </div>
    </div>
  );
}

export const metadata = routeMetadata("outreach");
