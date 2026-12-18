// Mockups only: the proposed Home dashboard (solid isometric loop, no hairlines).
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
const out = "design/mockups/iso-dark/home-v3";
const font = `@font-face{font-family:M;src:url(data:font/woff2;base64,${readFileSync("brochure/fonts/geist-latin.woff2").toString("base64")});font-weight:100 900}`;

const T = {
  dark: { bg: "#0a0a0b", panel: "#151517", raised: "#1f1f22", fg: "#fff", muted: "#8f8f98", soft: "#c9c9d0", blue: "#2f6bff", blueText: "#7ea2ff",
    face: ["#2c2c31", "#232327", "#38383e"], ghost: ["#1c1c1f", "#19191b", "#212124"], lit: ["#2a5fe6", "#1f4bbd", "#5c89ff"], plinth: ["#1d1d20", "#19191c", "#222226"], tag: "#262629", primary: "#fff", primaryFg: "#0c0c0e", btn: "#232327" },
  light: { bg: "#e9e9ec", panel: "#f7f7f8", raised: "#ffffff", fg: "#111114", muted: "#6b6b73", soft: "#3a3a40", blue: "#2f6bff", blueText: "#2556d6",
    face: ["#d6d6db", "#c8c8ce", "#e6e6ea"], ghost: ["#ececef", "#e4e4e8", "#f1f1f3"], lit: ["#3d74ff", "#2a5fe6", "#7a9fff"], plinth: ["#e2e2e6", "#d9d9de", "#ececef"], tag: "#ffffff", primary: "#111114", primaryFg: "#fff", btn: "#ececef" },
};

const c = Math.cos(Math.PI / 6);
function loop(t, stages, sel, ghost) {
  const OX = 70, OY = 440;
  const pt = (x, y, z) => [OX + (x + y) * c, OY + (y - x) * 0.5 - z];
  const P = (a) => a.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ");
  const box = (x, y, z, dx, dy, h, f) => {
    const D = pt(x, y, z), A = pt(x, y + dy, z), B = pt(x + dx, y + dy, z), A2 = pt(x, y + dy, z + h), B2 = pt(x + dx, y + dy, z + h), C2 = pt(x + dx, y, z + h), D2 = pt(x, y, z + h);
    return `<polygon points="${P([D, A, A2, D2])}" fill="${f[0]}"/><polygon points="${P([A, B, B2, A2])}" fill="${f[1]}"/><polygon points="${P([D2, A2, B2, C2])}" fill="${f[2]}"/>`;
  };
  const DX = 66, GAP = 48, DY = 66, total = stages.length * (DX + GAP) - GAP;
  let s = box(-16, -16, 0, total + 32, DY + 32, 12, t.plinth), tags = "";
  for (let i = stages.length - 1; i >= 0; i--) {
    const [name, n] = stages[i], on = i === sel, x = i * (DX + GAP);
    const h = ghost ? 14 : 18 + 19 * Math.sqrt(n);
    s += box(x, 0, 12, DX, DY, h, ghost ? t.ghost : on ? t.lit : t.face);
    const [tx, ty] = pt(x + DX / 2, DY + 40, 0);
    tags += `<rect x="${tx - 18}" y="${ty - 15}" width="36" height="30" rx="8" fill="${on ? t.blue : t.tag}"/><text x="${tx}" y="${ty + 5}" text-anchor="middle" font-size="13" font-weight="600" fill="${on ? "#fff" : t.fg}">${n}</text><text x="${tx}" y="${ty + 33}" text-anchor="middle" font-size="12.5" fill="${on ? t.fg : t.muted}">${name}</text>`;
  }
  return `<svg width="720" height="560" viewBox="0 0 720 560" aria-hidden="true">${s}${tags}</svg>`;
}

const I = {
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', hunt: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  engage: '<path d="M4 5h12v9H8l-4 3z"/><path d="M20 9v10l-3-2h-6"/>', learn: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  company: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6M9 11h6M9 15h6"/>', team: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5a3.5 3.5 0 010 6M18 14c2 .8 3 3 3 6"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>', moon: '<path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/>',
  refresh: '<path d="M20 11a8 8 0 10-2.3 5.7M20 4v7h-7"/>',
};
const ico = (d, size = 19) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const rail = (theme) => `<div class="rail"><div class="cap">${["home", "hunt", "engage", "learn", "company", "team"].map((k, i) => `<div class="ri${i === 0 ? " on" : ""}">${ico(I[k])}</div>`).join("")}</div><div class="cap"><div class="ri">${ico(I.gear)}</div><div class="ri">${ico(theme === "dark" ? I.sun : I.moon)}</div></div></div>`;

