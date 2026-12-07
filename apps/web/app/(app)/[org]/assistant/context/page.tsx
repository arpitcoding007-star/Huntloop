import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@huntloop/ui";
import { getAssistantVisibility } from "../../../../../lib/data/assistant";
import { currentViewer } from "../../../../../lib/data/membership";
import { resolveDataSource } from "../../../../../lib/data/source";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { DemoFigures } from "../../DemoFigures";
import { WhatItCanSee } from "../WhatItCanSee";

/**
 * Learn → AI Assistant → AI context (redesign, screen 61): what the assistant
 * reads before it answers. The same `WhatItCanSee` the full page shows beside
 * the chat, with room to say what it does not read.
 */
export default async function AssistantContextPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ source }, visibility] = await Promise.all([resolveDataSource(), getAssistantVisibility(org)]);

  return (
    <div className="hl-page max-w-[880px]">
      <PageHeader
        title="AI context"
        description="What the assistant reads before it answers, in the panel and on the full page alike."
      />
      <div className="mt-section space-y-stack">
        {source !== "live" && <DemoFigures what="There is no workspace for the assistant to read on this deployment." />}
        <WhatItCanSee org={org} visibility={visibility} focus={null} />
        <section className="rounded-lg border border-line-subtle bg-surface p-4">
          <h2 className="text-ui font-semibold text-fg">What it never reads</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-ui text-fg-secondary">
            <li>Another workspace&rsquo;s records, or another person&rsquo;s private preferences.</li>
            <li>Pages you don&rsquo;t have access to. It answers with your permissions, never more.</li>
            <li>Mailbox passwords, tokens or payment details.</li>
          </ul>
          <p className="mt-3 text-caption text-fg-muted">
            Every answer lists what it rests on, so you can check it.{" "}
            <Link href={`/${org}/assistant`} className="text-brand-text underline underline-offset-2">
              Ask something
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}

export const metadata = routeMetadata("assistant.context");
