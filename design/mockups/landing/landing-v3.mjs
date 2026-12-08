// Mockup only: a minimal, story-led landing page. No illustrations: each act is told by one real piece of
// the product (a row, a card, a draft), on the same layers and meaning colours as the app
// (design/interaction-and-depth/SPEC.md). Run from the repo root: node design/mockups/landing/landing-v3.mjs
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const out = "design/mockups/landing/landing-v3";
const font = `@font-face{font-family:M;src:url(data:font/woff2;base64,${readFileSync("brochure/fonts/geist-latin.woff2").toString("base64")});font-weight:100 900}`;

const T = {
  dark: { canvas: "#080808", slab: "#151517", card: "#1f1f22", well: "#2a2a2e", fg: "#f4f4f6", soft: "#cfcfd6", muted: "#93939c", faint: "#3a3a40",
    blue: "#2f6bff", link: "#86a8ff", hot: "#f87171", warm: "#fb923c", watch: "#2dd4bf", good: "#4ade80", ai: "#c4b5fd",
    slabSh: "inset 0 1px 0 rgba(255,255,255,.05), 0 0 0 1px rgba(255,255,255,.035)", cardSh: "inset 0 1px 0 rgba(255,255,255,.05), 0 20px 40px -24px rgba(0,0,0,.7)", input: "#1f1f22" },
  light: { canvas: "#d8dce1", slab: "#f4f5f7", card: "#ffffff", well: "#eef0f3", fg: "#121317", soft: "#33353b", muted: "#62646d", faint: "#c9ccd2",
    blue: "#2f6bff", link: "#1d4fc0", hot: "#ae1b22", warm: "#9a4a06", watch: "#0f766e", good: "#0a6743", ai: "#5b21b6",
    slabSh: "0 1px 2px rgba(20,28,40,.05), 0 20px 44px -30px rgba(20,28,40,.25)", cardSh: "0 1px 2px rgba(20,28,40,.06), 0 24px 48px -28px rgba(20,28,40,.3)", input: "#ffffff" },
};

const ico = (d, s = 16, w = 1.8) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = { arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', chev: '<path d="M9 6l6 6-6 6"/>', ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', check: '<path d="M5 12.5l4.5 4.5L19 7"/>' };

const css = (t) => `${font}*{box-sizing:border-box;margin:0}body{background:${t.canvas};color:${t.fg};font-family:M,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.page{width:1440px;padding:12px;display:flex;flex-direction:column;gap:12px}
.slab{background:${t.slab};box-shadow:${t.slabSh};border-radius:28px;padding:0 96px;position:relative;overflow:hidden}
.nav{height:88px;display:flex;align-items:center;justify-content:space-between}
.logo{display:flex;align-items:center;gap:10px;font-weight:600;font-size:17px}.logo i{width:14px;height:14px;border-radius:4px;background:${t.blue}}
.links{display:flex;gap:36px;font-size:14px;color:${t.muted}}
.btn{height:44px;padding:0 20px;border-radius:12px;display:inline-flex;align-items:center;gap:8px;font-size:14.5px;font-weight:600;white-space:nowrap}
.btn.primary{background:${t.blue};color:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25),inset 0 1px 0 rgba(255,255,255,.18)}
.btn.quiet{background:${t.card};box-shadow:${t.cardSh};color:${t.fg}}
.btn.sm{height:38px;padding:0 15px;font-size:13.5px}
h1{font-size:84px;line-height:1.02;letter-spacing:-.045em;font-weight:500}
h2{font-size:52px;line-height:1.06;letter-spacing:-.035em;font-weight:500}
.lead{font-size:19px;line-height:1.55;color:${t.muted};max-width:520px}
.eyebrow{font-size:13.5px;color:${t.muted};font-variant-numeric:tabular-nums;letter-spacing:.01em}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:currentColor;margin-right:8px;vertical-align:1px}
.card{background:${t.card};box-shadow:${t.cardSh};border-radius:20px}
.row{display:flex;align-items:center;gap:14px;min-height:64px;padding:12px 16px 12px 20px;border-radius:14px;background:${t.well}}
.row .tx{flex:1;display:flex;flex-direction:column;gap:4px}.row b{font-size:15px;font-weight:500}.row span{font-size:13px;color:${t.muted}}
.score{font-size:17px;font-weight:600;text-align:right;line-height:1.15;font-variant-numeric:tabular-nums}.score small{display:block;font-size:12px;font-weight:500}
.act{display:grid;grid-template-columns:420px 1fr;gap:96px;align-items:center;padding:140px 0}
.act .copy p{margin-top:20px}
.n{font-size:13.5px;color:${t.muted};margin-bottom:22px;font-variant-numeric:tabular-nums}
.field{height:56px;width:560px;border-radius:16px;background:${t.input};box-shadow:${t.cardSh};display:flex;align-items:center;padding:6px 6px 6px 20px;gap:10px}
.field span{flex:1;color:${t.muted};font-size:16px}
.grid{display:grid;gap:7px;justify-content:start}.grid i{width:7px;height:7px;border-radius:50%;background:${t.faint};display:block}
.big{font-size:96px;font-weight:300;letter-spacing:-.05em;line-height:1;font-variant-numeric:tabular-nums}
.cap{font-size:15px;color:${t.muted};margin-top:10px}`;

