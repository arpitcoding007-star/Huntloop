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
 * Learn → AI Assistant → What it can do: what the assistant does, what it
 * reads and what it never touches.
 *
 * This was two pages. "AI context" listed what it reads; "Assistant settings"
 * was a table of six abilities of which five said "Not yet" or "Never", with
 * nothing on it to set. Someone deciding whether to trust an answer needs
 * both lists at once, and only what is true today.
 */
const DOES = [
  "Answers questions about your pipeline, companies, results and competitors.",
  "Shows the records each answer rests on, so you can check it.",
  "Suggests a next step as a button. Nothing happens until you press it.",
  "Adapts to how you like answers when you correct it.",
];

const NEVER_DOES = [
  "Send an email or approve a draft.",
  "Change a record, a setting, a member or your plan.",
  "Spend search or contact credits.",
];

const NEVER_READS = [
  "Another workspace’s records, or another person’s private preferences.",
  "Pages you don’t have access to. It answers with your permissions, never more.",
  "Mailbox passwords, tokens or payment details.",
];

function Points({ title, items }: { title: string; items: string[] }) {
  return (
    <section data-boxed className="rounded-lg border border-line-subtle bg-surface p-card">
      <h2 className="text-ui font-semibold text-fg">{title}</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-ui text-fg-secondary marker:text-fg-faint">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

export default async function AssistantSettingsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ source }, visibility] = await Promise.all([resolveDataSource(), getAssistantVisibility(org)]);

  return (
    <div className="hl-page max-w-[880px]">
      <PageHeader
        title="What it can do"
        description="What the assistant does, what it reads before it answers, and what it never touches."
      />
      <div className="mt-section space-y-stack">
        {source !== "live" && <DemoFigures what="This is an example workspace, so the counts below are examples." />}
        <Points title="What it does" items={DOES} />
        <WhatItCanSee org={org} visibility={visibility} focus={null} />
        <Points title="What it never does by itself" items={NEVER_DOES} />
        <Points title="What it never reads" items={NEVER_READS} />
        <p className="text-ui text-fg-secondary">
          <Link href={`/${org}/assistant`} className="hl-focusable rounded-sm text-brand-text underline underline-offset-2">
            Ask something
          </Link>{" "}
          or{" "}
          <Link
            href={`/${org}/assistant/preferences`}
            className="hl-focusable rounded-sm text-brand-text underline underline-offset-2"
          >
            tell it how you like answers
          </Link>
          .
        </p>
      </div>
    </div>
  );
}

export const metadata = routeMetadata("assistant.settings");
