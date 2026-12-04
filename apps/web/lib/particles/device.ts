/**
 * What this device gets (PLAN.md §7), where the frame goes (§6) and the
 * palette, read from the page's own tokens (§10).
 */
import type { Layout, Palette } from "./engine";
import { FRAME_H, FRAME_W } from "./shapes";

export interface Tier {
  name: "desktop-capable" | "desktop" | "tablet" | "phone" | "low";
  count: number;
  dprMax: number;
  pointer: boolean;
  ripple: boolean;
  staticIfSlow: boolean;
  /** Secondary motions that travel (pulses, packets) are kept off on a phone. */
  simple: boolean;
}

/** Software rendering: no GPU at all. Treated like a low-power device. */
const SOFTWARE_GPU = /SwiftShader|llvmpipe|Software|Microsoft Basic Render/i;
/** Integrated or software GPUs that should not get the top tier. */
const LOW_GPU = /SwiftShader|llvmpipe|Software|Mali-[4T]|Adreno \(TM\) [1-5]\d\d|PowerVR|Intel\(R\) (HD|UHD) Graphics [1-6]\d\d/i;

function gpuName(): string {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    if (!gl) return "";
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return name;
  } catch {
    return "";
  }
}

export function pickTier(override?: number): Tier {
  const w = window.innerWidth;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  const gpu = gpuName();
  let tier: Tier;
  if (nav.connection?.saveData || (nav.deviceMemory !== undefined && nav.deviceMemory <= 2) || SOFTWARE_GPU.test(gpu)) {
    tier = { name: "low", count: 5000, dprMax: 1, pointer: false, ripple: false, staticIfSlow: true, simple: true };
  } else if (w < 768) {
    tier = { name: "phone", count: 12000, dprMax: 1.5, pointer: false, ripple: true, staticIfSlow: true, simple: true };
  } else if (w < 1024 || coarse) {
    tier = { name: "tablet", count: 30000, dprMax: 1.5, pointer: false, ripple: true, staticIfSlow: true, simple: false };
  } else if ((navigator.hardwareConcurrency ?? 4) >= 8 && !LOW_GPU.test(gpu)) {
    tier = { name: "desktop-capable", count: 120000, dprMax: 2, pointer: true, ripple: false, staticIfSlow: false, simple: false };
  } else {
    tier = { name: "desktop", count: 60000, dprMax: 1.5, pointer: true, ripple: false, staticIfSlow: false, simple: false };
  }
  if (override && override > 0) tier = { ...tier, count: Math.min(200000, Math.max(1000, Math.round(override))) };
  return tier;
}

type Rect = { left: number; top: number; right: number; bottom: number };

/**
 * Where the 1000 × 600 frame sits in the hero (PLAN.md §6):
 * desktop, the right two-thirds, so the centred headline reads first;
 * tablet, behind and below the text; phone, below the buttons.
 */
export function heroLayout(width: number, height: number, dpr: number, text: Rect | null, tierName: Tier["name"]): Layout {
  let box: { x: number; y: number; w: number; h: number };
  const textBottom = text ? text.bottom : height * 0.4;
  if (width >= 1024) {
    // Below the words and weighted to the right, so the centred headline
    // reads first and the picture never sits behind the buttons.
    const top = textBottom - 24;
    box = { x: width * 0.24, y: top, w: width * 0.74, h: Math.max(240, height - top - 28) };
  } else if (width >= 768) {
    box = { x: width * 0.04, y: textBottom - 40, w: width * 0.92, h: height - textBottom + 20 };
  } else {
    box = { x: width * 0.04, y: textBottom + 16, w: width * 0.92, h: Math.max(160, height - textBottom - 32) };
  }
  // A portrait phone fits the frame's middle 700 units: every picture but
  // Discover's network lives there, and the network can lose its edges.
  const fitW = width < 768 ? 700 : FRAME_W;
  const scale = Math.min(box.w / fitW, box.h / FRAME_H);
  const frame = { scale, x: box.x + (box.w - FRAME_W * scale) / 2, y: box.y + (box.h - FRAME_H * scale) / 2 };
  const safe = text ? ([text.left - 24, text.top - 24, text.right + 24, text.bottom + 24] as const) : null;
  // Finer dots in a small picture so its shapes stay legible.
  const dotScale = tierName === "phone" ? 0.85 : scale < 0.6 ? 0.9 : 1;
  return { width, height, dpr, frame, safe, dotScale };
}

/** Fit the frame to a whole canvas (the test page). */
export function fullLayout(width: number, height: number, dpr: number): Layout {
  const scale = Math.min((width * 0.9) / FRAME_W, (height * 0.85) / FRAME_H);
  return { width, height, dpr, frame: { scale, x: (width - FRAME_W * scale) / 2, y: (height - FRAME_H * scale) / 2 }, safe: null, dotScale: 1 };
}

/** A CSS colour → linear-ish 0..1 RGB, through the browser's own parser. */
export function cssColor(value: string, fallback: Palette["base"]): Palette["base"] {
  const c = document.createElement("canvas").getContext("2d");
  if (!c || !value) return fallback;
  c.fillStyle = "#000";
  c.fillStyle = value;
  const v = c.fillStyle;
  if (v.startsWith("#") && v.length === 7) return [parseInt(v.slice(1, 3), 16) / 255, parseInt(v.slice(3, 5), 16) / 255, parseInt(v.slice(5, 7), 16) / 255];
  const m = v.match(/[\d.]+/g);
  return m && m.length >= 3 ? [Number(m[0]) / 255, Number(m[1]) / 255, Number(m[2]) / 255] : fallback;
}

/**
 * The dots are quieter than the words: the muted text colour. The focus is
 * Meridian blue (its readable variant in dark, where the brand itself is too
 * deep to read as a dot on near-black).
 */
export function readPalette(el: Element): Palette {
  const cs = getComputedStyle(el);
  const dark = document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
  return {
    base: cssColor(cs.getPropertyValue("--hl-text-muted").trim(), dark ? [0.62, 0.62, 0.62] : [0.32, 0.35, 0.38]),
    accent: cssColor(cs.getPropertyValue(dark ? "--hl-brand-text" : "--hl-brand").trim(), [0.25, 0.39, 0.74]),
  };
}
