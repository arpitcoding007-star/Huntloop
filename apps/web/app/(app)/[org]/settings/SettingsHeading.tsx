"use client";

import { usePathname } from "next/navigation";
import { PageHeader } from "@huntloop/ui";

/**
 * The settings section's heading.
 *
 * This was a tab row. The Settings panel in the sidebar now lists the same
 * six pages, and two navs for one set of pages is one too many — so what is
 * left here is the job the tabs did implicitly: saying which page this is.
 * A client component only because it needs `usePathname`.
 */
const PAGES: Record<string, { title: string; description: string }> = {
  "": {
    title: "General",
    description: "The workspace's name, and the voice Huntloop writes in.",
  },
  "/you": {
    title: "You",
    description: "How you like to work, and what Huntloop has learned about it. Private to you.",
  },
  "/visibility": {
    title: "Your data & visibility",
    description: "What Huntloop may share about you, who can see it, and every choice you have made.",
  },
  "/assistants": {
    title: "Connected assistants",
    description: "Use Claude, ChatGPT or another assistant with this workspace, and see what it does.",
  },
  "/projects": {
    title: "Projects",
    description: "Layers inside this workspace, each with its own products, profiles, opportunities and AI memory. The team and mailboxes stay shared.",
  },
  "/product": {
    title: "What you sell",
    description: "What this organisation sells.",
  },
  "/icp": {
    title: "Who buys it",
    description: "Who this organisation sells to, and what a good fit looks like.",
  },
  "/scoring": {
    title: "Scoring",
    description: "How opportunities are weighed against each other.",
  },
  "/integrations": {
    title: "Integrations",
    description: "The CRM Huntloop keeps in sync with your pipeline.",
  },
  "/activity": {
    title: "Activity log",
    description: "Who changed what in this workspace, newest first. Owners and admins only.",
  },
  "/privacy": {
    title: "Data & privacy",
    description: "What is kept, for how long, and how to take it back.",
  },
  /* Redesign (SPEC §7.2, screens 54–57). */
  "/overview": {
    title: "Overview",
    description: "How this workspace is set up. Nothing here is needed to start.",
  },
  "/usage": {
    title: "Usage & activity",
    description: "What this month has used against the plan, and who changed what.",
  },
  "/mailboxes": {
    title: "Mailboxes & domains",
    description: "Where your mail comes from, and whether inboxes will trust it.",
  },
  "/sending": {
    title: "Sending rules",
    description: "How and when Huntloop sends for you. Applies to every mailbox.",
  },
};

export function SettingsHeading({ org }: { org: string }) {
  const pathname = usePathname();
  const rest = pathname.slice(`/${org}/settings`.length);
  const key = Object.keys(PAGES)
    .filter((k) => rest === k || rest.startsWith(`${k}/`))
    .sort((a, b) => b.length - a.length)[0];
  const page = PAGES[key ?? ""];

  return <PageHeader title={page.title} description={page.description} />;
}
