/**
 * The two shaders (PLAN.md §4.1). The vertex shader does all the motion:
 * read the particle's place in the stage it is leaving and the one it is
 * going to, mix by its own eased progress, add the stage's secondary motion,
 * drift, breathing, the cursor and the text-safe zone. The CPU uploads a few
 * uniforms a frame and nothing else.
 *
 * motion.ts is the JavaScript twin of this file. A change here is made there.
 */
import { FOCUS, GEOM } from "./shapes";

const v2 = ([x, y]: readonly [number, number] | readonly number[]) => `vec2(${x!.toFixed(1)}, ${y!.toFixed(1)})`;

export const VERTEX = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

uniform sampler2D uData;
uniform int uCols;
uniform int uRows;
uniform int uStageA;
uniform int uStageB;
uniform float uTauA;
uniform float uProgress;
uniform float uTime;
uniform vec3 uFrame;    // scale (css px per frame unit), offset x, offset y
uniform vec2 uRes;      // canvas, css px
uniform float uDpr;
uniform vec3 uPointer;  // css px, strength 0..1
uniform vec4 uRipple;   // css px, age (s), strength
uniform vec4 uSafe;     // text-safe rect, css px (x0, y0, x1, y1)
uniform float uDrift;   // 1 normally, 0 for reduced motion
uniform float uAlpha;   // global, for the reduced-motion crossfade
uniform vec3 uBaseA;
uniform vec3 uBaseB;
uniform vec3 uAccA;
uniform vec3 uAccB;
uniform float uTheme;   // 0 → palette A, 1 → palette B
uniform float uDotScale;
uniform float uSimple;  // 1 on a phone: no travelling pulses or packets

out vec4 vColor;

const vec2 FOCUS[7] = vec2[7](${FOCUS.map(v2).join(", ")});
const vec2 TARGET = ${v2([GEOM.target.x, GEOM.target.y])};
const vec2 LOOP = ${v2([GEOM.loop.x, GEOM.loop.y])};
const vec2 PA = ${v2(GEOM.path.a)};
const vec2 PC = ${v2(GEOM.path.c)};
const vec2 PB = ${v2(GEOM.path.b)};
const float HOLD = 3.4;
const float SPREAD = 0.1;
const float PI = 3.14159265;

vec4 fetchP(int stage, int i) {
  return texelFetch(uData, ivec2(i % uCols, stage * uRows + i / uCols), 0);
}
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
bool has(float flags, float f) { return mod(floor(flags / f), 2.0) > 0.5; }
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
vec2 bez(float t) { float u = 1.0 - t; return u * u * PA + 2.0 * u * t * PC + t * t * PB; }
float bezAngle(float t) { vec2 d = 2.0 * (1.0 - t) * (PC - PA) + 2.0 * t * (PB - PC); return atan(d.y, d.x); }

vec2 secondary(int stage, vec2 p, float flags, float tau, inout float bright) {
  float reveal = floor(flags / 8.0);
  if (stage == 1 && reveal > 0.0) {
    float t0 = 0.25 + 0.25 * (reveal - 1.0);
    bright *= smoothstep(t0, t0 + 0.2, tau);
  }
  if (!has(flags, 2.0)) return p;
  if (uSimple > 0.5 && (stage == 2 || stage == 5)) return p;
  if (stage == 0) return p + vec2(40.0 * sin(tau * 0.55), 22.0 * sin(tau * 0.9));
  if (stage == 2) { float d = length(p - vec2(500.0, 300.0)); bright *= 0.7 + 0.6 * max(0.0, sin(d * 0.06 + tau * 4.0)); return p; }
  if (stage == 3) return TARGET + (p - TARGET) * (1.0 + 0.07 * sin(tau * 3.0));
  if (stage == 4) {
    float t = smoothstep(0.0, HOLD, tau);
    return bez(t) + rot(p - bez(0.5), bezAngle(t) - bezAngle(0.5));
  }
  if (stage == 5) {
    if (p.y > 440.0) return vec2(${GEOM.strip.x0.toFixed(1)} + mod(p.x - ${GEOM.strip.x0.toFixed(1)} + tau * 70.0, ${GEOM.strip.w.toFixed(1)}), p.y);
    bright *= 0.75 + 0.25 * (1.0 + sin(tau * 4.0));
    return p;
  }
  if (stage == 6) return LOOP + rot(p - LOOP, tau * 0.32);
  return p;
}

// The folding shell (owner's reference videos, 5 Dec 2026). Mid-morph the
// dots gather onto one turning, creased sphere of dots, then unfold into the
// next picture. Each particle has a fixed (u, v) on it (build.ts), laid out
// so neighbours in a picture are neighbours on the shell.
const vec2 SHELL_C = vec2(500.0, 300.0);
const float SHELL_R = 250.0;
vec3 shell(vec2 uv, float time) {
  float lon = (uv.x - 0.5) * PI * 2.0;
  float lat = asin(clamp(uv.y * 2.0 - 1.0, -1.0, 1.0));
  vec3 s = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon));
  s *= 1.0 + 0.08 * sin(3.0 * lon + 2.0 * lat + time * 0.9) + 0.05 * sin(5.0 * lat - 2.0 * lon - time * 0.7);
  s.xz = rot(s.xz, time * 0.35);
  s.yz = rot(s.yz, 0.35);
  return s;
}

