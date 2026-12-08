// Mockups only: three different home heroes, each minimal but carrying the product's real shape (owner,
// 9 Dec 2026: "at least 3 completely different mockup designs for the hero section, minimal but
// informative"). Same data and colours as hero-bento.mjs and the live page; every number is an example.
//   A  One lead:   the headline centred over the one thing Huntloop hands you, a company with a reason.
//   B  This week:  text on the left, the week's reasons as a quiet feed on the right.
//   C  The loop:   the six stages and the engine as the picture, one lead called out on it.
// Run from the repo root: node design/mockups/landing/hero-options.mjs
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const out = "design/mockups/landing/hero-option";
const font = `@font-face{font-family:M;src:url(data:font/woff2;base64,${readFileSync("brochure/fonts/geist-latin.woff2").toString("base64")});font-weight:100 900}`;

const T = {
  dark: { ground: "#1c1c1c", card: "#26262a", well: "#313136", fg: "#f4f4f6", soft: "#cfcfd6", muted: "#93939c", decor: "#4a4a50",
    blue: "#2f6bff", action: "#3f63bd", hot: "#f87171", warm: "#fb923c", watch: "#2dd4bf", good: "#4ade80", ai: "#c4b5fd",
    sh: "inset 0 1px 0 rgba(255,255,255,.05), 0 24px 48px -28px rgba(0,0,0,.8)" },
  light: { ground: "#f4f5f7", card: "#ffffff", well: "#eef0f3", fg: "#121317", soft: "#33353b", muted: "#62646d", decor: "#c3c7cd",
    blue: "#2f6bff", action: "#1f58f0", hot: "#ae1b22", warm: "#9a4a06", watch: "#0f766e", good: "#0a6743", ai: "#5b21b6",
    sh: "0 1px 2px rgba(20,28,40,.06), 0 24px 48px -28px rgba(20,28,40,.3)" },
};
const W = 1440, H = 900;

const ico = (d, s = 16, w = 1.8) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', check: '<path d="M5 12.5l4.5 4.5L19 7"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>', layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  filter: '<path d="M4 5h16l-6 8v6l-4-2v-4z"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><path d="M16 4.5a3.5 3.5 0 010 7M21 20c0-3-1.6-5.3-4-6"/>',
  send: '<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>', chart: '<path d="M5 20V10M12 20V4M19 20v-7"/>', spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
};

const ROWS = [
  ["Halden Health", "Hiring a Head of Finance", "Job post", "3 days ago", 92, "hot"],
  ["Orbitline", "Raised a Series B", "Press release", "yesterday", 90, "hot"],
  ["Tallis Group", "Named a new CRO", "Company blog", "4 days ago", 88, "warm"],
  ["Brightwell Labs", "Opened a Berlin office", "News", "5 days ago", 84, "warm"],
  ["Kestrel Freight", "Moving off its old ERP", "Job post", "last week", 79, "watch"],
  ["Norland Studio", "Hiring two accountants", "Job post", "6 days ago", 76, "warm"],
];
const STAGES = [["Discover", "312 new", I.search], ["Research", "267 read", I.layers], ["Qualify", "84 fit", I.filter], ["Find people", "186 contacts", I.users], ["Reach out", "92 sent", I.send], ["Track", "28 replies", I.chart]];

const css = (t) => `${font}*{box-sizing:border-box;margin:0;padding:0}body{background:${t.ground};color:${t.fg};font-family:M,system-ui,sans-serif;-webkit-font-smoothing:antialiased;width:${W}px;height:${H}px;position:relative;overflow:hidden}
.abs{position:absolute}.dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:currentColor;margin-right:7px;vertical-align:1px}
.card{background:${t.card};box-shadow:${t.sh};border-radius:20px}
.btn{height:46px;padding:0 20px;border-radius:11px;display:inline-flex;align-items:center;gap:10px;font-size:15px;font-weight:600;white-space:nowrap}
.btn.p{background:${t.action};color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 1px 2px rgba(0,0,0,.3)}
.btn.q{background:${t.well};color:${t.fg}}
.sm{height:34px;padding:0 13px;font-size:13px;border-radius:9px;gap:7px}
.note{font-size:12px;color:${t.muted}}`;

