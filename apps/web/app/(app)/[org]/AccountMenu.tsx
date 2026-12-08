"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Bell, History, LogIn, LogOut, Palette, Plug, Settings, ShieldCheck, UserRound, Users } from "lucide-react";
import {
  Avatar,
  Menu,
  THEME_OPTIONS,
  useThemeChoice,
  type MenuItem,
} from "@huntloop/ui";
import type { ShellChrome } from "../../../lib/data/chrome";
import type { ShellAccess } from "./OrgShell";

/**
 * The account menu behind the avatar in the top bar.
 *
 * ── What is in it, and what is not ───────────────────────────────────────
 *
 * Four questions a person asks of the corner of the screen with their face
 * in it (design/navigation/PLAN.md §5.8):
 *
 *   · Who am I signed in as?          — the header; Profile & preferences,
 *                                        Notifications, Account & privacy
 *   · Which workspace, and its setup  — Workspace settings, Members and
 *                                        Activity log (admins), Integrations
 *   · How does it look                — Theme
 *   · Leave                           — Sign out
 *
 * "Switch workspace" is the switcher at the top left (R-4, D-3). From lg
 * the avatar sits at the foot of the rail, where the panel toggle was, and
 * its menu also holds help, shortcuts, What's new and showing or hiding the
 * side panel (owner, 9 Dec 2026), so the top bar keeps only the assistant,
 * Create and the bell. Below lg it stays in the bar and help is under More.
 *
 * ── Demo mode ────────────────────────────────────────────────────────────
 *
 * There is nobody signed in, so the header says so rather than inventing a
 * person, the personal items are omitted, and the last row is "Sign in"
 * instead of "Sign out". The avatar shows the workspace's initials, which is
 * the only true thing it can show.
 */
export interface AccountMenuProps {
  org: string;
  chrome: ShellChrome;
  access: ShellAccess;
  onSignOut: () => void;
}

/** The account menu's header and rows, shared by the avatar and the phone's More menu. */
export function useAccountMenu({ org, chrome, access, onSignOut }: AccountMenuProps): {
  items: MenuItem[];
  header: ReactNode;
} {
  const [theme, setTheme] = useThemeChoice();
  const account = chrome.account;
  const role = access.role ? access.role[0]!.toUpperCase() + access.role.slice(1) : null;

  const items: MenuItem[] = [
    ...(account
      ? [
          { label: "Profile & preferences", icon: UserRound, href: `/${org}/settings/you` },
          { label: "Notifications", icon: Bell, href: `/${org}/settings/you#notifications` },
          { label: "Account & privacy", icon: ShieldCheck, href: `/${org}/settings/privacy` },
        ]
      : []),
    { label: "Workspace settings", icon: Settings, href: `/${org}/settings`, separated: Boolean(account) },
    ...(access.admin && !access.demo ? [{ label: "Members", icon: Users, href: `/${org}/team` }] : []),
    { label: "Integrations", icon: Plug, href: `/${org}/settings/integrations` },
    ...(access.admin && !access.demo ? [{ label: "Activity log", icon: History, href: `/${org}/settings/activity` }] : []),
    {
      label: "Theme",
      icon: Palette,
      separated: true,
      choices: {
        /* Light and dark only: the device's theme is the default, and
           picking it again returns to following the device. */
        options: THEME_OPTIONS.map(({ value, label, icon }) => ({ value, label, icon })),
        value: theme,
        onChange: (value) => setTheme(value === "dark" ? "dark" : "light"),
      },
    },
    account
      ? {
          label: "Sign out",
          icon: LogOut,
          tone: "danger" as const,
          separated: true,
          /* `requestSubmit` on the real form in OrgShell rather than a
             fetch: sign-out changes state, so it has to be a POST. */
          onSelect: onSignOut,
        }
      : { label: "Sign in", icon: LogIn, href: "/login", separated: true },
  ];

  const header = (
    <div className="flex items-center gap-2.5">
      <Avatar initials={account?.name ?? chrome.orgName} src={account?.avatarUrl} className="size-9 text-caption" />
      <div className="min-w-0 leading-[1.3]">
        <p className="truncate text-ui font-semibold text-fg">{account?.name ?? chrome.orgName}</p>
        <p className="truncate text-caption text-fg-muted">
          {account ? [account.email, role].filter(Boolean).join(" · ") : "Sample data · nobody signed in"}
        </p>
      </div>
    </div>
  );

  return { items, header };
}

/**
 * The avatar and its menu. In the rail (`place="rail"`) it opens upward from
 * the rail's foot, with `extra` (help, the panel toggle) before Sign out.
 * On a phone the avatar is not in the bar: the same header and items open
 * from More (⋯) instead, so the bar keeps room for the workspace name.
 */
export function AccountMenu({
  place = "bar",
  extra = [],
  ...props
}: AccountMenuProps & { place?: "bar" | "rail"; extra?: MenuItem[] }) {
  const account_ = useAccountMenu(props);
  const header = account_.header;
  const items = extra.length
    ? [
        ...account_.items.slice(0, -1),
        ...extra.map((item, i) => (i === 0 ? { ...item, separated: true } : item)),
        ...account_.items.slice(-1),
      ]
    : account_.items;
  const account = props.chrome.account;
  const orgName = props.chrome.orgName;
  const rail = place === "rail";
  return (
    <Menu
      label="Account"
      align={rail ? "start" : "end"}
      side={rail ? "top" : "bottom"}
      linkComponent={Link}
      className="w-[264px]"
      header={header}
      items={items}
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label={account ? `Account menu for ${account.name}` : "Account menu"}
          className={
            rail
              ? "hl-focusable group flex size-11 shrink-0 items-center justify-center rounded-tile transition-colors duration-(--hl-duration-fast) hover:bg-nav-hover aria-expanded:bg-nav-hover"
              : "hl-focusable hl-hit group flex shrink-0 items-center rounded-control transition-shadow duration-(--hl-duration-fast) aria-expanded:shadow-[0_0_0_3px_var(--hl-brand-surface)]"
          }
        >
          <Avatar
            initials={account?.name ?? orgName}
            src={account?.avatarUrl}
            className={(rail ? "size-8" : "size-7") + " text-micro transition-[filter] duration-(--hl-duration-fast) group-hover:brightness-[0.96]"}
          />
        </button>
      )}
    />
  );
}
