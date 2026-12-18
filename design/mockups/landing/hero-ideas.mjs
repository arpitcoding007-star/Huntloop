// Mockups only: three new hero ideas for when the loop moves down the page (owner, 10 Dec 2026:
// "3 great thoughtful hero section mockups ... think something creative"). Each hero tells one idea
// with one picture, and every company and number is an example.
//   1  The highlighter:  the source page, the sentence Huntloop found in it, and the draft that quotes it.
//   2  The seismograph:  a week of your market as one quiet line; six companies spike.
//   3  The sentence:     the headline *is* a lead, each part of it annotated with where it came from.
// Run from the repo root: node design/mockups/landing/hero-ideas.mjs
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const out = "design/mockups/landing/hero-idea";
const font = `@font-face{font-family:M;src:url(data:font/woff2;base64,${readFileSync("brochure/fonts/geist-latin.woff2").toString("base64")});font-weight:100 900}`;

const T = {
  dark: { ground: "#1c1c1c", card: "#262626", well: "#303030", line: "transparent", fg: "#f4f4f6", soft: "#cfcfd6", muted: "#93939c", decor: "#4a4a50",
    blue: "#4d7cff", action: "#3f63bd", mark: "rgba(77,124,255,.28)", hot: "#f87171", warm: "#fb923c", watch: "#2dd4bf", good: "#4ade80",
    sh: "inset 0 1px 0 rgba(255,255,255,.05), 0 24px 48px -24px rgba(0,0,0,.85)" },
  light: { ground: "#f7f7f5", card: "#ffffff", well: "#f1f2f4", line: "#e3e5e8", fg: "#121317", soft: "#33353b", muted: "#62646d", decor: "#c3c7cd",
    blue: "#1f58f0", action: "#1f58f0", mark: "rgba(31,88,240,.14)", hot: "#ae1b22", warm: "#9a4a06", watch: "#0f766e", good: "#0a6743",
    sh: "0 1px 2px rgba(20,28,40,.06), 0 24px 48px -26px rgba(20,28,40,.28)" },
};
const W = 1440, H = 900;

const ico = (d, s = 16, w = 1.8) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', check: '<path d="M5 12.5l4.5 4.5L19 7"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
};

const css = (t) => `${font}*{box-sizing:border-box;margin:0;padding:0}body{background:${t.ground};color:${t.fg};font-family:M,system-ui,sans-serif;-webkit-font-smoothing:antialiased;width:${W}px;height:${H}px;position:relative;overflow:hidden}
.abs{position:absolute}.dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:currentColor;margin-right:7px;vertical-align:1px}
.card{background:${t.card};box-shadow:${t.sh},0 0 0 1px ${t.line};border-radius:18px}
.btn{height:46px;padding:0 20px;border-radius:10px;display:inline-flex;align-items:center;gap:10px;font-size:15px;font-weight:600;white-space:nowrap}
.btn.p{background:${t.action};color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 1px 2px rgba(0,0,0,.3)}
.btn.q{background:${t.card};color:${t.fg};box-shadow:0 0 0 1px ${t.line},${t.sh}}
.sm{height:34px;padding:0 13px;font-size:13px;border-radius:8px;gap:7px}
.note{font-size:12px;color:${t.muted}}
.n{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:${t.blue};color:#fff;font-size:11px;font-weight:600;font-style:normal}
h1{font-weight:500;letter-spacing:-.05em}`;

const nav = (t) => `<div class="abs" style="left:96px;right:96px;top:0;height:76px;display:flex;align-items:center;justify-content:space-between">
  <div style="display:flex;align-items:center;gap:10px;font-weight:600;font-size:17px"><i style="width:14px;height:14px;border-radius:4px;background:${t.blue}"></i>Huntloop</div>
  <div style="display:flex;gap:34px;font-size:14px;color:${t.muted}"><span>How it works</span><span>What it does</span><span>FAQ</span><span>Who it's for</span></div>
  <div style="display:flex;gap:18px;align-items:center"><span style="font-size:14px;color:${t.muted}">Sign in</span><span class="btn p sm">Create a workspace</span></div>
</div>`;
const ctas = (second = "See how it works") => `<span class="btn p">Create a workspace ${ico(I.arrow, 15, 2.2)}</span><span class="btn q">${ico(I.down, 15, 2)}${second}</span>`;
const illus = (style) => `<p class="abs note" style="${style}">An example workspace. Names, dates and numbers are illustrative.</p>`;

