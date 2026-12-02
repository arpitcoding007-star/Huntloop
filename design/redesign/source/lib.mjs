/* eslint-disable */
/**
 * Mockup kit for the redesign plan. Plain HTML strings on the real brand
 * tokens (packages/ui/src/tokens.css) and Lucide icon data, so the screens
 * use Huntloop's own colours, type and icons without running the app.
 * Everything shown is synthetic sample content (".example" domains).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, "../../..");
export const OUT = path.resolve(HERE, "..");

const tokensHref = pathToFileURL(path.join(ROOT, "packages/ui/src/tokens.css")).href;
const fontDir = path.join(ROOT, "node_modules/next/dist/esm/next-devtools/server/font");
const fontHref = (f) => pathToFileURL(path.join(fontDir, f)).href;

const brand = fs.readFileSync(path.join(ROOT, "packages/ui/src/brand.ts"), "utf8");
const MARK_PATH = brand.match(/BRAND_MARK_PATH\s*=\s*\n?\s*["'`]([^"'`]+)["'`]/)?.[1] ?? "M16 4a12 12 0 1 0 0.1 0";
const MARK_STROKE = brand.match(/BRAND_MARK_STROKE\s*=\s*([\d.]+)/)?.[1] ?? "3.4";
const MARK_DOT = brand.match(/BRAND_MARK_DOT_R\s*=\s*([\d.]+)/)?.[1] ?? "2.6";

/* ── Icons ───────────────────────────────────────────────────────────── */
const iconCache = new Map();
export function icon(name, size = 16, cls = "") {
  if (!iconCache.has(name)) {
    const file = path.join(ROOT, "node_modules/lucide-react/dist/esm/icons", `${name}.mjs`);
    let src = fs.readFileSync(file, "utf8");
    const alias = src.match(/export \{ default \} from '\.\/([\w-]+)\.mjs'/);
    if (alias) src = fs.readFileSync(path.join(path.dirname(file), `${alias[1]}.mjs`), "utf8");
    const start = src.indexOf("[", src.indexOf("node:"));
    let depth = 0, end = start;
    for (; end < src.length; end++) {
      if (src[end] === "[") depth++;
      else if (src[end] === "]" && --depth === 0) break;
    }
    const nodeSrc = src.slice(start, end + 1);
    const node = Function(`return ${nodeSrc}`)();
    iconCache.set(name, node.map(([tag, a]) => `<${tag} ${Object.entries(a).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join(""));
  }
  return `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconCache.get(name)}</svg>`;
}
export const mark = (s = 22) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 32 32" fill="none"><path d="${MARK_PATH}" stroke="currentColor" stroke-width="${MARK_STROKE}" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="16" r="${MARK_DOT}" fill="var(--hl-mark-dot, var(--hl-brand))"/></svg>`;

/* ── CSS ─────────────────────────────────────────────────────────────── */
export const CSS = `
@font-face{font-family:Geist;src:url(${fontHref("geist-latin.woff2")}) format("woff2");font-weight:100 900}
@font-face{font-family:"Geist Mono";src:url(${fontHref("geist-mono-latin.woff2")}) format("woff2");font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:var(--hl-canvas);color:var(--hl-text);font-family:Geist,system-ui,sans-serif;font-size:14px;line-height:1.43;letter-spacing:-.011em;-webkit-font-smoothing:antialiased}
.ic{flex:none;display:inline-block;vertical-align:middle}
.mono{font-family:"Geist Mono",monospace;font-size:12px}
.muted{color:var(--hl-text-muted)} .sec{color:var(--hl-text-secondary)} .faint{color:var(--hl-text-faint)}
.t11{font-size:11px}.t12{font-size:12px}.t13{font-size:13px}.t14{font-size:14px}.t15{font-size:15px}.t16{font-size:16px}.t18{font-size:18px}.t20{font-size:20px}
.b5{font-weight:500}.b6{font-weight:600}
.row{display:flex;align-items:center;gap:8px}.col{display:flex;flex-direction:column}
.wrap{flex-wrap:wrap}.between{justify-content:space-between}.grow{flex:1;min-width:0}
.g4{gap:4px}.g6{gap:6px}.g12{gap:12px}.g16{gap:16px}.g24{gap:24px}
.mt4{margin-top:4px}.mt8{margin-top:8px}.mt12{margin-top:12px}.mt16{margin-top:16px}.mt24{margin-top:24px}.mt32{margin-top:32px}
.label{font-size:11.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--hl-text-muted);font-weight:500}
h1.ptitle{font-size:24px;font-weight:700;letter-spacing:-.02em;line-height:1.2}
h1.title{font-size:26px;font-weight:650;letter-spacing:-.02em;line-height:1.2}
h2.sect{font-size:16px;font-weight:600}
.desc{font-size:13px;color:var(--hl-text-muted);margin-top:4px}
.card{background:var(--hl-surface);border:1px solid var(--hl-border-subtle);border-radius:16px;box-shadow:var(--hl-shadow-card,0 1px 2px rgba(13,20,34,.04))}
[data-theme=dark] .card{box-shadow:none}
.pad{padding:16px}.padl{padding:20px 24px}
.well{background:var(--hl-field);border-radius:12px;padding:12px}
.div>*+*{border-top:1px solid var(--hl-border-subtle)}
.btn{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;border-radius:10px;font-size:13px;font-weight:500;border:1px solid var(--hl-border-default);background:var(--hl-surface);color:var(--hl-text);white-space:nowrap}
.btn.primary{background:var(--hl-brand);border-color:var(--hl-brand);color:#fff}
.btn.ghost{background:transparent;border-color:transparent;color:var(--hl-text-secondary)}
.btn.sm{height:28px;padding:0 10px;font-size:12px}
.btn.lg{height:42px;padding:0 18px;font-size:15px;border-radius:12px}
.btn.danger{color:var(--hl-danger-text);border-color:var(--hl-danger-border)}
.btn.full{width:100%;justify-content:center}
.badge{display:inline-flex;align-items:center;gap:4px;height:20px;padding:0 8px;border-radius:999px;font-size:11px;font-weight:500;white-space:nowrap;border:1px solid transparent}
.b-neutral{background:var(--hl-surface-hover);color:var(--hl-text-secondary);border-color:var(--hl-border-subtle)}
.b-brand,.b-ai{background:var(--hl-ai-surface);color:var(--hl-ai-text)}
.b-success{background:var(--hl-success-surface);color:var(--hl-success-text);border-color:var(--hl-success-border)}
.b-warning{background:var(--hl-warning-surface);color:var(--hl-warning-text);border-color:var(--hl-warning-border)}
.b-danger{background:var(--hl-danger-surface);color:var(--hl-danger-text);border-color:var(--hl-danger-border)}
.b-violet{background:var(--hl-violet-surface);color:var(--hl-violet-text)}
.dot{width:7px;height:7px;border-radius:50%;display:inline-block}
.field{height:40px;border-radius:10px;border:1px solid var(--hl-border-default);background:var(--hl-field);padding:0 12px;display:flex;align-items:center;font-size:14px;color:var(--hl-text);gap:8px}
.field.ph{color:var(--hl-text-muted)} .field.err{border-color:var(--hl-danger)}
.flabel{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--hl-text-muted);font-weight:500;margin-bottom:6px;display:flex;gap:6px;align-items:center}
.hint{font-size:12px;color:var(--hl-text-muted);margin-top:6px}
.chip{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;border-radius:999px;border:1px solid var(--hl-border-default);background:var(--hl-surface);font-size:13px;color:var(--hl-text-secondary)}
.chip.on{border-color:var(--hl-brand);background:var(--hl-brand-surface);color:var(--hl-brand-text);font-weight:500}
.opt{border:1px solid var(--hl-border-default);border-radius:12px;padding:12px 14px;background:var(--hl-surface);display:flex;gap:12px;align-items:flex-start}
.opt.on{border-color:var(--hl-brand);background:var(--hl-brand-surface)}
.box{width:18px;height:18px;border-radius:6px;border:1px solid var(--hl-border-control);flex:none;margin-top:1px;display:flex;align-items:center;justify-content:center;color:#fff}
.opt.on .box{background:var(--hl-brand);border-color:var(--hl-brand)}
.tile{width:32px;height:32px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:var(--hl-brand-surface);color:var(--hl-brand-text);flex:none}
.tile.ai{background:var(--hl-ai-surface);color:var(--hl-ai-text)} .tile.ok{background:var(--hl-success-surface);color:var(--hl-success-text)} .tile.n{background:var(--hl-surface-hover);color:var(--hl-text-secondary)} .tile.warn{background:var(--hl-warning-surface);color:var(--hl-warning-text)}
.bar{height:6px;border-radius:99px;background:var(--hl-surface-hover);overflow:hidden}.bar>i{display:block;height:100%;background:var(--hl-brand)}
.note{display:flex;gap:10px;align-items:flex-start;border-radius:12px;padding:10px 12px;font-size:13px;border:1px solid}
.n-info{background:var(--hl-ai-surface);border-color:var(--hl-brand-border);color:var(--hl-text)}
.n-warn{background:var(--hl-warning-surface);border-color:var(--hl-warning-border)}
.n-danger{background:var(--hl-danger-surface);border-color:var(--hl-danger-border)}
.n-ok{background:var(--hl-success-surface);border-color:var(--hl-success-border)}
.n-quiet{background:var(--hl-field);border-color:var(--hl-border-subtle)}
.kbd{font-family:"Geist Mono",monospace;font-size:11px;border:1px solid var(--hl-border-default);border-radius:5px;padding:0 5px;color:var(--hl-text-muted);background:var(--hl-surface)}
.tbl{width:100%;border-collapse:collapse;font-size:13px}
.tbl th{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--hl-text-muted);font-weight:500;text-align:left;padding:0 16px;height:36px;border-bottom:1px solid var(--hl-border-subtle)}
.tbl td{padding:0 16px;height:44px;border-bottom:1px solid var(--hl-border-subtle)}
.tbl tr:last-child td{border-bottom:0}
.sk{background:var(--hl-surface-hover);border-radius:6px;height:12px}
.score{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 8px;border-radius:999px;border:1px solid var(--hl-border-default);font-size:12px;font-weight:600;font-variant-numeric:tabular-nums}
.ring{width:28px;height:28px}
/* shell */
.app{position:relative;display:grid;grid-template-rows:48px 1fr;height:100vh;min-height:900px}
.top{display:grid;align-items:center;background:var(--hl-toolbar);border-bottom:1px solid var(--hl-border-subtle)}
.ws{display:flex;align-items:center;gap:10px;padding:0 14px;height:48px;border-right:1px solid var(--hl-border-subtle)}
.ws .m{width:24px;height:24px;border-radius:7px;background:var(--hl-brand);color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700}
.search{height:32px;border-radius:10px;background:var(--hl-field);display:flex;align-items:center;gap:8px;padding:0 10px;color:var(--hl-text-muted);font-size:13px;width:360px}
.iconbtn{width:30px;height:30px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;color:var(--hl-text-secondary);position:relative}
.uchip{white-space:nowrap;flex:none;display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border-radius:999px;border:1px solid var(--hl-border-default);font-size:12px;color:var(--hl-text-secondary);margin-right:4px;background:var(--hl-surface)}.uchip.on{border-color:var(--hl-brand);color:var(--hl-brand-text)}
.upop{position:absolute;top:44px;right:150px;width:340px;z-index:30;background:var(--hl-surface);border:1px solid var(--hl-border-default);border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.18);padding:14px}
.ubar{height:6px;border-radius:99px;background:var(--hl-field);overflow:hidden}.ubar>i{display:block;height:100%;background:var(--hl-brand);border-radius:99px}
.nsearch{height:30px;border-radius:8px;background:var(--hl-field);display:flex;align-items:center;gap:6px;padding:0 8px;margin:0 2px 10px;color:var(--hl-text-muted);font-size:12.5px}
.aibtn{white-space:nowrap;flex:none;display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 11px;border-radius:8px;font-size:13px;font-weight:500;color:var(--hl-ai-text);background:var(--hl-ai-surface);margin-right:4px}.aibtn.on{box-shadow:inset 0 0 0 1.5px var(--hl-ai-text)}
.iconbtn.on{background:var(--hl-ai-surface);color:var(--hl-ai-text)}
.avatar{width:28px;height:28px;border-radius:50%;background:var(--hl-violet-surface);color:var(--hl-violet-text);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:600}
.body{display:grid;min-height:0;position:relative}
.hub.dock{left:84px;width:224px;bottom:12px}
.hub.inline{position:static;width:auto;box-shadow:none;border-color:var(--hl-border-subtle)}
.hubpill.dock{left:88px;bottom:12px}
.rail{background:var(--hl-sidebar);border-right:1px solid var(--hl-border-subtle);display:flex;flex-direction:column;align-items:center;padding:10px 0;gap:4px}
.ri{width:60px;display:flex;flex-direction:column;align-items:center;gap:3px;padding:7px 0;border-radius:10px;font-size:10.5px;color:var(--hl-text-secondary)}
.ri.on{background:var(--hl-nav-active);color:var(--hl-brand-text);font-weight:500}
.navp{background:var(--hl-sidebar);border-right:1px solid var(--hl-border-subtle);padding:16px 10px;display:flex;flex-direction:column;gap:2px}
.navp .h{font-size:15px;font-weight:600;padding:0 8px}.navp .d{font-size:12px;color:var(--hl-text-muted);padding:2px 8px 12px}
.ni{display:flex;align-items:center;gap:9px;height:32px;padding:0 8px;border-radius:8px;font-size:13px;color:var(--hl-text-secondary)}
.ni.on{background:var(--hl-nav-active);color:var(--hl-brand-text);font-weight:500}
.ni .cnt{margin-left:auto;font-size:11px;color:var(--hl-text-muted)}
.ngroup{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--hl-text-muted);padding:14px 8px 4px}
.main{overflow:hidden;position:relative}
.page{padding:24px 28px 40px;margin:0 auto}
.ask{background:var(--hl-panel);border-left:1px solid var(--hl-border-subtle);display:flex;flex-direction:column;min-height:0;position:relative}
.ask .hd{height:48px;display:flex;align-items:center;gap:8px;padding:0 12px 0 16px;border-bottom:1px solid var(--hl-border-subtle)}
.ask .bd{flex:1;overflow:hidden;padding:16px;display:flex;flex-direction:column;gap:14px}
.ask .ft{border-top:1px solid var(--hl-border-subtle);padding:12px}
.ask .grip{position:absolute;left:-3px;top:0;bottom:0;width:6px;cursor:col-resize}
.ask .grip::after{content:"";position:absolute;left:2px;top:50%;height:32px;margin-top:-16px;width:2px;border-radius:2px;background:var(--hl-border-strong);opacity:.6}
.msg-u{align-self:flex-end;max-width:85%;background:var(--hl-brand);color:#fff;padding:8px 12px;border-radius:14px 14px 4px 14px;font-size:13px}
.msg-a{font-size:13px;line-height:1.55}
.using{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.uchip{display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 8px;border-radius:999px;background:var(--hl-field);border:1px solid var(--hl-border-subtle);font-size:11px;color:var(--hl-text-secondary)}
.input{border:1px solid var(--hl-border-default);border-radius:12px;background:var(--hl-surface);padding:10px 12px;font-size:13px;color:var(--hl-text-muted);display:flex;align-items:flex-end;gap:8px;min-height:64px}
.step{display:flex;gap:10px;align-items:flex-start;font-size:13px;padding:5px 0}
.st{width:18px;height:18px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;margin-top:1px}
.st.done{background:var(--hl-success);color:#fff}.st.run{border:2px solid var(--hl-brand);border-right-color:transparent}.st.next{border:1.5px solid var(--hl-border-control)}
.hub{position:absolute;left:16px;bottom:16px;width:316px;background:var(--hl-surface);border:1px solid var(--hl-border-default);border-radius:16px;box-shadow:var(--hl-shadow-popover,0 8px 24px rgba(13,20,34,.12));z-index:5}
.hubpill{position:absolute;left:16px;bottom:16px;display:flex;align-items:center;gap:8px;height:36px;padding:0 12px 0 8px;border-radius:999px;background:var(--hl-surface);border:1px solid var(--hl-border-default);box-shadow:var(--hl-shadow-popover,0 8px 24px rgba(13,20,34,.12));font-size:13px;z-index:5}
.ms{display:flex;gap:10px;align-items:center;padding:8px 14px;font-size:13px}
.ms.done .t{color:var(--hl-text-muted);text-decoration:line-through;text-decoration-color:var(--hl-border-strong)}
.tag{position:fixed;right:12px;bottom:10px;z-index:50;display:flex;gap:6px;align-items:center;font-size:11px;font-family:"Geist Mono",monospace;background:var(--hl-text);color:var(--hl-canvas);padding:4px 8px;border-radius:6px;opacity:.9}
body:has(.mob){padding-bottom:40px}
.focus{min-height:100vh;display:flex;flex-direction:column}
.focus .fbar{height:56px;display:flex;align-items:center;justify-content:space-between;padding:0 24px}
.focus .fbody{flex:1;display:flex;justify-content:center;padding:32px 24px 64px}
.mob{width:390px;min-height:844px;margin:0 auto;display:flex;flex-direction:column;background:var(--hl-canvas);position:relative}
.mtop{height:52px;display:flex;align-items:center;gap:10px;padding:0 14px;border-bottom:1px solid var(--hl-border-subtle);background:var(--hl-toolbar)}
.mbot{position:absolute;bottom:0;left:0;right:0;height:64px;border-top:1px solid var(--hl-border-subtle);background:var(--hl-toolbar);display:flex;justify-content:space-around;align-items:center}
.mbi{display:flex;flex-direction:column;align-items:center;gap:2px;font-size:10.5px;color:var(--hl-text-secondary);width:64px}
.mbi.on{color:var(--hl-brand-text);font-weight:500}
.sheet{position:absolute;left:0;right:0;bottom:0;background:var(--hl-surface);border-radius:20px 20px 0 0;border-top:1px solid var(--hl-border-default);box-shadow:0 -8px 30px rgba(0,0,0,.18);z-index:8}
.scrim{position:absolute;inset:0;background:rgba(10,12,16,.45);z-index:7}
.board{padding:32px;display:grid;gap:16px}
.cap{font-size:11px;font-family:"Geist Mono",monospace;color:var(--hl-text-muted);margin-bottom:8px}
.arr{color:var(--hl-text-faint)}
`;

/* ── Small parts ─────────────────────────────────────────────────────── */
export const btn = (label, o = {}) =>
  `<span class="btn ${o.v ?? ""} ${o.sm ? "sm" : ""} ${o.lg ? "lg" : ""} ${o.full ? "full" : ""}">${o.icon ? icon(o.icon, o.sm ? 14 : 16) : ""}${label}${o.after ? icon(o.after, 14) : ""}</span>`;
export const badge = (t, tone = "neutral", ic) => `<span class="badge b-${tone}">${ic ? icon(ic, 12) : ""}${t}</span>`;
export const PROV = {
  verified: ["Verified", "success", "badge-check"],
  you: ["You said", "neutral", "user-round"],
  assumed: ["Assumed", "ai", "sparkles"],
  learned: ["Learned", "violet", "graduation-cap"],
  sample: ["Sample", "warning", "flask-conical"],
};
export const prov = (k) => badge(...PROV[k]);
const PR = { hot: ["Hot", "var(--hl-danger)"], warm: ["Warm", "var(--hl-warning)"], watch: ["Watch", "var(--hl-info)"], ignore: ["Ignore", "var(--hl-text-faint)"] };
export const prio = (p) => `<span class="row g6 t12 b5" style="gap:5px"><span class="dot" style="background:${PR[p][1]}"></span>${PR[p][0]}</span>`;
export const score = (n, conf = "high") =>
  `<span class="score"><svg class="ring" viewBox="0 0 36 36" style="width:16px;height:16px"><circle cx="18" cy="18" r="15" fill="none" stroke="var(--hl-surface-hover)" stroke-width="5"/><circle cx="18" cy="18" r="15" fill="none" stroke="var(--hl-brand)" stroke-width="5" stroke-dasharray="${(n / 100) * 94.2} 94.2" transform="rotate(-90 18 18)"/></svg>${n}<span class="muted b5 t11">${conf}</span></span>`;
export const card = (inner, cls = "pad") => `<div class="card ${cls}">${inner}</div>`;
export const field = (label, value, o = {}) =>
  `<div>${label ? `<div class="flabel">${label}${o.tagged ? o.tagged : ""}</div>` : ""}<div class="field ${o.ph ? "ph" : ""} ${o.err ? "err" : ""}">${o.icon ? icon(o.icon, 16, "faint") : ""}<span class="grow">${value}</span>${o.end ?? ""}</div>${o.hint ? `<div class="hint" ${o.err ? 'style="color:var(--hl-danger-text)"' : ""}>${o.hint}</div>` : ""}</div>`;
export const note = (tone, ic, html) => `<div class="note n-${tone}">${icon(ic, 16)}<div class="grow">${html}</div></div>`;
export const header = (title, desc, actions = "") =>
  `<div class="row between" style="align-items:flex-start;gap:16px"><div class="grow"><h1 class="ptitle">${title}</h1>${desc ? `<p class="desc">${desc}</p>` : ""}</div><div class="row">${actions}</div></div>`;
export const evStrength = (n, age, first) =>
  `<span class="row t12 muted g4">${icon("file-text", 13)} ${n} ${n === 1 ? "source" : "sources"} · newest ${age}${first ? ` · ${first} first-party` : ""}</span>`;
export const step = (state, text, sub = "") =>
  `<div class="step"><span class="st ${state}">${state === "done" ? icon("check", 11) : ""}</span><div class="grow"><div ${state === "next" ? 'class="muted"' : ""}>${text}</div>${sub ? `<div class="t12 muted mt4">${sub}</div>` : ""}</div></div>`;
export const feedback = () =>
  `<span class="row g4"><span class="btn ghost sm" style="padding:0 6px">${icon("thumbs-up", 14)}</span><span class="btn ghost sm" style="padding:0 6px">${icon("thumbs-down", 14)}</span></span>`;

/* ── Navigation (proposed: SPEC §7) ──────────────────────────────────── */
export const SECTIONS = {
  home: { label: "Home", icon: "house", items: [] },
  discover: { label: "Discover", icon: "compass", desc: "Find the companies worth pursuing.", items: [["opportunities", "Opportunities", "flame"], ["companies", "Companies", "building-2"], ["research", "Research a company", "globe"], ["import", "Import a list", "upload"], ["searches", "Searches & sources", "radar"]] },
  contacts: { label: "Contacts", icon: "users", desc: "The people to reach at each account.", items: [["people", "People", "user-round"], ["lists", "Saved lists", "list"]] },
  outreach: { label: "Outreach", icon: "send", desc: "Draft, approve, send and follow up.", items: [["drafts", "Drafts & campaigns", "pen-line"], ["inbox", "Inbox", "inbox"], ["log", "Log", "scroll-text"]] },
  pipeline: { label: "Pipeline", icon: "kanban", desc: "Deals moving forward.", items: [["board", "Board", "kanban"], ["table", "Table", "table-2"]] },
  learn: { label: "Learn", icon: "lightbulb", desc: "What the loop is teaching you, and the assistant that uses it.", items: [["performance", "Performance", "chart-line"], ["intelligence", "Intelligence", "radar"], ["learned", "What we've learned", "graduation-cap"], ["experiments", "Experiments", "flask-conical"], ["demand", "Prospect demand", "trending-up"], ["memory", "Memory", "brain"], ["__AI Assistant", "AI Assistant"], ["assistant", "Conversations", "messages-square"], ["knowledge", "Business knowledge", "building"], ["context", "AI context", "eye"], ["preferences", "Preferences & instructions", "sliders-horizontal"], ["assistant-settings", "Assistant settings", "settings-2"]] },
  settings: { label: "Settings", icon: "settings", desc: "How this workspace is set up.", items: [["overview", "Overview", "layout-grid"], ["__Workspace", "Workspace"], ["workspace", "General", "building"], ["you", "You", "user-round"], ["team", "Team", "users"], ["usage", "Usage & activity", "chart-no-axes-column"], ["__Outbound", "Outbound"], ["mailboxes", "Mailboxes & domains", "mail-check"], ["outbound", "Sending rules", "send"], ["__Data", "Data"], ["scoring", "Scoring", "gauge"], ["integrations", "Integrations", "plug"], ["privacy", "Data & privacy", "shield-check"], ["__admin", "Admin"], ["engine", "Engine", "activity"], ["spend", "AI spend", "coins"]] },
};
const RAIL = ["home", "discover", "contacts", "outreach", "pipeline", "learn"];

function topbar(side, trail, o) {
  return `<div class="top" style="grid-template-columns:${side}px 1fr auto 1fr">
    <div class="ws"><span class="m">N</span>${side > 100 ? `<div class="col grow" style="line-height:1.2"><span class="t13 b6">Northbeam</span><span class="t11 muted">Free plan</span></div>${icon("chevrons-up-down", 14, "faint")}` : ""}</div>
    <div class="row t13 sec" style="padding:0 16px;gap:6px">${trail}</div>
    <div class="search">${icon("search", 15)}<span class="grow">Search or jump to…</span><span class="kbd">⌘K</span></div>
    <div class="row" style="justify-content:flex-end;padding-right:12px;gap:4px">
      <span class="uchip ${o.usage ? "on" : ""}" title="This month's usage">${icon("gauge", 14)}<span class="b5">65</span><span class="muted">runs left</span></span>
      <span class="aibtn ${o.askOpen ? "on" : ""}" title="AI Assistant (⌘J)">${icon("sparkles", 15)}<span>AI Assistant</span></span>
      <span class="iconbtn">${icon("plus", 17)}</span>
      <span class="iconbtn">${icon("bell", 17)}${o.bell ? `<span style="position:absolute;top:5px;right:5px;width:7px;height:7px;border-radius:50%;background:var(--hl-brand)"></span>` : ""}</span>
      <span class="iconbtn">${icon("ellipsis", 17)}</span>
      <span class="avatar" style="margin-left:6px">MR</span>
    </div></div>${o.usage ? usagePop() : ""}`;
}
export function usagePop() {
  const row = (l, used, cap, note, warn) => `<div class="col g4"><div class="row between t13"><span>${l}</span><span class="muted">${used} / ${cap}</span></div><div class="ubar"><i style="width:${Math.round((used / cap) * 100)}%;${warn ? "background:var(--hl-warning)" : ""}"></i></div>${note ? `<div class="t11 muted">${note}</div>` : ""}</div>`;
  return `<div class="upop"><div class="row between"><span class="t14 b6">This month</span><span class="t12 muted">Resets 1 Jan · Free plan</span></div>
    <div class="col g12 mt12">${row("Research runs", 25, 90, "One run researches one company end to end.")}${row("Contact lookups", 48, 50, "Finding and checking one person's email. 2 left.", true)}<div class="row between t13"><span>Emails sent</span><span class="muted">Needs a paid plan</span></div></div>
    <div class="t12 muted mt12" style="border-top:1px solid var(--hl-border-subtle);padding-top:10px">Lookups run out first at this pace, around 6 Dec. Runs and lookups reset 1 Jan.</div>
    <div class="row between mt12"><span class="btn ghost sm">See usage & activity</span><span class="btn sm">Compare plans</span></div></div>`;
}
function rail(active) {
  return `<nav class="rail">${RAIL.map((s) => `<div class="ri ${s === active ? "on" : ""}">${icon(SECTIONS[s].icon, 18)}<span>${SECTIONS[s].label}</span></div>`).join("")}<div style="flex:1"></div><div class="ri ${active === "settings" ? "on" : ""}">${icon("settings", 18)}<span>Settings</span></div></nav>`;
}
function navPanel(section, active, counts = {}) {
  const s = SECTIONS[section];
  return `<nav class="navp"><div class="h">${s.label}</div><div class="d">${s.desc}</div>${section === "settings" ? `<div class="nsearch">${icon("search", 14)}<span class="grow">Search settings</span><span class="kbd">/</span></div>` : ""}${s.items
    .map(([id, l, ic]) => (id.startsWith("__") ? `<div class="ngroup">${l}</div>` : `<div class="ni ${id === active ? "on" : ""}">${icon(ic, 16)}<span>${l}</span>${counts[id] ? `<span class="cnt">${counts[id]}</span>` : ""}</div>`))
    .join("")}</nav>`;
}

/**
 * The app shell. `section` lights the rail; a section with items gets the
 * 240px panel. `ask` is the assistant panel's inner HTML (or undefined);
 * `hub` is "open" | "pill" | undefined.
 */
export function shell({ section = "home", active, trail = "", body, ask, askWidth = 400, hub, maxw = 1200, counts, bell = true, usage }) {
  const hasPanel = SECTIONS[section].items.length > 0;
  const side = hasPanel ? 316 : 76;
  const cols = [76, hasPanel ? 240 : null, "1fr", ask ? askWidth : null].filter(Boolean).map((c) => (typeof c === "number" ? c + "px" : c)).join(" ");
  return `<div class="app">${topbar(side, trail, { askOpen: !!ask, bell, usage })}
    <div class="body" style="grid-template-columns:${cols}">${rail(section)}${hasPanel ? navPanel(section, active, counts) : ""}
      <main class="main"><div class="page" style="max-width:${maxw}px">${body}</div>${!hasPanel && hub === "pill" ? hubPill() : ""}</main>
      ${hasPanel && hub === "open" ? hubOpen(MILESTONES, 2, "dock") : hasPanel && hub === "pill" ? hubPill(2, "dock") : ""}
      ${ask ? `<aside class="ask"><span class="grip"></span>${ask}</aside>` : ""}
    </div></div>`;
}

/* ── Onboarding Hub (SPEC §4.2) ──────────────────────────────────────── */
export const MILESTONES = [
  ["Account ready", "", true],
  ["Huntloop understands your business", "Scores are measured against this", true],
  ["First companies worth pursuing", "See who fits, and why now", false, "Find companies"],
  ["First contact found", "Reach the right person", false],
  ["First outreach drafted", "Messages grounded in evidence", false],
  ["First reply or outcome logged", "This is what Huntloop learns from", false],
];
export function hubOpen(ms = MILESTONES, doneCount = 2, mode = "inline") {
  const first = ms.findIndex((m) => !m[2]);
  return `<div class="hub ${mode}"><div class="row between" style="padding:12px 14px 8px"><div class="row g6"><span class="b6 t14">Get set up</span><span class="t12 muted">${doneCount} of 8</span></div><div class="row g4"><span class="iconbtn" style="width:24px;height:24px">${icon("minus", 15)}</span><span class="iconbtn" style="width:24px;height:24px">${icon("x", 15)}</span></div></div>
  <div style="padding:0 14px 6px"><div class="bar"><i style="width:${(doneCount / 8) * 100}%"></i></div></div>
  <div style="padding:4px 0 8px">${ms
    .map(([t, v, done, cta], i) => `<div class="ms ${done ? "done" : ""}" style="align-items:flex-start;${i === first ? "background:var(--hl-field)" : ""}"><span class="st ${done ? "done" : "next"}">${done ? icon("check", 11) : ""}</span><div class="grow"><div class="t">${t}</div>${i === first ? `<div class="t12 muted">${v}</div><div class="mt8">${btn(cta ?? "Start", { sm: true, v: "primary" })}</div>` : ""}</div></div>`)
    .join("")}<div class="ms t12 muted" style="padding-top:6px">${icon("chevron-down", 14)} 2 more</div></div></div>`;
}
export const hubPill = (n = 2, mode = "") =>
  `<div class="hubpill ${mode}"><svg width="22" height="22" viewBox="0 0 36 36"><circle cx="18" cy="18" r="14" fill="none" stroke="var(--hl-surface-hover)" stroke-width="4"/><circle cx="18" cy="18" r="14" fill="none" stroke="var(--hl-brand)" stroke-width="4" stroke-dasharray="${(n / 8) * 88} 88" transform="rotate(-90 18 18)"/></svg><span class="b5">Get set up</span><span class="muted">${n} of 8</span>${icon("chevron-up", 14, "faint")}</div>`;

/* ── Assistant panel parts (SPEC §6) ─────────────────────────────────── */
export function askPanel(inner, { using = [], input = "Ask, or tell Huntloop what to do…", full = false, title = "New chat" } = {}) {
  return `<div class="hd">${icon("sparkles", 16)}<span class="row g4 b6 t14 grow">${title}${icon("chevron-down", 14, "faint")}</span><span class="iconbtn" style="width:26px;height:26px" title="New chat">${icon("square-pen", 15)}</span><span class="iconbtn" style="width:26px;height:26px">${icon(full ? "minimize-2" : "maximize-2", 15)}</span><span class="iconbtn" style="width:26px;height:26px">${icon("panel-right-close", 15)}</span></div>
  <div class="bd">${inner}</div>
  <div class="ft">${using.length ? `<div class="using"><span class="t11 muted" style="align-self:center">Using</span>${using.map((u) => `<span class="uchip">${u} ${icon("x", 10)}</span>`).join("")}</div>` : ""}<div class="input"><span class="grow">${input}</span><span class="btn primary sm" style="padding:0 8px">${icon("arrow-up", 14)}</span></div><div class="t11 muted mt8 row between"><span>Answers cite your records. Nothing spends or sends without your OK.</span><span class="kbd">⌘J</span></div></div>`;
}
export const choices = (opts) => `<div class="col g6">${opts.map((o, i) => `<div class="opt ${i === 0 ? "" : ""}" style="padding:9px 12px;align-items:center"><span class="t13 grow">${o[0]}</span>${o[1] ? `<span class="t11 muted">${o[1]}</span>` : ""}${icon("chevron-right", 14, "faint")}</div>`).join("")}</div>`;

/* ── Documents ───────────────────────────────────────────────────────── */
export function doc({ theme, body, tagText }) {
  return `<!doctype html><html data-theme="${theme}"><head><meta charset="utf-8"><link rel="stylesheet" href="${tokensHref}"><style>${CSS}</style></head><body>${body}${tagText ? `<div class="tag">${tagText} · prototype · sample data</div>` : ""}</body></html>`;
}

/* ── Focused flow (sign-up, onboarding) ──────────────────────────────── */
export function focus(inner, { right = "", width = 520 } = {}) {
  return `<div class="focus"><div class="fbar"><div class="row g6" style="color:var(--hl-text)">${mark(24)}<span class="b6 t16">Huntloop</span></div><div class="row t13 muted g12">${right}</div></div><div class="fbody"><div style="width:${width}px">${inner}</div></div></div>`;
}
