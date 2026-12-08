// Mockup only: the home hero as a bento panel with notches (owner's reference, 9 Dec 2026). The headline
// sits in a top-left notch, two proof cards in a top-right notch, the call to action in a bottom-left notch,
// and the product fills the panel, with the approval draft floating on it. Huntloop's own data and colours
// (the same as landing-v3.mjs and the live page). Run from the repo root: node design/mockups/landing/hero-bento.mjs
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const out = "design/mockups/landing/hero-bento";
const font = `@font-face{font-family:M;src:url(data:font/woff2;base64,${readFileSync("brochure/fonts/geist-latin.woff2").toString("base64")});font-weight:100 900}`;

const T = {
  dark: { ground: "#121212", panel: "#1d1d20", card: "#28282c", well: "#323237", fg: "#f4f4f6", soft: "#cfcfd6", muted: "#93939c", decor: "#55555c",
    blue: "#2f6bff", action: "#3f63bd", link: "#aec2ea", hot: "#f87171", warm: "#fb923c", watch: "#2dd4bf", good: "#4ade80", ai: "#c4b5fd",
    sh: "inset 0 1px 0 rgba(255,255,255,.05), 0 20px 40px -24px rgba(0,0,0,.7)" },
  light: { ground: "#d8dce1", panel: "#f4f5f7", card: "#ffffff", well: "#eef0f3", fg: "#121317", soft: "#33353b", muted: "#62646d", decor: "#b5bac1",
    blue: "#2f6bff", action: "#1f58f0", link: "#1d4fc0", hot: "#ae1b22", warm: "#9a4a06", watch: "#0f766e", good: "#0a6743", ai: "#5b21b6",
    sh: "0 1px 2px rgba(20,28,40,.06), 0 24px 48px -28px rgba(20,28,40,.3)" },
};

const W = 1440, H = 900;
// The panel and its three notches.
// As the reference: the headline's first two lines sit above the panel, only its short last line in the
// top-left notch; the cards fill a taller top-right notch.
const X0 = 40, X1 = W - 40, Y0 = 214, Y1 = H - 28, R = 26;
const A = 330, B = 84; // top-left notch: the headline's last line
const E = 470, F = 162; // top-right notch: two proof cards
const C = 560, D = 124; // bottom-left notch: the call to action

function panelPath() {
  return [
    `M ${X0} ${Y0 + B + R}`, `Q ${X0} ${Y0 + B} ${X0 + R} ${Y0 + B}`,
    `H ${X0 + A - R}`, `Q ${X0 + A} ${Y0 + B} ${X0 + A} ${Y0 + B - R}`,
    `V ${Y0 + R}`, `Q ${X0 + A} ${Y0} ${X0 + A + R} ${Y0}`,
    `H ${X1 - E - R}`, `Q ${X1 - E} ${Y0} ${X1 - E} ${Y0 + R}`,
    `V ${Y0 + F - R}`, `Q ${X1 - E} ${Y0 + F} ${X1 - E + R} ${Y0 + F}`,
    `H ${X1 - R}`, `Q ${X1} ${Y0 + F} ${X1} ${Y0 + F + R}`,
    `V ${Y1 - R}`, `Q ${X1} ${Y1} ${X1 - R} ${Y1}`,
    `H ${X0 + C + R}`, `Q ${X0 + C} ${Y1} ${X0 + C} ${Y1 - R}`,
    `V ${Y1 - D + R}`, `Q ${X0 + C} ${Y1 - D} ${X0 + C - R} ${Y1 - D}`,
    `H ${X0 + R}`, `Q ${X0} ${Y1 - D} ${X0} ${Y1 - D - R}`,
    "Z",
  ].join(" ");
}

