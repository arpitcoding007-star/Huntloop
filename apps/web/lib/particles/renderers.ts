/**
 * The two renderers behind the engine.
 *
 * WebGL2 (PLAN.md §4.1): every particle's place in all seven stages lives in
 * one float texture, uploaded once. A frame is a handful of uniforms and one
 * `gl.POINTS` draw; the CPU does no per-particle work.
 *
 * Canvas 2D (§9): where WebGL2 is missing. A few thousand particles, the same
 * choreography computed on the CPU (motion.ts), at 30fps.
 */
import type { Cloud } from "./build";
import { place, type Moment, type Placed } from "./motion";
import { FRAGMENT, VERTEX } from "./shaders";
import { STAGE_COUNT } from "./shapes";

export type RGB = readonly [number, number, number];

export interface FrameState {
  m: Moment;
  time: number;
  /** Particles to draw: a prefix of the cloud, which is an even sample. */
  count: number;
  drift: number;
  alpha: number;
  /** Phones: no travelling pulses or packets. */
  simple: boolean;
  pointer: readonly [number, number, number];
  ripple: readonly [number, number, number, number];
}

export interface Layout {
  /** Canvas size in CSS px. */
  width: number;
  height: number;
  dpr: number;
  /** Frame (1000 × 600) to CSS px: scale and top-left offset. */
  frame: { scale: number; x: number; y: number };
  /** The text-safe rectangle in CSS px, or null. */
  safe: readonly [number, number, number, number] | null;
  /** Dot size multiplier (a small picture gets slightly finer dots). */
  dotScale: number;
}

export interface Palette {
  base: RGB;
  accent: RGB;
}

export interface Renderer {
  readonly kind: "webgl" | "2d";
  load(cloud: Cloud): void;
  resize(layout: Layout): void;
  /** `theme` mixes from palette `from` to palette `to`. `clear: false` draws over the last pass (the reduced-motion crossfade). */
  draw(state: FrameState, from: Palette, to: Palette, theme: number, clear?: boolean): void;
  /** True if the GPU context is gone and the frame cannot be drawn. */
  lost(): boolean;
  destroy(): void;
}

/* ── WebGL2 ────────────────────────────────────────────────────────────── */

const TEX_W = 2048;

