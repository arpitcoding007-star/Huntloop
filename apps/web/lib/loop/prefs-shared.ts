/** Loop's settings, as stored. Shared by the browser and the server action that keeps the account copy. */

export type Corner = "bottom-right" | "bottom-left" | "top-right" | "top-left";
/** "always": Loop keeps you company on every page. "contextual": only while something is happening. */
export type Presence = "always" | "contextual";

/**
 * How Loop appears:
 *   full     every animation and interaction
 *   reduced  only subtle, essential animation
 *   paused   frozen where it is until resumed
 *   static   visible, never animated
 *   hidden   gone everywhere: no Loop, no space kept, no timers
 */
export type LoopMode = "full" | "reduced" | "paused" | "static" | "hidden";
export const LOOP_MODES: readonly LoopMode[] = ["full", "reduced", "paused", "static", "hidden"];

export interface LoopPrefs {
  mode: LoopMode;
  /** What "Resume" returns to after Paused. */
  resume: "full" | "reduced" | "static";
  presence: Presence;
  /** The one-line hint when a page opens. */
  tips: boolean;
  corner: Corner;
  /** Tucked into a small tab at the edge until brought back. */
  tucked: boolean;
  /** When last changed (ms), so the newer of the browser's and the account's copies wins. */
  updatedAt: number;
}

export const DEFAULT_LOOP_PREFS: LoopPrefs = {
  mode: "full",
  resume: "full",
  presence: "always",
  tips: true,
  corner: "bottom-right",
  tucked: false,
  updatedAt: 0,
};

export const LOOP_PREFS_KEY = "hl:loop";
/** The old pixel companion's key: read once so its choices carry over. */
export const LEGACY_KEY = "hl:companion";

const CORNERS: readonly Corner[] = ["bottom-right", "bottom-left", "top-right", "top-left"];

/** Whatever is stored, as valid settings. Unknown or broken values fall back to the defaults. */
export function parseLoopPrefs(raw: string | null): LoopPrefs {
  if (!raw) return DEFAULT_LOOP_PREFS;
  let v: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return DEFAULT_LOOP_PREFS;
    v = parsed as Record<string, unknown>;
  } catch {
    return DEFAULT_LOOP_PREFS;
  }
  /* Older shapes: Loop's first settings (visible + motion) and the old companion's (on + motion "still"). */
  const visible = typeof v.visible === "boolean" ? v.visible : typeof v.on === "boolean" ? v.on : true;
  const mode: LoopMode = LOOP_MODES.includes(v.mode as LoopMode)
    ? (v.mode as LoopMode)
    : !visible
      ? "hidden"
      : v.motion === "reduced"
        ? "reduced"
        : v.motion === "off" || v.motion === "still" || v.motion === "static"
          ? "static"
          : "full";
  return {
    mode,
    resume: v.resume === "reduced" || v.resume === "static" ? v.resume : "full",
    presence: v.presence === "contextual" ? "contextual" : "always",
    tips: typeof v.tips === "boolean" ? v.tips : DEFAULT_LOOP_PREFS.tips,
    corner: CORNERS.includes(v.corner as Corner) ? (v.corner as Corner) : DEFAULT_LOOP_PREFS.corner,
    tucked: v.tucked === true,
    updatedAt: typeof v.updatedAt === "number" && Number.isFinite(v.updatedAt) && v.updatedAt > 0 ? v.updatedAt : 0,
  };
}
