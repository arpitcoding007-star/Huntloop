"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  BookOpen,
  Building2,
  Ellipsis,
  Globe,
  Home,
  Keyboard,
  MessageSquare,
  MessageSquarePlus,
  MessagesSquare,
  Plus,
  Radar,
  Swords,
  Upload,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { Menu, Modal, useShortcutLabel, type MenuItem } from "@huntloop/ui";
import type { SectionId } from "../../../lib/navigation/registry";
import type { ShellAccess } from "./OrgShell";

/* The bar's icon strip (design/navigation/PLAN.md §5.10): square 28px
   buttons, 32 on a coarse pointer, filled while their menu is open. */
const STRIP_BUTTON =
  "hl-focusable flex size-7 shrink-0 items-center justify-center rounded-tile text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:bg-nav-hover hover:text-fg aria-expanded:bg-nav-active aria-expanded:text-fg pointer-coarse:size-8";

interface CreateVerb {
  label: string;
  icon: LucideIcon;
  path: string;
  section: SectionId;
  gate: "write" | "admin" | "exchange";
}

const VERBS: readonly CreateVerb[] = [
  { label: "Analyze a URL", icon: Globe, path: "/analyze", section: "hunt", gate: "write" },
  { label: "Add a company", icon: Building2, path: "/companies?new=1", section: "hunt", gate: "write" },
  { label: "Import a CSV", icon: Upload, path: "/imports", section: "hunt", gate: "write" },
  { label: "Add a source", icon: Radar, path: "/sources?new=1", section: "company", gate: "write" },
  { label: "Add a competitor", icon: Swords, path: "/competitors?new=1", section: "company", gate: "write" },
  { label: "New Exchange request", icon: MessageSquarePlus, path: "/exchange/new", section: "exchange", gate: "exchange" },
  { label: "Invite a teammate", icon: UserPlus, path: "/team?invite=1", section: "team", gate: "admin" },
  { label: "Ask Huntloop", icon: MessagesSquare, path: "/assistant", section: "learn", gate: "write" },
];

/**
 * Create (§5.5): every "make a new …" verb in one place, two or three clicks
 * nearer than its page. The current section's verbs come first. Absent, not
 * greyed out, for viewers and in demo mode: a menu of things you may not do
 * is a menu of refusals. Each item opens the page's own form; no new modals.
 */
export function CreateMenu({
  org,
  access,
  section,
  exchange,
}: {
  org: string;
  access: ShellAccess;
  section: SectionId | undefined;
  exchange: boolean;
}) {
  if (access.demo || !access.write) return null;
  const allowed = VERBS.filter(
    (v) => (v.gate === "admin" ? access.admin : v.gate === "exchange" ? exchange : access.write),
  );
  const here = allowed.filter((v) => v.section === section);
  const rest = allowed.filter((v) => v.section !== section);
  const items: MenuItem[] = [...here, ...rest].map((v, i) => ({
    label: v.label,
    icon: v.icon,
    href: `/${org}${v.path}`,
    separated: here.length > 0 && i === here.length,
  }));

  return (
    <Menu
      label="Create"
      align="end"
      linkComponent={Link}
      className="w-60"
      items={items}
      trigger={(props) => (
        <button type="button" {...props} aria-label="Create" title="Create" className={STRIP_BUTTON}>
          <Plus className="size-4" strokeWidth={1.75} />
        </button>
      )}
    />
  );
}

/**
 * More (§5.10): help, shortcuts, feedback and the home page. They lived in
 * the account menu and as a "Feedback" text link in the bar; the account
 * menu now answers only who you are, which workspace, how it looks, and
 * leaving.
 */
export function MoreMenu() {
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const helpHref = process.env.NEXT_PUBLIC_HELP_URL;
  const feedbackHref = process.env.NEXT_PUBLIC_FEEDBACK_URL;
  const touchOnly = useTouchOnly();
  useShortcutsHotkey(setShortcutsOpen);

  const items: MenuItem[] = [
    ...(helpHref ? [{ label: "Help & docs", icon: BookOpen, href: helpHref, external: true }] : []),
    /* Not on a touch screen, where it would list keys the device does not
       have. `?` still opens it wherever there is a keyboard. */
    ...(touchOnly ? [] : [{ label: "Keyboard shortcuts", icon: Keyboard, hint: "?", onSelect: () => setShortcutsOpen(true) }]),
    ...(feedbackHref ? [{ label: "Send feedback", icon: MessageSquare, href: feedbackHref, external: true }] : []),
    /* The public site renders for signed-in visitors too, with a way back. */
    { label: "Huntloop home page", icon: Home, href: "/", separated: true },
  ];

  return (
    <>
      <Menu
        label="More"
        align="end"
        linkComponent={Link}
        className="w-60"
        items={items}
        trigger={(props) => (
          <button type="button" {...props} aria-label="More" title="More" className={STRIP_BUTTON}>
            <Ellipsis className="size-4" strokeWidth={1.75} />
          </button>
        )}
      />
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </>
  );
}

/**
 * True when the primary pointer is a finger and nothing can hover. False on
 * the server and on first render, so the two agree.
 */
function useTouchOnly(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia("(hover: none) and (pointer: coarse)");
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(hover: none) and (pointer: coarse)").matches,
    () => false,
  );
}

/** `?` opens the shortcuts list — anywhere except while typing. */
function useShortcutsHotkey(setOpen: (open: boolean) => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "?" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);
}

/**
 * Only shortcuts that exist. A list padded with aspirational bindings is a
 * list the user tests once, finds half of it dead, and never opens again.
 */
function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const jump = useShortcutLabel();
  const rows: { keys: string[]; label: string }[] = [
    { keys: [jump], label: "Search or jump to a page" },
    { keys: ["?"], label: "Show keyboard shortcuts" },
    { keys: ["↑", "↓"], label: "Move through menus and search results" },
    { keys: ["Enter"], label: "Open the highlighted result" },
    { keys: ["Esc"], label: "Close a menu, dialog or the navigation drawer" },
  ];
  return (
    <Modal open={open} onClose={onClose} title="Keyboard shortcuts" size="sm">
      <dl className="flex flex-col">
        {rows.map(({ keys, label }, i) => (
          <div
            key={label}
            className={`flex items-center justify-between gap-4 py-2.5 text-ui ${i > 0 ? "border-t border-line-subtle" : ""}`}
          >
            <dt className="text-fg-secondary">{label}</dt>
            <dd className="flex shrink-0 gap-1">
              {keys.map((k) => (
                <kbd key={k} className="rounded-sm border border-line bg-canvas px-1.5 py-0.5 font-mono text-micro text-fg">
                  {k}
                </kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}