const css = (t) => `${font}*{box-sizing:border-box;margin:0}body{background:${t.bg};color:${t.fg};font-family:M,system-ui,sans-serif}svg text{font-family:inherit}
.shell{width:1440px;height:900px;display:flex;gap:12px;padding:12px}
.rail{width:60px;display:flex;flex-direction:column;justify-content:space-between}.cap{background:#1c1c1c;border-radius:18px;padding:8px;display:flex;flex-direction:column;gap:6px}
.ri{width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;color:#8f8f98}.ri.on{background:#2a2a2d;color:#2f6bff}
.main{flex:1;position:relative;background:${t.panel};border-radius:22px;overflow:hidden}
.eyebrow{font-size:14px;font-weight:500;color:${t.fg}}.muted{color:${t.muted}}
.big{font-size:120px;font-weight:300;line-height:1.02;letter-spacing:-.04em}.lead{color:${t.muted};font-size:14.5px;line-height:1.6;max-width:300px}
.pri{display:flex;gap:26px;margin-top:22px}.pri div{display:flex;flex-direction:column;gap:2px}.pri b{font-size:22px;font-weight:500}.pri span{font-size:12.5px;color:${t.muted}}.pri .hot b{color:${t.blue}}
.btn{height:40px;padding:0 16px;border-radius:10px;background:${t.btn};display:inline-flex;align-items:center;gap:8px;font-size:13.5px;font-weight:500;color:${t.fg}}.btn.blue{background:${t.blue};color:#fff}.btn.white{background:${t.primary};color:${t.primaryFg};font-weight:600}.btn.icon{width:40px;padding:0;justify-content:center;color:${t.muted}}
.list{display:flex;flex-direction:column;gap:4px}.row{display:flex;flex-direction:column;gap:3px;padding:12px 14px;border-radius:12px}.row b{font-size:14.5px;font-weight:500}.row span{font-size:12.5px;color:${t.muted}}.row.on{background:${t.raised}}.row.on span{color:${t.blueText}}
.card{background:${t.raised};border-radius:16px;padding:22px}.kicker{font-size:12.5px;color:${t.muted}}.tagword{color:${t.blueText};font-size:12.5px;margin-left:8px}
.ev{display:flex;flex-direction:column;gap:9px;margin-top:14px}.ev div{display:flex;justify-content:space-between;font-size:13px;color:${t.soft}}.ev div span:last-child{color:${t.muted}}
h3{font-size:19px;font-weight:500;letter-spacing:-.01em}p.body{font-size:14px;line-height:1.6;color:${t.soft};margin-top:8px}
.secthead{font-size:15px;font-weight:500;margin-bottom:14px}
.bars{display:flex;flex-direction:column;gap:12px}.bar{display:grid;grid-template-columns:130px 1fr 34px;align-items:center;gap:12px;font-size:13px;color:${t.soft}}.bar i{height:8px;border-radius:99px;background:${t.btn};position:relative;overflow:hidden}.bar i:after{content:"";position:absolute;inset:0;width:var(--w);border-radius:99px;background:var(--c,${t.face[2]})}.bar span:last-child{text-align:right;color:${t.muted}}
.nums{display:flex;gap:56px}.nums b{font-size:44px;font-weight:300;letter-spacing:-.03em;display:block}.nums span{font-size:13px;color:${t.muted}}`;

const STAGES = [["Discovered", 48], ["Researched", 31], ["Contacted", 12], ["Replied", 5], ["Meetings", 3], ["Won", 1]];

