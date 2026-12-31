"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import {
  BookOpen,
  Building2,
  Globe,
  Home,
  Keyboard,
  KeyRound,
  Megaphone,
  MessageSquare,
  MessageSquarePlus,
  MessagesSquare,
  Plus,
  Radar,
  Rss,
  Swords,
  Upload,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { Menu, Modal, Tooltip, useShortcutLabel, type MenuItem } from "@huntloop/ui";
import type { SectionId } from "../../../lib/navigation/registry";
import type { ShellAccess } from "./OrgShell";
import { isTyping, setSingleKeys, singleKeysOn, useSingleKeys } from "../../../lib/shortcuts";

/* A tool, floating at the page's top right: a 44px target, filled while its menu is open. */
const TOOL_BUTTON =
  "hl-focusable hl-press relative flex size-11 shrink-0 items-center justify-center rounded-full text-fg transition-colors duration-(--hl-duration-fast) hover:bg-toolbar-hover aria-expanded:bg-nav-active";

interface CreateVerb {
  label: string;
  icon: LucideIcon;
  path: string;
  section: SectionId;
  gate: "write" | "admin" | "exchange";
}

const VERBS: readonly CreateVerb[] = [
  { label: "New hunt", icon: Radar, path: "/dashboard?hunt=1", section: "home", gate: "write" },
  { label: "Research a company", icon: Globe, path: "/analyze", section: "companies", gate: "write" },
  { label: "Import a list", icon: Upload, path: "/imports", section: "companies", gate: "write" },
  { label: "New request", icon: MessageSquarePlus, path: "/exchange/new", section: "exchange", gate: "exchange" },
  { label: "Add a company", icon: Building2, path: "/companies?new=1", section: "companies", gate: "write" },
  { label: "Add a source", icon: Rss, path: "/sources?new=1", section: "settings", gate: "write" },
  { label: "Add a competitor", icon: Swords, path: "/competitors?new=1", section: "learn", gate: "write" },
  { label: "Invite a teammate", icon: UserPlus, path: "/team?invite=1", section: "settings", gate: "admin" },
  { label: "New AI Assistant chat", icon: MessagesSquare, path: "/assistant", section: "settings", gate: "write" },
];

/** What people come to + for; the rest sits under a line of its own. */
const FIRST_VERBS: ReadonlySet<string> = new Set(["New hunt", "Research a company", "Import a list", "New request"]);

/**
 * The Create verbs this person may use. Shared
 * by the Create menu and the command bar's Create group. None for viewers
 * or in demo mode.
 */
export function createVerbs(
  org: string,
  access: ShellAccess,
  section: SectionId | undefined,
  exchange: boolean,
): { label: string; icon: LucideIcon; href: string; here: boolean }[] {
  if (access.demo || !access.write) return [];
  const allowed = VERBS.filter((v) => (v.gate === "admin" ? access.admin : v.gate === "exchange" ? exchange : access.write));
  const mine = (v: CreateVerb) => v.section === section;
  /* The same order everywhere, so a verb is where it was last time. */
  return allowed.map((v) => ({
    label: v.label,
    icon: v.icon,
    href: `/${org}${v.path}`,
    here: mine(v),
  }));
}

/**
 * Create (§5.5): every "make a new …" verb in one place, two or three clicks
 * nearer than its page. Absent, not
 * greyed out, for viewers and in demo mode: a menu of things you may not do
 * is a menu of refusals. Each item opens the page's own form; no new modals.
 */
export function CreateMenu({
  org,
  access,
  section,
  exchange,
  onHunt,
}: {
  org: string;
  access: ShellAccess;
  section: SectionId | undefined;
  exchange: boolean;
  /** Opens the New hunt sheet where the person already is. */
  onHunt: () => void;
}) {
  const verbs = createVerbs(org, access, section, exchange);
  const trigger = useRef<HTMLButtonElement | null>(null);
  /* `c` opens it, like the Create shortcut in the plan (§5.5). */
  useEffect(() => {
    if (verbs.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "c" || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || !singleKeysOn()) return;
      if (document.querySelector("dialog[open],[role=menu]")) return;
      e.preventDefault();
      trigger.current?.click();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [verbs.length]);
  if (verbs.length === 0) return null;
  const items: MenuItem[] = verbs.map((v, i) => ({
    label: v.label,
    icon: v.icon,
    ...(v.href.includes("?hunt=1") ? { onSelect: onHunt } : { href: v.href }),
    separated: i > 0 && FIRST_VERBS.has(verbs[i - 1]!.label) && !FIRST_VERBS.has(v.label),
  }));

  return (
    <Menu
      label="Create"
      align="end"
      linkComponent={Link}
      className="w-60"
      items={items}
      trigger={(props) => (
        <Tooltip label="Create" shortcut="C" align="end">
          <button
            type="button"
            {...props}
            ref={(el) => {
              trigger.current = el;
              props.ref(el);
            }}
            aria-label="Create"
            aria-keyshortcuts="c"
            className={TOOL_BUTTON}
          >
            <Plus className="size-[22px]" strokeWidth={1.9} />
          </button>
        </Tooltip>
      )}
    />
  );
}

/**
 * Help, shortcuts, feedback, What’s new and the home page. From lg they sit
 * in the account menu at the foot of the sidebar (owner, 9 Dec 2026: "plan all
 * those drop down menus so we don’t have multiple things in the top nav
 * bar"); below lg, in More. Called once, in the shell, so the
 * `?` key and the shortcuts dialog exist once whichever menu shows them.
 */
export function useHelpMenu(org: string): { items: MenuItem[]; dialog: ReactNode } {
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const helpHref = process.env.NEXT_PUBLIC_HELP_URL;
  const feedbackHref = process.env.NEXT_PUBLIC_FEEDBACK_URL;
  const touchOnly = useTouchOnly();
  const singleKeys = useSingleKeys();
  useShortcutsHotkey(setShortcutsOpen);

  const items: MenuItem[] = [
    ...(helpHref ? [{ label: "Help & docs", icon: BookOpen, href: helpHref, external: true }] : []),
    /* Not on a touch screen, where it would list keys the device does not
       have. `?` still opens it wherever there is a keyboard. */
    ...(touchOnly
      ? []
      : [
          { label: "Keyboard shortcuts", icon: Keyboard, hint: singleKeys ? "?" : undefined, onSelect: () => setShortcutsOpen(true) },
          /* WCAG 2.1.4: single-character shortcuts can be turned off. */
          {
            label: singleKeys ? "Turn off single-key shortcuts" : "Turn on single-key shortcuts",
            icon: KeyRound,
            onSelect: () => setSingleKeys(!singleKeys),
          },
        ]),
    ...(feedbackHref ? [{ label: "Send feedback", icon: MessageSquare, href: feedbackHref, external: true }] : []),
    { label: "What’s new", icon: Megaphone, href: `/${org}/whats-new` },
    /* The public site renders for signed-in visitors too, with a way back. */
    { label: "Huntloop home page", icon: Home, href: "/" },
  ];
  return { items, dialog: <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} /> };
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
      if (e.key !== "?" || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || !singleKeysOn()) return;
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
    { keys: ["/"], label: "Open the command bar (single key)" },
    { keys: ["?"], label: "Show keyboard shortcuts (single key)" },
    { keys: ["[", "]"], label: "Previous or next record, from a list (single key)" },
    { keys: ["c"], label: "Open Create (single key)" },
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
