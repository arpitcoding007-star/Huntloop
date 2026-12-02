/* eslint-disable */
/** Writes design/redesign/INDEX.md and design/redesign/gallery.html from manifest.json. */
import fs from "node:fs";
import path from "node:path";
import { OUT } from "./lib.mjs";

const M = JSON.parse(fs.readFileSync(path.join(OUT, "source/manifest.json"), "utf8"));
const phases = [...new Set(M.map((s) => s.phase))];

/* ── INDEX.md ── */
let md = `# Visual plan: numbered screens

**3 December 2026.** ${M.length} screens, each in light and dark (${M.length * 2} PNGs) in [screens/](screens/). Desktop frames are 1440 px wide at 1.5×. Mobile frames are 390 px wide at 2×. Every screen is a prototype on Huntloop's real tokens (\`packages/ui/src/tokens.css\`), with synthetic sample content (".example" domains, invented people). Rebuild them with \`node design/redesign/source/render.mjs\` and then \`node design/redesign/source/build-index.mjs\`.

Open [gallery.html](gallery.html) to page through them, or send feedback as \`14: change X\`. The plan itself is [SPEC.md](SPEC.md). Dispositions are explained in [DISPOSITION.md](DISPOSITION.md).

`;
for (const ph of phases) {
  md += `## ${ph}\n\n| # | Screen | Purpose | Disposition | Light | Dark | Your feedback |\n|---|---|---|---|---|---|---|\n`;
  for (const s of M.filter((x) => x.phase === ph)) {
    md += `| ${s.id} | ${s.name} | ${s.purpose} | ${s.disposition} | [light](screens/${s.id}-${s.slug}-light.png) | [dark](screens/${s.id}-${s.slug}-dark.png) | |\n`;
  }
  md += "\n";
}
fs.writeFileSync(path.join(OUT, "INDEX.md"), md);