function first(theme, empty = false) {
  const t = T[theme];
  const head = empty
    ? `<div class="eyebrow">Needs you</div><div class="big">0</div><p class="lead">Nothing yet. Tell Huntloop what you sell and it starts looking today.</p>`
    : `<div class="eyebrow">Needs you</div><div class="big">3</div><p class="lead">Which of your accounts just became worth a conversation.</p>
      <div class="pri"><div class="hot"><b>3</b><span>Hot</span></div><div><b>9</b><span>Warm</span></div><div><b>14</b><span>Watch</span></div><div><b>22</b><span>Ignore</span></div></div>`;
  const list = empty ? "" : `<div class="list" style="position:absolute;left:36px;top:420px;width:270px">
      <div class="row"><b>Reply to Halden Health</b><span>Positive reply, today</span></div>
      <div class="row on"><b>Alphio AI</b><span>Hot · nobody has reached out</span></div>
      <div class="row"><b>Review draft for Vertex Labs</b><span>One email to approve</span></div></div>`;
  const right = empty
    ? `<div class="card" style="position:absolute;right:28px;bottom:28px;width:360px"><div class="kicker">Getting started · 1 of 4</div><h3 style="margin-top:8px">Start with your website</h3><p class="body">Huntloop reads it, works out what you sell and who buys it, and finds the first companies that fit.</p>
       <div class="ev"><div><span>Add your website</span><span>2 min</span></div><div><span>Check who buys it</span><span>Next</span></div><div><span>Connect a mailbox</span><span>Later</span></div></div>
       <div style="margin-top:18px;display:flex;gap:8px"><div class="btn white">Add your website</div><div class="btn">Import a list</div></div></div>`
    : `<div class="card" style="position:absolute;right:28px;bottom:28px;width:380px">
       <div class="kicker">Alphio AI · Researched · 3 days ago</div><h3 style="margin-top:8px">Raised a $12m Series A</h3>
       <p class="body">Institutional onboarding is the stated use of funds, so the permissioning problem is likely blocking this quarter.<span class="tagword">Inference</span></p>
       <div class="ev"><div><span>Series A announced</span><span>News · 3 days</span></div><div><span>Launch post is public</span><span>Company site · 2 days</span></div><div><span>Reach Dana Okonkwo, CTO</span><span>Verified</span></div></div>
       <div style="margin-top:18px;display:flex;gap:8px"><div class="btn white">Open</div><div class="btn">Draft</div><div class="btn">Log touch</div></div></div>`;
  return `<div class="shell">${rail(theme)}<div class="main">
    <div style="position:absolute;left:300px;top:110px">${loop(t, STAGES.map(([n, v]) => [n, empty ? 0 : v]), empty ? -1 : 1, empty)}</div>
    <div style="position:absolute;left:40px;top:34px">${head}</div>${list}
    <div style="position:absolute;right:28px;top:28px;display:flex;gap:8px"><div class="btn icon">${ico(I.refresh, 17)}</div><div class="btn">Sources</div><div class="btn">Analyze a URL</div><div class="btn blue">Hunt now</div></div>
    ${right}</div></div>`;
}

function below() {
  const t = T.dark, bar = (l, v, max, blue) => `<div class="bar"><span>${l}</span><i style="--w:${Math.round((v / max) * 100)}%${blue ? `;--c:${t.blue}` : ""}"></i><span>${v}</span></div>`;
  return `<div class="shell">${rail("dark")}<div class="main" style="padding:40px 40px;display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:min-content;gap:12px">
    <div class="card" style="grid-column:1/-1;background:transparent;padding:0 0 18px"><div class="eyebrow">What changed</div><div class="muted" style="font-size:13px;margin:4px 0 18px">New since your last visit, yesterday at 17:40</div>
      <div class="nums"><div><b>12</b><span>companies found</span></div><div><b>7</b><span>new triggers</span></div><div><b style="color:${t.blue}">2</b><span>replies</span></div><div><b>4</b><span>scores moved</span></div><div><b>1</b><span>meeting booked</span></div></div></div>
    <div class="card"><div class="secthead">Signals by type</div><div class="bars">${bar("Hiring", 14, 14, 1)}${bar("Funding", 9, 14)}${bar("Leadership change", 5, 14)}${bar("Launch", 3, 14)}</div></div>
    <div class="card"><div class="secthead">Where evidence came from</div><div class="bars">${bar("Company sites", 18, 18, 1)}${bar("News", 9, 18)}${bar("Job boards", 7, 18)}${bar("Registries", 4, 18)}</div></div>
    <div class="card"><div class="secthead">Sending capacity today</div><div class="bars">${bar("hello@", 34, 50)}${bar("sales@", 12, 50)}</div><div class="muted" style="font-size:12.5px;margin-top:14px">54 more emails can go today without risking either inbox.</div></div>
    <div class="card"><div class="kicker">Huntloop suggests</div><h3 style="margin-top:8px">Aim at finance teams under 200 people</h3><p class="body">7 of your 9 replies this month came from them. Adding it to who you sell to moves 11 companies up.</p><div style="margin-top:16px;display:flex;gap:8px"><div class="btn white">Add to my profile</div><div class="btn">Not now</div></div></div>
  </div></div>`;
}