const nav = (t) => `<div class="nav"><div class="logo"><i></i>Huntloop</div><div class="links"><span>How it works</span><span>Who it's for</span><span>Compare</span><span>Changelog</span></div><div style="display:flex;gap:18px;align-items:center"><span style="font-size:14px;color:${t.muted}">Sign in</span><div class="btn primary sm">Start with your website</div></div></div>`;

// Act 1's picture: the whole market as dots, then the ones that fit, then the six with a reason.
function funnel(t) {
  const cols = 50, all = Array.from({ length: 1000 }, () => "<i style=\"width:5px;height:5px\"></i>").join("");
  const fit = Array.from({ length: 80 }, () => `<i style="width:5px;height:5px;background:${t.muted}"></i>`).join("");
  const six = [t.hot, t.hot, t.warm, t.warm, t.watch, t.warm].map((c) => `<i style="width:14px;height:14px;background:${c}"></i>`).join("");
  const col = (dots, style, n, cap, numStyle = "") => `<div style="display:flex;flex-direction:column;justify-content:space-between;height:100%"><div class="grid" style="${style}">${dots}</div><div><div class="big" style="${numStyle}">${n}</div><div class="cap">${cap}</div></div></div>`;
  return `<div style="display:grid;grid-template-columns:1.6fr 1fr .8fr;gap:64px;height:330px">
    ${col(all, `grid-template-columns:repeat(${cols},5px);gap:4px`, "1,000", "companies in your market")}
    ${col(fit, "grid-template-columns:repeat(16,5px);gap:4px", "80", "fit what you sell")}
    ${col(six, "grid-template-columns:repeat(3,14px);gap:12px", "6", "have a reason this week", "")}
  </div>`;
}

const STAGES = [
  ["Discover", "Companies that fit, from your profile"],
  ["Research", "Their site, news and hiring, read for you"],
  ["Qualify", "Scored eight ways, with the working shown"],
  ["Find people", "The decision makers, and how to reach them"],
  ["Reach out", "A first message written from the evidence"],
  ["Track", "Replies, follow-ups and the pipeline"],
  ["Learn", "What got replies moves up the list"],
];
const EVERYTHING = [
  ["Find", ["Discover from your profile", "Research any company from its website", "Import a list", "Watch the sources you choose", "Saved views"]],
  ["Prove", ["A score with its working", "Fact, inference or unknown on every claim", "Evidence with its source and date", "Why now, in one sentence"]],
  ["Reach", ["Decision makers at each account", "Verified work emails", "Drafts written from the evidence", "Campaigns and follow-ups", "Send from Gmail or Outlook"]],
  ["Work", ["Needs you, ranked for today", "One inbox for replies", "Pipeline board", "Assignments across the team", "Projects for each market"]],
  ["Learn", ["Learns from every reply", "Changes tested against a held-back group", "An assistant that knows your business"]],
  ["Trust", ["Nothing sends without your approval", "Permissions you set one by one", "Your data stays in your workspace", "Introductions through the Exchange"]],
];

const LEARNED = [
  ["good", "Replies came from companies hiring a finance lead", "Finance hires now rank higher", "Tested against a held-back group, kept", "good"],
  ["hot", "Two addresses bounced at one company", "Addresses there are verified before sending", "Rule added", "good"],
  ["muted", "Long first lines went unanswered", "Shorter openings on half of new drafts", "Testing, 2 weeks left", "warm"],
];