/* Draws a curved connector between two elements once the page has laid out: [data-a] → [data-b]. */
const wire = (t) => `<svg id="wires" class="abs" style="left:0;top:0;pointer-events:none" width="${W}" height="${H}" fill="none"></svg>
<script>
for (const [a, b, side] of [["hl", "why", "r"], ["why", "draft", "l"]]) {
  const A = document.querySelector('[data-a="' + a + '"]'); const B = document.querySelector('[data-b="' + b + '"]');
  if (!A || !B) continue;
  const rs = A.getClientRects(), ra = rs[rs.length - 1], rb = B.getBoundingClientRect();
  const x1 = side === "r" ? ra.right + 4 : ra.left + 28, y1 = side === "r" ? ra.top + ra.height / 2 : ra.bottom;
  const x2 = side === "r" ? rb.left + 40 : rb.left + 28, y2 = rb.top;
  const d = side === "r" ? "M" + x1 + " " + y1 + " C" + (x1 + 90) + " " + y1 + " " + x2 + " " + (y2 - 70) + " " + x2 + " " + (y2 - 4)
                         : "M" + x1 + " " + y1 + " C" + x1 + " " + (y1 + 40) + " " + x2 + " " + (y2 - 40) + " " + x2 + " " + (y2 - 4);
  document.getElementById("wires").insertAdjacentHTML("beforeend",
    '<path d="' + d + '" stroke="${t.blue}" stroke-width="1.6" stroke-dasharray="3 5" stroke-linecap="round"/>' +
    '<circle cx="' + x1 + '" cy="' + y1 + '" r="3.5" fill="${t.blue}"/><circle cx="' + x2 + '" cy="' + (y2 - 4) + '" r="3.5" fill="${t.blue}"/>');
}
</script>`;

/* 1  The highlighter. Left: the promise. Right: three layers of evidence, staggered like papers on a desk:
      the company's own page with one sentence marked, the reason Huntloop wrote down, and the draft that quotes it. */