const ico = (d, s = 16, w = 1.8) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = { arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', check: '<path d="M5 12.5l4.5 4.5L19 7"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/>' };

const ROWS = [
  ["Halden Health", "Hiring a Head of Finance", "Job post · 3 days ago", 92, "hot"],
  ["Orbitline", "Raised a Series B", "Press release · yesterday", 90, "hot"],
  ["Tallis Group", "Named a new CRO", "Company blog · 4 days ago", 88, "warm"],
  ["Brightwell Labs", "Opened a Berlin office", "News · 5 days ago", 84, "warm"],
  ["Kestrel Freight", "Moving off its old ERP", "Job post · last week", 79, "watch"],
  ["Norland Studio", "Hiring two accountants", "Job post · 6 days ago", 76, "warm"],
];

const css = (t) => `${font}*{box-sizing:border-box;margin:0}body{background:${t.ground};color:${t.fg};font-family:M,system-ui,sans-serif;-webkit-font-smoothing:antialiased;width:${W}px;height:${H}px;position:relative;overflow:hidden}
.abs{position:absolute}.dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:currentColor;margin-right:7px;vertical-align:1px}
.card{background:${t.card};box-shadow:${t.sh};border-radius:20px}
.btn{height:42px;padding:0 18px;border-radius:10px;display:inline-flex;align-items:center;gap:8px;font-size:14px;font-weight:600;white-space:nowrap}
.btn.p{background:${t.action};color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 1px 2px rgba(0,0,0,.3)}
.btn.q{background:${t.well};color:${t.fg}}
.sm{height:32px;padding:0 12px;font-size:12.5px;border-radius:8px}`;

function page(th) {
  const t = T[th];
  const tone = (k) => t[k];
  const winX = X0 + A + 6, winY = Y0 + 20, winW = X1 - E - 24 - (X0 + A + 6), winH = Y1 - D - 28 - winY;
  return `
  <div class="abs" style="left:${X0}px;right:${W - X1}px;top:0;height:76px;display:flex;align-items:center;justify-content:space-between">
    <div style="display:flex;align-items:center;gap:10px;font-weight:600;font-size:17px"><i style="width:14px;height:14px;border-radius:4px;background:${t.blue}"></i>Huntloop</div>
    <div style="display:flex;gap:34px;font-size:14px;color:${t.muted}"><span>How it works</span><span>What it does</span><span>FAQ</span><span>Who it's for</span></div>
    <div style="display:flex;gap:18px;align-items:center"><span style="font-size:14px;color:${t.muted}">Sign in</span><span class="btn p sm">Create a workspace</span></div>
  </div>

  <svg class="abs" style="left:0;top:0" width="${W}" height="${H}"><path d="${panelPath()}" fill="${t.panel}"/></svg>

  <h1 class="abs" style="left:${X0 + 4}px;top:92px;font-size:60px;line-height:64px;letter-spacing:-.045em;font-weight:500">Know who needs you<br>before you<br>reach out.</h1>

  <div class="card abs" style="left:${X1 - E + 22}px;top:96px;width:208px;height:${Y0 + F - 116}px;padding:16px;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;font-size:11.5px;color:${t.muted}"><span>Why 92</span><span>Halden Health</span></div>
    <div style="display:flex;align-items:baseline;gap:8px;margin-top:8px"><span style="font-size:46px;font-weight:300;letter-spacing:-.04em;line-height:1;color:${t.good}">92</span><span style="font-size:12px;font-weight:600;color:${t.good}">Strong fit</span></div>
    <div style="display:flex;flex-direction:column;gap:7px;margin-top:14px">${[["Fit", 94], ["Timing", 97], ["Reach", 81]].map(([l, v]) => `<div style="display:flex;align-items:center;gap:8px;font-size:11px;color:${t.muted}"><span style="width:40px">${l}</span><i style="flex:1;height:5px;border-radius:3px;background:${t.well};position:relative;overflow:hidden"><i style="position:absolute;inset:0;width:${v}%;background:${t.blue};border-radius:3px"></i></i><b style="width:18px;text-align:right;color:${t.fg};font-weight:600">${v}</b></div>`).join("")}</div>
    <span class="btn q sm" style="margin-top:auto;justify-content:center">Open score</span>
  </div>
  <div class="card abs" style="left:${X1 - E + 246}px;top:96px;width:208px;height:${Y0 + F - 116}px;padding:16px;display:flex;flex-direction:column">
    <div style="font-size:11.5px;color:${t.muted}">Learned this month</div>
    <div style="font-size:11.5px;color:${t.muted};margin-top:10px;line-height:1.4">Replies came from companies hiring a finance lead</div>
    <div style="display:flex;gap:6px;margin-top:8px;font-size:14px;font-weight:600;line-height:1.3"><span style="color:${t.link};flex:none">${ico(I.arrow, 14, 2)}</span>Finance hires now rank higher</div>
    <div style="display:flex;gap:6px;align-items:center;margin-top:10px;font-size:11.5px;font-weight:600;color:${t.good}">${ico(I.check, 12, 2.4)}Tested against a held-back group, kept</div>
    <span class="btn q sm" style="margin-top:auto;justify-content:center">See the loop</span>
  </div>

  <div class="card abs" style="left:${X0 + 36}px;top:${Y0 + B + 20}px;width:${A - 56}px;height:${Y1 - D - 28 - (Y0 + B + 20)}px;padding:18px 18px 16px;display:flex;flex-direction:column;justify-content:space-between">
    <div style="font-size:13px;font-weight:600">From your market to this week</div>
    ${[
      [`<i style="display:block;width:96px;height:42px;background-image:radial-gradient(circle closest-side, ${t.decor} 55%, transparent 62%);background-size:6px 6px"></i>`, "1,000", "companies in your market"],
      [`<i style="display:block;width:54px;height:18px;background-image:radial-gradient(circle closest-side, ${t.muted} 55%, transparent 62%);background-size:6px 6px"></i>`, "80", "fit what you sell"],
      [`<span style="display:grid;grid-template-columns:repeat(3,10px);gap:6px">${["hot", "hot", "warm", "warm", "watch", "warm"].map((k) => `<i style="width:10px;height:10px;border-radius:50%;background:${tone(k)}"></i>`).join("")}</span>`, "6", "have a reason this week"],
    ].map(([g, n, c], i) => `<div style="display:flex;align-items:center;gap:14px;padding:12px 14px;border-radius:14px;background:${t.well}"><div style="width:98px;display:flex;justify-content:flex-start">${g}</div><div><div style="font-size:30px;font-weight:300;letter-spacing:-.03em;line-height:1;${i === 2 ? `color:${t.fg}` : ""}">${n}</div><div style="font-size:11.5px;color:${t.muted};margin-top:4px">${c}</div></div></div>`).join("")}
  </div>

  <div class="card abs" style="left:${winX}px;top:${winY}px;width:${winW}px;height:${winH}px;padding:16px 18px;overflow:hidden">
    <div style="display:flex;justify-content:space-between;align-items:flex-start">
      <div><div style="font-size:15px;font-weight:600">Needs you</div><div style="font-size:12px;color:${t.muted};margin-top:2px">6 companies with a reason this week</div></div>
      <div style="display:flex;gap:2px;padding:4px;border-radius:12px;background:${t.well};font-size:12.5px">${["Needs you", "Evidence", "Outreach"].map((l, i) => `<span style="height:30px;padding:0 11px;border-radius:9px;display:flex;align-items:center;gap:6px;${i === 0 ? `background:${t.card};box-shadow:${t.sh};color:${t.fg}` : `color:${t.muted}`}"><i style="width:6px;height:6px;border-radius:50%;background:${i === 0 ? t.blue : t.decor}"></i>${l}</span>`).join("")}</div>
    </div>
    <div style="display:flex;flex-direction:column;gap:6px;margin-top:14px">
      ${ROWS.map(([n, r, src, sc, k], i) => `<div style="display:flex;align-items:center;gap:12px;height:62px;padding:0 14px;border-radius:12px;background:${t.well}${i === 0 ? `;box-shadow:inset 3px 0 0 ${t.blue}` : ""}"><div style="flex:1;min-width:0"><div style="font-size:13.5px;font-weight:600">${n}</div><div style="font-size:11.5px;color:${t.muted};margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><span style="color:${tone(k)}"><i class="dot" style="width:6px;height:6px"></i>${r}</span> · ${src}</div></div><div style="text-align:right;line-height:1.1"><div style="font-size:15px;font-weight:600;color:${t.good};font-variant-numeric:tabular-nums">${sc}</div><div style="font-size:10.5px;font-weight:500;color:${t.good}">${sc >= 85 ? "Strong fit" : "Good fit"}</div></div></div>`).join("")}
    </div>
  </div>

  <div class="abs" style="left:${X0 + C + 22}px;right:${W - X1 + 22}px;top:${Y1 - D + 14}px;height:${D - 36}px;display:flex;align-items:stretch;gap:8px">
    ${[["Discover", "312 new"], ["Research", "267 read"], ["Qualify", "84 fit"], ["Find people", "186 contacts"], ["Reach out", "92 sent"], ["Track", "28 replies"]].map(([n, c]) => `<div class="card" style="flex:1;border-radius:14px;padding:12px 12px;display:flex;flex-direction:column;justify-content:flex-end"><div style="font-size:12.5px;font-weight:600;white-space:nowrap">${n}</div><div style="font-size:11px;color:${t.muted};margin-top:2px;white-space:nowrap">${c}</div></div>`).join("")}
    <div style="flex:1.15;border-radius:14px;padding:12px;display:flex;flex-direction:column;justify-content:flex-end;background:${t.action};color:#fff"><div style="font-size:13px;font-weight:600">Learns</div><div style="font-size:11px;opacity:.85;margin-top:2px">from every reply</div></div>
  </div>

  <div class="card abs" style="left:${X1 - E}px;top:${Y0 + F + 20}px;width:${E - 22}px;padding:22px 22px 20px">
    <div style="font-size:12px;color:${t.muted}">To Maya Chen, Head of Finance · Halden Health</div>
    <div style="font-size:15px;font-weight:600;margin-top:10px">Your month-end</div>
    <div style="font-size:13px;line-height:1.6;color:${t.soft};margin-top:8px">Hi Maya, congratulations on the new role. The job post mentioned month-end runs on spreadsheets. If fixing that is on your list, I would be glad to show you how we handle it, in fifteen minutes.</div>
    <div style="display:flex;flex-direction:column;gap:6px;margin-top:14px">
      ${[["First finance hire, posted", "Careers page"], ["Month-end on spreadsheets", "Job post, line 14"]].map(([a, b]) => `<div style="display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:10px;background:${t.well};font-size:11.5px"><span style="flex:1">${a}</span><span style="color:${t.good};font-weight:600"><i class="dot" style="width:6px;height:6px"></i>Fact</span><span style="color:${t.muted}">${b}</span></div>`).join("")}
    </div>
    <div style="display:flex;gap:8px;margin-top:16px;align-items:center"><span class="btn p sm">${ico(I.check, 14, 2.2)}Approve and send</span><span class="btn q sm">${ico(I.pen, 13)}Edit</span><span style="margin-left:auto;font-size:11.5px;color:${t.ai}"><i class="dot" style="width:6px;height:6px"></i>2 facts</span></div>
  </div>

  <div class="abs" style="left:${X0 + 4}px;top:${Y1 - D + 22}px;width:${C - 40}px;display:flex;align-items:center;gap:22px">
    <p style="flex:1;font-size:13px;line-height:1.5;color:${t.muted}">Finds the companies with a dated, sourced reason to talk, drafts the first message for your approval, and learns from every reply.</p>
  </div>
  <div class="abs" style="left:${X0 + 4}px;top:${Y1 - 50}px;display:flex;gap:10px">
    <span class="btn p">Create a workspace <span style="width:22px;height:22px;border-radius:50%;background:rgba(255,255,255,.18);display:inline-flex;align-items:center;justify-content:center">${ico(I.arrow, 13, 2.2)}</span></span>
    <span class="btn q">See it work</span>
  </div>`;
}

const browser = await chromium.launch();
for (const th of ["dark", "light"]) {
  const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await p.setContent(`<!doctype html><html><head><style>${css(T[th])}</style></head><body>${page(th)}</body></html>`);
  await p.screenshot({ path: `${out}-${th}.png` });
  await p.close();
}
await browser.close();
