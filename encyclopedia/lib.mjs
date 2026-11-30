/* eslint-disable */
// Shared pieces: status vocabulary, the Huntloop mark, and the diagram helpers.
// Diagrams are inline SVG drawn in millimetres (1 unit ≈ 1 mm on the page) so text stays sharp and selectable.

export const STATUS = { L: "Live", B: "Built, not live", P: "Partial", X: "Not working", N: "Not built", F: "Planned", C: "Under consideration" };
export const NEED = { A: "AI key", E: "Engine schedule", D: "Data providers", M: "Mailbox sign-in", K: "Encryption key", R: "Email sender", X: "Exchange switch" };

const MARK = "M22.1 5.43A11.99 11.99 0 0 1 25.88 9.58A11.57 11.57 0 0 1 27.29 14.81A11.15 11.15 0 0 1 26.21 19.92A10.72 10.72 0 0 1 23.04 23.81A10.3 10.3 0 0 1 18.61 25.75A9.88 9.88 0 0 1 13.99 25.46A9.46 9.46 0 0 1 10.18 23.19A9.04 9.04 0 0 1 7.93 19.59A8.62 8.62 0 0 1 7.6 15.56A8.2 8.2 0 0 1 9.08 12.01A7.77 7.77 0 0 1 11.88 9.66A7.35 7.35 0 0 1 15.25 8.9A6.93 6.93 0 0 1 18.41 9.73A6.51 6.51 0 0 1 20.68 11.78";
export const mark = (c = "") => `<svg class="mark ${c}" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="${MARK}" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="16" r="2.8" fill="var(--dot)"/></svg>`;

// Status glyphs differ in shape, so colour is never the only signal (same set as the Product Overview).
const G = {
  L: `<circle cx="6" cy="6" r="5" fill="var(--pos)"/><path d="M3.6 6.2l1.7 1.7 3.2-3.6" stroke="var(--glyph-ink)" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  B: `<circle cx="6" cy="6" r="4.2" fill="none" stroke="var(--blue-g)" stroke-width="1.6"/><circle cx="6" cy="6" r="1.9" fill="var(--blue-g)"/>`,
  P: `<circle cx="6" cy="6" r="4.2" fill="none" stroke="var(--mid)" stroke-width="1.6"/><path d="M6 1.8a4.2 4.2 0 0 1 0 8.4z" fill="var(--mid)"/>`,
  X: `<path d="M2.6 2.6l6.8 6.8M9.4 2.6l-6.8 6.8" stroke="var(--bad)" stroke-width="1.8" stroke-linecap="round"/>`,
  N: `<path d="M2 6h8" stroke="var(--muted)" stroke-width="1.8" stroke-linecap="round"/>`,
  F: `<circle cx="6" cy="6" r="4.2" fill="none" stroke="var(--muted)" stroke-width="1.5"/>`,
  C: `<circle cx="6" cy="6" r="4.2" fill="none" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="1.6 1.7"/>`,
};
export const glyph = (s) => `<svg class="g" viewBox="0 0 12 12" role="img" aria-label="${STATUS[s]}">${G[s]}</svg>`;

// ── SVG primitives ──
const W = 166;
let uid = 0;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export function wrap(text, width, fs) {
  const max = Math.max(6, Math.floor(width / (fs * 0.5)));
  const out = []; let line = "";
  // Pieces split on spaces, and after a zero-width space (used to let code names break after "_").
  for (const w of String(text).split(/(?<=​)|\s+/)) {
    if (!w) continue;
    const joined = line.endsWith("​") ? line + w : (line + " " + w).trim();
    if (joined.replace(/​/g, "").length > max && line) { out.push(line); line = w; } else line = joined;
  }
  if (line) out.push(line);
  return out;
}
const svg = (h, inner, label) => {
  const id = "m" + ++uid;
  return `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(label)}"><defs><marker id="${id}" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L6 3L0 6z" fill="var(--blue-g)"/></marker><marker id="${id}g" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L6 3L0 6z" fill="var(--muted)"/></marker></defs>${inner.replaceAll("MARK", id)}</svg>`;
};
// A box with a bold title and a wrapped description. kind: "" | "acc" (accent) | "dim" (not built) | "warn"
function box(x, y, w, h, title, sub, kind = "", num, fs = 3.0) {
  const fill = kind === "acc" ? "var(--tint)" : kind === "dim" ? "#fafafa" : kind === "warn" ? "var(--note)" : "#fff";
  const stroke = kind === "acc" ? "var(--blue-g)" : kind === "dim" ? "var(--line2)" : kind === "warn" ? "var(--note-line)" : "var(--line2)";
  const dash = kind === "dim" ? ` stroke-dasharray="1.2 1"` : "";
  const tl = wrap(title, w - 4, fs), sl = sub ? wrap(sub, w - 4, 2.45) : [];
  const lh = fs * 1.2, total = tl.length * lh + (sl.length ? 0.8 + sl.length * 3.0 : 0);
  let ty = y + (h - total) / 2 + 2.8;
  let t = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.6" fill="${fill}" stroke="${stroke}" stroke-width=".3"${dash}/>`;
  if (num !== undefined) t += `<text x="${x + 2}" y="${y + 3.4}" font-size="2.3" fill="var(--blue)" font-family="GeistMono">${esc(num)}</text>`;
  for (const l of tl) { t += `<text x="${x + w / 2}" y="${ty}" text-anchor="middle" font-size="${fs}" font-weight="600" fill="var(--ink)">${esc(l.replace(/​/g, ""))}</text>`; ty += lh; }
  ty += 0.8;
  for (const l of sl) { t += `<text x="${x + w / 2}" y="${ty - 0.6}" text-anchor="middle" font-size="2.45" fill="var(--muted)">${esc(l)}</text>`; ty += 3.0; }
  return t;
}
const line = (pts, grey) => `<path d="M${pts.map((p) => p.join(" ")).join("L")}" fill="none" stroke="${grey ? "var(--muted)" : "var(--blue-g)"}" stroke-width=".35" marker-end="url(#MARK${grey ? "g" : ""})"${grey ? ` stroke-dasharray="1.2 1"` : ""}/>`;
const label = (x, y, s, anchor = "middle", color = "var(--blue)") => `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="2.35" fill="${color}">${esc(s)}</text>`;

