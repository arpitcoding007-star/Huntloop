/**
 * The two shaders (PLAN.md §4.1). The vertex shader does all the motion:
 * read the particle's place in the stage it is leaving and the one it is
 * going to, mix by its own eased progress, carry it on the liquid current,
 * add the stage's own motion, drift, breathing, the cursor and the text-safe
 * zone. The CPU uploads a few uniforms a frame and nothing else.
 *
 * motion.ts is the JavaScript twin of this file. A change here is made there.
 */
import { BREATH_W, FLOW, JITTER, ORBIT_SPEED, SCAN, SPREAD } from "./motion";
import { FOCUS, GEOM, TRACK_MARKS } from "./shapes";

const f = (x: number) => x.toFixed(4);
const v2 = ([x, y]: readonly number[]) => `vec2(${f(x!)}, ${f(y!)})`;
const v3 = ([x, y, z]: readonly number[]) => `vec3(${f(x!)}, ${f(y!)}, ${f(z!)})`;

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
uniform float uSimple;  // 1 on a phone: halos and trails hold still

out vec4 vColor;

const vec2 FOCUS[7] = vec2[7](${FOCUS.map(v2).join(", ")});
const vec3 ORBIT[7] = vec3[7](${GEOM.orbit.map(v3).join(", ")});
const vec2 SPARK = ${v2([GEOM.spark.x, GEOM.spark.y])};
const float STACK_Y = ${f(GEOM.stack.y)};
const float BASE_Y = ${f(GEOM.base.y)};
const float SPREAD = ${f(SPREAD)};
const float JITTER = ${f(JITTER)};
const float FLOW = ${f(FLOW)};
const float ORBIT_SPEED = ${f(ORBIT_SPEED)};
const vec2 C = vec2(500.0, 300.0);
const float PI = 3.14159265;

vec4 fetchP(int stage, int i) {
  return texelFetch(uData, ivec2(i % uCols, stage * uRows + i / uCols), 0);
}
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
bool has(float flags, float f) { return mod(floor(flags / f), 2.0) > 0.5; }
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

vec2 secondary(int stage, vec2 p, float flags, float tau, inout float bright) {
  float reveal = floor(flags / 8.0);
  if (stage == 2 && reveal > 0.0) {
    float t0 = 0.3 + 0.25 * (reveal - 1.0);
    bright *= smoothstep(t0, t0 + 0.6, tau);
  }
  if (has(flags, 4.0)) {
    if (uSimple > 0.5) return p;
    if (stage == 4) { bright *= 0.55 + 0.45 * sin(p.x * 0.045 - tau * 4.0); return p; }
    vec3 o = ORBIT[stage];
    float a = tau * ORBIT_SPEED * (stage % 2 == 0 ? 1.0 : -1.0);
    vec2 q = rot(vec2(p.x - o.x, (p.y - o.y) / o.z), a);
    return vec2(o.x + q.x, o.y + q.y * o.z);
  }
  if (!has(flags, 2.0)) return p;
  if (stage == 0) return p + vec2(8.0 * sin(tau * 0.6), 6.0 * sin(tau * 0.95));
  if (stage == 1) {
    float scan = ${f(SCAN.y0)} + mod(tau * ${f(SCAN.speed)}, ${f(SCAN.span)});
    float k = (p.y - scan) / ${f(SCAN.width)};
    bright *= 0.55 + 0.45 * exp(-k * k);
    return p;
  }
  if (stage == 3) {
    float ph = (p.x < 400.0 ? 0.0 : p.x > 600.0 ? 2.0 : 1.0) * 0.9;
    return vec2(p.x, p.y - 6.0 * (sin(tau * 1.8 - ph) + sin(ph)));
  }
  if (stage == 2) { float d = length(p - C); bright *= 0.8 + 0.4 * max(0.0, sin(d * 0.05 - tau * 3.0)); return p; }
  if (stage == 4) return p + vec2(12.0 * sin(tau * 0.8), -8.0 * sin(tau * 1.1));
  if (stage == 5) {
    float g = (0.25 + 0.75 * smoothstep(0.0, 1.6, tau)) * (1.0 - 0.035 * (1.0 - cos(tau * ${f(BREATH_W)})));
    if (reveal > 0.0) {
      float cy = reveal < 1.5 ? ${f(TRACK_MARKS[0])} : reveal < 2.5 ? ${f(TRACK_MARKS[1])} : ${f(TRACK_MARKS[2])};
      return vec2(p.x, p.y + (BASE_Y - (BASE_Y - cy) * g - cy));
    }
    return vec2(p.x, BASE_Y - (BASE_Y - p.y) * g);
  }
  if (stage == 6) {
    bright *= 0.8 + 0.2 * cos(tau * 2.2);
    return SPARK + (p - SPARK) * (1.0 + 0.14 * sin(tau * 2.2));
  }
  return p;
}