const nav = (t) => `<div class="abs" style="left:56px;right:56px;top:0;height:76px;display:flex;align-items:center;justify-content:space-between">
  <div style="display:flex;align-items:center;gap:10px;font-weight:600;font-size:17px"><i style="width:14px;height:14px;border-radius:4px;background:${t.blue}"></i>Huntloop</div>
  <div style="display:flex;gap:34px;font-size:14px;color:${t.muted}"><span>How it works</span><span>What it does</span><span>FAQ</span><span>Who it's for</span></div>
  <div style="display:flex;gap:18px;align-items:center"><span style="font-size:14px;color:${t.muted}">Sign in</span><span class="btn p sm">Create a workspace</span></div>
</div>`;
const ctas = () => `<span class="btn p">Create a workspace <span style="width:22px;height:22px;border-radius:50%;background:rgba(255,255,255,.18);display:inline-flex;align-items:center;justify-content:center">${ico(I.arrow, 13, 2.2)}</span></span><span class="btn q">See it work</span>`;
const LEAD = "Finds the companies with a dated, sourced reason to talk, drafts the first message for your approval, and learns from every reply.";

/* A: one lead, centred. Two more leads sit behind it, so it reads as the top of a short list. */
function optionA(t) {
  const [n, r, src, when, s, tone] = ROWS[0];
  const cw = 760, cx = (W - cw) / 2, cy = 476;
  const ghost = (dy, inset, op) => `<div class="card abs" style="left:${cx + inset}px;top:${cy + dy}px;width:${cw - inset * 2}px;height:193px;opacity:${op}"></div>`;
  return `${nav(t)}
  <h1 class="abs" style="left:0;right:0;top:132px;text-align:center;font-size:76px;line-height:80px;letter-spacing:-.05em;font-weight:500">Know who needs you<br>before you reach out.</h1>
  <p class="abs" style="left:${(W - 640) / 2}px;width:640px;top:314px;text-align:center;font-size:18px;line-height:1.5;color:${t.muted}">${LEAD}</p>
  <div class="abs" style="left:0;right:0;top:390px;display:flex;justify-content:center;gap:10px">${ctas()}</div>
  ${ghost(24, 48, 0.35)}${ghost(12, 24, 0.7)}
  <div class="card abs" style="left:${cx}px;top:${cy}px;width:${cw}px;padding:22px 24px 22px">
    <div style="display:flex;align-items:center;gap:16px">
      <div style="width:44px;height:44px;border-radius:12px;background:${t.well};display:grid;place-items:center;font-weight:600;font-size:18px">H</div>
      <div style="flex:1"><div style="font-size:18px;font-weight:600">${n}</div><div style="font-size:13.5px;margin-top:3px;color:${t.muted}"><span style="color:${t[tone]}"><i class="dot"></i>${r}</span> · ${src} · ${when}</div></div>
      <div style="text-align:right"><div style="font-size:40px;font-weight:300;letter-spacing:-.04em;line-height:1;color:${t.good}">${s}</div><div style="font-size:12px;color:${t.good};margin-top:3px">Strong fit</div></div>
    </div>
    <div style="margin-top:18px;padding:16px 18px;border-radius:14px;background:${t.well};display:flex;align-items:center;gap:18px">
      <div style="flex:1;min-width:0"><div style="font-size:12px;color:${t.muted}">Draft to Maya Chen, Head of Finance · written from 2 facts</div><div style="font-size:14px;color:${t.soft};margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Hi Maya, congratulations on the new role. The job post mentioned month-end runs on spreadsheets…</div></div>
      <span style="font-size:12px;color:${t.muted};white-space:nowrap">Waiting for you</span><span class="btn p sm">${ico(I.check, 14, 2.2)}Approve</span>
    </div>
  </div>
  <div class="abs" style="left:0;right:0;top:${cy + 262}px;display:flex;justify-content:center;gap:56px;font-size:14px;color:${t.muted}">
    <span><b style="color:${t.fg};font-weight:500;font-size:22px;letter-spacing:-.02em;margin-right:8px">1,000</b>companies watched</span>
    <span><b style="color:${t.fg};font-weight:500;font-size:22px;letter-spacing:-.02em;margin-right:8px">80</b>fit what you sell</span>
    <span><b style="color:${t.fg};font-weight:500;font-size:22px;letter-spacing:-.02em;margin-right:8px">6</b>have a reason this week</span>
  </div>
  <p class="abs note" style="left:0;right:0;top:${H - 40}px;text-align:center">An example workspace. Names and numbers are illustrative.</p>`;
}