/** Steps left to right, wrapping into rows. nodes: [title, sub, kind?]. opts.back: label for a return arrow to step 1. */
export function chain(nodes, { per = 4, h = 19, gap = 7, back, num = true, label: aria = "Workflow" } = {}) {
  const rows = Math.ceil(nodes.length / per), bw = (W - gap * (per - 1)) / per, rg = 9;
  let s = "", H = rows * h + (rows - 1) * rg + (back ? 10 : 1);
  const pos = nodes.map((_, i) => { const r = Math.floor(i / per), c = i % per; return { x: c * (bw + gap), y: r * (h + rg), r, c }; });
  nodes.forEach((n, i) => { s += box(pos[i].x, pos[i].y, bw, h, n[0], n[1], n[2], num ? String(i + 1).padStart(2, "0") : undefined); });
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = pos[i], b = pos[i + 1];
    if (a.r === b.r) s += line([[a.x + bw + 0.4, a.y + h / 2], [b.x - 0.8, b.y + h / 2]]);
    else { const my = a.y + h + rg / 2; s += line([[a.x + bw / 2, a.y + h], [a.x + bw / 2, my], [b.x + bw / 2, my], [b.x + bw / 2, b.y - 0.8]]); }
  }
  if (back) {
    const last = pos[nodes.length - 1], y = rows * h + (rows - 1) * rg + 6;
    const pts = rows > 1
      ? [[last.x + bw / 2, last.y + h], [last.x + bw / 2, y], [-3, y], [-3, h / 2], [-0.8, h / 2]]
      : [[last.x + bw / 2, last.y + h], [last.x + bw / 2, y], [bw / 2, y], [bw / 2, h + 0.8]];
    s += line(pts).replace("marker-end", 'stroke-dasharray="1.4 1" marker-end');
    s += label(W / 2, y - 1.2, back);
  }
  return svg(H, s, aria + ": " + nodes.map((n) => n[0]).join(", "));
}

