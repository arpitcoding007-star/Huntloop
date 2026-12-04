"use client";

import { useEffect, useState } from "react";
import type { Variant } from "./sprites";

/**
 * The companion's settings, remembered in this browser like the rest of the
 * shell's display preferences (sidebar panel, assistant width). A change made
 * on Settings → You reaches the companion at once through a window event, and
 * other tabs through the `storage` event.
 */

export type Motion = "full" | "reduced" | "still";
export type Corner = "bottom-right" | "bottom-left" | "top-right" | "top-left";

export interface CompanionPrefs {
  on: boolean;
  variant: Variant;
  motion: Motion;
  /** The one-line speech bubble when a page opens. */
  tips: boolean;
  corner: Corner;
  /** Tucked into a small tab at the edge until brought back. */
  tucked: boolean;
}

export const DEFAULT_PREFS: CompanionPrefs = {
  on: true,
  variant: "male",
  motion: "full",
  tips: true,
  corner: "bottom-right",
  tucked: false,
};

export const PREFS_KEY = "hl:companion";
const EVENT = "hl:companion-prefs";

const CORNERS: readonly Corner[] = ["bottom-right", "bottom-left", "top-right", "top-left"];

/** Whatever is stored, as valid settings: unknown or broken values fall back to the defaults. */
export function parsePrefs(raw: string | null): CompanionPrefs {
  if (!raw) return DEFAULT_PREFS;
  let v: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return DEFAULT_PREFS;
    v = parsed as Record<string, unknown>;
  } catch {
    return DEFAULT_PREFS;
  }
  return {
    on: typeof v.on === "boolean" ? v.on : DEFAULT_PREFS.on,
    variant: v.variant === "female" ? "female" : "male",
    motion: v.motion === "reduced" || v.motion === "still" ? v.motion : "full",
    tips: typeof v.tips === "boolean" ? v.tips : DEFAULT_PREFS.tips,
    corner: CORNERS.includes(v.corner as Corner) ? (v.corner as Corner) : DEFAULT_PREFS.corner,
    tucked: v.tucked === true,
  };
}

export function readPrefs(): CompanionPrefs {
  try {
    return parsePrefs(localStorage.getItem(PREFS_KEY));
  } catch {
    return DEFAULT_PREFS;
  }
}

export function writePrefs(patch: Partial<CompanionPrefs>): CompanionPrefs {
  const next = { ...readPrefs(), ...patch };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    /* Not remembered; still applied to this page. */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: next }));
  return next;
}

/**
 * The settings, live. `null` until read after mount, so the server render and
 * the first client render agree and nothing flashes in a corner.
 */
export function useCompanionPrefs(): [CompanionPrefs | null, (patch: Partial<CompanionPrefs>) => void] {
  const [prefs, setPrefs] = useState<CompanionPrefs | null>(null);
  useEffect(() => {
    setPrefs(readPrefs());
    const onLocal = (e: Event) => setPrefs((e as CustomEvent<CompanionPrefs>).detail);
    const onStorage = (e: StorageEvent) => {
      if (e.key === PREFS_KEY) setPrefs(parsePrefs(e.newValue));
    };
    window.addEventListener(EVENT, onLocal);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENT, onLocal);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return [prefs, (patch) => setPrefs(writePrefs(patch))];
}
