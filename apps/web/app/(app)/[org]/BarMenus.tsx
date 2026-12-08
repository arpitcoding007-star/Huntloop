"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import {
  BookOpen,
  Building2,
  Ellipsis,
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
  Swords,
  Upload,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { Menu, Modal, Tooltip, useShortcutLabel, type MenuItem } from "@huntloop/ui";
import type { SectionId } from "../../../lib/navigation/registry";
import type { ShellAccess } from "./OrgShell";
import { isTyping, setSingleKeys, singleKeysOn, useSingleKeys } from "../../../lib/shortcuts";

/* The bar's icon strip (design/navigation/PLAN.md §5.10): square 28px
   buttons, 32 on a coarse pointer, filled while their menu is open. On a
   phone `hl-hit` gives each a 44px target without the button growing (UX-104). */
const STRIP_BUTTON =
  "hl-focusable hl-hit relative flex size-7 shrink-0 items-center justify-center rounded-tile text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:bg-nav-hover hover:text-fg aria-expanded:bg-nav-active aria-expanded:text-fg pointer-coarse:size-8";

interface CreateVerb {
  label: string;
  icon: LucideIcon;
  path: string;
  section: SectionId;
  gate: "write" | "admin" | "exchange";
}

const VERBS: readonly CreateVerb[] = [
  { label: "Research a company", icon: Globe, path: "/analyze", section: "discover", gate: "write" },
  { label: "Add a company", icon: Building2, path: "/companies?new=1", section: "discover", gate: "write" },
  { label: "Import a list", icon: Upload, path: "/imports", section: "discover", gate: "write" },
  { label: "Add a source", icon: Radar, path: "/sources?new=1", section: "discover", gate: "write" },
  { label: "Add a competitor", icon: Swords, path: "/competitors?new=1", section: "learn", gate: "write" },
  { label: "New Exchange request", icon: MessageSquarePlus, path: "/exchange/new", section: "exchange", gate: "exchange" },
  { label: "Invite a teammate", icon: UserPlus, path: "/team?invite=1", section: "settings", gate: "admin" },
  { label: "New AI Assistant chat", icon: MessagesSquare, path: "/assistant", section: "learn", gate: "write" },
];

/**
 * The Create verbs this person may use, the current section's first. Shared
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
  return [...allowed.filter(mine), ...allowed.filter((v) => !mine(v))].map((v) => ({
    label: v.label,
    icon: v.icon,
    href: `/${org}${v.path}`,
    here: mine(v),
  }));
}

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
  const here = verbs.filter((v) => v.here).length;
  const items: MenuItem[] = verbs.map((v, i) => ({
    label: v.label,
    icon: v.icon,
    href: v.href,
    separated: here > 0 && i === here,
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
            className={STRIP_BUTTON}
          >
            <Plus className="size-4" strokeWidth={1.75} />
          </button>
        </Tooltip>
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
export interface PhoneMenuExtras {
  /** Who is signed in: the account menu's header. */
  header: ReactNode;
  /** The bar's own controls that a phone has no room for: AI Assistant, Create. */
  lead: MenuItem[];
  /** The account menu's rows, sign out last. */
  account: MenuItem[];
}

/**
 * Help, shortcuts, feedback, What’s new and the home page. From lg they sit
 * at the foot of the account menu in the rail (owner, 9 Dec 2026: "plan all
 * those drop down menus so we don’t have multiple things in the top nav
 * bar"); below lg they open from More. Called once, in the shell, so the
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

/** More (⋯), below lg only: the help items, and on a phone everything else the bar has no room for. */
export function MoreMenu({ help, phone }: { help: MenuItem[]; phone?: PhoneMenuExtras }) {
  const isPhone = usePhone();
  const items = help.map((item, i) => (i === help.length - 2 ? { ...item, separated: true } : item));

  /* On a phone the bar is the menu button, the workspace, search, this and
     the bell. Everything else that lives in the bar on a wider screen is
     here, in the order a person reaches for it: the bar’s own tools, then
     their account and the workspace, then help, then leaving. */
  const phoneMode = Boolean(phone && isPhone);
  const shown: MenuItem[] = phoneMode && phone
    ? [
        ...phone.lead,
        ...phone.account.slice(0, -1).map((item, i) => (i === 0 && phone.lead.length ? { ...item, separated: true } : item)),
        ...items.map((item, i) => (i === 0 ? { ...item, separated: true } : item)),
        ...phone.account.slice(-1),
      ]
    : items;

  return (
    <Menu
      label="More"
      align="end"
      linkComponent={Link}
      className={phoneMode ? "w-[264px]" : "w-60"}
      header={phoneMode ? phone?.header : undefined}
      items={shown}
      trigger={(props) => (
        <Tooltip label="More" align="end">
          <button type="button" {...props} aria-label="More" className={STRIP_BUTTON}>
            <Ellipsis className="size-4" strokeWidth={1.75} />
          </button>
        </Tooltip>
      )}
    />
  );
}

/**
 * True below Tailwind's `sm` (640px), where the bar hides everything but
 * the essentials. False on the server and on first render, so the two agree.
 */
function usePhone(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia("(max-width: 639.98px)");
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(max-width: 639.98px)").matches,
    () => false,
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