function idea1(t) {
  const lx = 96;
  return `${nav(t)}
  <h1 class="abs" style="left:${lx}px;top:150px;width:560px;font-size:62px;line-height:66px">Every first message starts from something true.</h1>
  <p class="abs" style="left:${lx}px;top:386px;width:500px;font-size:18px;line-height:1.55;color:${t.muted}">Huntloop reads the market for you, marks the sentence that makes a company worth writing to, and drafts a first message that quotes it. You approve every one.</p>
  <div class="abs" style="left:${lx}px;top:506px;display:flex;gap:10px">${ctas()}</div>
  <div class="abs" style="left:${lx}px;top:620px;display:flex;flex-direction:column;gap:14px;font-size:14px;color:${t.soft}">
    ${[["1", "Found on the company's own page, with the link"], ["2", "Dated, so you know it is still news"], ["3", "Sent only after you press Approve"]].map(([n, s]) => `<span style="display:flex;align-items:center;gap:12px"><i class="n">${n}</i>${s}</span>`).join("")}
  </div>

  <div class="card abs" style="left:700px;top:112px;width:540px;padding:0 0 26px;overflow:hidden">
    <div style="display:flex;align-items:center;gap:10px;padding:14px 20px;background:${t.well};font-size:12.5px;color:${t.muted}">
      <span style="display:flex;gap:6px">${[0, 1, 2].map(() => `<i style="width:9px;height:9px;border-radius:50%;background:${t.decor}"></i>`).join("")}</span>
      <span style="margin-left:8px;display:flex;align-items:center;gap:7px">${ico(I.globe, 13)}halden.com/careers/head-of-finance</span>
      <span style="margin-left:auto">Read 3 days ago</span>
    </div>
    <div style="padding:24px 28px 0">
      <div style="font-size:12px;color:${t.muted}">Halden Health · London · Full time</div>
      <div style="font-size:24px;font-weight:600;letter-spacing:-.02em;margin-top:6px">Head of Finance</div>
      <p style="font-size:14px;line-height:1.75;color:${t.muted};margin-top:14px">We're a 140-person clinic network growing into four new cities this year. You'll report to the CEO and lead a team of three.
      <span data-a="hl" style="color:${t.fg};background:${t.mark};box-shadow:inset 0 -2px 0 ${t.blue};padding:1px 2px;border-radius:3px">Your first job is to take our month-end close off spreadsheets and onto a real system.</span>
      After that, you'll build the forecasting the board keeps asking for.</p>
      <div style="margin-top:16px;display:flex;flex-direction:column;gap:9px">${[92, 78, 85].map((w) => `<i style="display:block;height:7px;width:${w}%;border-radius:4px;background:${t.well}"></i>`).join("")}</div>
    </div>
  </div>

  <div class="card abs" data-b="why" data-a="why" style="left:880px;top:470px;width:460px;padding:18px 20px">
    <div style="display:flex;align-items:center;gap:12px">
      <div style="flex:1"><div style="font-size:12px;color:${t.muted}">Why now</div><div style="font-size:16px;font-weight:600;margin-top:4px">Replacing spreadsheet close with a real system</div></div>
      <div style="text-align:right"><div style="font-size:34px;font-weight:300;letter-spacing:-.04em;line-height:1;color:${t.good}">92</div><div style="font-size:11.5px;color:${t.good};margin-top:2px">Strong fit</div></div>
    </div>
    <div style="font-size:12.5px;color:${t.muted};margin-top:10px"><span style="color:${t.hot}"><i class="dot"></i>Hiring a Head of Finance</span> · Job post · 3 days ago</div>
  </div>

  <div class="card abs" data-b="draft" style="left:760px;top:640px;width:520px;padding:18px 20px">
    <div style="font-size:12px;color:${t.muted}">Draft to Maya Chen, incoming Head of Finance</div>
    <p style="font-size:14.5px;line-height:1.6;color:${t.soft};margin-top:8px">Hi Maya, saw Halden wants <span style="color:${t.fg};box-shadow:inset 0 -2px 0 ${t.blue}">the month-end close off spreadsheets</span>. We moved two clinic groups your size in under a quarter…</p>
    <div style="display:flex;align-items:center;gap:10px;margin-top:14px"><span style="font-size:12px;color:${t.muted};margin-right:auto">Quotes 1 sourced fact · waiting for you</span><span class="btn q sm">Edit</span><span class="btn p sm">${ico(I.check, 14, 2.2)}Approve</span></div>
  </div>
  ${wire(t)}
  ${illus(`left:${lx}px;top:${H - 40}px`)}`;
}

/* 2  The seismograph. Most of the market is a quiet line; six companies spike on the day something happened.
      The best one is opened into a small card. Days run left to right, ending today. */
