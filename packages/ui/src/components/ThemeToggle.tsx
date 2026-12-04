"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "../utils/cn";

export type ThemePreference = "system" | "light" | "dark";

/**
 * Kept in sync with the cookie name `apps/web/app/layout.tsx` reads
 * server-side to render the correct `data-theme` with zero flash. A shared
 * constants module for one string that crosses a package boundary would be
 * more machinery than the duplication it avoids.
 */
const COOKIE_NAME = "hl-theme";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

function resolveTheme(pref: ThemePreference): "light" | "dark" {
  if (pref !== "system") return pref;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Mirrors the bootstrap script in layout.tsx — same attributes, same cookie. */
function applyPreference(pref: ThemePreference) {
  const root = document.documentElement;
  root.setAttribute("data-theme-preference", pref);
  root.setAttribute("data-theme", resolveTheme(pref));
  document.cookie = `${COOKIE_NAME}=${pref}; path=/; max-age=${COOKIE_MAX_AGE}; samesite=lax`;
}

/**
 * Two choices, not three. The product follows the device's theme until a
 * person picks the other one, so "Match system" is the state nobody has to
 * choose: it is what you get by default, and what you get back by picking
 * the theme your device is already in (`useThemeChoice`).
 */
export const THEME_OPTIONS: { value: "light" | "dark"; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];
const OPTIONS = THEME_OPTIONS;

function systemTheme(): "light" | "dark" {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/**
 * The theme on screen, and a setter for the one a person picks.
 *
 * Picking the device's own theme stores "system", not that theme: someone
 * who chose dark on a dark laptop wants the product to turn light with the
 * laptop at sunrise, not to have quietly pinned it. Picking the other theme
 * pins it until they pick the device's theme again.
 */
export function useThemeChoice(): ["light" | "dark" | null, (theme: "light" | "dark") => void] {
  const [shown, setShown] = useState<"light" | "dark" | null>(null);
  useEffect(() => {
    const root = document.documentElement;
    const read = () => setShown(root.getAttribute("data-theme") === "dark" ? "dark" : "light");
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);
  return [
    shown,
    (theme) => {
      applyPreference(theme === systemTheme() ? "system" : theme);
      setShown(theme);
    },
  ];
}

/**
 * The current theme preference and a setter that applies it.
 *
 * Starts `null` and hydrates from the `data-theme-preference` attribute the
 * server (or the pre-paint bootstrap script, for "system") already set on
 * <html> — reading `document` during render would fight SSR, and guessing a
 * default would flash the wrong option briefly.
 *
 * Shared by the toggle and the account menu's theme row. Every instance
 * follows the attribute rather than its own state, so two controls on one
 * screen can never disagree about which option is chosen.
 */
export function useThemePreference(): [ThemePreference | null, (pref: ThemePreference) => void] {
  const [preference, setPreference] = useState<ThemePreference | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    const read = () => {
      const current = root.getAttribute("data-theme-preference");
      setPreference(current === "light" || current === "dark" ? current : "system");
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme-preference"] });
    return () => observer.disconnect();
  }, []);

  return [
    preference,
    (pref) => {
      applyPreference(pref);
      setPreference(pref);
    },
  ];
}

/**
 * Light / Dark switcher, following the device until one is picked. Applies instantly via the DOM + cookie
 * (see applyPreference) — no reload, no server round trip, since the theme
 * is a display preference rather than anything the server needs to know.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const [preference, setPreference] = useThemeChoice();

  if (!preference) {
    return <div className={cn("h-9 w-[66px] rounded-md", className)} aria-hidden />;
  }

  const index = Math.max(0, OPTIONS.findIndex((o) => o.value === preference));

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      /* A capsule track with one raised knob, the reference's Theme Switch:
         the knob slides to the choice and stretches toward it on the way,
         then lands round. The buttons sit over it and only carry the icons. */
      className={cn(
        /* No position of its own: callers place it (`absolute` on the auth
           pages). The knob is positioned in the inner row instead. */
        "inline-flex h-9 items-center rounded-control bg-well p-[3px] shadow-inset",
        className,
      )}
    >
      <div className="relative flex items-center gap-0.5">
      <span
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 size-7 pointer-coarse:size-8 transition-[translate] duration-(--hl-duration-slow) ease-emphasis motion-reduce:transition-none"
        style={{ translate: `calc(${index} * (100% + 2px)) 0` }}
      >
        {/* Re-keyed on every choice so the stretch replays. */}
        <span key={preference} className="hl-stretch block size-full rounded-[6px] bg-raised shadow-raised" />
      </span>
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const active = preference === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            title={label}
            onClick={() => setPreference(value)}
            className={cn(
              "hl-focusable relative flex size-7 pointer-coarse:size-8 items-center justify-center rounded-[6px] transition-colors duration-(--hl-duration-fast)",
              active ? "text-fg" : "text-fg-muted hover:text-fg",
            )}
          >
            <Icon className="size-4" strokeWidth={1.75} />
            <span className="sr-only">{label}</span>
          </button>
        );
      })}
      </div>
    </div>
  );
}
