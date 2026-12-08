// Mockups only: Home with the clickability and depth rules (design/interaction-and-depth/SPEC.md).
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
const out = "design/mockups/iso-dark/home-v4";
const font = `@font-face{font-family:M;src:url(data:font/woff2;base64,${readFileSync("brochure/fonts/geist-latin.woff2").toString("base64")});font-weight:100 900}`;

const T = {
  dark: { canvas: "#060607", slab: "#141416", card: "#1d1d20", raised: "#28282c", hover: "#313136", press: "#202023", overlay: "#333338", slabSh: "inset 0 1px 0 rgba(255,255,255,.06), 0 0 0 1px rgba(255,255,255,.035)",
    hot: "#f87171", warm: "#fb923c", watch: "#2dd4bf", ignore: "#8b8b94", good: "#4ade80", ai: "#c4b5fd", great: "#34d399",
    fg: "#f4f4f6", muted: "#9a9aa3", soft: "#cfcfd6", blue: "#2f6bff", link: "#86a8ff", hl: "inset 0 1px 0 rgba(255,255,255,.05)",
    cardSh: "inset 0 1px 0 rgba(255,255,255,.05)", raisedSh: "inset 0 1px 0 rgba(255,255,255,.06), 0 1px 2px rgba(0,0,0,.4)", hoverSh: "inset 0 1px 0 rgba(255,255,255,.08), 0 4px 10px -4px rgba(0,0,0,.6)", inset: "inset 0 1px 3px rgba(0,0,0,.6)", pop: "0 1px 2px rgba(0,0,0,.5), 0 18px 40px -12px rgba(0,0,0,.8)", focusGap: "#141416" },
  light: { canvas: "#d9dce2", slab: "#f5f6f8", card: "#ffffff", raised: "#ffffff", hover: "#ffffff", press: "#eef0f3", overlay: "#ffffff", slabSh: "0 1px 2px rgba(20,28,40,.06), 0 20px 44px -28px rgba(20,28,40,.28)",
    hot: "#ae1b22", warm: "#9a4a06", watch: "#0f766e", ignore: "#62646d", good: "#0a6743", ai: "#5b21b6", great: "#0b6b50",
    fg: "#121317", muted: "#62646d", soft: "#33353b", blue: "#2f6bff", link: "#1d4fc0", hl: "none",
    cardSh: "0 1px 2px rgba(20,28,40,.05), 0 8px 22px -14px rgba(20,28,40,.18)", raisedSh: "0 1px 2px rgba(20,28,40,.08), 0 2px 6px -3px rgba(20,28,40,.12)", hoverSh: "0 2px 4px rgba(20,28,40,.08), 0 10px 20px -10px rgba(20,28,40,.25)", inset: "inset 0 1px 3px rgba(20,28,40,.18)", pop: "0 1px 2px rgba(20,28,40,.08), 0 18px 40px -12px rgba(20,28,40,.3)", focusGap: "#f5f6f8" },
};
// Inside a white card in light mode, raised things are grey (never white on white).
const inCard = (t, th) => th === "light" ? { ...t, raised: "#f1f2f4", hover: "#e9ebee", press: "#e4e6ea", raisedSh: "none", hoverSh: "none" } : { ...t, raised: "#28282c", hover: "#313136" };

const I = {
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', hunt: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  engage: '<path d="M4 5h12v9H8l-4 3z"/><path d="M20 9v10l-3-2h-6"/>', learn: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  company: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6M9 11h6M9 15h6"/>', team: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5a3.5 3.5 0 010 6M18 14c2 .8 3 3 3 6"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>', moon: '<path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/>',
  refresh: '<path d="M20 11a8 8 0 10-2.3 5.7M20 4v7h-7"/>', chev: '<path d="M9 6l6 6-6 6"/>', ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', note: '<path d="M5 4h14v12l-4 4H5z"/><path d="M9 9h6M9 13h4"/>', search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>', link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
};
const ico = (d, s = 18, w = 1.7) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