// The current a morph rides on (owner, 5 Dec 2026: liquid, never abrupt):
// the curl of a slowly moving potential, so the cloud swirls without bunching.
vec2 current(vec2 p, float time) {
  vec2 q = p * 0.0085;
  float tt = time * 0.4;
  float s1 = sin(q.x + tt), c1 = cos(q.x + tt);
  float s2 = sin(1.3 * q.y - 0.8 * tt), c2 = cos(1.3 * q.y - 0.8 * tt);
  float c3 = cos(2.3 * q.x - 1.7 * q.y + 1.3 * tt);
  return vec2(-1.3 * s1 * s2 - 0.85 * c3, -(c1 * c2 + 1.15 * c3));
}

void main() {
  int i = gl_VertexID;
  vec4 A = fetchP(uStageA, i);
  vec4 B = fetchP(uStageB, i);
  float seed = hash(float(i) + 0.5);

  float bA = 1.0, bB = 1.0;
  vec2 pa = secondary(uStageA, A.xy, A.z, uTauA, bA);
  vec2 pb = secondary(uStageB, B.xy, B.z, 0.0, bB);

  // Dissolve from the focus outward, each dot a little in its own time.
  float d = clamp(length(A.xy - FOCUS[uStageA]) / 420.0, 0.0, 1.0);
  float jit = hash(float(i) * 1.37 + 3.1);
  float t = clamp((uProgress - d * SPREAD - jit * JITTER) / (1.0 - SPREAD - JITTER), 0.0, 1.0);
  t = t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;

  vec2 p = mix(pa, pb, t);

  // Mid-way the dots let go of the old shape: the current carries them, they
  // loosen, and the whole cloud turns a little before it settles again.
  float fl = sin(PI * t);
  p += current(p, uTime) * FLOW * fl;
  p += (vec2(hash(seed * 3.1), hash(seed * 7.7)) - 0.5) * 36.0 * fl;
  p = C + rot(p - C, 0.22 * fl * (uStageA % 2 == 0 ? 1.0 : -1.0));

  // Cloth light across a still picture: slow bands of light over the dots.
  float band = 0.82 + 0.18 * sin(dot(p, vec2(0.011, 0.007)) + uTime * 0.5 + 1.5 * sin(p.y * 0.013 + uTime * 0.3));
  float shade = mix(1.0, band, uDrift * (1.0 - fl));

  p += 1.0 * uDrift * vec2(sin(uTime * (0.3 + seed * 0.4) + seed * 40.0), cos(uTime * (0.25 + fract(seed * 7.0) * 0.4) + seed * 90.0));

  float k = 1.0 + 0.006 * sin(uTime * PI * 2.0 / 7.0) * uDrift;
  p = C + (p - C) * k;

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
  float size = (0.55 + 1.05 * w) * (1.0 - 0.2 * fl) * uDotScale;
  float alpha = (0.14 + 0.66 * w) * shade * mix(bA, bB, t) * (1.0 - 0.3 * fl) * safe * uAlpha;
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