export function createWebGLRenderer(canvas: HTMLCanvasElement): Renderer | null {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "high-performance", preserveDrawingBuffer: false });
  if (!gl) return null;

  let program: WebGLProgram | null = null;
  let texture: WebGLTexture | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let loc: Record<string, WebGLUniformLocation | null> = {};
  let cloud: Cloud | null = null;
  let rows = 0;
  let layout: Layout | null = null;
  let isLost = false;

  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(`particles: shader failed: ${gl.getShaderInfoLog(sh)}`);
    return sh;
  };

  const init = () => {
    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`particles: link failed: ${gl.getProgramInfoLog(p)}`);
    program = p;
    vao = gl.createVertexArray(); // no attributes: gl_VertexID is the particle
    loc = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i)!.name;
      loc[name] = gl.getUniformLocation(p, name);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (cloud) upload(cloud);
  };

  const upload = (c: Cloud) => {
    rows = Math.ceil(c.n / TEX_W);
    // Seven stages, then one slice of shell coordinates.
    const padded = new Float32Array(TEX_W * rows * (STAGE_COUNT + 1) * 4);
    for (let s = 0; s < STAGE_COUNT; s++) padded.set(c.data.subarray(s * c.n * 4, (s + 1) * c.n * 4), s * TEX_W * rows * 4);
    padded.set(c.shell, STAGE_COUNT * TEX_W * rows * 4);
    if (texture) gl.deleteTexture(texture);
    texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, TEX_W, rows * (STAGE_COUNT + 1), 0, gl.RGBA, gl.FLOAT, padded);
  };

  const onLost = (e: Event) => {
    e.preventDefault(); // asks the browser to restore it
    isLost = true;
  };
  const onRestored = () => {
    isLost = false;
    texture = null;
    init();
    if (layout) r.resize(layout);
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  try {
    init();
  } catch (err) {
    console.warn(err);
    return null;
  }

  const r: Renderer = {
    kind: "webgl",
    load(c) {
      cloud = c;
      if (!isLost) upload(c);
    },
    resize(l) {
      layout = l;
      const w = Math.max(1, Math.round(l.width * l.dpr));
      const h = Math.max(1, Math.round(l.height * l.dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
    },
    draw(st, from, to, theme, clear = true) {
      if (isLost || !program || !cloud || !layout || !texture) return;
      if (clear) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      if (st.alpha <= 0 || st.count <= 0) return;
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      const l = layout;
      gl.uniform1i(loc.uData!, 0);
      gl.uniform1i(loc.uCols!, TEX_W);
      gl.uniform1i(loc.uRows!, rows);
      gl.uniform1i(loc.uStageA!, st.m.a);
      gl.uniform1i(loc.uStageB!, st.m.b);
      gl.uniform1f(loc.uTauA!, st.m.tau);
      gl.uniform1f(loc.uProgress!, st.m.progress);
      gl.uniform1f(loc.uTime!, st.time);
      gl.uniform3f(loc.uFrame!, l.frame.scale, l.frame.x, l.frame.y);
      gl.uniform2f(loc.uRes!, l.width, l.height);
      gl.uniform1f(loc.uDpr!, l.dpr);
      gl.uniform3f(loc.uPointer!, ...st.pointer);
      gl.uniform4f(loc.uRipple!, ...st.ripple);
      const s = l.safe ?? [-1, -1, -1, -1];
      gl.uniform4f(loc.uSafe!, s[0], s[1], s[2], s[3]);
      gl.uniform1f(loc.uDrift!, st.drift);
      gl.uniform1f(loc.uAlpha!, st.alpha);
      gl.uniform3f(loc.uBaseA!, ...from.base);
      gl.uniform3f(loc.uBaseB!, ...to.base);
      gl.uniform3f(loc.uAccA!, ...from.accent);
      gl.uniform3f(loc.uAccB!, ...to.accent);
      gl.uniform1f(loc.uTheme!, theme);
      gl.uniform1f(loc.uDotScale!, l.dotScale);
      gl.uniform1f(loc.uSimple!, st.simple ? 1 : 0);
      gl.drawArrays(gl.POINTS, 0, Math.min(st.count, cloud.n));
    },
    lost: () => isLost,
    destroy() {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      if (texture) gl.deleteTexture(texture);
      if (program) gl.deleteProgram(program);
      if (vao) gl.deleteVertexArray(vao);
    },
  };
  return r;
}

/* ── Canvas 2D ─────────────────────────────────────────────────────────── */

export function createCanvasRenderer(canvas: HTMLCanvasElement): Renderer | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  let cloud: Cloud | null = null;
  let layout: Layout | null = null;
  const p: Placed = { x: 0, y: 0, size: 0, alpha: 0, accent: 0 };
  const mix = (a: RGB, b: RGB, t: number) => a.map((v, i) => Math.round((v + (b[i]! - v) * t) * 255)) as unknown as RGB;

  const paint = (st: FrameState, from: Palette, to: Palette, theme: number) => {
    if (!cloud || !layout || st.alpha <= 0) return;
    const l = layout;
    const base = mix(from.base, to.base, theme);
    const acc = mix(from.accent, to.accent, theme);
    const n = Math.min(st.count, cloud.n);
    const s = l.safe;
    ctx.setTransform(l.dpr, 0, 0, l.dpr, 0, 0);
    for (let i = 0; i < n; i++) {
      place(cloud.data, cloud.n, i, st.m, st.time, st.drift, p, st.simple, cloud.shell);
      const x = l.frame.x + p.x * l.frame.scale;
      const y = l.frame.y + p.y * l.frame.scale;
      let a = p.alpha * st.alpha;
      if (s && x > s[0] && x < s[2] && y > s[1] && y < s[3]) a *= 0.12;
      const c = p.accent > 0.5 ? acc : base;
      ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
      const d = Math.max(1, p.size * l.dotScale * 1.4);
      ctx.fillRect(x - d / 2, y - d / 2, d, d);
    }
  };

  return {
    kind: "2d",
    load(c) {
      cloud = c;
    },
    resize(l) {
      layout = l;
      canvas.width = Math.max(1, Math.round(l.width * l.dpr));
      canvas.height = Math.max(1, Math.round(l.height * l.dpr));
    },
    draw(st, from, to, theme, clear = true) {
      if (clear) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      paint(st, from, to, theme);
    },
    lost: () => false,
    destroy() {},
  };
}