/** A vertical staircase: levels [label, description, kind?]. Used for autonomy and visibility ladders. */
export function ladder(levels, { rowH = 10.5, step = 9, head = "", aria = "Ladder" } = {}) {
  let s = "", n = levels.length, H = n * (rowH + 2) + 2;
  levels.forEach(([lab, desc, kind], i) => {
    const x = i * step, y = i * (rowH + 2), w = W - x;
    const fill = kind === "acc" ? "var(--tint)" : kind === "warn" ? "var(--note)" : "#fff";
    s += `<rect x="${x}" y="${y}" width="${w}" height="${rowH}" rx="1.4" fill="${fill}" stroke="${kind === "warn" ? "var(--note-line)" : kind === "acc" ? "var(--blue-g)" : "var(--line2)"}" stroke-width=".3"/>`;
    s += `<text x="${x + 3}" y="${y + rowH / 2 + 1.1}" font-size="3.1" font-weight="600" fill="var(--ink)">${esc(lab)}</text>`;
    const dl = wrap(desc, w - 52, 2.55);
    dl.slice(0, 2).forEach((l, k) => { s += `<text x="${x + 49}" y="${y + rowH / 2 + 1 - (dl.length > 1 ? 1.5 : 0) + k * 3.1}" font-size="2.55" fill="var(--ink2)">${esc(l)}</text>`; });
  });
  return svg(H, s, aria);
}