void main() {
  int i = gl_VertexID;
  vec4 A = fetchP(uStageA, i);
  vec4 B = fetchP(uStageB, i);
  float seed = hash(float(i) + 0.5);

  float bA = 1.0, bB = 1.0;
  vec2 pa = secondary(uStageA, A.xy, A.z, uTauA, bA);
  vec2 pb = secondary(uStageB, B.xy, B.z, 0.0, bB);

  // Leave from the focus outward: the new picture develops like an exposure.
  float d = clamp(length(A.xy - FOCUS[uStageA]) / 650.0, 0.0, 1.0);
  float t = clamp((uProgress - d * SPREAD) / (1.0 - SPREAD), 0.0, 1.0);
  t = t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;

  vec2 p = mix(pa, pb, t);

  // Onto the shell and off it again: held through the middle of the morph.
  float sh = smoothstep(0.0, 0.35, t) * (1.0 - smoothstep(0.65, 1.0, t));
  vec3 s3 = shell(fetchP(7, i).xy, uTime);
  vec2 ps = SHELL_C + s3.xy * SHELL_R;
  p = mix(p, ps, sh);
  // Lit from the upper left; the far side falls into shadow, as in the reference.
  vec3 n = normalize(s3);
  float lit = 0.18 + 0.82 * clamp(dot(n, normalize(vec3(-0.5, -0.6, 0.65))) * 0.5 + 0.5, 0.0, 1.0);
  lit *= mix(0.35, 1.0, smoothstep(-0.6, 0.4, n.z));
  float shade = mix(1.0, lit * 1.25, sh);

  // Cloth light across a still picture: slow bands of light over the dots.
  float band = 0.82 + 0.18 * sin(dot(p, vec2(0.011, 0.007)) + uTime * 0.5 + 1.5 * sin(p.y * 0.013 + uTime * 0.3));
  shade *= mix(1.0, band, uDrift * (1.0 - sh));

  p += 1.0 * uDrift * vec2(sin(uTime * (0.3 + seed * 0.4) + seed * 40.0), cos(uTime * (0.25 + fract(seed * 7.0) * 0.4) + seed * 90.0));

  float mid = sin(PI * uProgress);
  float k = 1.0 + 0.006 * sin(uTime * PI * 2.0 / 7.0) * uDrift;
  p = SHELL_C + (p - SHELL_C) * k;

  vec2 css = uFrame.yz + p * uFrame.x;

  // The cursor parts the cloud a little; a tap sends a ripple.
  vec2 dp = css - uPointer.xy;
  float dd = length(dp);
  if (uPointer.z > 0.0 && dd < 90.0 && dd > 0.001) css += dp / dd * (90.0 - dd) * 0.35 * uPointer.z;
  if (uRipple.w > 0.0) {
    vec2 dr = css - uRipple.xy;
    float rr = length(dr);
    float front = uRipple.z * 420.0;
    if (rr > 0.001) css += dr / rr * exp(-pow(rr - front, 2.0) / 500.0) * 14.0 * uRipple.w;
  }

  // Behind the headline and the buttons the cloud all but disappears.
  float safe = 1.0;
  if (css.x > uSafe.x && css.x < uSafe.z && css.y > uSafe.y && css.y < uSafe.w) {
    safe = 0.12;
    vec2 c = (uSafe.xy + uSafe.zw) * 0.5;
    css += normalize(css - c + vec2(0.001)) * 6.0;
  }

  float w = mix(A.w, B.w, t);
  float acc = mix(has(A.z, 1.0) ? 1.0 : 0.0, has(B.z, 1.0) ? 1.0 : 0.0, t);
  float size = (0.6 + 1.2 * mix(w, 0.4, sh)) * uDotScale;
  // On the shell every dot is the same fine grain, lit by the light alone.
  w = mix(w, 0.55, sh);
  float alpha = (0.18 + 0.55 * w) * shade * mix(bA, bB, t) * (1.0 - 0.1 * mid) * safe * uAlpha;
  // Under one device pixel, a dot keeps one pixel and gives up alpha instead.
  float px = size * uDpr;
  if (px < 1.0) { alpha *= px; px = 1.0; }

  vec3 base = mix(uBaseA, uBaseB, uTheme);
  vec3 accent = mix(uAccA, uAccB, uTheme);
  vColor = vec4(mix(base, accent, acc), alpha);
  gl_PointSize = px + 1.0; // +1 for the soft edge
  gl_Position = vec4(css.x / uRes.x * 2.0 - 1.0, 1.0 - css.y / uRes.y * 2.0, 0.0, 1.0);
}
`;

export const FRAGMENT = /* glsl */ `#version 300 es
precision mediump float;
in vec4 vColor;
out vec4 outColor;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float a = 1.0 - smoothstep(0.35, 1.0, dot(q, q));
  outColor = vec4(vColor.rgb, 1.0) * vColor.a * a;
}
`;