const css = (t, th) => { const c = inCard(t, th); return `${font}*{box-sizing:border-box;margin:0}body{background:${t.canvas};color:${t.fg};font-family:M,system-ui,sans-serif}
.shell{width:1440px;height:900px;display:flex;gap:12px;padding:12px}.frame{width:1440px;height:900px;display:flex;flex-direction:column}.frame .shell{height:auto;flex:1;min-height:0;padding-top:0}
.top{height:60px;flex:none;display:flex;align-items:center;gap:10px;padding:0 12px 0 14px}.tb{height:40px;padding:0 12px;border-radius:10px;display:inline-flex;align-items:center;gap:8px;font-size:13.5px;font-weight:500;color:${t.fg};background:${th==='dark'?'#1c1c1c':'#ffffff'};box-shadow:${th==='dark'?'inset 0 1px 0 rgba(255,255,255,.05)':'0 1px 2px rgba(20,28,40,.08)'}}.tb .m{color:${t.muted};font-weight:400}.kbd{font-size:11.5px;color:${t.muted};padding:2px 6px;border-radius:5px;background:${th==='dark'?'#2a2a2a':'#eef0f3'}}.cnt{min-width:18px;height:18px;border-radius:9px;background:${t.blue};color:#fff;font-size:11px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;padding:0 5px}
.rail{width:60px;display:flex;flex-direction:column;justify-content:space-between}.cap{background:#1c1c1c;border-radius:18px;padding:8px;display:flex;flex-direction:column;gap:6px;box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}
.ri{width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;color:#9a9aa3}.ri.on{background:#34343a;color:#2f6bff;box-shadow:inset 0 1px 0 rgba(255,255,255,.07)}
.slab{flex:1;position:relative;background:${t.slab};box-shadow:${t.slabSh};border-radius:22px;overflow:hidden;padding:30px 36px}
.eyebrow{font-size:14px;font-weight:500}.muted{color:${t.muted}}.lead{color:${t.muted};font-size:14.5px;line-height:1.6}
.big{font-size:104px;font-weight:300;line-height:1;letter-spacing:-.04em;margin:6px 0 10px}
.btn{height:40px;padding:0 15px;border-radius:10px;background:${t.raised};box-shadow:${t.raisedSh};display:inline-flex;align-items:center;gap:8px;font-size:13.5px;font-weight:500;color:${t.fg};white-space:nowrap}
.btn.primary{background:${t.blue};color:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25),inset 0 1px 0 rgba(255,255,255,.18)}.btn.icon{width:40px;padding:0;justify-content:center}
.card .btn{background:${c.raised};box-shadow:${c.raisedSh}}
.btn.hover{background:${t.hover};box-shadow:${t.hoverSh}}.btn.press{background:${t.press};box-shadow:${t.inset}}.btn.focus{box-shadow:0 0 0 2px ${t.focusGap},0 0 0 4px ${t.blue}}.btn.dis{opacity:.45}
.btn.primary.hover{background:#2759d8}.btn.primary.press{background:#2350c4;box-shadow:inset 0 1px 3px rgba(0,0,0,.35)}
.card{background:${t.card};box-shadow:${t.cardSh};border-radius:16px}
.row{display:flex;align-items:center;gap:12px;min-height:60px;padding:10px 12px 10px 16px;border-radius:12px;background:${t.raised};box-shadow:${t.raisedSh};position:relative;overflow:hidden}
.row .txt{flex:1;display:flex;flex-direction:column;gap:3px}.row b{font-size:14.5px;font-weight:500}.row span{font-size:12.5px;color:${t.muted}}.row .chev{color:${t.muted};transition:none}
.row.on{background:${t.hover};box-shadow:${t.hoverSh}}.row.on:before{content:"";position:absolute;left:0;top:12px;bottom:12px;width:3px;border-radius:0 3px 3px 0;background:${t.blue}}.row.on b{font-weight:600}
.row.hover{background:${t.hover};box-shadow:${t.hoverSh}}.row.hover .chev{transform:translateX(2px);color:${t.fg}}.row.press{background:${t.press};box-shadow:${t.inset}}.row.focus{box-shadow:0 0 0 2px ${t.focusGap},0 0 0 4px ${t.blue}}.row.dis{opacity:.45}
.tone-hot{color:${t.hot} !important}.tone-warm{color:${t.warm} !important}.tone-watch{color:${t.watch} !important}.tone-good{color:${t.good} !important}.tone-ai{color:${t.ai} !important}.tone-great{color:${t.great} !important}.tone-ignore{color:${t.ignore} !important}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:currentColor;margin-right:7px;vertical-align:1px}.score{font-size:15px;font-weight:600;font-variant-numeric:tabular-nums;text-align:right;line-height:1.2}.score small{display:block;font-size:11.5px;font-weight:500;opacity:.85}
.tile{display:flex;flex-direction:column;gap:2px;padding:12px 16px 12px;min-width:104px;border-radius:12px;background:${t.raised};box-shadow:${t.raisedSh};position:relative;overflow:hidden}
.tile b{font-size:28px;font-weight:400;letter-spacing:-.02em}.tile span{font-size:12.5px;color:${t.muted}}
.tile.on{background:${t.hover};box-shadow:${t.hoverSh}}.tile.on:before{content:"";position:absolute;left:0;top:12px;bottom:12px;width:3px;border-radius:0 3px 3px 0;background:${t.blue}}.tile.on span{color:${t.fg};font-weight:500}
.tile.hover{background:${t.hover};box-shadow:${t.hoverSh}}.tile.press{background:${t.press};box-shadow:${t.inset}}.tile.focus{box-shadow:0 0 0 2px ${t.focusGap},0 0 0 4px ${t.blue}}.tile.dis{opacity:.45}
.link{color:${t.link};font-size:13.5px;font-weight:500;display:inline-flex;align-items:center;gap:6px}.link.hover{text-decoration:underline;text-underline-offset:3px}.link.press{opacity:.7}.link.focus{border-radius:4px;box-shadow:0 0 0 2px ${t.focusGap},0 0 0 4px ${t.blue}}.link.dis{color:${t.muted};opacity:.6}
.ev{display:flex;flex-direction:column;gap:6px}.ev .row{min-height:46px;background:${c.raised};box-shadow:${c.raisedSh};font-size:13px}.ev .row .txt{flex-direction:row;justify-content:space-between;align-items:center}.ev .row b{font-size:13.5px;font-weight:400}
.label{font-size:12.5px;color:${t.muted};margin-bottom:10px}
.sec{font-size:15px;font-weight:600;margin-bottom:12px;display:flex;justify-content:space-between;align-items:baseline}
.tag{font-size:12.5px;font-weight:500;margin-left:8px;color:${t.ai}}`; };