// The loop as a ring: seven stages clockwise from the top, Learn in blue, and the
// blue arc from Learn back to Discover is the part that makes it a loop.
function loopRing(t) {
  const S = 560, c = S / 2, r = 200, n = STAGES.length;
  const at = (i, rr = r) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [c + rr * Math.cos(a), c + rr * Math.sin(a)]; };
  const [lx, ly] = at(6), [dx, dy] = at(0);
  const nodes = STAGES.map(([name], i) => {
    const [x, y] = at(i), [tx, ty] = at(i, r + 38), learn = i === 6;
    const anchor = Math.abs(tx - c) < 8 ? "middle" : tx > c ? "start" : "end";
    return `<circle cx="${x}" cy="${y}" r="${learn ? 9 : 7}" fill="${learn ? t.blue : t.card}" stroke="${learn ? t.blue : t.muted}" stroke-width="2"/>
      <text x="${tx}" y="${ty + 5}" text-anchor="${anchor}" font-size="15" font-weight="${learn ? 600 : 500}" fill="${learn ? t.fg : t.soft}">${name}</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" style="overflow:visible;font-family:M,system-ui">
    <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${t.faint}" stroke-width="2"/>
    <path d="M ${lx} ${ly} A ${r} ${r} 0 0 1 ${dx} ${dy}" fill="none" stroke="${t.blue}" stroke-width="3" stroke-linecap="round"/>
    <path d="M ${dx - 11} ${dy - 7} L ${dx - 1} ${dy} L ${dx - 11} ${dy + 7}" fill="none" stroke="${t.blue}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    ${nodes}
    <text x="${c}" y="${c - 6}" text-anchor="middle" font-size="44" font-weight="300" letter-spacing="-1.5" fill="${t.fg}">Week 8</text>
    <text x="${c}" y="${c + 24}" text-anchor="middle" font-size="14.5" fill="${t.muted}">The eighth turn of your loop,</text>
    <text x="${c}" y="${c + 44}" text-anchor="middle" font-size="14.5" fill="${t.muted}">built on the seven before it</text>
  </svg>`;
}

const FWD = [
  ["Discover", "312 new", '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>'],
  ["Research", "267 read", '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>'],
  ["Qualify", "84 fit", '<path d="M4 5h16l-6 7v6l-4 2v-8z"/>'],
  ["Find people", "186 contacts", '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5a3.5 3.5 0 010 6M18 14c2 .8 3 3 3 6"/>'],
  ["Reach out", "92 sent", '<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>'],
  ["Track", "28 replies", '<path d="M5 20V12M10 20V8M15 20v-5M20 20V4"/>'],
];
const ENGINE = [
  ["Patterns found", '<circle cx="6" cy="6" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="9" cy="17" r="2"/><path d="M8 7l8 1M7.5 8l1 7"/>'],
  ["Rules updated", '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'],
  ["Scores adjusted", '<path d="M5 20V12M10 20V8M15 20v-5M20 20V4"/>'],
  ["Drafts improved", '<path d="M4 20h4L19 9l-4-4L4 16z"/>'],
];
const LEARNED3 = [
  ["good", "Result", "Replies came from companies hiring a finance lead", "Finance hires now rank higher", "Tested against a held-back group, kept", I.check],
  ["hot", "Issue", "Two addresses bounced at one company", "Addresses there are verified before sending", "Rule added", I.check],
  ["warm", "Test", "Long first lines went unanswered", "Shorter openings on half of new drafts", "Testing, 2 weeks left", '<path d="M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3"/>'],
];

// The forward row runs left to right; outcomes from Reach out and Track drop into the
// engine; the engine's decisions climb back to Discover and Qualify in blue. Lines are
// the only connectors on the page, and only here: they are the story.
function loopFlow(t) {
  const W = 820, cw = 124, gap = (W - cw * 6) / 5, ch = 124, x = (i) => i * (cw + gap), mid = (i) => x(i) + cw / 2;
  const ey = 268, eh = 178, ex = 214, ew = W - 236;
  const oY = 196, inX = (mid(4) + mid(5)) / 2;
  const back = `M ${ex} ${ey + 92} H ${mid(0) + 14} Q ${mid(0)} ${ey + 92} ${mid(0)} ${ey + 78} V ${ch + 12}`;
  const arrowUp = (cx) => `M ${cx - 6} ${ch + 18} L ${cx} ${ch + 10} L ${cx + 6} ${ch + 18}`;
  const svg = `<svg width="${W}" height="${ey + eh}" style="position:absolute;inset:0;overflow:visible" fill="none" stroke-linecap="round" stroke-linejoin="round">
    ${[0, 1, 2, 3, 4].map((i) => `<path d="M ${x(i) + cw + 6} ${ch / 2} H ${x(i + 1) - 6}" stroke="${t.muted}" stroke-width="1.6"/><path d="M ${x(i + 1) - 11} ${ch / 2 - 4} L ${x(i + 1) - 6} ${ch / 2} L ${x(i + 1) - 11} ${ch / 2 + 4}" stroke="${t.muted}" stroke-width="1.6"/>`).join("")}
    <path d="M ${mid(4)} ${ch + 6} V ${oY - 12} Q ${mid(4)} ${oY} ${mid(4) + 12} ${oY} H ${mid(5) - 12} Q ${mid(5)} ${oY} ${mid(5)} ${oY - 12} V ${ch + 6}" stroke="${t.muted}" stroke-width="1.6"/>
    <path d="M ${inX} ${oY} V ${ey - 8}" stroke="${t.muted}" stroke-width="1.6"/><path d="M ${inX - 6} ${ey - 14} L ${inX} ${ey - 6} L ${inX + 6} ${ey - 14}" stroke="${t.muted}" stroke-width="1.6"/>
    <path d="${back}" stroke="${t.blue}" stroke-width="2.4"/><path d="${arrowUp(mid(0))}" stroke="${t.blue}" stroke-width="2.4"/>
    <path d="M ${mid(2)} ${ey - 4} V ${ch + 12}" stroke="${t.blue}" stroke-width="2.4"/><path d="${arrowUp(mid(2))}" stroke="${t.blue}" stroke-width="2.4"/>
  </svg>`;
  const tag = (left, top, text, color, icon) => `<div style="position:absolute;left:${left}px;top:${top}px;transform:translate(-50%,-50%);height:30px;padding:0 12px;border-radius:9px;background:${t.slab};box-shadow:${t.cardSh};display:flex;align-items:center;gap:7px;font-size:13px;font-weight:600;color:${color};white-space:nowrap">${ico(icon, 14, 2.2)}${text}</div>`;
  return `<div style="position:relative;width:${W}px;height:${ey + eh}px">
    ${svg}
    ${FWD.map(([n, s, ic], i) => `<div class="card" style="position:absolute;left:${x(i)}px;top:0;width:${cw}px;height:${ch}px;padding:16px 16px;display:flex;flex-direction:column;border-radius:16px">
      <span style="width:34px;height:34px;border-radius:10px;background:${t.well};display:flex;align-items:center;justify-content:center;color:${t.soft}">${ico(ic, 17)}</span>
      <div style="font-size:16px;font-weight:500;margin-top:auto">${n}</div><div style="font-size:12.5px;color:${t.muted};margin-top:3px">${s}</div></div>`).join("")}
    ${tag(inX, oY, "Outcomes in", t.soft, '<path d="M12 5v14M6 13l6 6 6-6"/>')}
    ${tag(mid(0) + 22, oY, "Better decisions out", t.link, '<path d="M12 19V5M6 11l6-6 6 6"/>')}
    <div class="card" style="position:absolute;left:${ex}px;top:${ey}px;width:${ew}px;height:${eh}px;padding:24px 26px;border-radius:20px;box-shadow:${t.cardSh},inset 0 2px 0 ${t.blue}">
      <div style="display:flex;gap:16px;align-items:center"><span style="width:46px;height:46px;border-radius:13px;background:${t.blue};color:#fff;display:flex;align-items:center;justify-content:center">${ico('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>', 21)}</span>
        <div><div style="font-size:21px;font-weight:500;letter-spacing:-.01em">Learning engine</div><div style="font-size:14px;color:${t.muted};margin-top:3px">Turns every outcome into a better next decision.</div></div></div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:22px">${ENGINE.map(([l, ic]) => `<div style="height:58px;border-radius:12px;background:${t.well};display:flex;align-items:center;gap:10px;padding:0 12px;font-size:13px;line-height:1.3;color:${t.soft}"><span style="color:${t.muted};flex:none">${ico(ic, 17)}</span>${l}</div>`).join("")}</div>
    </div>
  </div>`;
}

function heroWindow(t) {
  const rows = [["Halden Health", "Hiring a Head of Finance", "Job post · 3 days ago", 92], ["Orbitline", "Raised a Series B", "Press release · yesterday", 90], ["Tallis Group", "Named a new CRO", "Company blog · 4 days ago", 88]];
  const side = [["Needs you", true, "3"], ["Opportunities"], ["Companies"], ["Outreach"], ["Learn"]];
  return `<div class="card" style="margin:72px auto 0;width:1040px;height:430px;display:grid;grid-template-columns:220px 1fr;overflow:hidden;border-radius:22px 22px 0 0">
    <div style="padding:22px 14px;display:flex;flex-direction:column;gap:4px;background:${t.slab}">
      <div style="font-size:13.5px;font-weight:600;padding:0 10px 14px;display:flex;align-items:center;gap:8px"><i style="width:10px;height:10px;border-radius:3px;background:${t.blue}"></i>Acme Revenue</div>
      ${side.map(([l, on, n]) => `<div style="height:36px;border-radius:10px;padding:0 10px;display:flex;align-items:center;justify-content:space-between;font-size:13.5px;${on ? `background:${t.card};box-shadow:${t.cardSh};font-weight:500` : `color:${t.muted}`}">${l}${n ? `<span style="font-size:11.5px;font-weight:600;color:#fff;background:${t.blue};border-radius:9px;min-width:18px;height:18px;display:inline-flex;align-items:center;justify-content:center">${n}</span>` : ""}</div>`).join("")}
    </div>
    <div style="padding:28px 32px">
      <div style="font-size:20px;font-weight:500">Needs you</div><div style="font-size:13.5px;color:${t.muted};margin-top:4px">3 companies with a reason this week</div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:22px">
        ${rows.map(([n, r, s, sc], i) => `<div class="row" style="min-height:68px${i === 0 ? `;box-shadow:inset 3px 0 0 ${t.blue}` : ""}"><div class="tx"><b>${n}</b><span><span style="color:${t.hot}"><i class="dot"></i>${r}</span> · ${s}</span></div><div class="score" style="color:${t.good}">${sc}<small>Strong fit</small></div><span style="color:${t.muted}">${ico(I.chev, 18)}</span></div>`).join("")}
      </div>
    </div>
  </div>`;
}

function page(th) {
  const t = T[th];
  return `<div class="page">
  <section class="slab" style="padding-bottom:0">
    ${nav(t)}
    <div style="padding:96px 0 0;text-align:center;display:flex;flex-direction:column;align-items:center">
      <h1 style="max-width:980px">Know who needs you before you reach out</h1>
      <p class="lead" style="margin-top:26px;max-width:640px">Huntloop finds the companies with a dated, sourced reason to talk, drafts the first message for your approval, and learns from every reply.</p>
      <div style="display:flex;gap:10px;margin-top:36px"><div class="btn primary">Create a workspace</div><div class="btn quiet">See it work</div></div>
    </div>
    ${heroWindow(t)}
  </section>

  <section class="slab"><div style="padding:140px 0">
    <h2 style="max-width:760px">From everyone<br>to the few with a reason.</h2>
    <div style="margin-top:96px">${funnel(t)}</div>
  </div></section>

  <section class="slab"><div class="act">
    <div class="copy"><h2>Every reason<br>comes with proof.</h2><p class="lead">A fact has a source. A guess says it is one.</p></div>
    <div class="card" style="padding:32px 34px">
      <div class="eyebrow"><span style="color:${t.hot}"><i class="dot"></i>Hot</span> · Halden Health</div>
      <div style="font-size:26px;font-weight:500;letter-spacing:-.01em;margin-top:10px">Hiring its first Head of Finance</div>
      <p style="font-size:15.5px;line-height:1.6;color:${t.soft};margin:12px 0 22px">Month-end still runs on spreadsheets, and the new hire will be asked to fix it. <span style="color:${t.ai};font-weight:500;font-size:14px;margin-left:4px"><i class="dot"></i>Inference</span></p>
      <div style="display:flex;flex-direction:column;gap:8px">
        ${[["First finance hire, posted", "Careers page · 3 days ago"], ["Month-end on spreadsheets", "Job post, line 14"]].map(([a, b]) => `<div class="row" style="min-height:54px"><div class="tx" style="flex-direction:row;justify-content:space-between;align-items:center"><b style="font-size:14.5px;font-weight:400">${a}</b><span><span style="color:${t.good};margin-right:14px"><i class="dot"></i>Fact</span>${b}</span></div><span style="color:${t.muted}">${ico(I.ext, 15)}</span></div>`).join("")}
      </div>
    </div>
  </div></section>

  <section class="slab"><div class="act">
    <div class="copy"><h2>Nothing goes out<br>without you.</h2><p class="lead">The first message is written from the evidence. You decide.</p></div>
    <div class="card" style="padding:32px 34px">
      <div class="eyebrow">To Maya Chen, Head of Finance · Halden Health</div>
      <div style="font-size:17px;font-weight:500;margin-top:14px">Your month-end</div>
      <div style="font-size:15.5px;line-height:1.7;color:${t.soft};margin-top:12px">Hi Maya, congratulations on the new role. The job post mentioned month-end runs on spreadsheets. If fixing that is on your list, I would be glad to show you how we handle it, in fifteen minutes.</div>
      <div style="display:flex;gap:10px;margin-top:28px;align-items:center"><div class="btn primary">${ico(I.check, 16, 2.2)}Approve and send</div><div class="btn quiet">${ico(I.pen, 15)}Edit</div><span style="margin-left:auto;font-size:13px;color:${t.ai}"><i class="dot"></i>Written from 2 facts</span></div>
    </div>
  </div></section>

  <section class="slab"><div style="padding:140px 0 120px">
    <h2>A loop that learns<br>from every outcome.</h2>
    <p class="lead" style="margin-top:20px">Every reply, bounce and silence changes what Huntloop does next.</p>
    <div style="display:grid;grid-template-columns:820px 1fr;gap:40px;align-items:start;margin-top:72px">
      <div>
        <div style="display:flex;align-items:center;gap:10px;font-size:14px;color:${t.muted};margin-bottom:18px"><span style="color:${t.fg};font-weight:600">Forward</span>Find, reach and hear back from the right people.</div>
        ${loopFlow(t)}
      </div>
      <div class="card" style="padding:24px 22px 22px;margin-top:38px">
        <div style="font-size:18px;font-weight:500">What it learned this month</div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:16px">
          ${LEARNED3.map(([tone, kind, outcome, change, status, sIcon]) => `<div style="border-radius:14px;background:${t.well};padding:16px 16px 15px">
            <div style="font-size:12.5px;font-weight:600;color:${t[tone]}"><i class="dot"></i>${kind}</div>
            <div style="font-size:13px;color:${t.muted};margin-top:6px;line-height:1.45">${outcome}</div>
            <div style="display:flex;gap:8px;align-items:flex-start;margin-top:8px"><span style="color:${t.link};flex:none;margin-top:1px">${ico(I.arrow, 15, 2)}</span><span style="font-size:15px;font-weight:500;line-height:1.35">${change}</span></div>
            <div style="display:flex;gap:6px;align-items:center;font-size:12.5px;font-weight:500;margin-top:10px;color:${t[tone === "hot" ? "good" : tone]}">${ico(sIcon, 13, 2.2)}${status}</div>
          </div>`).join("")}
        </div>
      </div>
    </div>
    <p style="margin-top:36px;font-size:13px;color:${t.muted}">An example workspace. The numbers and lessons are illustrative.</p>
  </div></section>

  <section class="slab"><div style="padding:140px 0">
    <h2>Everything Huntloop does.</h2>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:72px">
      ${EVERYTHING.map(([g, items]) => `<div class="card" style="padding:28px 30px 30px"><div style="font-size:19px;font-weight:500">${g}</div><div style="display:flex;flex-direction:column;gap:12px;margin-top:22px">${items.map((x) => `<div style="display:flex;gap:10px;align-items:flex-start;font-size:15px;line-height:1.45;color:${t.soft}"><span style="color:${t.good};flex:none;margin-top:2px">${ico(I.check, 15, 2.2)}</span>${x}</div>`).join("")}</div></div>`).join("")}
    </div>
  </div></section>

  <section class="slab"><div style="padding:160px 0 150px;display:flex;flex-direction:column;align-items:center;text-align:center">
    <h2 style="font-size:64px">Someone needs what you sell<br>this week. Find them first.</h2>
    <div style="display:flex;gap:10px;margin-top:44px"><div class="btn primary">Create a workspace</div><div class="btn quiet">See it work</div></div>
  </div>
  <div style="display:flex;justify-content:space-between;padding:0 0 36px;font-size:13px;color:${t.muted}"><span>© 2026 Huntloop</span><span style="display:flex;gap:28px"><span>Privacy</span><span>Terms</span><span>Changelog</span></span></div>
  </section>
  </div>`;
}

const browser = await chromium.launch();
for (const th of ["dark", "light"]) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await p.setContent(`<!doctype html><html><head><style>${css(T[th])}</style></head><body>${page(th)}</body></html>`);
  await p.screenshot({ path: `${out}-${th}.png`, fullPage: true });
  await p.close();
}
await browser.close();
console.log("rendered");
