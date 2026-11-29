"use client";

import { useSyncExternalStore } from "react";

/*
 * Single-key shortcuts (`/`, `?`, `[`, `]`) can be turned off (design/
 * navigation/PLAN.md D-8). WCAG 2.1.4: once a shortcut is one printable
 * character and works page-wide, a person who dictates or uses a switch
 * device must be able to turn it off, or every stray character becomes a
 * command. On by default, as in Linear and GitHub, because off would hide
 * them from most people. Per browser: it is about this person's input
 * device, not the workspace.
 */

const KEY = "hl:single-keys";
const EVENT = "hl:single-keys";

export function singleKeysOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSingleKeys(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* Not remembered; nothing else to do. */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useSingleKeys(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener(EVENT, onChange);
      window.addEventListener("storage", onChange);
      return () => {
        window.removeEventListener(EVENT, onChange);
        window.removeEventListener("storage", onChange);
      };
    },
    singleKeysOn,
    () => true,
  );
}

/** True when a key press is typing, not a command: a field has focus. */
export function isTyping(target: EventTarget | null): boolean {
  const t = target as HTMLElement | null;
  return Boolean(t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)));
}

/* ── Recent (the command bar's "Recent" group, §5.4) ─────────────────────── */

export interface RecentEntry {
  label: string;
  href: string;
}

const recentKey = (org: string) => `hl:recent:${org}`;

/** The last five pages and records opened in this workspace, on this device. */
export function readRecent(org: string): RecentEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem(recentKey(org)) ?? "[]");
    return Array.isArray(raw)
      ? raw.filter((r): r is RecentEntry => typeof r?.label === "string" && typeof r?.href === "string").slice(0, 5)
      : [];
  } catch {
    return [];
  }
}

export function pushRecent(org: string, entry: RecentEntry): void {
  if (!entry.label || !entry.href.startsWith(`/${org}/`)) return;
  try {
    const next = [entry, ...readRecent(org).filter((r) => r.href !== entry.href)].slice(0, 5);
    localStorage.setItem(recentKey(org), JSON.stringify(next));
  } catch {
    /* Storage blocked: no Recent group. */
  }
}

/* ── Recent workspaces (the switcher's order, §5.2) ────────────────────── */

const WORKSPACES_KEY = "hl:recent-workspaces";

/** Slugs of the workspaces opened on this device, most recent first. */
export function readRecentWorkspaces(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(WORKSPACES_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string").slice(0, 20) : [];
  } catch {
    return [];
  }
}

export function touchWorkspace(slug: string): void {
  try {
    localStorage.setItem(WORKSPACES_KEY, JSON.stringify([slug, ...readRecentWorkspaces().filter((s) => s !== slug)].slice(0, 20)));
  } catch {
    /* Storage blocked: alphabetical order instead. */
  }
}

/** Most recently opened first; never opened after, in their own order. */
export function byRecent<T extends { slug: string }>(items: readonly T[], recent: readonly string[]): T[] {
  const rank = (slug: string) => {
    const i = recent.indexOf(slug);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  return [...items].sort((a, b) => rank(a.slug) - rank(b.slug));
}