const rail = (th) => `<div class="rail"><div class="cap">${["home", "hunt", "engage", "learn", "company", "team"].map((k, i) => `<div class="ri${i === 0 ? " on" : ""}">${ico(I[k], 19)}</div>`).join("")}</div><div class="cap"><div class="ri">${ico(I.gear, 19)}</div><div class="ri">${ico(th === "dark" ? I.sun : I.moon, 19)}</div></div></div>`;
const row = (title, sub, cls = "", subCls = "", score) => `<div class="row ${cls}"><div class="txt"><b>${title}</b><span class="${subCls}">${subCls ? '<i class="dot"></i>' : ""}${sub}</span></div>${score ? `<div class="score ${score[1]}">${score[0]}<small>${score[2]}</small></div>` : ""}<span class="chev">${ico(I.chev, 18)}</span></div>`;
const STAGES = [["48", "Discovered"], ["31", "Researched"], ["12", "Contacted"], ["5", "Replied"], ["3", "Meetings"], ["1", "Won"]];

const topbar = (th) => `<div class="top">
  <div class="tb"><span style="width:22px;height:22px;border-radius:6px;background:#2f6bff;color:#fff;font-size:12px;font-weight:700;display:inline-flex;align-items:center;justify-content:center">L</span>Ledgerline${ico('<path d="M7 10l5 5 5-5"/>', 15)}</div>
  <span class="muted">/</span>
  <div class="tb"><i class="dot" style="background:#2f6bff;margin-right:0"></i>Main${ico('<path d="M7 10l5 5 5-5"/>', 15)}</div>
  <div style="flex:1;display:flex;justify-content:center"><div class="tb" style="width:440px"><span class="m" style="display:inline-flex">${ico(I.search, 16)}</span><span class="m" style="flex:1">Search or jump to…</span><span class="kbd">Ctrl K</span></div></div>
  <div class="tb">${ico(I.learn, 16)}Ask Huntloop</div>
  <div class="tb">${ico('<path d="M6 16V11a6 6 0 1112 0v5l2 2H4z"/><path d="M10 20a2 2 0 004 0"/>', 17)}Inbox<span class="cnt">2</span></div>
  <div class="tb" style="padding:0 8px 0 6px"><span style="width:28px;height:28px;border-radius:14px;background:${th === "dark" ? "#34343a" : "#e4e6ea"};display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:600">AK</span>${ico('<path d="M7 10l5 5 5-5"/>', 15)}</div>
</div>`;

