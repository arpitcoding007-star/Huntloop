"use client";

import { useEffect, useState } from "react";

export type VisionPreference = "default" | "red-green" | "blue-yellow";

/**
 * Kept in sync with `VISION_COOKIE_NAME` in apps/web/lib/theme.ts, which the
 * root layout reads so the right palette is in the first paint.
 */
const COOKIE_NAME = "hl-vision";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const VISION_OPTIONS: { value: VisionPreference; label: string; description: string }[] = [
  { value: "default", label: "Default", description: "Green for confirmed, red for a problem, orange for a warning." },
  {
    value: "red-green",
    label: "Red-green safe",
    description: "For protanopia and deuteranopia. Confirmed is blue, a problem is vermillion, a warning is yellow.",
  },
  {
    value: "blue-yellow",
    label: "Blue-yellow safe",
    description: "For tritanopia. Confirmed is teal, a problem is magenta-red, a warning is deep orange.",
  },
];

/**
 * The colour-vision palette, applied at once by setting `data-vision` on
 * <html> (tokens.css remaps every status colour from it) and remembered in
 * a cookie for the next first paint. A display preference, like the theme:
 * it belongs to this browser rather than the account.
 */
export function useVisionPreference(): [VisionPreference | null, (pref: VisionPreference) => void] {
  const [pref, setPref] = useState<VisionPreference | null>(null);
  useEffect(() => {
    const v = document.documentElement.getAttribute("data-vision");
    setPref(v === "red-green" || v === "blue-yellow" ? v : "default");
  }, []);
  return [
    pref,
    (next) => {
      const root = document.documentElement;
      if (next === "default") root.removeAttribute("data-vision");
      else root.setAttribute("data-vision", next);
      document.cookie = `${COOKIE_NAME}=${next}; path=/; max-age=${COOKIE_MAX_AGE}; samesite=lax`;
      setPref(next);
    },
  ];
}