/* ── gallery.html (published as an Artifact; images beside it under screens/) ── */
const data = JSON.stringify(M);
const html = `<title>Huntloop Redesign Screens</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500&display=swap">
<style>
/* Layout: a review contact sheet. Sticky filter bar, a grid of numbered frames, a full-size viewer with arrows. Huntloop's own palette and Geist. */
:root{--bg:#f7f8fa;--panel:#fff;--fg:#0d1422;--fg2:#525969;--muted:#62656d;--line:#e9edf0;--line2:#dfe4f2;--brand:#1f58f0;--brand-s:#e7eefc;--brand-t:#1d4fc0;--ok:#0a6743;--ok-s:#e5f4ed;--warn:#8f4801;--warn-s:#f4ecda;--vio:#451aaf;--vio-s:#eee8fc;--scrim:rgba(13,20,34,.72);
--sans:Geist,ui-sans-serif,system-ui,sans-serif;--mono:"Geist Mono",ui-monospace,monospace}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#111111;--panel:#151515;--fg:#ececea;--fg2:#b4b4b0;--muted:#939390;--line:#232322;--line2:#2e2e2c;--brand:#3f63bd;--brand-s:rgba(125,151,204,.16);--brand-t:#aec2ea;--ok:#5bbf8e;--ok-s:#1f2b24;--warn:#e0a44a;--warn-s:#2a2217;--vio:#c3b3ea;--vio-s:rgba(176,154,224,.14);--scrim:rgba(0,0,0,.8);color-scheme:dark}}
:root[data-theme="dark"]{--bg:#111111;--panel:#151515;--fg:#ececea;--fg2:#b4b4b0;--muted:#939390;--line:#232322;--line2:#2e2e2c;--brand:#3f63bd;--brand-s:rgba(125,151,204,.16);--brand-t:#aec2ea;--ok:#5bbf8e;--ok-s:#1f2b24;--warn:#e0a44a;--warn-s:#2a2217;--vio:#c3b3ea;--vio-s:rgba(176,154,224,.14);--scrim:rgba(0,0,0,.8);color-scheme:dark}
*{box-sizing:border-box}
body{background:var(--bg);color:var(--fg);font-family:var(--sans);font-size:14px;line-height:1.45;letter-spacing:-.011em;margin:0}
.wrap{max-width:1360px;margin:0 auto;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
header{padding-block:28px 12px}
h1{font-size:26px;font-weight:700;letter-spacing:-.02em;margin:0;text-wrap:balance}
.lead{color:var(--fg2);margin:6px 0 0;max-width:70ch}
.bar{position:sticky;top:env(safe-area-inset-top,0px);z-index:5;background:var(--bg);border-bottom:1px solid var(--line);padding-block:10px}
body::before{content:"";position:fixed;inset:0 0 auto;height:env(safe-area-inset-top,0px);z-index:10;background:var(--bg)}
.bar .wrap{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.chip{height:30px;padding:0 12px;border-radius:999px;border:1px solid var(--line2);background:var(--panel);color:var(--fg2);font:500 13px var(--sans);cursor:pointer}
.chip[aria-pressed="true"]{background:var(--brand-s);border-color:var(--brand);color:var(--brand-t)}
.chip:focus-visible,.card:focus-visible,.nav:focus-visible{outline:2px solid var(--brand);outline-offset:2px}
.spacer{flex:1}
.seg{display:inline-flex;border:1px solid var(--line2);border-radius:10px;overflow:hidden}
.seg button{height:30px;padding:0 12px;border:0;background:var(--panel);color:var(--fg2);font:500 13px var(--sans);cursor:pointer}
.seg button[aria-pressed="true"]{background:var(--brand);color:#fff}
section{padding-block:20px 8px}
h2{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);font-weight:500;margin:0 0 12px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:14px;overflow:hidden;cursor:pointer;text-align:left;padding:0;font:inherit;color:inherit;display:flex;flex-direction:column}
.card:hover{border-color:var(--line2)}
.thumb{aspect-ratio:16/10;background:var(--bg);border-bottom:1px solid var(--line);overflow:hidden;display:flex;justify-content:center}
.thumb img{width:100%;height:100%;object-fit:cover;object-position:top}
.thumb.m img{width:auto;max-width:100%}
.meta{padding:12px 14px;display:flex;flex-direction:column;gap:6px;min-width:0}
.row{display:flex;gap:8px;align-items:center;min-width:0}
.num{font:500 12px var(--mono);color:var(--muted)}
.name{font-weight:600;font-size:14px}
.purpose{font-size:12.5px;color:var(--fg2)}
.disp{margin-left:auto;font-size:11px;font-weight:500;padding:2px 8px;border-radius:999px;background:var(--brand-s);color:var(--brand-t);white-space:nowrap}
.disp.introduce{background:var(--vio-s);color:var(--vio)}.disp.retain{background:var(--ok-s);color:var(--ok)}.disp.merge,.disp.relocate{background:var(--warn-s);color:var(--warn)}
.viewer{position:fixed;inset:0;z-index:20;background:var(--scrim);display:flex;flex-direction:column;padding:max(12px,env(safe-area-inset-top,0px)) max(12px,env(safe-area-inset-right,0px)) max(12px,env(safe-area-inset-bottom,0px)) max(12px,env(safe-area-inset-left,0px))}
.vhead{display:flex;gap:10px;align-items:center;color:#fff;padding:4px 4px 10px;flex-wrap:wrap}
.vhead .t{font-weight:600}.vhead .p{color:rgba(255,255,255,.75);font-size:13px;flex-basis:100%}
.vbody{flex:1;min-height:0;overflow:auto;display:flex;justify-content:center;align-items:flex-start;border-radius:10px}
.vbody img{max-width:100%;height:auto;border-radius:8px;box-shadow:0 10px 40px rgba(0,0,0,.4)}
.nav{height:32px;padding:0 12px;border-radius:8px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.08);color:#fff;font:500 13px var(--sans);cursor:pointer}
footer{color:var(--muted);font-size:12px;padding-block:24px 40px}
@media (prefers-reduced-motion:no-preference){.card{transition:border-color .12s}}
</style>
<header class="wrap"><h1>Huntloop redesign: the visual plan</h1><p class="lead">${M.length} numbered screens for review, from sign-up to a mature Command Center, in light and dark. Prototypes on Huntloop's own tokens, with invented sample data. Reply with the number, for example "14: change X".</p></header>
<div class="bar"><div class="wrap" id="filters"><button class="chip" aria-pressed="true" data-ph="all">All ${M.length}</button>${phases.map((p) => `<button class="chip" aria-pressed="false" data-ph="${p}">${p}</button>`).join("")}<span class="spacer"></span><span class="seg" role="group" aria-label="Screenshot theme"><button aria-pressed="true" data-th="light">Light</button><button aria-pressed="false" data-th="dark">Dark</button></span></div></div>
<main class="wrap" id="list"></main>
<footer class="wrap">Plan: design/redesign/SPEC.md · Dispositions: DISPOSITION.md · Journeys: JOURNEYS.md · Index: INDEX.md</footer>
<div class="viewer" id="viewer" hidden role="dialog" aria-modal="true" aria-label="Screen viewer"><div class="vhead"><span class="num" id="vnum" style="color:rgba(255,255,255,.8)"></span><span class="t" id="vname"></span><span style="flex:1"></span><button class="nav" id="vth">Dark</button><button class="nav" id="prev" aria-label="Previous screen">←</button><button class="nav" id="next" aria-label="Next screen">→</button><button class="nav" id="close">Close</button><span class="p" id="vpur"></span></div><div class="vbody"><img id="vimg" alt=""></div></div>
<script>
const M=${data};
let theme="light",phase="all",cur=-1;
try{theme=localStorage.getItem("hl-redesign-theme")||"light"}catch(e){}
const src=(s,t)=>"screens/"+s.id+"-"+s.slug+"-"+(t||theme)+".png";
function render(){
  const list=document.getElementById("list");list.innerHTML="";
  const groups=[...new Set(M.map(s=>s.phase))].filter(p=>phase==="all"||p===phase);
  for(const g of groups){
    const sec=document.createElement("section");sec.innerHTML="<h2>"+g+"</h2>";
    const grid=document.createElement("div");grid.className="grid";
    M.filter(s=>s.phase===g).forEach(s=>{
      const b=document.createElement("button");b.className="card";b.setAttribute("aria-label",s.id+" "+s.name);
      b.innerHTML='<div class="thumb'+(s.kind==="mobile"?" m":"")+'"><img loading="lazy" alt="" src="'+src(s)+'"></div><div class="meta"><div class="row"><span class="num">'+s.id+'</span><span class="name">'+s.name+'</span><span class="disp '+s.disposition+'">'+s.disposition+'</span></div><div class="purpose">'+s.purpose+'</div></div>';
      b.onclick=()=>open(M.indexOf(s));grid.appendChild(b);
    });
    sec.appendChild(grid);list.appendChild(sec);
  }
  document.querySelectorAll("[data-th]").forEach(x=>x.setAttribute("aria-pressed",x.dataset.th===theme));
}
function open(i){cur=(i+M.length)%M.length;const s=M[cur];const v=document.getElementById("viewer");v.hidden=false;
  document.getElementById("vnum").textContent=s.id;document.getElementById("vname").textContent=s.name+" · "+s.disposition;
  document.getElementById("vpur").textContent=s.purpose;document.getElementById("vimg").src=src(s);document.getElementById("vimg").alt=s.id+" "+s.name+", "+theme+" theme";
  document.getElementById("vth").textContent=theme==="light"?"Dark":"Light";
  if(location.hash!=="#s-"+s.id)history.replaceState(null,"","#s-"+s.id);document.getElementById("next").focus();}
function close(){document.getElementById("viewer").hidden=true;cur=-1;history.replaceState(null,"",location.pathname+location.search);}
document.getElementById("filters").addEventListener("click",e=>{const p=e.target.closest("[data-ph]"),t=e.target.closest("[data-th]");
  if(p){phase=p.dataset.ph;document.querySelectorAll("[data-ph]").forEach(x=>x.setAttribute("aria-pressed",x===p));render();}
  if(t){theme=t.dataset.th;try{localStorage.setItem("hl-redesign-theme",theme)}catch(e){}render();}});
document.getElementById("prev").onclick=()=>open(cur-1);document.getElementById("next").onclick=()=>open(cur+1);
document.getElementById("close").onclick=close;
document.getElementById("vth").onclick=()=>{theme=theme==="light"?"dark":"light";try{localStorage.setItem("hl-redesign-theme",theme)}catch(e){}render();open(cur);};
document.addEventListener("keydown",e=>{if(cur<0)return;if(e.key==="ArrowRight")open(cur+1);else if(e.key==="ArrowLeft")open(cur-1);else if(e.key==="Escape")close();});
function fromHash(){const m=location.hash.match(/^#s-(\\d{2})$/);if(m){const i=M.findIndex(s=>s.id===m[1]);if(i>=0)open(i);}}
window.addEventListener("hashchange",fromHash);render();fromHash();
</script>`;
fs.writeFileSync(path.join(OUT, "gallery.html"), html);
console.log("INDEX.md and gallery.html written,", M.length, "screens");
console.log(JSON.stringify(M.flatMap((s) => ["light", "dark"].map((t) => ({ path: `screens/${s.id}-${s.slug}-${t}.png` })))));