/** A hub: centre box with items on the left and right, joined by lines. items: [title, sub, side("l"|"r"), kind?, edgeLabel?] */
export function hub(center, items, { h = 15, aria = "Connections" } = {}) {
  const L = items.filter((i) => i[2] === "l"), R = items.filter((i) => i[2] !== "l");
  const rows = Math.max(L.length, R.length), gap = 4, H = rows * (h + gap) - gap + 2;
  const bw = 50, cw = 44, cx = (W - cw) / 2, ch = Math.min(H - 2, 30), cy = (H - ch) / 2;
  let s = "";
  const side = (list, x, right) => list.forEach((it, i) => {
    const off = (rows - list.length) * (h + gap) / 2, y = off + i * (h + gap);
    s += box(x, y, bw, h, it[0], it[1], it[3]);
    const ey = y + h / 2;
    const p = right ? [[cx + cw + 0.5, cy + ch / 2], [x - 0.8, ey]] : [[x + bw + 0.5, ey], [cx - 0.8, cy + ch / 2]];
    s += line(right ? p : p, it[3] === "dim");
    if (it[4]) s += label((p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2 - 1, it[4]);
  });
  side(L, 0, false); side(R, W - bw, true);
  s += box(cx, cy, cw, ch, center[0], center[1], "acc");
  return svg(H, s, aria);
}

/** One source fanning out to outcomes: targets [title, sub, kind?, edgeLabel?] */
export function fan(source, targets, { h = 9.5, gap = 2.2, aria = "Branches" } = {}) {
  const H = targets.length * (h + gap) - gap + 1, sw = 46, tw = 92, tx = W - tw, sh = Math.min(H - 1, 34), sy = (H - sh) / 2;
  let s = box(0, sy, sw, sh, source[0], source[1], "acc");
  targets.forEach((t, i) => {
    const y = i * (h + gap);
    s += line([[sw + 0.5, sy + sh / 2], [sw + 10, sy + sh / 2], [sw + 10, y + h / 2], [tx - 0.8, y + h / 2]], t[2] === "dim");
    s += `<rect x="${tx}" y="${y}" width="${tw}" height="${h}" rx="1.4" fill="${t[2] === "warn" ? "var(--note)" : t[2] === "acc" ? "var(--tint)" : "#fff"}" stroke="${t[2] === "warn" ? "var(--note-line)" : "var(--line2)"}" stroke-width=".3"/>`;
    s += `<text x="${tx + 2.6}" y="${y + h / 2 + 1}" font-size="2.9" font-weight="600" fill="var(--ink)">${esc(t[0])}</text>`;
    const sl = wrap(t[1], tw - 34, 2.4);
    sl.slice(0, 2).forEach((l, k) => { s += `<text x="${tx + 31}" y="${y + h / 2 + 0.9 - (sl.length > 1 ? 1.4 : 0) + k * 2.9}" font-size="2.4" fill="var(--muted)">${esc(l)}</text>`; });
    if (t[3]) s += label(sw + 12, y + h / 2 - 1, t[3], "start");
  });
  return svg(H, s, aria);
}

/** A sequence diagram: actors across the top, messages down the page. msgs: [from, to, text] (indices). */
export function seq(actors, msgs, { rowH = 7.2, aria = "Sequence" } = {}) {
  const n = actors.length, colW = W / n, top = 11, H = top + msgs.length * rowH + 5;
  const xs = actors.map((_, i) => colW * i + colW / 2);
  let s = "";
  actors.forEach((a, i) => {
    s += `<rect x="${xs[i] - colW / 2 + 3}" y="0" width="${colW - 6}" height="8" rx="1.4" fill="var(--tint)" stroke="var(--blue-g)" stroke-width=".3"/>`;
    s += `<text x="${xs[i]}" y="5.2" text-anchor="middle" font-size="2.9" font-weight="600" fill="var(--ink)">${esc(a)}</text>`;
    s += `<path d="M${xs[i]} 8V${H}" stroke="var(--line2)" stroke-width=".3" stroke-dasharray="1 1"/>`;
  });
  msgs.forEach(([f, t, text], k) => {
    const y = top + k * rowH + 4;
    if (f === t) {
      s += `<path d="M${xs[f]} ${y - 1.6}h6v3.2h-5.2" fill="none" stroke="var(--blue-g)" stroke-width=".35" marker-end="url(#MARK)"/>`;
      s += label(xs[f] + 7.5, y + 0.6, text, "start", "var(--ink2)");
    } else {
      s += line([[xs[f], y], [xs[t] + (t > f ? -0.8 : 0.8), y]]);
      const mx = (xs[f] + xs[t]) / 2;
      s += `<text x="${mx}" y="${y - 1.2}" text-anchor="middle" font-size="2.4" fill="var(--ink2)">${esc(text)}</text>`;
    }
  });
  return svg(H, s, aria);
}

/** Stacked layers: rows [label, [items...], kind?] */
export function layers(rows, { h = 12, aria = "Layers", fs = 3.0, code = false } = {}) {
  const lw = 30, gap = 2.4, H = rows.length * (h + gap) - gap + 1;
  let s = "";
  rows.forEach(([lab, items, kind], r) => {
    const y = r * (h + gap);
    s += `<rect x="0" y="${y}" width="${W}" height="${h}" rx="1.6" fill="${kind === "acc" ? "var(--tint)" : "var(--soft)"}" stroke="${kind === "acc" ? "var(--blue-g)" : "var(--line)"}" stroke-width=".3"/>`;
    wrap(lab, lw - 4, 2.8).forEach((l, k, a) => { s += `<text x="3" y="${y + h / 2 + 1 - (a.length - 1) * 1.6 + k * 3.2}" font-size="2.8" font-weight="600" fill="var(--blue)">${esc(l)}</text>`; });
    const iw = (W - lw - 2 - (items.length - 1) * 1.8) / items.length;
    items.forEach((it, i) => {
      const [t, sub, k2] = Array.isArray(it) ? it : [it];
      s += box(lw + i * (iw + 1.8), y + 1.4, iw, h - 2.8, code ? t.replace(/_/g, "_​") : t, sub, k2 === "dim" ? "dim" : "", undefined, fs);
    });
  });
  return svg(H, s, aria);
}

/** A horizontal stacked bar of counts with a legend. parts: [label, count, colorVar] */
export function stackbar(parts) {
  const total = parts.reduce((a, p) => a + p[1], 0);
  return `<div class="bar">${parts.map((p) => `<i style="width:${(p[1] / total) * 100}%;background:${p[2]}"></i>`).join("")}</div>`;
}