function idea2(t) {
  const x0 = 120, x1 = 1320, base = 770, step = 170;
  const events = [
    [7, "Kestrel Freight", "Moving off its old ERP", "Job post", 79, "watch"],
    [6, "Norland Studio", "Hiring two accountants", "Job post", 76, "warm"],
    [5, "Brightwell Labs", "Opened a Berlin office", "News", 84, "warm"],
    [4, "Tallis Group", "Named a new CRO", "Company blog", 88, "warm"],
    [3, "Halden Health", "Hiring a Head of Finance", "Job post", 92, "hot"],
    [0.55, "Orbitline", "Raised a Series B", "Press release", 90, "hot"],
  ];
  const xAt = (d) => x1 - d * step;
  // Quiet noise everywhere, a sharp spike at each event. Deterministic so screenshots match run to run.
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
  const spikeY = (x) => { let y = 0; for (const [d, , , , s] of events) { const dx = x - xAt(d); y -= Math.exp(-(dx * dx) / 90) * (s - 55) * 5.2; } return y; };
  const pts = []; for (let x = x0; x <= x1; x += 4) pts.push([x, base + rnd() * 9 + spikeY(x)]);
  const path = "M" + pts.map(([x, y]) => `${x} ${y.toFixed(1)}`).join(" L");
  const area = `${path} L${x1} ${base + 40} L${x0} ${base + 40} Z`;
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Today"];
  const peakY = (d) => base + spikeY(xAt(d));
  return `${nav(t)}
  <h1 class="abs" style="left:0;right:0;top:140px;text-align:center;font-size:72px;line-height:76px">Most of your market is quiet.<br><span style="color:${t.blue}">Huntloop hears who just moved.</span></h1>
  <p class="abs" style="left:${(W - 660) / 2}px;width:660px;top:318px;text-align:center;font-size:18px;line-height:1.5;color:${t.muted}">It watches every company you could sell to, and tells you the day one of them hires, raises, moves or changes, with the source and a first message ready.</p>
  <div class="abs" style="left:0;right:0;top:410px;display:flex;justify-content:center;gap:10px">${ctas()}</div>

  <svg class="abs" style="left:0;top:0" width="${W}" height="${H}" fill="none">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.blue}" stop-opacity=".16"/><stop offset="1" stop-color="${t.blue}" stop-opacity="0"/></linearGradient>
      <linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="${t.decor}" stop-opacity="0"/><stop offset=".08" stop-color="${t.decor}"/><stop offset=".86" stop-color="${t.blue}"/><stop offset="1" stop-color="${t.blue}"/></linearGradient></defs>
    <path d="${area}" fill="url(#g)"/>
    <path d="${path}" stroke="url(#fade)" stroke-width="1.6" stroke-linejoin="round"/>
    <line x1="${x1}" y1="${base - 260}" x2="${x1}" y2="${base + 24}" stroke="${t.blue}" stroke-width="1.4" stroke-dasharray="2 5"/>
    <circle cx="${x1}" cy="${pts[pts.length - 1][1]}" r="5" fill="${t.blue}"/><circle cx="${x1}" cy="${pts[pts.length - 1][1]}" r="11" fill="${t.blue}" opacity=".2"/>
    ${events.map(([d, , , , , tone]) => `<circle cx="${xAt(d)}" cy="${peakY(d)}" r="5" fill="${t[tone]}" stroke="${t.ground}" stroke-width="3"/>`).join("")}
  </svg>
  ${days.map((d, i) => `<span class="abs" style="left:${xAt(7 - i) - 30}px;width:60px;text-align:center;top:${base + 30}px;font-size:12px;color:${d === "Today" ? t.blue : t.muted};font-weight:${d === "Today" ? 600 : 400}">${d}</span>`).join("")}
  ${events.map(([d, n, r, src, s, tone]) => {
    const x = xAt(d), y = peakY(d);
    if (n === "Halden Health") return `<div class="card abs" style="left:${x + 18}px;top:${y - 30}px;width:250px;padding:14px 16px">
      <div style="display:flex;align-items:baseline;justify-content:space-between"><span style="font-size:14.5px;font-weight:600">${n}</span><span style="font-size:24px;font-weight:300;letter-spacing:-.03em;color:${t.good}">${s}</span></div>
      <div style="font-size:12.5px;color:${t.muted};margin-top:2px"><span style="color:${t[tone]}"><i class="dot"></i>${r}</span></div>
      <div style="display:flex;align-items:center;gap:8px;margin-top:12px"><span style="font-size:11.5px;color:${t.muted};margin-right:auto">${src} · draft ready</span><span class="btn p sm" style="height:30px">Open</span></div></div>`;
    return `<div class="abs" style="left:${x - 80}px;width:160px;top:${y - 52}px;text-align:center">
      <div style="font-size:13px;font-weight:600">${n}</div><div style="font-size:11.5px;color:${t.muted};margin-top:2px;white-space:nowrap">${r}</div></div>`;
  }).join("")}
  ${illus(`left:0;right:0;text-align:center;top:${H - 40}px`).replace("An example", "1,000 companies watched, six moved. An example")}`;
}

