import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { answerUrl, CONNECT_PATH, readAuthorizeRequest, type AuthorizeParams } from "../../lib/agents/oauth";
import { listConnectableWorkspaces } from "../../lib/data/agents";
import { getDb } from "../../lib/data/source";
import { BrandLink } from "../BrandLink";
import { ConnectForm } from "./ConnectForm";

/**
 * Where an outside assistant sends a person to agree (OAuth's authorization
 * endpoint). The proxy signs them in first, second step included, and brings
 * them back with the whole address intact.
 *
 * The assistant's name is whatever it called itself, so the page says so and
 * shows where the answer goes, which is the part that was checked. A request
 * with anything wrong in it ends here and sends nothing anywhere.
 */
export default async function ConnectPage({ searchParams }: { searchParams: Promise<AuthorizeParams> }) {
  const params = await searchParams;
  const read = readAuthorizeRequest(params);
  if (!read.ok) {
    return (
      <Shell title="This cannot be connected">
        <p className="text-ui text-fg-secondary">{read.error}</p>
      </Shell>
    );
  }

  const db = await getDb();
  if (!db) {
    return (
      <Shell title="No database connected">
        <p className="text-ui text-fg-secondary">This deployment is running on demo data, so there is no workspace to connect.</p>
      </Shell>
    );
  }
  const { data } = await db.auth.getUser();
  const asked = new URLSearchParams(Object.entries(params).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : [])));
  if (!data.user) redirect(`/login?next=${encodeURIComponent(`${CONNECT_PATH}?${asked}`)}`);

  const request = read.request;
  const workspaces = await listConnectableWorkspaces();
  return (
    <Shell title={`Connect ${request.client.name} to Huntloop`}>
      <p className="text-ui text-fg-secondary">
        You are signed in as <span className="font-medium text-fg">{data.user.email}</span>.
      </p>
      <ConnectForm
        params={Object.fromEntries(asked)}
        assistant={request.client.name}
        returnsTo={request.returnsTo}
        asksToWrite={request.scopes.includes("write")}
        workspaces={workspaces}
        declineUrl={answerUrl(request, { error: "access_denied" })}
      />
    </Shell>
  );
}

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-6 py-12">
      <div className="w-full max-w-[460px]">
        <div className="mb-8 flex justify-center">
          <BrandLink href="/" size="lg" />
        </div>
        <h1 className="hl-title break-words text-fg">{title}</h1>
        <div className="mt-4 space-y-4">{children}</div>
      </div>
    </main>
  );
}

export const metadata = {
  title: "Connect an assistant",
  robots: { index: false, follow: false },
  // The address carries the assistant's one-time request.
  referrer: "no-referrer" as const,
};
