"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";

export interface SettingsEntry {
  href: string;
  label: string;
  group: string;
  description: string;
  /** Words people search for that are not in the label ("dns", "invoice"). */
  keywords: string;
}

/**
 * The settings map with a search box (redesign, screen 54). Matches label,
 * description and keywords, so "dkim" finds Mailboxes & domains and
 * "address" finds Sending rules. Grouped the way the sidebar groups them.
 */
export function SettingsIndex({ entries }: { entries: SettingsEntry[] }) {
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const shown = useMemo(
    () =>
      query
        ? entries.filter((e) => `${e.label} ${e.description} ${e.keywords} ${e.group}`.toLowerCase().includes(query))
        : entries,
    [entries, query],
  );
  const groups = [...new Set(shown.map((e) => e.group))];

  return (
    <div>
      <label className="relative block max-w-md">
        <span className="sr-only">Search settings</span>
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search settings: mailbox, DKIM, team, plan…"
          className="hl-focusable h-10 w-full rounded-md border border-line bg-field pr-3 pl-9 text-body text-fg placeholder:text-fg-muted"
        />
      </label>

      {shown.length === 0 && (
        <p className="mt-4 text-ui text-fg-secondary" role="status">
          No setting matches &ldquo;{q}&rdquo;. Try the AI Assistant: it can find and explain any setting.
        </p>
      )}

      <div className="mt-5 grid items-start gap-4 @2xl:grid-cols-2">
        {groups.map((g) => (
          <section key={g} aria-label={g} className="rounded-lg border border-line-subtle bg-surface p-card shadow-card">
            <h2 className="text-subhead font-semibold text-fg">{g}</h2>
            <ul className="-mx-3 mt-2 -mb-2">
              {shown
                .filter((e) => e.group === g)
                .map((e) => (
                  <li key={e.href}>
                    <Link
                      href={e.href}
                      className="hl-focusable group/setting flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors duration-(--hl-duration-fast) hover:bg-hover"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-ui font-medium text-fg">{e.label}</span>
                        <span className="block text-caption text-fg-secondary">{e.description}</span>
                      </span>
                      <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-faint transition-transform duration-(--hl-duration-fast) group-hover/setting:translate-x-0.5" strokeWidth={1.75} />
                    </Link>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
