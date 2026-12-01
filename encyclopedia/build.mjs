/* eslint-disable */
// Builds Huntloop_Product_Encyclopedia.pdf (light) and Huntloop_Product_Encyclopedia_Dark.pdf. Usage (repository root): node encyclopedia/build.mjs [--light|--dark] [--shots]
// Design follows brochure/build.mjs (Product Overview): Geist, the Huntloop mark, light tokens from packages/ui/src/tokens.css.
import { chromium } from "playwright";
import { writeFileSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { BOOK, GLOSSARY, DOCS, ALIASES } from "./content/index.mjs";
import { STATUS, NEED, glyph, mark } from "./lib.mjs";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const strip = (s) => String(s).replace(/<[^>]+>/g, "");

// ── Registry: every addressable thing, for cross-references, the contents and the index ──
const REG = new Map();
const reg = (id, title, kind) => {
  if (REG.has(id)) throw new Error("Duplicate id " + id);
  REG.set(id, { title, kind });
};
for (const ch of BOOK) {
  reg(ch.id, ch.title, "chapter");
  for (const b of ch.blocks) {
    if (b.t === "h") reg(b.id, b.title, "section");
    if (b.t === "e") reg(b.id, b.title, "entry");
    if (b.t === "fig") reg(b.id, b.title, "figure");
    if (b.t === "scen") reg(b.id, b.title, "scenario");
  }
}
reg("toc", "Contents", "chapter");
for (const [term] of GLOSSARY) reg("g-" + slug(term), term, "term");
function slug(s) { return strip(s).toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }

const missing = [];
const ref = (id, label) => {
  if (!REG.has(id)) { missing.push(id); return `<span class="bad">${id}</span>`; }
  return `<a class="xr" href="#${id}" data-ref="${id}">${label ?? esc(REG.get(id).title)}<span class="pg"></span></a>`;
};
// Inline links in prose: [[id]] or [[id|label]]
const linkify = (s) => String(s ?? "").replace(/\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (_, id, label) => ref(id, label));

// ── Block renderers. Every top-level element is one unit the paginator may move to the next page. ──
const pill = (st, needs) => {
  if (st === "K") return `<span class="pill k">Concept</span>`;
  const w = [...(needs ?? "")].filter((k) => NEED[k]).map((k) => NEED[k]);
  return `<span class="pill">${glyph(st)}<b>${STATUS[st]}</b>${w.length ? `<em>Waits on: ${w.join(" · ")}</em>` : ""}</span>`;
};
const FIELDS = [
  ["w", "What it is"], ["l", "In plain words"], ["y", "Why it exists"], ["p", "Problem it solves"],
  ["u", "Who uses it, and when"], ["h", "How it works"], ["x", "Example"], ["s", "Status today"],
];
function entry(b) {
  const out = [];
  out.push(`<div class="eh" id="${b.id}" data-keep><div class="et"><h3>${b.title}</h3>${pill(b.st, b.n)}</div>${b.where ? `<div class="where">${b.where}</div>` : ""}</div>`);
  const rows = FIELDS.filter(([k]) => b[k]).map(([k, label]) => `<div class="f f-${k}"><dt>${label}</dt><dd>${linkify(b[k])}</dd></div>`);
  if (b.c?.length) rows.push(`<div class="f f-c"><dt>Connects with</dt><dd>${b.c.map((id) => ref(id)).join('<span class="sep"> · </span>')}</dd></div>`);
  // Rows travel in pairs so a lone row is never stranded at the top of a page.
  for (let i = 0; i < rows.length; i += 2) out.push(`<dl class="fr${i + 2 >= rows.length ? " last" : ""}">${rows.slice(i, i + 2).join("")}</dl>`);
  return out;
}
const table = (head, rows, w, cls = "") => `<table class="${cls}">${w ? `<colgroup>${w.map((x) => `<col style="width:${x}%">`).join("")}</colgroup>` : ""}<thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${linkify(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

function block(b, ch) {
  switch (b.t) {
    case "p": return [`<p class="body">${linkify(b.html)}</p>`];
    case "lede": return [`<p class="lede">${linkify(b.html)}</p>`];
    case "note": return [`<div class="note">${linkify(b.html)}</div>`];
    case "aside": return [`<aside>${linkify(b.html)}</aside>`];
    case "ul": return [`<ul class="body">${b.items.map((x) => `<li>${linkify(x)}</li>`).join("")}</ul>`];
    case "h": return [`<h2 id="${b.id}" data-keep>${b.title}</h2>${b.sub ? "" : ""}`].concat(b.sub ? [`<p class="sub" data-keep>${linkify(b.sub)}</p>`] : []);
    case "e": return entry(b);
    case "table": {
      // Long tables are cut into runs of rows that repeat the header, so they can cross pages.
      const per = b.per ?? 14, out = [];
      for (let i = 0; i < b.rows.length; i += per) out.push(table(b.head, b.rows.slice(i, i + per), b.w, b.cls));
      if (b.title) out[0] = `<div class="tcap" data-keep>${b.title}</div>` + "\u0000" + out[0];
      return out.flatMap((x) => x.split("\u0000"));
    }
    case "fig": return [`<figure class="fig" id="${b.id}"><div class="figt"><i>Figure</i>${b.title}</div>${b.svg}${b.caption ? `<figcaption>${linkify(b.caption)}</figcaption>` : ""}</figure>`];
    case "scen": {
      const out = [`<div class="scen-h" id="${b.id}" data-keep><i>Scenario</i><h3>${b.title}</h3><p>${linkify(b.who)}</p></div>`];
      b.steps.forEach(([when, what], i) => out.push(`<div class="step${i === b.steps.length - 1 ? " last" : ""}"><span class="n">${i + 1}</span><div><b>${when}</b><p>${linkify(what)}</p></div></div>`));
      if (b.moral) out.push(`<div class="moral">${linkify(b.moral)}</div>`);
      return out;
    }
    case "raw": return [b.html];
    default: throw new Error("Unknown block " + b.t + " in " + ch.id);
  }
}

// ── Front matter ──
const cover = `<section class="page cover" id="cover"><div class="wash"></div><div class="ring">${mark()}</div>
<div class="ctop"><span class="lock">${mark()}Huntloop</span></div>
<div class="cmid"><div class="eyebrow">Founder’s reference manual</div><h1>Product Encyclopedia &amp; Functional Guide</h1><p>Every part of Huntloop, explained from the ground up: what each element is, why it exists, how it works, how it connects to the rest, and whether it is running today.</p></div>
<div class="cbot"><span>Edition 4 · 1 December 2026</span><span>Verified against <b>main</b> at commit 9696c47 (release 0.4.0 and the learning loop's 0082)</span><span>Written for readers with no technical or sales background</span></div></section>`;

const chapters = BOOK.filter((c) => !c.appendix), appendices = BOOK.filter((c) => c.appendix);
const tocRow = (id, label, cls) => `<a class="toc ${cls}" href="#${id}" data-ref="${id}"><span class="tl">${label}</span><span class="dots"></span><span class="pg"></span></a>`;
const toc = [];
toc.push(`<div class="chap-mini" id="toc" data-break data-chapter="Contents"><h1>Contents</h1><p class="lede">Every chapter and section, with page numbers. Each line is a link: select it to jump there. Chapters 1 and 2 are the place to start if Huntloop is new to you.</p></div>`);
for (const ch of BOOK) {
  const lines = [tocRow(ch.id, `<b>${ch.appendix ? ch.num : String(ch.num).padStart(2, "0")}</b>${ch.title}`, "c1")];
  ch.blocks.filter((b) => b.t === "h").forEach((b) => lines.push(tocRow(b.id, b.title, "c2")));
  toc.push(`<div class="tocg">${lines[0]}</div>`);
  for (let i = 1; i < lines.length; i += 4) toc.push(`<div class="tocg">${lines.slice(i, i + 4).join("")}</div>`);
}

// ── Body ──
const src = [];
src.push(...toc);
for (const ch of BOOK) {
  src.push(`<div class="chap" id="${ch.id}" data-break data-chapter="${esc(ch.title)}"><div class="cn">${ch.appendix ? "Appendix " + ch.num : "Chapter " + String(ch.num).padStart(2, "0")}</div><h1>${ch.title}</h1>${ch.intro ? `<p class="lede">${linkify(ch.intro)}</p>` : ""}${ch.inThis ? `<div class="inthis"><b>In this chapter</b>${ch.blocks.filter((b) => b.t === "h").map((b) => ref(b.id)).join("")}</div>` : ""}</div>`);
  if (ch.id === "ch-glossary") {
    let letter = "";
    for (const [term, def, see] of [...GLOSSARY].sort((a, b) => a[0].localeCompare(b[0], "en", { sensitivity: "base" }))) {
      const L = term[0].toUpperCase().replace(/[^A-Z]/, "#");
      if (L !== letter) { letter = L; src.push(`<div class="gl-l" data-keep data-mode="two">${L}</div>`); }
      src.push(`<div class="gl" id="g-${slug(term)}" data-mode="two"><b>${term}</b> ${linkify(def)}${see?.length ? ` <span class="see">See ${see.map((id) => ref(id)).join(", ")}</span>` : ""}</div>`);
    }
    continue;
  }
  if (ch.id === "ch-index") {
    const items = [];
    for (const [id, { title, kind }] of REG) if (kind !== "chapter") items.push([strip(title), id, kind]);
    for (const [alias, id] of ALIASES) items.push([alias, id, "alias"]);
    const key = (s) => s.replace(/^(A|An|The) /, "").replace(/^[“"]/, "");
    items.sort((a, b) => key(a[0]).localeCompare(key(b[0]), "en", { sensitivity: "base" }));
    let letter = "";
    for (const [label, id, kind] of items) {
      const L = key(label)[0].toUpperCase().replace(/[^A-Z]/, "#");
      if (L !== letter) { letter = L; src.push(`<div class="gl-l" data-keep data-mode="two">${L}</div>`); }
      src.push(`<a class="ix" href="#${id}" data-ref="${id}" data-mode="two"><span class="tl">${esc(label)}${kind === "term" ? ' <i>glossary</i>' : kind === "figure" ? ' <i>figure</i>' : kind === "scenario" ? ' <i>scenario</i>' : ""}</span><span class="dots"></span><span class="pg"></span></a>`);
    }
    continue;
  }
  for (const b of ch.blocks) src.push(...block(b, ch));
}

const CSS = `@font-face{font-family:Geist;src:url(../brochure/fonts/geist-latin.woff2) format("woff2");font-weight:100 900}
@font-face{font-family:GeistMono;src:url(../brochure/fonts/geist-mono-latin.woff2) format("woff2");font-weight:100 900}
:root{--bg:#ffffff;--soft:#f4f6fa;--line:#e1e6ee;--line2:#c9d2e0;--ink:#0d1422;--ink2:#3b4352;--muted:#62656d;--blue:#1d4fc0;--blue-g:#1f58f0;--dot:#2f6bff;--pos:#2e9e67;--mid:#b27a16;--bad:#c22f36;--glyph-ink:#fff;--note:#f7efdf;--note-ink:#6b4306;--note-line:#c08a2a;--tint:#eef3fd;--tint2:#dce6fa}
@page{size:210mm 297mm;margin:0}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
html,body{margin:0;background:#888}body{font:400 9.2pt/1.5 Geist,system-ui,sans-serif;color:var(--ink2);letter-spacing:-.006em}
#src{display:none}
.page{width:210mm;height:297mm;position:relative;overflow:hidden;background:var(--bg);padding:13mm 18mm 18mm;break-after:page;display:flex;flex-direction:column}
.page:last-of-type{break-after:auto}
.run{display:flex;justify-content:space-between;align-items:center;font-size:7.6pt;color:var(--muted);padding-bottom:3mm;border-bottom:.25mm solid var(--line);margin-bottom:6.5mm}
.run .rc{max-width:110mm;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lock{display:inline-flex;align-items:center;gap:1.8mm;color:var(--ink);font-weight:600;font-size:10pt;letter-spacing:-.025em}.mark{width:5mm;height:5mm}
footer{position:absolute;left:18mm;right:18mm;bottom:8.5mm;display:flex;justify-content:space-between;font-size:7.3pt;color:var(--muted);font-variant-numeric:tabular-nums}
footer .pn{color:var(--ink);font-weight:600}
.fill{flex:1;min-height:0}.fill>:first-child{margin-top:0!important}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:0 9mm;align-items:start}.cols>div>:first-child{margin-top:0!important}
a{color:inherit;text-decoration:none}
b{font-weight:600;color:var(--ink)}
h1{font-size:24pt;line-height:1.1;font-weight:600;letter-spacing:-.035em;color:var(--ink);margin:0 0 3.2mm;text-wrap:balance}
.lede{font-size:11pt;line-height:1.45;color:var(--ink2);margin:0 0 5mm;max-width:164mm;text-wrap:pretty}
h2{font-size:13pt;font-weight:600;letter-spacing:-.02em;color:var(--ink);margin:7mm 0 1.6mm;padding-top:2.4mm;border-top:.5mm solid var(--blue-g)}
.sub{margin:0 0 3mm;color:var(--muted);font-size:9pt}
h3{font-size:10.6pt;font-weight:600;color:var(--ink);margin:0;letter-spacing:-.015em}
p{margin:0 0 2mm;text-wrap:pretty}p.body{margin-bottom:2.4mm}
ul.body{list-style:none;margin:0 0 3mm;padding:0}ul.body li{position:relative;padding-left:4mm;margin-bottom:1.1mm}ul.body li:before{content:"";position:absolute;left:.3mm;top:.66em;width:2mm;height:.3mm;background:var(--blue-g)}
/* chapter opener */
.chap{padding:16mm 0 6mm;margin-bottom:4mm;border-bottom:.35mm solid var(--line2);position:relative}
.chap .cn{font:500 9pt GeistMono;color:var(--blue);margin-bottom:4mm;letter-spacing:.02em}
.chap h1{font-size:32pt;letter-spacing:-.045em;margin-bottom:5mm}
.chap .lede{font-size:11.4pt}
.inthis{display:flex;flex-wrap:wrap;gap:1.2mm 2mm;margin-top:3mm;font-size:8.2pt}.inthis b{width:100%;font-size:7.6pt;color:var(--muted);font-weight:500;text-transform:uppercase;letter-spacing:.06em}
.inthis a{background:var(--soft);border:.25mm solid var(--line);border-radius:1.2mm;padding:.6mm 2mm;color:var(--ink)}
.chap-mini{margin-bottom:2mm}
/* entries */
.eh{margin:5.5mm 0 0;padding:2.6mm 3.4mm 2.2mm;background:var(--soft);border:.25mm solid var(--line);border-bottom:none;border-radius:1.6mm 1.6mm 0 0}
.et{display:flex;justify-content:space-between;align-items:flex-start;gap:4mm}
.where{font:400 7.4pt GeistMono;color:var(--muted);margin-top:.8mm;letter-spacing:0}
.pill{display:inline-flex;align-items:center;gap:1.3mm;font-size:7.5pt;white-space:nowrap;flex:none;padding-top:.6mm}.pill b{font-weight:600}.pill em{font-style:normal;color:var(--muted);margin-left:1.2mm;padding-left:1.8mm;border-left:.25mm solid var(--line2)}
.pill.k{color:var(--blue);font-weight:600;border:.25mm solid var(--line2);border-radius:5mm;padding:.2mm 2.2mm}
.g{width:3mm;height:3mm;flex:none}
dl.fr{margin:0;border-left:.25mm solid var(--line);border-right:.25mm solid var(--line);padding:0 3.4mm}
dl.fr.last{border-bottom:.25mm solid var(--line);border-radius:0 0 1.6mm 1.6mm;padding-bottom:1mm}
.f{display:grid;grid-template-columns:27mm 1fr;gap:3mm;padding:1.25mm 0;border-top:.25mm solid var(--line);font-size:8.75pt;line-height:1.42}
.eh+dl.fr .f:first-child,.fill>dl.fr:first-child .f:first-child,.cols>div>dl.fr:first-child .f:first-child{border-top:none}
.f dt{font-size:7.5pt;font-weight:600;color:var(--blue);padding-top:.25mm;letter-spacing:.005em}
.f dd{margin:0}.f-l dd{color:var(--ink)}.f-x dd{font-style:normal}.f-x{background:linear-gradient(90deg,transparent 0,transparent 100%)}
.f-s dd{color:var(--ink2)}
.f-c dd{font-size:8.2pt}.f-c .sep{color:var(--line2)}
.xr{color:var(--blue);border-bottom:.2mm dotted var(--blue-g)}.xr .pg{color:var(--muted);font-size:.86em;margin-left:.8mm}.xr .pg:not(:empty):before{content:"p. "}
.bad{color:#fff;background:red}
/* tables */
table{width:100%;border-collapse:collapse;font-size:8.5pt;line-height:1.38;table-layout:fixed;margin:1.5mm 0 3mm}th{text-align:left;font-weight:500;font-size:7.5pt;color:var(--muted);padding:0 2.4mm 1.4mm 0;border-bottom:.35mm solid var(--line2)}td{padding:1.3mm 2.4mm 1.3mm 0;border-bottom:.25mm solid var(--line);vertical-align:top}td:first-child{color:var(--ink);font-weight:500}
table.tight{font-size:8pt}table.tight td{padding:.95mm 2mm .95mm 0}
.tcap{font-size:8pt;font-weight:600;color:var(--ink);margin:4mm 0 .5mm}
aside{border-left:.6mm solid var(--blue-g);padding:.3mm 0 .3mm 4.5mm;margin:3.5mm 0;color:var(--ink)}
.note{background:var(--note);color:var(--note-ink);border-left:.6mm solid var(--note-line);padding:2.4mm 4mm;margin:3mm 0;font-size:8.7pt}.note b{color:inherit}.note .xr{color:inherit}
/* figures */
.fig{margin:4mm 0 4mm;padding:3.4mm 4mm 3mm;border:.25mm solid var(--line);border-radius:2mm;background:linear-gradient(180deg,#fff,var(--soft))}
.figt{font-size:9.4pt;font-weight:600;color:var(--ink);margin-bottom:2.6mm}.figt i{font:500 7pt GeistMono;color:var(--blue);font-style:normal;margin-right:2mm;text-transform:uppercase;letter-spacing:.06em}
.fig svg{display:block;width:100%;height:auto;overflow:visible}
.fig .crop{position:relative;overflow:hidden;border:.25mm solid var(--line);border-radius:1.6mm;background:#fff}.fig .crop img{position:absolute;display:block;max-width:none}
figcaption{font-size:7.8pt;color:var(--muted);margin-top:2.2mm;line-height:1.4}
svg text{font-family:Geist,system-ui,sans-serif}
/* scenarios */
.scen-h{margin:6mm 0 1.5mm;padding:3mm 4mm;border-radius:2mm;background:var(--tint);border:.25mm solid var(--tint2)}.scen-h i{font:500 7pt GeistMono;color:var(--blue);font-style:normal;text-transform:uppercase;letter-spacing:.06em}.scen-h h3{margin:.6mm 0 1mm;font-size:11pt}.scen-h p{margin:0;font-size:8.6pt}
.step{display:grid;grid-template-columns:7mm 1fr;gap:2.5mm;padding:1.4mm 0 1.4mm 2mm;position:relative}
.step:before{content:"";position:absolute;left:5.5mm;top:0;bottom:0;width:.3mm;background:var(--tint2)}.step.last:before{bottom:50%}
.step .n{position:relative;z-index:1;width:7mm;height:7mm;border-radius:50%;background:#fff;border:.35mm solid var(--blue-g);color:var(--blue);font:600 8pt Geist;display:flex;align-items:center;justify-content:center}
.step b{font-size:8.8pt}.step p{margin:.3mm 0 0;font-size:8.7pt}
.moral{margin:2mm 0 4mm;padding:2mm 3.4mm;border-left:.6mm solid var(--pos);font-size:8.6pt;color:var(--ink)}
/* contents and index */
.toc{display:grid;grid-template-columns:auto 1fr auto;align-items:baseline;gap:2mm;padding:.5mm 0;font-size:8.6pt;color:var(--ink2)}
.toc.c1{font-size:10pt;font-weight:600;color:var(--ink);padding-top:2mm;border-top:.25mm solid var(--line);margin-top:1mm}.toc.c1 b{font:500 8pt GeistMono;color:var(--blue);margin-right:3mm}
.toc.c2{padding-left:9.5mm}.dots{border-bottom:.3mm dotted var(--line2);transform:translateY(-.8mm)}.toc .pg,.ix .pg{font-variant-numeric:tabular-nums;color:var(--ink);min-width:6mm;text-align:right}
.gl-l{font:600 15pt Geist;color:var(--blue);margin:3.5mm 0 1mm;padding-bottom:.6mm;border-bottom:.35mm solid var(--line2)}
.gl{font-size:8.3pt;line-height:1.42;padding:.9mm 0;border-bottom:.2mm solid var(--line);break-inside:avoid}.gl b{color:var(--ink)}.gl .see{color:var(--muted);font-size:7.7pt}
.ix{display:grid;grid-template-columns:auto 1fr auto;gap:1.6mm;align-items:baseline;font-size:8pt;padding:.28mm 0}.ix i{font-style:normal;color:var(--muted);font-size:7pt}
/* cover */
.cover{padding:0;color:var(--ink)}.wash{position:absolute;inset:0;background:linear-gradient(168deg,#fff 0%,#fff 46%,#eef3fd 78%,#dce6fa 100%)}.ring{position:absolute;right:-34mm;bottom:-30mm;color:#c6d7fb}.ring .mark{width:172mm;height:172mm}
.ctop,.cmid,.cbot{position:absolute;left:20mm;right:20mm}.ctop{top:20mm}.ctop .lock{font-size:15pt}.ctop .mark{width:8mm;height:8mm}.cmid{top:72mm;max-width:158mm}.cmid h1{font-size:44pt;line-height:1.03;letter-spacing:-.045em;margin:0 0 7mm}.cmid p{font-size:13pt;line-height:1.45;max-width:124mm;color:var(--ink2)}.cmid .eyebrow{font-size:11pt;font-weight:500;color:var(--blue);margin-bottom:5mm}
.cbot{bottom:18mm;display:flex;gap:9mm;font-size:8.6pt;color:var(--ink);max-width:150mm}.cbot span{max-width:52mm}
/* small helpers used in content */
.kv{display:grid;grid-template-columns:repeat(4,1fr);gap:3mm;margin:3mm 0 4mm}.kv div{border-top:.5mm solid var(--blue-g);padding-top:1.6mm}.kv b{display:block;font-size:17pt;letter-spacing:-.03em;line-height:1.1}.kv span{font-size:7.8pt;color:var(--muted)}
.legend{display:grid;grid-template-columns:1fr 1fr;gap:1.6mm 8mm;margin:2mm 0 4mm;font-size:8.4pt}.legend div{display:grid;grid-template-columns:4mm 1fr;gap:1.6mm;align-items:start}.legend .g{margin-top:.6mm}
.anat{display:grid;grid-template-columns:1fr 1fr;gap:1.2mm 6mm;font-size:8.4pt;margin:2mm 0 4mm}.anat div{border-top:.25mm solid var(--line);padding-top:1.2mm}.anat b{color:var(--blue);font-size:7.8pt}
.bar{display:flex;height:3mm;border-radius:.6mm;overflow:hidden;margin:2mm 0 1mm}.bar i{display:block;height:100%}
`;

// ── Pagination, page numbers and checks, run in the browser ──
const FLOW = `(async()=>{await document.fonts.ready;
const tpl=document.querySelector('#pagetpl').content.firstElementChild;const src=[...document.querySelector('#src').content.children];
/* Reserve room for page numbers before measuring: they are filled in after layout and must not lengthen a line. */
document.querySelector('#src').content.querySelectorAll('.pg').forEach(s=>s.textContent='000');
let pg=null,box=null,cols=null,ci=0,mode=null,chapter='';const mm=3.7795;
const lim=()=>pg.querySelector('footer').getBoundingClientRect().top-2.5*mm;
const newPage=(m)=>{pg=tpl.cloneNode(true);pg.querySelector('.rc').textContent=chapter;document.body.append(pg);const f=pg.querySelector('.fill');
 if(m==='two'){f.innerHTML='<div class="cols"><div></div><div></div></div>';cols=[...f.firstChild.children];ci=0;box=cols[0]}else{box=f;cols=null}mode=m};
const over=(el)=>el.getBoundingClientRect().bottom>lim();
for(const b of src){if(b.dataset.chapter!==undefined)chapter=b.dataset.chapter;const m=b.dataset.mode||'one';
 if(!pg||b.hasAttribute('data-break')||m!==mode)newPage(m);
 box.append(b);if(!over(b))continue;
 b.remove();const carry=[];while(box.lastElementChild&&box.lastElementChild.hasAttribute('data-keep')&&box.children.length>1){carry.unshift(box.lastElementChild);box.lastElementChild.remove()}
 if(cols&&ci===0){ci=1;box=cols[1]}else newPage(m);
 box.append(...carry,b);if(over(b))console.log('TOO TALL',b.id||b.className,b.textContent.slice(0,60))}
const pages=[...document.querySelectorAll('.page')];
pages.forEach((p,i)=>{const s=p.querySelector('.pn');if(s)s.textContent=String(i+1)});
const pageOf=(id)=>{const el=document.getElementById(id);if(!el)return null;return pages.indexOf(el.closest('.page'))+1};
document.querySelectorAll('[data-ref]').forEach((a)=>{const n=pageOf(a.dataset.ref);const s=a.querySelector('.pg');if(s)s.textContent=n?String(n):'?'});
const empty=pages.filter(p=>p.querySelector('.fill')&&!p.querySelector('.fill').textContent.trim()).length;
window.__report={figs:[...document.querySelectorAll('figure')].map(f=>f.id+':'+pageOf(f.id)).join(' '),pages:pages.length,empty,unresolved:[...document.querySelectorAll('.pg')].filter(s=>s.textContent==='?').length};
document.body.dataset.ready=1})()`;

// Dark edition: the Product Overview's dark palette, plus overrides for the few colours written as literals.
const DARK = `:root{--bg:#111111;--soft:#1a1a19;--line:#2a2a28;--line2:#454542;--ink:#ececea;--ink2:#c3c3bf;--muted:#9a9a96;--blue:#aec2ea;--blue-g:#8aa5dc;--dot:#6e9bff;--pos:#5bbf8e;--mid:#e0a44a;--bad:#ec7a7a;--glyph-ink:#111;--note:#241f16;--note-ink:#ecc98f;--note-line:#e0a44a;--tint:#1b2130;--tint2:#2c3650}
.fig{background:linear-gradient(180deg,#151515,var(--soft))}.fig .crop{background:var(--bg)}.step .n{background:var(--bg)}
.fig svg [fill="#fff"]{fill:var(--bg)}.fig svg [fill="#fafafa"]{fill:var(--soft)}
.wash{background:radial-gradient(130mm 120mm at 88% 92%,rgba(125,151,204,.26),rgba(17,17,17,0) 70%),#111}.ring{color:#2b2f3a}`;
const pageTpl = `<template id="pagetpl"><section class="page"><header class="run"><span class="lock">${mark()}Huntloop</span><span class="rc"></span></header><div class="fill"></div><footer><span>Huntloop Product Encyclopedia &amp; Functional Guide · Edition 4 · December 2026</span><span class="pn"></span></footer></section></template>`;
if (missing.length) { console.error("Unresolved cross-references:", [...new Set(missing)].join(", ")); process.exit(1); }

const root = resolve("encyclopedia");
const only = process.argv.find((a) => a === "--light" || a === "--dark")?.slice(2);
for (const theme of only ? [only] : ["light", "dark"]) {
const dark = theme === "dark";
const file = `${root}/encyclopedia${dark ? "-dark" : ""}.html`;
const out = `Huntloop_Product_Encyclopedia${dark ? "_Dark" : ""}.pdf`;
const html = (x) => (dark ? x.replaceAll("-light.png", "-dark.png") : x); // the product screens (brochure/shots) in the matching theme
writeFileSync(file, `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Huntloop Product Encyclopedia &amp; Functional Guide</title><style>${CSS}${dark ? DARK : ""}</style></head><body>${cover}${pageTpl}<template id="src">${html(src.join("\n"))}</template><script>${FLOW}</script></body></html>`);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 900, height: 1200 }, deviceScaleFactor: 1.4 });
p.on("console", (m) => console.log("[page]", m.text()));
await p.goto(pathToFileURL(file).href, { waitUntil: "networkidle" });
await p.waitForSelector("body[data-ready]", { state: "attached", timeout: 120000 });
await p.waitForTimeout(300);
console.log(theme, JSON.stringify(await p.evaluate(() => window.__report)));
if (process.argv.includes("--shots")) {
  const dir = `${root}/pages${dark ? "-dark" : ""}`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir);
  let i = 0; for (const s of await p.$$(".page")) await s.screenshot({ path: `${dir}/p${String(++i).padStart(3, "0")}.png` });
}
await p.pdf({ path: resolve(out), preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
await b.close();
console.log("Wrote " + out);
}