/* 3  The sentence. The headline is a real lead, written as plain English. Each part is underlined and
      numbered, and the margin says where that part came from. Round dots under it page through other leads. */
function idea3(t) {
  const lx = 96;
  const tok = (n, s, after = "") => `<span style="white-space:nowrap"><span style="box-shadow:inset 0 -5px 0 ${t.mark}, inset 0 -2px 0 ${t.blue};position:relative">${s}</span>${after}<span class="n" style="display:inline-flex;align-items:center;justify-content:center;vertical-align:top;margin:10px 0 0 6px;width:22px;height:22px;font-size:12px;letter-spacing:0">${n}</span></span>`;
  return `${nav(t)}
  <div class="abs" style="left:${lx}px;top:132px;font-size:14px;color:${t.muted};display:flex;align-items:center;gap:10px"><i class="dot" style="color:${t.hot};margin:0"></i>One of six leads in an example workspace this week</div>
  <h1 class="abs" style="left:${lx}px;top:172px;width:1248px;font-size:58px;line-height:84px;letter-spacing:-.045em">
    ${tok(1, "Halden Health")} is ${tok(2, "hiring a Head of Finance", ".")} They posted it ${tok(3, "3 days ago", ".")} ${tok(4, "Maya Chen")} is the one to write to.
  </h1>
  <div class="abs" style="left:${lx}px;right:96px;top:500px;display:grid;grid-template-columns:repeat(4,1fr);gap:40px">
    ${[["1", "Fits what you sell", "A 140-person clinic network, growing. Scores 92 of 100."],
      ["2", "A reason, with its source", "Their own careers page, linked, not a guess."],
      ["3", "Still news", "Dated, so you write while it matters."],
      ["4", "The right person", "Work email checked before anything is drafted."]].map(([n, a, b]) => `<div>
      <div style="display:flex;align-items:center;gap:10px;font-size:15px;font-weight:600"><i class="n">${n}</i>${a}</div>
      <div style="font-size:13.5px;line-height:1.55;color:${t.muted};margin-top:8px;padding-left:30px">${b}</div></div>`).join("")}
  </div>
  <div class="abs" style="left:${lx}px;right:96px;top:680px;display:flex;align-items:center;gap:28px">
    <div style="display:flex;gap:10px">${ctas("See the other five")}</div>
    <p style="font-size:15px;line-height:1.5;color:${t.muted};max-width:460px">That sentence is a lead. Huntloop writes them for you every week, and drafts the first message for you to approve.</p>
    <div style="margin-left:auto;display:flex;gap:8px;align-items:center">${[1, 0, 0, 0, 0, 0].map((on) => `<i style="width:${on ? 9 : 7}px;height:${on ? 9 : 7}px;border-radius:50%;background:${on ? t.blue : t.decor}"></i>`).join("")}</div>
  </div>
  ${illus(`left:${lx}px;top:${H - 40}px`)}`;
}

const browser = await chromium.launch();
for (const [key, fn] of [["1-highlighter", idea1], ["2-seismograph", idea2], ["3-sentence", idea3]])
  for (const th of ["dark", "light"]) {
    const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    await p.setContent(`<!doctype html><html><head><style>${css(T[th])}</style></head><body>${fn(T[th])}</body></html>`);
    await p.waitForTimeout(150);
    await p.screenshot({ path: `${out}-${key}-${th}.png` });
    await p.close();
  }
await browser.close();
console.log("ok");