/* B: text left, the week's reasons on the right as a feed with no window around it. The top one is opened. */
function optionB(t) {
  const lx = 96, rx = 776, rw = W - rx - 96;
  const row = ([n, r, src, when, s, tone], i) => {
    const open = i === 0;
    return `<div style="display:grid;grid-template-columns:84px 1fr auto;gap:18px;align-items:start;padding:${open ? "18px 20px" : "14px 20px"};border-radius:16px;${open ? `background:${t.card};box-shadow:${t.sh};` : ""}opacity:${open ? 1 : Math.max(0.28, 1 - i * 0.14)}">
      <span style="font-size:12.5px;color:${t.muted};padding-top:3px">${when}</span>
      <div><div style="font-size:15.5px;font-weight:600">${n}</div><div style="font-size:13px;margin-top:3px;color:${t.muted}"><span style="color:${t[tone]}"><i class="dot"></i>${r}</span> · ${src}</div>
      ${open ? `<div style="display:grid;grid-template-columns:56px 1fr 26px;gap:8px 12px;align-items:center;margin-top:14px;font-size:12px;color:${t.muted};max-width:340px">${[["Fit", 94], ["Timing", 97], ["Reach", 81]].map(([k, v]) => `<span>${k}</span><span style="height:5px;border-radius:3px;background:${t.well}"><i style="display:block;height:100%;width:${v}%;border-radius:3px;background:${t.good}"></i></span><b style="color:${t.fg};font-weight:600;text-align:right">${v}</b>`).join("")}</div>
      <div style="display:flex;align-items:center;gap:10px;margin-top:16px"><span class="btn p sm">${ico(I.pen, 13)}Open the draft</span><span style="font-size:12px;color:${t.ai}"><i class="dot" style="width:6px;height:6px"></i>From 2 facts, both sourced</span></div>` : ""}</div>
      <div style="text-align:right"><div style="font-size:${open ? 34 : 22}px;font-weight:300;letter-spacing:-.03em;line-height:1;color:${s >= 85 ? t.good : t.fg}">${s}</div></div>
    </div>`;
  };
  return `${nav(t)}
  <h1 class="abs" style="left:${lx}px;top:168px;width:600px;font-size:72px;line-height:76px;letter-spacing:-.05em;font-weight:500">Know who needs you before you reach out.</h1>
  <p class="abs" style="left:${lx}px;top:410px;width:520px;font-size:18px;line-height:1.55;color:${t.muted}">${LEAD}</p>
  <div class="abs" style="left:${lx}px;top:510px;display:flex;gap:10px">${ctas()}</div>
  <div class="abs" style="left:${lx}px;top:640px;display:flex;gap:56px">
    ${[["1,000", "companies watched"], ["80", "fit what you sell"], ["6", "with a reason"]].map(([a, b]) => `<div><div style="font-size:40px;font-weight:300;letter-spacing:-.04em;line-height:1">${a}</div><div style="font-size:13px;color:${t.muted};margin-top:8px">${b}</div></div>`).join("")}
  </div>
  <div class="abs" style="left:${rx}px;top:132px;width:${rw}px">
    <div style="display:flex;align-items:baseline;justify-content:space-between;padding:0 20px 14px"><span style="font-size:15px;font-weight:600">Needs you this week</span><span style="font-size:12.5px;color:${t.muted}">6 companies, the best reason first</span></div>
    <div style="display:flex;flex-direction:column;gap:4px">${ROWS.map(row).join("")}</div>
  </div>
  <p class="abs note" style="left:${rx + 20}px;top:${H - 40}px">An example workspace. Names and numbers are illustrative.</p>`;
}

/* C: the loop as the picture. Six stages on one line, the engine under them, the return line in blue, and the
   one lead that came out of it called out above Qualify. */
