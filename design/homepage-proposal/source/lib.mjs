/* eslint-disable */
// Design-proposal source only. Not imported by the app.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
export const HERE = path.dirname(fileURLToPath(import.meta.url)); export const ROOT = path.resolve(HERE, "../../.."); export const OUT = path.resolve(HERE, "..");
const u = (p) => pathToFileURL(path.join(ROOT, p)).href;
export const PATHD = fs.readFileSync(path.join(ROOT, "packages/ui/src/brand.ts"), "utf8").match(/"(M22[^"]+)"/)[1];
export const mark = (s = 24) => `<svg class="mk" width="${s}" height="${s}" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="${PATHD}" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="16" r="2.8" fill="var(--hl-mark-dot)"/></svg>`;
// progress glyph: same spiral, thin, drawn to n/7
export const prog = (n, s = 34) => `<svg width="${s}" height="${s}" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="${PATHD}" stroke="var(--hl-border-default)" stroke-width="2.4" stroke-linecap="round"/><path d="${PATHD}" pathLength="7" stroke-dasharray="${n} 9" stroke="var(--hl-brand-vivid)" stroke-width="2.4" stroke-linecap="round"/><circle cx="16" cy="16" r="2.6" fill="${n >= 3 ? "var(--hl-mark-dot)" : "var(--hl-border-strong)"}"/></svg>`;
const cache = {};
export function ic(name, s = 16, extra = "") {
  if (!cache[name]) { const t = fs.readFileSync(path.join(ROOT, `node_modules/lucide-react/dist/esm/icons/${name}.js`), "utf8"); const arr = eval(t.match(/createLucideIcon\("[^"]+", (\[[\s\S]*?\])\);/)[1]); cache[name] = arr.map(([t, a]) => `<${t} ${Object.entries(a).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join(""); }
  return `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${cache[name]}</svg>`;
}
export const fonts = `@font-face{font-family:"Geist";src:url("${u("brochure/fonts/geist-latin.woff2")}");font-weight:100 900}@font-face{font-family:"Geist Mono";src:url("${u("brochure/fonts/geist-mono-latin.woff2")}");font-weight:100 900}`;
export const tokens = fs.readFileSync(path.join(ROOT, "packages/ui/src/tokens.css"), "utf8");
export const STAT = { live: ["Live", "var(--hl-success-text)"], built: ["Built and tested", "var(--hl-brand-text)"], partial: ["Partial", "var(--hl-warning-text)"], off: ["Unavailable", "var(--hl-text-muted)"], planned: ["Planned", "var(--hl-text-secondary)"], consider: ["Under consideration", "var(--hl-text-muted)"] };
export function glyph(k, s = 12) {
  const c = k === "live" ? "var(--hl-success)" : k === "built" ? "var(--hl-brand-vivid)" : k === "partial" ? "var(--hl-warning)" : "var(--hl-text-muted)";
  const b = { live: `<circle cx="6" cy="6" r="5" fill="${c}"/>`, built: `<circle cx="6" cy="6" r="4.6" stroke="${c}" stroke-width="1.4"/><circle cx="6" cy="6" r="2.2" fill="${c}"/>`, partial: `<circle cx="6" cy="6" r="4.6" stroke="${c}" stroke-width="1.4"/><path d="M6 1.4a4.6 4.6 0 0 1 0 9.2z" fill="${c}"/>`, off: `<circle cx="6" cy="6" r="4.6" stroke="${c}" stroke-width="1.4"/><path d="M3.6 6h4.8" stroke="${c}" stroke-width="1.4"/>`, planned: `<circle cx="6" cy="6" r="4.6" stroke="${c}" stroke-width="1.4"/>`, consider: `<circle cx="6" cy="6" r="4.6" stroke="${c}" stroke-width="1.4" stroke-dasharray="1.6 1.9"/>` }[k];
  return `<svg width="${s}" height="${s}" viewBox="0 0 12 12" fill="none" aria-hidden="true" style="flex:none">${b}</svg>`;
}
export const st = (k, t) => `<span class="st" style="color:${STAT[k][1]}">${glyph(k)}${t || STAT[k][0]}</span>`;
export const claim = (k) => `<span class="claim ${k}">${ic({ fact: "square-check", inference: "square-dot", unknown: "square-dashed" }[k], 11)}${k[0].toUpperCase() + k.slice(1)}</span>`;
export const prio = (p) => `<span class="prio ${p}"><i></i>${p[0].toUpperCase() + p.slice(1)}</span>`;
export const ring = (n, s = 44, sw = 3, label) => { const r = s / 2 - sw, c = 2 * Math.PI * r; return `<span class="ring" style="width:${s}px;height:${s}px"><svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" fill="none"><circle cx="${s / 2}" cy="${s / 2}" r="${r}" stroke="var(--hl-surface-active)" stroke-width="${sw}"/><circle cx="${s / 2}" cy="${s / 2}" r="${r}" stroke="${n >= 70 ? "var(--hl-success)" : "var(--hl-warning)"}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${(c * n) / 100} ${c}" transform="rotate(-90 ${s / 2} ${s / 2})"/></svg><b style="font-size:${Math.round(s * 0.31)}px">${label ?? n}</b></span>`; };
// ── the signature spiral: the mark's own geometry (r 12.2→6.3, 1.05 turns from −60°), enlarged
export function spiral({ step = 1, gate = false, score = "", k = 21, dot = true } = {}) {
  const W = 660, H = 660, cx = 330, cy = 330, R0 = 12.2, R1 = 6.3, T = 378, N = 200, sw = 2.75 * k;
  const P = (t) => { const a = ((-60 + T * t) * Math.PI) / 180, r = (R0 + (R1 - R0) * t) * k; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  const seg = (a, b) => { const m = Math.max(2, Math.round(N * (b - a))); return Array.from({ length: m + 1 }, (_, i) => P(a + ((b - a) * i) / m)).map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(""); };
  const nodes = Array.from({ length: 7 }, (_, i) => P(i / 6)); const t = Math.max(0, (step - 1) / 6);
  const [ax, ay] = P(1), [bx, by] = P(0); const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  const g0 = [ax + ux * (sw / 2 + 2), ay + uy * (sw / 2 + 2)], g1 = [bx - ux * (sw / 2 + 2), by - uy * (sw / 2 + 2)], gm = [(g0[0] + g1[0]) / 2, (g0[1] + g1[1]) / 2];
  const cur = nodes[Math.max(0, step - 1)];
  return `<svg class="spiral" viewBox="48 48 564 564" fill="none" aria-hidden="true"><path d="${seg(0, 1)}" stroke="var(--hl-surface)" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>${step > 0 ? `<path d="${t > 0 ? seg(0, t) : `M${bx} ${by}l.01 0`}" stroke="var(--hl-brand)" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>` : ""}
  <path d="M${g0}L${g1}" stroke="${gate ? "var(--hl-brand-vivid)" : "var(--hl-border-strong)"}" stroke-width="2.5" ${gate ? "" : 'stroke-dasharray="3 5"'} stroke-linecap="round"/>
  <g transform="translate(${gm[0] - 13} ${gm[1] - 13})"><circle cx="13" cy="13" r="14" fill="${gate ? "var(--hl-brand-vivid)" : "var(--hl-canvas)"}" stroke="${gate ? "var(--hl-brand-vivid)" : "var(--hl-border-strong)"}" stroke-width="1.5"/><g transform="translate(5.5 5.5) scale(.625)" stroke="${gate ? "#111" : "var(--hl-text-secondary)"}" stroke-width="2.4" stroke-linecap="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></g></g>
  ${nodes.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="18" fill="${i + 1 === step ? "#fff" : i + 1 < step ? "transparent" : "var(--hl-surface-active)"}"/><text x="${p[0]}" y="${p[1] + 5.5}" text-anchor="middle" font-size="16" font-weight="600" fill="${i + 1 === step ? "#1f3f8f" : i + 1 < step ? "#fff" : "var(--hl-text-muted)"}">${i + 1}</text>`).join("")}
  ${dot ? `<circle cx="${cx}" cy="${cy}" r="${2.8 * k}" fill="${score ? "var(--hl-mark-dot)" : "none"}" stroke="${score ? "none" : "var(--hl-border-strong)"}" stroke-width="1.5" stroke-dasharray="3 5"/><text x="${cx}" y="${cy + (score ? 12 : 5)}" text-anchor="middle" font-size="${score ? 36 : 13}" font-weight="600" letter-spacing="${score ? "-1.4" : "0"}" fill="${score ? "#0b1530" : "var(--hl-text-muted)"}">${score || "No score"}</text>` : ""}</svg>`;
}
