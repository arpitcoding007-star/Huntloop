"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { Group } from "@huntloop/ui";

export interface SettingsEntry {
  href: string;
  label: string;
  group: string;
  description: string;
  /** Words people search for that are not in the label ("dns", "invoice"). */
  keywords: string;
}

/**
 * Every setting with a search box: matches the name, the line about it and
 * words people look for that are in neither, so "dkim" finds Mailboxes. On a
 * phone this is Settings' own list.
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
    <div className="flex flex-col gap-[26px]">
      <label className="flex h-11 items-center gap-2 rounded-control bg-(--hl-btn-neutral) px-3 text-fg-muted">
        <Search aria-hidden className="size-[18px] shrink-0" strokeWidth={2} />
        <span className="sr-only">Search settings</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search settings" className="h-full min-w-0 flex-1 bg-transparent text-body text-fg outline-none placeholder:text-fg-muted" />
      </label>

      {shown.length === 0 && (
        <p className="c-body c-sec" role="status">
          No setting matches “{q}”. The assistant can find and explain any setting.
        </p>
      )}

      {groups.map((g) => (
        <Group key={g || "first"} title={g || undefined}>
          {shown
            .filter((e) => e.group === g)
            .map((e) => (
              <Link key={e.href} href={e.href} className="c-li hl-focusable">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{e.label}</span>
                  <span className="c-sm c-sec block">{e.description}</span>
                </span>
                <ChevronRight aria-hidden className="size-[18px] shrink-0 text-fg-muted" strokeWidth={2} />
              </Link>
            ))}
        </Group>
      ))}
    </div>
  );
}
