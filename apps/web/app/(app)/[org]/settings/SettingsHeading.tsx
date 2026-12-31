"use client";

import { usePathname } from "next/navigation";
import { PageHeader } from "@huntloop/ui";

/** The settings section's heading: which page this is. A client component only because it needs `usePathname`. */
const PAGES: Record<string, { title: string; description: string }> = {
  "": {
    title: "General",
    description: "The workspace's name, and the voice Huntloop writes in.",
  },
  "/you": {
    title: "You",
    description: "",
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
    description: "Every score is measured against this.",
  },
  "/scoring": {
    title: "Scoring",
    description: "How opportunities are weighed against each other.",
  },
  "/integrations": {
    title: "Integrations",
    description: "Your CRM, and alerts to Slack or a webhook.",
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
    title: "All settings",
    description: "",
  },
  "/usage": {
    title: "Usage and spend",
    description: "This month, against your plan",
  },
  "/mailboxes": {
    title: "Mailboxes",
    description: "Where your mail goes out from",
  },
  "/sending": {
    title: "Sending rules",
    description: "How and when Huntloop sends for you",
  },
};

export function SettingsHeading({ org }: { org: string }) {
  const pathname = usePathname();
  const rest = pathname.slice(`/${org}/settings`.length);
  const key = Object.keys(PAGES)
    .filter((k) => rest === k || rest.startsWith(`${k}/`))
    .sort((a, b) => b.length - a.length)[0];
  const page = PAGES[key ?? ""];

  return <PageHeader title={page.title} description={page.description || undefined} />;
}