function phone() {
  const t = T.dark, max = 48;
  const bars = STAGES.map(([n, v], i) => `<div style="display:grid;grid-template-columns:86px 1fr 26px;gap:10px;align-items:center;font-size:13px"><span style="color:${i === 1 ? t.fg : t.muted}">${n}</span><i style="height:14px;border-radius:5px;background:${i === 1 ? t.blue : t.face[2]};width:${Math.max(6, Math.sqrt(v / max) * 100)}%"></i><span style="text-align:right">${v}</span></div>`).join("");
  return `<div style="width:390px;height:844px;background:${t.panel};padding:22px 18px;position:relative;overflow:hidden">
    <div class="eyebrow">Needs you</div><div class="big" style="font-size:88px">3</div>
    <div class="pri" style="margin-top:10px"><div class="hot"><b>3</b><span>Hot</span></div><div><b>9</b><span>Warm</span></div><div><b>14</b><span>Watch</span></div><div><b>22</b><span>Ignore</span></div></div>
    <div class="list" style="margin:22px -6px 0"><div class="row"><b>Reply to Halden Health</b><span>Positive reply, today</span></div><div class="row on"><b>Alphio AI</b><span>Hot · nobody has reached out</span></div><div class="row"><b>Review draft for Vertex Labs</b><span>One email to approve</span></div></div>
    <div class="eyebrow" style="margin:24px 0 14px">Loop this week</div><div style="display:flex;flex-direction:column;gap:10px">${bars}</div>
    <div style="position:absolute;left:14px;right:14px;bottom:14px;display:flex;gap:10px;align-items:center"><div style="flex:1;height:60px;border-radius:30px;background:rgba(40,40,44,.92);display:flex;justify-content:space-around;align-items:center;color:#8f8f98"><span style="color:${t.blue}">${ico(I.home, 22)}</span>${ico(I.hunt, 22)}${ico(I.engage, 22)}${ico(I.learn, 22)}</div><div style="width:60px;height:60px;border-radius:30px;background:${t.blue};display:flex;align-items:center;justify-content:center;color:#fff;font-size:26px">+</div></div>
  </div>`;
}


function plain(theme) {
  const t = T[theme];
  const loopRow = STAGES.map(([n, v], i) => `<div><b${i === 1 ? ` style="color:${t.blue}"` : ""}>${v}</b><span${i === 1 ? ` style="color:${t.fg}"` : ""}>${n}</span></div>`).join("");
  return `<div class="shell">${rail(theme)}<div class="main" style="padding:34px 40px;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:flex-start">
      <div><div class="eyebrow">Needs you</div><div class="big">3</div><p class="lead" style="max-width:420px">Which of your accounts just became worth a conversation.</p>
      <div class="pri"><div class="hot"><b>3</b><span>Hot</span></div><div><b>9</b><span>Warm</span></div><div><b>14</b><span>Watch</span></div><div><b>22</b><span>Ignore</span></div></div></div>
      <div style="display:flex;gap:8px"><div class="btn icon">${ico(I.refresh, 17)}</div><div class="btn">Sources</div><div class="btn">Analyze a URL</div><div class="btn blue">Hunt now</div></div>
    </div>
    <div style="display:grid;grid-template-columns:400px 1fr;gap:28px;margin-top:36px;flex:1">
      <div class="list" style="margin-left:-14px">
        <div class="row"><b>Reply to Halden Health</b><span>Positive reply, today</span></div>
        <div class="row on"><b>Alphio AI</b><span>Hot · nobody has reached out</span></div>
        <div class="row"><b>Review draft for Vertex Labs</b><span>One email to approve</span></div>
        <div style="font-size:13px;color:${t.muted};padding:14px">Open the queue</div></div>
      <div class="card" style="align-self:start;padding:26px 28px">
        <div class="kicker">Alphio AI · Researched · 3 days ago</div><h3 style="margin-top:8px;font-size:22px">Raised a $12m Series A</h3>
        <p class="body" style="max-width:640px">Institutional onboarding is the stated use of funds, so the permissioning problem is likely blocking this quarter.<span class="tagword">Inference</span></p>
        <div class="ev" style="margin-top:18px"><div><span>Series A announced</span><span>News · 3 days</span></div><div><span>Launch post is public</span><span>Company site · 2 days</span></div><div><span>Reach Dana Okonkwo, CTO</span><span>Verified</span></div></div>
        <div style="margin-top:20px;display:flex;gap:8px"><div class="btn white">Open</div><div class="btn">Draft</div><div class="btn">Log touch</div></div></div>
    </div>
    <div><div class="eyebrow" style="margin-bottom:12px">Loop this week</div><div class="nums" style="gap:64px">${loopRow}</div></div>
  </div></div>`;
}
const shots = [["6-plain-dark", "dark", plain("dark")], ["7-plain-light", "light", plain("light")], ["1-first-screen", "dark", first("dark")], ["2-below", "dark", below()], ["3-new-workspace", "dark", first("dark", true)], ["4-light", "light", first("light")], ["5-phone", "dark", phone(), 390, 844]];
const br = await chromium.launch();
for (const [name, theme, body, w = 1440, h = 900] of shots) {
  const pg = await br.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  await pg.setContent(`<!doctype html><meta charset="utf-8"><style>${css(T[theme])}</style><body>${body}</body>`, { waitUntil: "networkidle" });
  await pg.screenshot({ path: `${out}-${name}.png` });
  await pg.close();
}
await br.close();