function optionC(t) {
  const x0 = 96, gap = 16, sw = (W - 2 * x0 - 5 * gap) / 6, sy = 520, sh = 116;
  const sx = (i) => x0 + i * (sw + gap);
  const ey = 712, eh = 100, ex = sx(1) + 40, ew = sx(5) + sw - 40 - ex;
  const mid = (i) => sx(i) + sw / 2;
  const line = `<svg class="abs" style="left:0;top:0" width="${W}" height="${H}" fill="none" stroke-linecap="round">
    <path d="M${mid(5)} ${sy + sh} V${ey + eh / 2} H${ex + ew}" stroke="${t.decor}" stroke-width="1.5"/>
    <path d="M${mid(4)} ${sy + sh} V${ey + 24}" stroke="${t.decor}" stroke-width="1.5"/>
    <path d="M${ex} ${ey + eh / 2} H${mid(0)} V${sy + sh + 10}" stroke="${t.blue}" stroke-width="1.8"/>
    <path d="M${mid(2)} ${ey} V${sy + sh + 10}" stroke="${t.blue}" stroke-width="1.8"/>
    <path d="M${mid(0) - 5} ${sy + sh + 16} l5 -6 l5 6 M${mid(2) - 5} ${sy + sh + 16} l5 -6 l5 6" stroke="${t.blue}" stroke-width="1.8"/>
    <path d="M${mid(2)} ${sy} V${sy - 34}" stroke="${t.decor}" stroke-width="1.5" stroke-dasharray="2 5"/>
  </svg>`;
  const [n, r, src, when, s, tone] = ROWS[0];
  return `${nav(t)}
  <h1 class="abs" style="left:${x0}px;top:142px;width:760px;font-size:76px;line-height:80px;letter-spacing:-.05em;font-weight:500">Know who needs you<br>before you reach out.</h1>
  <div class="abs" style="left:${W - x0 - 430}px;top:156px;width:430px">
    <p style="font-size:17px;line-height:1.55;color:${t.muted}">${LEAD}</p>
    <div style="display:flex;gap:10px;margin-top:26px">${ctas()}</div>
  </div>
  ${line}
  <div class="card abs" style="left:${sx(2) - 30}px;top:${sy - 34 - 74}px;width:${sw * 2 + 60}px;height:74px;padding:0 20px;display:flex;align-items:center;gap:14px">
    <div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:600">${n}</div><div style="font-size:12.5px;margin-top:3px;color:${t.muted};white-space:nowrap"><span style="color:${t[tone]}"><i class="dot"></i>${r}</span> · ${src} · ${when}</div></div>
    <div style="font-size:30px;font-weight:300;letter-spacing:-.03em;color:${t.good}">${s}</div>
  </div>
  ${STAGES.map(([nm, ct, ic], i) => `<div class="card abs" style="left:${sx(i)}px;top:${sy}px;width:${sw}px;height:${sh}px;padding:16px;border-radius:16px;${i === 2 ? `box-shadow:${t.sh},inset 0 0 0 1px ${t.blue}aa,0 0 30px -6px ${t.blue}88;` : ""}">
    <span style="width:32px;height:32px;border-radius:9px;background:${t.well};display:grid;place-items:center;color:${i === 2 ? t.blue : t.soft}">${ico(ic, 16)}</span>
    <div style="font-size:15px;font-weight:600;margin-top:14px">${nm}</div><div style="font-size:12px;color:${t.muted};margin-top:3px">${ct}</div></div>`).join("")}
  <div class="card abs" style="left:${ex}px;top:${ey}px;width:${ew}px;height:${eh}px;padding:0 24px;display:flex;align-items:center;gap:16px;box-shadow:${t.sh},inset 0 2px 0 ${t.blue},0 0 44px -8px ${t.blue}77">
    <span style="width:44px;height:44px;border-radius:12px;background:${t.action};color:#fff;display:grid;place-items:center">${ico(I.spark, 20)}</span>
    <div style="flex:1"><div style="font-size:18px;font-weight:600">Learning engine</div><div style="font-size:13px;color:${t.muted};margin-top:3px">Every reply, bounce and silence changes what it does next.</div></div>
    ${["Patterns found", "Rules updated", "Scores adjusted"].map((x) => `<span style="font-size:12.5px;color:${t.soft};padding:10px 14px;border-radius:10px;background:${t.well}">${x}</span>`).join("")}
  </div>
  <p class="abs note" style="left:${x0}px;top:${H - 40}px">An example workspace. Names and numbers are illustrative.</p>`;
}

const browser = await chromium.launch();
for (const [key, fn] of [["a", optionA], ["b", optionB], ["c", optionC]])
  for (const th of ["dark", "light"]) {
    const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    await p.setContent(`<!doctype html><html><head><style>${css(T[th])}</style></head><body>${fn(T[th])}</body></html>`);
    await p.screenshot({ path: `${out}-${key}-${th}.png` });
    await p.close();
  }
await browser.close();