function home(th) {
  const c = inCard(T[th], th);
  const inner = `background:${c.raised};box-shadow:${c.raisedSh}`;
  return `<div class="frame">${topbar(th)}<div class="shell">${rail(th)}<div class="slab">
  <div style="display:flex;justify-content:space-between;align-items:flex-start">
    <div><div class="eyebrow">Needs you</div><div style="display:flex;align-items:baseline;gap:20px"><div class="big" style="margin:4px 0 0">3</div><p class="lead" style="max-width:520px">Which of your accounts just became worth a conversation.</p></div></div>
    <div style="display:flex;gap:8px"><div class="btn icon" title="Refresh">${ico(I.refresh, 17)}</div><div class="btn">${ico(I.search, 16)}Sources</div><div class="btn">${ico(I.link, 16)}Analyze a URL</div><div class="btn primary">${ico(I.hunt, 16)}Hunt now</div></div>
  </div>
  <div style="display:grid;grid-template-columns:5fr 7fr;gap:20px;margin-top:24px;align-items:stretch">
    <div class="card" style="padding:22px 24px;display:flex;flex-direction:column">
      <div class="sec" style="margin-bottom:14px;align-items:center;min-height:32px">Waiting for you · 3<span class="link" style="font-size:13px">Open the queue ${ico('<path d="M5 12h14M13 6l6 6-6 6"/>', 14)}</span></div>
      <div style="display:flex;gap:8px">${[["3", "Hot", "hot", 1], ["9", "Warm", "warm"], ["14", "Watch", "watch"], ["22", "Ignore", "ignore"]].map(([n, l, tone, on]) => `<div class="tile${on ? " on" : ""}" style="min-width:0;flex:1;padding:9px 14px;${on ? `background:${c.hover}` : inner}"><b style="font-size:22px">${n}</b><span class="tone-${tone}"><i class="dot"></i>${l}</span></div>`).join("")}</div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:14px">
      ${[row("Reply to Halden Health", "Positive reply, today", "", "tone-good", ["88", "tone-good", "Good fit"]), row("Alphio AI", "Hot · nobody has reached out", "on", "tone-hot", ["92", "tone-great", "Strong fit"]), row("Review draft for Vertex Labs", "Draft waiting on you", "", "tone-warm", ["64", "tone-warm", "Fair fit"])].map((r, i) => r.replace('class="row', `style="${i === 1 ? `background:${c.hover};box-shadow:${th === "light" ? "0 1px 2px rgba(20,28,40,.08)" : c.hoverSh}` : inner}" class="row`)).join("")}
      </div>
    </div>
    <div class="card" style="padding:22px 24px;display:flex;flex-direction:column">
      <div class="sec" style="margin-bottom:14px;align-items:center;min-height:32px">Why now<div class="btn icon" title="Snooze" style="width:32px;height:32px">${ico('<circle cx="12" cy="13" r="7"/><path d="M12 10v3l2 2M5 4L3 6M19 4l2 2"/>', 15)}</div></div>
      <div class="label" style="margin:0"><span class="tone-hot"><i class="dot"></i>Hot</span> · Alphio AI · Researched · 3 days ago</div><div style="font-size:21px;font-weight:500;margin-top:6px">Raised a $12m Series A</div>
      <p style="font-size:14px;line-height:1.6;color:${T[th].soft};margin:8px 0 14px;max-width:620px">Institutional onboarding is the stated use of funds, so the permissioning problem is likely blocking this quarter.<span class="tag">Inference</span></p>
      <div class="ev">${[["Series A announced", "News · 3 days"], ["Launch post is public", "Company site · 2 days"]].map(([a, b]) => `<div class="row"><div class="txt"><b>${a}</b><span><span class="tone-good" style="margin-right:12px"><i class="dot"></i>Fact</span>${b}</span></div><span class="chev">${ico(I.ext, 15)}</span></div>`).join("")}<div class="row"><div class="txt"><b>Reach Dana Okonkwo, CTO</b><span class="tone-good"><i class="dot"></i>Verified address</span></div><span class="chev">${ico(I.chev, 17)}</span></div></div>
      <div style="display:flex;gap:8px;margin-top:auto;padding-top:16px"><div class="btn" style="font-weight:600">Open Alphio AI ${ico(I.chev, 15)}</div><div class="btn">${ico(I.pen, 15)}Draft</div><div class="btn">${ico(I.note, 15)}Log touch</div></div>
    </div>
  </div>
  <div style="position:absolute;left:36px;right:36px;bottom:28px"><div class="label">Loop this week · choose a stage to filter</div><div style="display:flex;gap:8px">${STAGES.map(([n, l], i) => `<div class="tile${i === 1 ? " on" : ""}" style="flex:1"><b>${n}</b><span>${l}</span></div>`).join("")}</div></div>
  </div></div></div>`;
}

function states(th) {
  const t = T[th], cols = ["Rest", "Hover", "Pressed", "Keyboard focus", "Selected", "Disabled"], cls = ["", "hover", "press", "focus", "on", "dis"];
  const forms = [
    ["Primary button", (k) => `<div class="btn primary ${k === "on" ? "" : k}">Hunt now</div>`],
    ["Button", (k) => `<div class="btn ${k === "on" ? "hover" : k}">${ico(I.pen, 15)}Draft</div>`],
    ["Row", (k) => `<div style="width:100%">${row("Alphio AI", "Hot · 3 days", k).replace('class="row', 'style="min-height:54px" class="row')}</div>`],
    ["Tile", (k) => `<div class="tile ${k}" style="min-width:0;width:110px"><b style="font-size:22px">31</b><span>Researched</span></div>`],
    ["Link", (k) => `<span class="link ${k}">Open the queue →</span>`],
    ["Icon button", (k) => `<div class="btn icon ${k === "on" ? "hover" : k}"${k === "on" ? ` style="color:${t.blue}"` : ""}>${ico(I.refresh, 17)}</div>`],
  ];
  return `<div style="width:1440px;padding:24px;background:${t.canvas}"><div style="padding:36px 40px;background:${t.slab};box-shadow:${t.slabSh};border-radius:22px">
    <div style="font-size:26px;font-weight:500;letter-spacing:-.01em">Every clickable thing, every state · ${th}</div><p class="lead" style="margin:6px 0 28px">Five forms. Anything that looks like none of them is not clickable.</p>
    <div style="display:grid;grid-template-columns:150px repeat(6,1fr);gap:22px 14px;align-items:center">
      <div></div>${cols.map((c) => `<div class="label" style="margin:0">${c}</div>`).join("")}
      ${forms.map(([n, f]) => `<div style="font-size:14px;font-weight:500">${n}</div>${cls.map((k) => `<div>${f(k)}</div>`).join("")}`).join("")}
    </div>
    <div class="label" style="margin:40px 0 12px">The five layers, each inside the one below it</div>
    <div style="background:${t.canvas};border-radius:20px;padding:18px">
      <div class="muted" style="font-size:12.5px;margin-bottom:10px">0 Canvas · ${t.canvas}</div>
      <div style="background:${t.slab};box-shadow:${t.slabSh};border-radius:18px;padding:18px">
        <div class="muted" style="font-size:12.5px;margin-bottom:10px">1 Slab · ${t.slab}</div>
        <div class="card" style="padding:18px;display:flex;gap:18px;align-items:flex-start">
          <div style="flex:1"><div class="muted" style="font-size:12.5px;margin-bottom:10px">2 Card · ${t.card}</div>
            <div class="row" style="background:${inCard(t, th).raised};box-shadow:${inCard(t, th).raisedSh}"><div class="txt"><b>3 Raised</b><span>${inCard(t, th).raised} · rows, tiles, buttons</span></div><span class="chev">${ico(I.chev, 18)}</span></div></div>
          <div style="width:300px;background:${t.overlay};box-shadow:${t.pop};border-radius:14px;padding:16px;margin-top:22px"><b style="font-size:14px;font-weight:500">4 Overlay</b><div class="muted" style="font-size:12.5px;margin-top:4px">${t.overlay} · menus, popovers, sheets</div></div>
        </div></div></div>
    <div class="label" style="margin:36px 0 12px">Meaning colours: a dot and a word, never colour alone</div>
    <div style="display:flex;gap:28px;flex-wrap:wrap;font-size:14px">${[["hot", "Hot · score under 40 · failed"], ["warm", "Warm · 40–69 · waiting on you"], ["watch", "Watch"], ["ignore", "Ignore · unknown"], ["good", "Positive · 70+ · verified · fact"], ["great", "90+ strong fit"], ["ai", "Inference · AI-written"]].map(([k, l]) => `<span class="tone-${k}"><i class="dot"></i>${l}</span>`).join("")}<span style="color:${t.link}"><i class="dot" style="background:${t.blue}"></i>Blue · clickable only</span></div>
  </div></div>`;
}

function phoneList() {
  const t = T.dark;
  return `<div style="width:390px;height:844px;background:${t.slab};padding:20px 16px;position:relative;overflow:hidden">
    <div style="display:flex;justify-content:space-between;align-items:center"><div class="eyebrow">Needs you</div><div class="btn icon" style="width:44px;height:44px">${ico(I.refresh, 18)}</div></div>
    <div class="big" style="font-size:80px;margin:0 0 14px">3</div>
    <div style="display:flex;gap:8px">${[["3", "Hot", "hot", 1], ["9", "Warm", "warm"], ["14", "Watch", "watch"], ["22", "Ignore", "ignore"]].map(([n, l, tone, on]) => `<div class="tile${on ? " on" : ""}" style="min-width:0;flex:1;padding:9px 10px"><b style="font-size:20px">${n}</b><span class="tone-${tone}" style="white-space:nowrap"><i class="dot" style="margin-right:5px"></i>${l}</span></div>`).join("")}</div>
    <div class="label" style="margin:22px 0 10px">Waiting for you · 3</div>
    <div style="display:flex;flex-direction:column;gap:8px">${row("Reply to Halden Health", "Positive reply, today", "", "tone-good", ["88", "tone-good", "Good"])}${row("Alphio AI", "Hot · nobody has reached out", "", "tone-hot", ["92", "tone-great", "Strong"])}${row("Review draft for Vertex Labs", "Draft waiting on you", "", "tone-warm", ["64", "tone-warm", "Fair"])}</div>
    <div style="margin:14px 0 0 4px"><span class="link" style="font-size:15px">Open the queue →</span></div>
    <div class="label" style="margin:22px 0 10px">Loop this week</div>
    <div style="display:flex;gap:8px;overflow:hidden">${STAGES.slice(0, 4).map(([n, l], i) => `<div class="tile${i === 1 ? " on" : ""}" style="min-width:96px"><b style="font-size:22px">${n}</b><span>${l}</span></div>`).join("")}</div>
    ${dock()}</div>`;
}
const dock = () => `<div style="position:absolute;left:14px;right:14px;bottom:14px;display:flex;gap:10px;align-items:center"><div style="flex:1;height:62px;border-radius:31px;background:rgba(38,38,42,.86);backdrop-filter:blur(14px);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 10px 30px -10px rgba(0,0,0,.8);display:flex;justify-content:space-around;align-items:center;color:#9a9aa3"><span style="color:#2f6bff">${ico(I.home, 23)}</span>${ico(I.hunt, 23)}${ico(I.engage, 23)}${ico(I.learn, 23)}</div><div style="width:62px;height:62px;border-radius:31px;background:#2f6bff;display:flex;align-items:center;justify-content:center;color:#fff;box-shadow:0 10px 24px -8px rgba(47,107,255,.7)">${ico(I.plus, 26, 2)}</div></div>`;

function phoneSheet() {
  const t = T.dark;
  return `<div style="width:390px;height:844px;background:${t.slab};position:relative;overflow:hidden">
    <div style="padding:20px 16px;opacity:.35"><div class="eyebrow">Needs you</div><div class="big" style="font-size:80px">3</div></div>
    <div style="position:absolute;inset:0;background:rgba(0,0,0,.45)"></div>
    <div style="position:absolute;left:0;right:0;bottom:0;top:120px;background:${t.overlay};border-radius:24px 24px 0 0;box-shadow:${t.pop};padding:10px 18px 0">
      <div style="width:40px;height:5px;border-radius:3px;background:#55555c;margin:0 auto 14px"></div>
      <div style="display:flex;justify-content:space-between;align-items:flex-start"><div><div class="label" style="margin:0"><span class="tone-hot"><i class="dot"></i>Hot</span> · Researched · 3 days</div><div style="font-size:21px;font-weight:500;margin-top:6px">Raised a $12m Series A</div></div><div class="btn icon" style="width:44px;height:44px;background:#3a3a40">${ico(I.x, 18)}</div></div>
      <p style="font-size:15px;line-height:1.6;color:${t.soft};margin:12px 0 16px">Institutional onboarding is the stated use of funds, so the permissioning problem is likely blocking this quarter.<span class="tag">Inference</span></p>
      <div class="ev">${[["Series A announced", "News"], ["Launch post is public", "Company site"]].map(([a, b]) => `<div class="row" style="background:#38383e;min-height:52px"><div class="txt"><b>${a}</b><span><span class="tone-good" style="margin-right:10px"><i class="dot"></i>Fact</span>${b}</span></div><span class="chev">${ico(I.ext, 16)}</span></div>`).join("")}<div class="row" style="background:#38383e;min-height:52px"><div class="txt"><b>Reach Dana Okonkwo, CTO</b><span class="tone-good"><i class="dot"></i>Verified address</span></div><span class="chev">${ico(I.chev, 18)}</span></div></div>
      <div style="position:absolute;left:0;right:0;bottom:0;padding:14px 18px 22px;background:${t.overlay};box-shadow:0 -12px 24px -12px rgba(0,0,0,.6);display:flex;flex-direction:column;gap:8px">
        <div class="btn primary" style="height:50px;justify-content:center;font-size:15.5px">${ico(I.pen, 17)}Draft the first email</div>
        <div style="display:flex;gap:8px"><div class="btn" style="flex:1;height:48px;justify-content:center;background:#3a3a40;font-size:15px">Open company</div><div class="btn" style="flex:1;height:48px;justify-content:center;background:#3a3a40;font-size:15px">Log touch</div></div>
      </div></div></div>`;
}

const shots = [["1-home-dark", "dark", home("dark")], ["2-home-light", "light", home("light")], ["3-states-dark", "dark", states("dark"), 1440, 0], ["4-states-light", "light", states("light"), 1440, 0], ["5-phone-list", "dark", phoneList(), 390, 844], ["6-phone-sheet", "dark", phoneSheet(), 390, 844]];
const br = await chromium.launch();
for (const [name, th, body, w = 1440, h = 900] of shots) {
  const pg = await br.newPage({ viewport: { width: w, height: h || 600 }, deviceScaleFactor: 2 });
  await pg.setContent(`<!doctype html><meta charset="utf-8"><style>${css(T[th], th)}</style><body>${body}</body>`, { waitUntil: "networkidle" });
  await pg.screenshot({ path: `${out}-${name}.png`, fullPage: !h });
  await pg.close();
}
await br.close();
