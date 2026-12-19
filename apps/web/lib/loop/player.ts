import { LOOP_CLIPS, LOOP_STAGE, type LoopClip } from "./manifest.generated";

/**
 * How Loop moves, as the person chose it (Settings → You → Loop):
 *   full     every clip plays
 *   reduced  only what carries meaning plays (a check drawn, a catch, a
 *            stamp, a reaction); pending work and rest are stills
 *   paused   frozen on the current frame until resumed
 *   static   always a still that says what is happening; no frames play
 * Hidden is not a motion level: hidden Loop is not rendered at all.
 */
export type MotionLevel = "full" | "reduced" | "paused" | "static";

export const SPEED_MIN = 0.25;
export const SPEED_MAX = 3;

export function clampSpeed(speed: number | undefined): number {
  if (!speed || !Number.isFinite(speed)) return 1;
  return Math.min(SPEED_MAX, Math.max(SPEED_MIN, speed));
}

/** The device asks for less motion: full becomes reduced; the person's stricter choices stand. */
export function effectiveMotion(chosen: MotionLevel, deviceReduce: boolean): MotionLevel {
  return deviceReduce && chosen === "full" ? "reduced" : chosen;
}

/**
 * What part of the stage shows. "stage" is the whole 96 × 72 scene (props,
 * fishing line); "figure" is a 56 × 56 square around Loop himself, for small
 * places like the navigation.
 */
export type Framing = "stage" | "figure";
export const FRAMES: Record<Framing, { x: number; y: number; w: number; h: number }> = {
  stage: { x: 0, y: 0, w: LOOP_STAGE.w, h: LOOP_STAGE.h },
  figure: { x: 18, y: 12, w: 56, h: 56 },
};

/**
 * The scale that stays crisp for a requested width. Under one art pixel per
 * CSS pixel the art is smoothed down; above, it snaps to half-pixel steps,
 * which land on whole device pixels on any 2× screen.
 */
export function crispScale(width: number, framing: Framing = "stage"): { k: number; pixelated: boolean } {
  const w = FRAMES[framing].w;
  if (!Number.isFinite(width) || width <= 0) return { k: 1, pixelated: true };
  const raw = width / w;
  if (raw < 1) return { k: Math.max(0.25, raw), pixelated: false };
  return { k: Math.max(1, Math.round(raw * 2) / 2), pixelated: true };
}

export function sheetUrl(clip: LoopClip, dark: boolean): string {
  return `/loop/${clip}${dark ? ".dark" : ""}.png?v=${LOOP_CLIPS[clip].v}`;
}
