// Mockups only: three more heroes that move (owner, 10 Dec 2026: "motion, show how they animate, a 3D or
// isometric look, and one from your thought"). Each is a self-contained HTML file that plays in a browser
// (press T to switch theme, ?theme=light also works; reduced motion shows the finished state), plus a
// storyboard PNG of key frames.
//   4  The catch:   everything your market publishes streams past; Huntloop catches one moment and the
//                   card lives its whole life: scored, a person, a draft typed, approved, a reply, a lesson.
//   5  The city:    the market as an isometric town; a scan ripples out from your desk, six buildings
//                   light up and send their reasons to your approval queue.
//   6  What Maya sees: the recipient's inbox, split by a slider: the usual guess vs. Huntloop's reason.
// Run from the repo root: node design/mockups/landing/hero-motion.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const dir = "design/mockups/landing/motion";
mkdirSync(dir, { recursive: true });
const font = `@font-face{font-family:M;src:url(data:font/woff2;base64,${readFileSync("brochure/fonts/geist-latin.woff2").toString("base64")});font-weight:100 900}`;

const theme = `
:root[data-theme=dark]{--ground:#1c1c1c;--card:#262626;--well:#303030;--line:transparent;--fg:#f4f4f6;--soft:#cfcfd6;--muted:#93939c;--decor:#4a4a50;
 --blue:#4d7cff;--action:#3f63bd;--mark:rgba(77,124,255,.28);--hot:#f87171;--warm:#fb923c;--watch:#2dd4bf;--good:#4ade80;
 --sh:inset 0 1px 0 rgba(255,255,255,.05),0 24px 48px -24px rgba(0,0,0,.85);
 --bt:#3a3a40;--bl:#2b2b30;--br:#232327;--pt:#262628;--pl:#1f1f21;--pr:#18181a;--lit:#2f4fb8;--edge:rgba(255,255,255,.05)}
:root[data-theme=light]{--ground:#f7f7f5;--card:#ffffff;--well:#f1f2f4;--line:#e3e5e8;--fg:#121317;--soft:#33353b;--muted:#62646d;--decor:#c3c7cd;
 --blue:#1f58f0;--action:#1f58f0;--mark:rgba(31,88,240,.14);--hot:#ae1b22;--warm:#9a4a06;--watch:#0f766e;--good:#0a6743;
 --sh:0 1px 2px rgba(20,28,40,.06),0 24px 48px -26px rgba(20,28,40,.28);
 --bt:#ffffff;--bl:#e4e7ec;--br:#d3d7de;--pt:#eceef1;--pl:#dfe2e6;--pr:#d2d6dc;--lit:#dbe5ff;--edge:rgba(20,28,40,.08)}
${font}
*{box-sizing:border-box;margin:0;padding:0}
html,body{height:100%;background:var(--ground);overflow:hidden}
body{color:var(--fg);font-family:M,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
#s{position:absolute;left:50%;top:50%;width:1440px;height:900px;transform-origin:center}
.abs{position:absolute}.dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:currentColor;margin-right:7px;vertical-align:1px}
.card{background:var(--card);box-shadow:var(--sh),0 0 0 1px var(--line);border-radius:18px}
.btn{height:46px;padding:0 20px;border-radius:10px;display:inline-flex;align-items:center;gap:10px;font-size:15px;font-weight:600;white-space:nowrap}
.btn.p{background:var(--action);color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 1px 2px rgba(0,0,0,.3)}
.btn.q{background:var(--card);color:var(--fg);box-shadow:0 0 0 1px var(--line),var(--sh)}
.sm{height:34px;padding:0 13px;font-size:13px;border-radius:8px;gap:7px}
.note{font-size:12px;color:var(--muted)}
.n{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--decor);color:#fff;font-size:11px;font-weight:600;font-style:normal;transition:background .3s}
.n.on{background:var(--blue)}
h1{font-weight:500;letter-spacing:-.05em}
.av{width:34px;height:34px;border-radius:50%;background:var(--well);display:grid;place-items:center;font-size:12px;font-weight:600;color:var(--soft);flex:none}`;

const ico = (d, s = 16, w = 1.8) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', check: '<path d="M5 12.5l4.5 4.5L19 7"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
  reply: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 016 6v4"/>', lr: '<path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/>',
};
const nav = `<div class="abs" style="left:96px;right:96px;top:0;height:76px;display:flex;align-items:center;justify-content:space-between">
  <div style="display:flex;align-items:center;gap:10px;font-weight:600;font-size:17px"><i style="width:14px;height:14px;border-radius:4px;background:var(--blue)"></i>Huntloop</div>
  <div style="display:flex;gap:34px;font-size:14px;color:var(--muted)"><span>How it works</span><span>What it does</span><span>FAQ</span><span>Who it's for</span></div>
  <div style="display:flex;gap:18px;align-items:center"><span style="font-size:14px;color:var(--muted)">Sign in</span><span class="btn p sm">Create a workspace</span></div>
</div>`;
const ctas = (second = "See how it works") => `<span class="btn p">Create a workspace ${ico(I.arrow, 15, 2.2)}</span><span class="btn q">${ico(I.down, 15, 2)}${second}</span>`;

/* Shared clock: frame(t) draws the picture at t seconds into the loop; T is total time. window.__at(t)
   freezes it for screenshots. The stage scales to fit any window. */
const runtime = (loop, hold) => `
const Q = new URLSearchParams(location.search), R = document.documentElement;
R.dataset.theme = Q.get("theme") || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
addEventListener("keydown", (e) => { if (e.key === "t" || e.key === "T") R.dataset.theme = R.dataset.theme === "dark" ? "light" : "dark"; });
const S = document.getElementById("s");
const fit = () => { const k = Math.min(innerWidth / 1440, innerHeight / 900); S.style.transform = "translate(-50%,-50%) scale(" + k + ")"; S.dataset.k = k; };
fit(); addEventListener("resize", fit);
const clamp = (x) => Math.max(0, Math.min(1, x)), seg = (t, a, b) => clamp((t - a) / (b - a)), lerp = (a, b, x) => a + (b - a) * x;
const ease = (x) => 1 - Math.pow(1 - x, 3), inout = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const local = (el) => { const r = el.getBoundingClientRect(), s = S.getBoundingClientRect(), k = +S.dataset.k; return { x: (r.left - s.left) / k, y: (r.top - s.top) / k, w: r.width / k, h: r.height / k }; };
window.__freeze = false; window.__at = (t) => { window.__freeze = true; frame(t, t); };
const start = performance.now();
const tick = (now) => { if (!window.__freeze) { const T = (now - start) / 1000; frame(T % ${loop}, T); } requestAnimationFrame(tick); };
addEventListener("load", () => { if (matchMedia("(prefers-reduced-motion: reduce)").matches) frame(${hold}, ${hold}); else requestAnimationFrame(tick); });`;

const page = (title, body, script, loop, hold) => `<!doctype html><html lang="en" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><style>${theme}</style></head><body><div id="s">${body}</div><script>${runtime(loop, hold)}\n${script}</script></body></html>`;

/* ───────────── 4  The catch ───────────── */
const FRAGS = [
  ["Webinar", "Norland Studio", "Hosting a design talk"], ["News", "Kestrel Freight", "New warehouse in Leeds"], ["Award", "Pell & Co", "Best workplace 2026"],
  ["Job post", "Brightwell Labs", "Hiring a sales intern"], ["Blog", "Tallis Group", "Named a new CRO"], ["Press", "Orbitline", "Raised a Series B"],
  ["Podcast", "Fenwick Dental", "CEO interview"], ["Job post", "Arden Logistics", "Hiring drivers"], ["News", "Quill Analytics", "New logo"],
];
const DRAFT = "Hi Maya, congratulations on the new role. Your job post says month-end still runs on spreadsheets. We moved two clinic groups your size off them in under a quarter. Worth a short call?";
const catchBody = `${nav}
<h1 class="abs" style="left:0;right:0;top:112px;text-align:center;font-size:64px;line-height:68px">Catch the moment<br>a company needs you.</h1>
<p class="abs" style="left:${(1440 - 680) / 2}px;width:680px;top:268px;text-align:center;font-size:18px;line-height:1.5;color:var(--muted)">Huntloop listens to everything your market publishes, catches the one moment worth a message, writes it, and waits for your yes.</p>
<div class="abs" style="left:0;right:0;top:350px;display:flex;justify-content:center;gap:10px">${ctas()}</div>

<div class="abs" style="left:96px;right:96px;top:452px;display:grid;grid-template-columns:360px 1fr 354px;gap:64px;font-size:13px;color:var(--muted)">
  <span style="display:flex;align-items:center;gap:10px"><i class="n" id="c1">1</i>Everything that happens</span>
  <span style="display:flex;align-items:center;gap:10px"><i class="n" id="c2">2</i>The one worth writing to</span>
  <span style="display:flex;align-items:center;gap:10px"><i class="n" id="c3">3</i>What comes back</span>
</div>

<div class="abs" style="left:96px;top:490px;width:360px;height:370px;overflow:hidden;-webkit-mask:linear-gradient(transparent,#000 18%,#000 80%,transparent);mask:linear-gradient(transparent,#000 18%,#000 80%,transparent)">
  ${FRAGS.map(([k, c, r]) => `<div class="frag abs" style="left:0;top:0;width:330px;height:54px;padding:9px 14px;border-radius:12px;background:var(--card);box-shadow:0 0 0 1px var(--line);opacity:.5">
    <div style="font-size:13px;font-weight:600">${c}</div><div style="font-size:12px;color:var(--muted);margin-top:2px">${k} · ${r}</div></div>`).join("")}
  <div id="hf" class="abs" style="left:0;top:0;width:330px;height:54px;padding:9px 14px;border-radius:12px;background:var(--card);box-shadow:var(--sh),0 0 0 1px var(--line)">
    <div style="font-size:13px;font-weight:600">Halden Health</div><div style="font-size:12px;color:var(--muted);margin-top:2px"><span style="color:var(--hot)"><i class="dot"></i>Job post</span> · Hiring a Head of Finance</div></div>
</div>

<div id="lc" class="card abs" style="left:520px;top:486px;width:440px;height:372px;padding:20px 22px">
  <div style="display:flex;align-items:center;gap:14px">
    <div style="width:40px;height:40px;border-radius:11px;background:var(--well);display:grid;place-items:center;font-weight:600">H</div>
    <div style="flex:1"><div style="font-size:16px;font-weight:600">Halden Health</div><div style="font-size:12.5px;color:var(--muted);margin-top:2px"><span style="color:var(--hot)"><i class="dot"></i>Hiring a Head of Finance</span> · Job post · 3 days ago</div></div>
    <div style="text-align:right"><div id="sc" style="font-size:34px;font-weight:300;letter-spacing:-.04em;line-height:1;color:var(--good)">0</div><div style="font-size:11px;color:var(--muted);margin-top:3px">fit</div></div>
  </div>
  <div style="height:4px;border-radius:2px;background:var(--well);margin-top:14px"><i id="sb" style="display:block;height:100%;width:0;border-radius:2px;background:var(--good)"></i></div>
  <div id="pp" style="display:flex;align-items:center;gap:12px;margin-top:16px">
    <span class="av">MC</span><div style="flex:1"><div style="font-size:14px;font-weight:600">Maya Chen</div><div style="font-size:12px;color:var(--muted)">Incoming Head of Finance</div></div>
    <span style="font-size:12px;color:var(--good);display:flex;align-items:center;gap:5px">${ico(I.check, 13, 2.2)}Email checked</span>
  </div>
  <div id="dr" style="margin-top:14px;padding:12px 14px;border-radius:12px;background:var(--well);height:124px">
    <div style="font-size:11.5px;color:var(--muted)">Draft · written from 1 sourced fact</div>
    <div style="font-size:13.5px;line-height:1.5;color:var(--soft);margin-top:5px"><span id="dt"></span><i id="cr" style="display:inline-block;width:2px;height:15px;background:var(--blue);vertical-align:-3px;margin-left:1px"></i></div>
  </div>
  <div style="display:flex;align-items:center;margin-top:14px"><span id="st" style="font-size:12px;color:var(--muted);margin-right:auto">Waiting for you</span><span id="ab" class="btn p sm" style="transition:background .2s">${ico(I.check, 14, 2.2)}<span id="abt">Approve</span></span></div>
</div>

<div class="abs" style="left:1024px;top:490px;width:320px">
  <div id="sr" style="display:flex;align-items:center;gap:10px;font-size:13px;color:var(--soft);padding:4px 2px">${ico(I.mail, 16)}Sent to Maya Chen · Tue 9:14</div>
  <div id="rp" class="card" style="margin-top:16px;padding:16px 18px">
    <div style="display:flex;align-items:center;gap:10px"><span class="av">MC</span><div><div style="font-size:13.5px;font-weight:600">Maya Chen replied</div><div style="font-size:11.5px;color:var(--muted)">Tue 11:02</div></div></div>
    <p style="font-size:13.5px;line-height:1.5;color:var(--soft);margin-top:10px">Good timing. We're choosing a system this month. Does Thursday work?</p>
  </div>
  <div id="le" class="card" style="margin-top:14px;padding:14px 18px;display:flex;align-items:center;gap:12px">
    <span style="width:34px;height:34px;border-radius:10px;background:var(--action);color:#fff;display:grid;place-items:center;flex:none">${ico(I.spark, 17)}</span>
    <div style="flex:1"><div style="font-size:13px;font-weight:600">Learning engine</div><div style="font-size:12px;color:var(--muted);margin-top:2px">Finance-lead job posts now rank higher</div></div>
    <b style="color:var(--good);font-weight:600;font-size:14px">+4</b>
  </div>
</div>
<div id="ev" class="abs" style="left:0;top:0;color:var(--blue)">${ico(I.mail, 20)}</div>
<svg id="cu" class="abs" style="left:0;top:0" width="22" height="26" viewBox="0 0 22 26"><path d="M2 2l18 11-8 1.5L8 23z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg>
<p class="abs note" style="left:96px;top:868px">An example workspace. Names, dates and numbers are illustrative.</p>`;

const catchScript = `
const frags = [...document.querySelectorAll(".frag")], hf = $("#hf"), DRAFT = ${JSON.stringify(DRAFT)};
function $(s) { return document.querySelector(s); }
const show = (el, o, dy = 0) => { el.style.opacity = o; el.style.transform = "translateY(" + (1 - o) * dy + "px)"; };
let btn;
function frame(t, T) {
  btn = btn || local($("#ab"));
  frags.forEach((el, i) => { const y = (((i * 74 - T * 22) % 666) + 666) % 666 - 70; el.style.transform = "translateY(" + y + "px)"; });
  const out = 1 - seg(t, 10.2, 10.9);
  // Halden rises through the stream, is caught (blue ring), and slides across into the card.
  const hy = lerp(380, 150, ease(seg(t, 0, 1.5))), hx = ease(seg(t, 1.7, 2.4)) * 420;
  hf.style.transform = "translate(" + hx + "px," + hy + "px) scale(" + (1 + 0.04 * seg(t, 0.9, 1.3)) + ")";
  hf.style.opacity = seg(t, 0, 0.4) * (1 - seg(t, 2.0, 2.4));
  hf.style.boxShadow = "var(--sh),0 0 0 " + (seg(t, 0.9, 1.3) * 2) + "px var(--blue),0 0 " + (seg(t, 0.9, 1.3) * 30) + "px -4px var(--blue)";
  const c = ease(seg(t, 1.9, 2.5));
  $("#lc").style.opacity = c * out; $("#lc").style.transform = "translateX(" + (1 - c) * -50 + "px)";
  const s = ease(seg(t, 2.5, 3.4)); $("#sc").textContent = Math.round(92 * s); $("#sb").style.width = 92 * s + "%";
  show($("#pp"), seg(t, 3.4, 3.9), 8); show($("#dr"), seg(t, 3.8, 4.1), 8);
  const ty = seg(t, 4.1, 6.3); $("#dt").textContent = DRAFT.slice(0, Math.floor(DRAFT.length * ty));
  $("#cr").style.opacity = ty > 0 && ty < 1 ? 1 : (t > 4.1 && t < 7.3 && Math.floor(t * 2.5) % 2 ? 1 : 0);
  // The cursor comes in, presses Approve.
  const m = inout(seg(t, 6.4, 7.2)), cx = lerp(1180, btn.x + btn.w * 0.55, m), cy = lerp(890, btn.y + btn.h * 0.6, m);
  const press = t > 7.25 && t < 7.45 ? 0.82 : 1;
  $("#cu").style.opacity = seg(t, 6.2, 6.5) * (1 - seg(t, 8.0, 8.4));
  $("#cu").style.transform = "translate(" + cx + "px," + cy + "px) scale(" + press + ")";
  const ok = t > 7.35 && t < 10.9;
  $("#ab").style.background = ok ? "var(--good)" : ""; $("#abt").textContent = ok ? "Approved" : "Approve";
  $("#ab").style.transform = t > 7.25 && t < 7.45 ? "scale(.95)" : "";
  $("#st").textContent = ok ? "Approved by you · sending" : "Waiting for you";
  // The envelope flies to the right; the reply and the lesson come back.
  const e = inout(seg(t, 7.5, 8.2)), ex = lerp(btn.x + 10, 1026, e), ey = lerp(btn.y, 494, e) - Math.sin(e * Math.PI) * 70;
  $("#ev").style.opacity = t > 7.5 && t < 8.25 ? 1 : 0; $("#ev").style.transform = "translate(" + ex + "px," + ey + "px)";
  show($("#sr"), seg(t, 8.1, 8.4) * out, 6); show($("#rp"), seg(t, 8.8, 9.3) * out, 14); show($("#le"), seg(t, 9.5, 9.9) * out, 14);
  $("#c1").classList.toggle("on", t < 2.2); $("#c2").classList.toggle("on", t >= 2.2 && t < 8.1); $("#c3").classList.toggle("on", t >= 8.1);
}`;

/* ───────────── 5  The city ───────────── */
const cityBody = `${nav}
<h1 class="abs" style="left:96px;top:176px;width:520px;font-size:64px;line-height:68px">Your market, lit up when someone needs you.</h1>
<p class="abs" style="left:96px;top:410px;width:470px;font-size:18px;line-height:1.55;color:var(--muted)">Every company you could sell to sits on one map. Huntloop scans it all week, and the moment one hires, raises or moves, its reason lands on your desk with a draft.</p>
<div class="abs" style="left:96px;top:540px;display:flex;gap:10px">${ctas()}</div>
<div class="abs" style="left:96px;top:650px;display:flex;gap:56px">
  <div><div style="font-size:40px;font-weight:300;letter-spacing:-.04em;line-height:1">1,000</div><div style="font-size:13px;color:var(--muted);margin-top:8px">companies on the map</div></div>
  <div><div id="cnt" style="font-size:40px;font-weight:300;letter-spacing:-.04em;line-height:1;color:var(--blue)">0</div><div style="font-size:13px;color:var(--muted);margin-top:8px">lit up this week</div></div>
</div>
<svg id="city" class="abs" style="left:0;top:0;overflow:visible" width="1440" height="900"></svg>
<div id="labels"></div>
<div id="desk" class="abs" style="text-align:center;width:240px"><div style="font-size:13px;font-weight:600">Your approval queue</div><div style="font-size:12px;color:var(--muted);margin-top:2px"><span id="dq">0</span> drafts waiting for you</div></div>
<p class="abs note" style="left:96px;top:868px">An example workspace. Names and numbers are illustrative.</p>`;

const cityScript = `
const $ = (s) => document.querySelector(s);
const s = 52, ox = 1010, oy = 270;
const P = (gx, gy, z = 0) => [ox + (gx - gy) * s * 0.866, oy + (gx + gy) * s * 0.5 - z * s];
const pts = (a) => a.map((p) => p.join(",")).join(" ");
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const SIG = { "2,2": ["Halden Health", "Hiring a Head of Finance", "hot", 1, -110], "1,0": ["Orbitline", "Raised a Series B", "hot", 1, 0], "4,1": ["Tallis Group", "Named a new CRO", "warm", 1, 110],
  "0,4": ["Kestrel Freight", "Moving off its old ERP", "watch", 0], "5,3": ["Brightwell Labs", "Opened a Berlin office", "warm", 0], "3,5": ["Norland Studio", "Hiring two accountants", "warm", 0] };
const N = 6, DC = [7.25, 7.25];
const box = (x0, y0, x1, y1, h, cls, z0 = 0) => '<polygon class="' + cls + ' l" points="' + pts([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, h), P(x0, y1, h)]) + '"/>' +
  '<polygon class="' + cls + ' r" points="' + pts([P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, h), P(x1, y0, h)]) + '"/>' +
  '<polygon class="' + cls + ' t" points="' + pts([P(x0, y0, h), P(x1, y0, h), P(x1, y1, h), P(x0, y1, h)]) + '"/>';
const B = [];
for (let gx = 0; gx < N; gx++) for (let gy = 0; gy < N; gy++) {
  const sig = SIG[gx + "," + gy], h = sig ? 1.2 + rnd() * 0.5 : 0.35 + rnd() * 1.25, i = 0.16;
  B.push({ gx, gy, h, sig, d: Math.hypot(gx + 0.5 - DC[0], gy + 0.5 - DC[1]), svg: box(gx + i, gy + i, gx + 1 - i, gy + 1 - i, h, "b") });
}
B.sort((a, b) => a.gx + a.gy - (b.gx + b.gy));
let html = '<style>.b.t{fill:var(--bt)}.b.l{fill:var(--bl)}.b.r{fill:var(--br)}.pl.t{fill:var(--pt)}.pl.l{fill:var(--pl)}.pl.r{fill:var(--pr)}polygon{stroke:var(--edge);stroke-width:1;stroke-linejoin:round;transition:fill .4s}.on .b.t{fill:var(--lit)}.dk.t{fill:var(--action)}.dk.l{fill:var(--bl)}.dk.r{fill:var(--br)}.env.t{fill:var(--card)}.env.l,.env.r{fill:var(--decor)}</style>';
html += box(-0.35, -0.35, N + 0.35, N + 0.35, 0, "pl", -0.28);
html += box(DC[0] - 0.9, DC[1] - 0.9, DC[0] + 0.9, DC[1] + 0.9, 0, "pl", -0.28);
html += '<clipPath id="cz"><rect x="680" y="80" width="760" height="780"/></clipPath><g clip-path="url(#cz)"><ellipse id="rad" fill="none" stroke="var(--blue)" stroke-width="1.6"/><ellipse id="rad2" fill="var(--blue)" opacity=".06"/></g>';
B.forEach((b, k) => { b.k = k; html += '<g id="b' + k + '">' + b.svg + '</g>'; });
html += box(DC[0] - 0.62, DC[1] - 0.62, DC[0] + 0.62, DC[1] + 0.62, 0.32, "dk") + '<g id="env"></g><g id="arcs"></g><g id="bcn"></g>';
$("#city").innerHTML = html;
const SIGS = B.filter((b) => b.sig);
let arcs = "", bcn = "", labels = "";
SIGS.forEach((b, j) => {
  const top = P(b.gx + 0.5, b.gy + 0.5, b.h + 0.55), dk = P(DC[0], DC[1], 0.5);
  const mx = (top[0] + dk[0]) / 2, my = Math.min(top[1], dk[1]) - 90;
  arcs += '<path id="a' + j + '" d="M' + top + " Q" + mx + "," + my + " " + dk + '" fill="none" stroke="var(--blue)" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="3 5" opacity="0"/><circle id="p' + j + '" r="4.5" fill="var(--blue)" opacity="0"/>';
  const base = P(b.gx + 0.5, b.gy + 0.5, b.h);
  bcn += '<g id="k' + j + '" opacity="0"><line x1="' + base[0] + '" y1="' + base[1] + '" x2="' + top[0] + '" y2="' + top[1] + '" stroke="var(--' + b.sig[2] + ')" stroke-width="1.4" stroke-dasharray="2 3"/><circle cx="' + top[0] + '" cy="' + top[1] + '" r="13" fill="var(--' + b.sig[2] + ')" opacity=".18"/><circle cx="' + top[0] + '" cy="' + top[1] + '" r="5.5" fill="var(--' + b.sig[2] + ')" stroke="var(--ground)" stroke-width="2"/></g>';
  if (b.sig[3]) labels += '<div id="t' + j + '" class="card abs" style="left:' + (top[0] - 85 + b.sig[4]) + "px;top:" + (top[1] - 72) + 'px;width:170px;padding:9px 12px;border-radius:12px;opacity:0"><div style="font-size:12.5px;font-weight:600">' + b.sig[0] + '</div><div style="font-size:11.5px;color:var(--' + b.sig[2] + ');margin-top:2px;white-space:nowrap"><i class="dot"></i>' + b.sig[1] + "</div></div>";
});
$("#arcs").innerHTML = arcs; $("#bcn").innerHTML = bcn; $("#labels").innerHTML = labels;
const dp = P(DC[0] + 0.9, DC[1] + 0.9, -0.28); $("#desk").style.left = dp[0] - 120 + "px"; $("#desk").style.top = dp[1] + 16 + "px";
const path = SIGS.map((_, j) => document.getElementById("a" + j)), len = path.map((p) => p.getTotalLength());
const c0 = P(DC[0], DC[1], 0);
function frame(t) {
  const out = 1 - seg(t, 8.3, 9.2), r = ease(seg(t, 0.4, 4.6)) * 10.5;
  for (const [id, o] of [["#rad", (1 - seg(t, 2.6, 4.4)) * 0.8], ["#rad2", 1 - seg(t, 2.6, 4.4)]]) {
    const e = $(id); e.setAttribute("cx", c0[0]); e.setAttribute("cy", c0[1]); e.setAttribute("rx", 1.2247 * r * s); e.setAttribute("ry", 0.7071 * r * s); e.setAttribute("opacity", id === "#rad2" ? 0.07 * o : o * (r > 0 ? 1 : 0));
  }
  let n = 0;
  SIGS.forEach((b, j) => {
    const tl = 0.4 + 4.2 * (1 - Math.pow(1 - b.d / 10.5, 1 / 3)); // when the ripple reaches it
    const lit = t > tl && out > 0.5;
    document.getElementById("b" + b.k).classList.toggle("on", lit);
    document.getElementById("k" + j).setAttribute("opacity", seg(t, tl, tl + 0.3) * out);
    const tg = document.getElementById("t" + j); if (tg) { tg.style.opacity = seg(t, tl + 0.1, tl + 0.5) * out; tg.style.transform = "translateY(" + (1 - seg(t, tl + 0.1, tl + 0.5)) * 8 + "px)"; }
    const a = inout(seg(t, tl + 0.3, tl + 1.4)), pa = path[j], pt = pa.getPointAtLength(len[j] * a);
    pa.setAttribute("opacity", (a > 0 ? 0.75 : 0) * out); pa.style.strokeDashoffset = 0;
    pa.setAttribute("stroke-dasharray", "3 5"); pa.style.clipPath = "";
    const pc = document.getElementById("p" + j); pc.setAttribute("cx", pt.x); pc.setAttribute("cy", pt.y); pc.setAttribute("opacity", a > 0 && a < 1 ? 1 : 0);
    if (a >= 1 && out > 0.5) n++;
  });
  $("#cnt").textContent = n; $("#dq").textContent = n;
  let env = ""; for (let i = 0; i < n; i++) env += box(DC[0] - 0.38, DC[1] - 0.28, DC[0] + 0.38, DC[1] + 0.28, 0.32 + 0.09 * (i + 1), "env", 0.32 + 0.09 * i + 0.02);
  $("#env").innerHTML = env;
}`;

/* ───────────── 6  What Maya sees ───────────── */
const inboxRows = (warm) => [
  ["Payroll team", "November payslips are ready", "Your payslip for November is now available…"],
  warm ? ["Sam Reid, Ledgerline", "Your month-end close", "Congratulations on the new role. Halden's job post…"] : ["Jordan at Leadflow", "Quick question, Maya", "I hope this email finds you well! I'm reaching out…"],
  ["Priya (CEO)", "Board pack, Thursday", "Can you take the finance section this time…"],
  ["Recruiting", "Welcome to Halden", "Your laptop arrives Monday. Here's the plan…"],
];
const mail = (warm) => `<div class="pane abs ${warm ? "warm" : "cold"}" style="inset:0;display:grid;grid-template-columns:300px 1fr;background:var(--card);border-radius:18px;overflow:hidden">
  <div style="background:var(--well);padding:16px 12px;display:flex;flex-direction:column;gap:4px">
    <div style="font-size:12px;color:var(--muted);padding:0 10px 8px">Inbox · Tuesday</div>
    ${inboxRows(warm).map(([f, sub, sn], i) => `<div style="padding:10px 12px;border-radius:10px;${i === 1 ? "background:var(--card);box-shadow:var(--sh),0 0 0 1px var(--line)" : ""}">
      <div style="display:flex;justify-content:space-between;font-size:12.5px;font-weight:600">${f}<span style="font-weight:400;color:var(--muted);font-size:11.5px">${["8:02", "9:14", "9:30", "Mon"][i]}</span></div>
      <div style="font-size:12.5px;margin-top:2px">${sub}</div><div style="font-size:11.5px;color:var(--muted);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${sn}</div></div>`).join("")}
  </div>
  <div style="padding:26px 34px">
    ${warm
      ? `<div style="font-size:12px;color:var(--good)"><i class="dot"></i>Written for Maya alone · approved by Sam before sending</div>
      <div style="font-size:22px;font-weight:600;letter-spacing:-.02em;margin-top:12px">Your month-end close</div>
      <div style="display:flex;align-items:center;gap:10px;margin-top:12px"><span class="av">SR</span><div style="font-size:13px"><b style="font-weight:600">Sam Reid</b> <span style="color:var(--muted)">· Ledgerline · to Maya Chen</span></div></div>
      <div style="font-size:14.5px;line-height:1.65;color:var(--soft);margin-top:14px;max-width:600px">Hi Maya,<br>Congratulations on the new role. Halden's job post says your first job is <span style="color:var(--fg);box-shadow:inset 0 -2px 0 var(--blue)">getting month-end off spreadsheets</span><sup style="color:var(--blue);font-size:11px;margin-left:2px">1</sup>. We moved two clinic groups your size onto a real close in under a quarter.<br>Worth comparing notes before you choose a system?</div>
      <div style="font-size:11.5px;color:var(--muted);margin-top:14px"><sup style="color:var(--blue)">1</sup> halden.com/careers/head-of-finance, read 3 days ago</div>`
      : `<div style="font-size:12px;color:var(--muted)"><i class="dot"></i>Sent to 4,212 people · the same text</div>
      <div style="font-size:22px;font-weight:600;letter-spacing:-.02em;margin-top:12px">Quick question, Maya</div>
      <div style="display:flex;align-items:center;gap:10px;margin-top:12px"><span class="av">JL</span><div style="font-size:13px"><b style="font-weight:600">Jordan</b> <span style="color:var(--muted)">· Leadflow · to Maya Chen</span></div></div>
      <div style="font-size:14.5px;line-height:1.65;color:var(--muted);margin-top:14px;max-width:600px">Hi Maya,<br>I hope this email finds you well! I'm reaching out because companies like Halden Health use our platform to streamline operations and drive growth.<br>Do you have 15 minutes next week for a quick call?</div>
      <div style="font-size:11.5px;color:var(--muted);margin-top:14px;opacity:.8">Maya archived this in 2 seconds.</div>`}
  </div></div>`;
const mx = 200, mw = 1040, my = 452, mh = 386;
const inboxBody = `${nav}
<h1 class="abs" style="left:0;right:0;top:116px;text-align:center;font-size:66px;line-height:70px">Same inbox.<br>A reason to open it.</h1>
<p class="abs" style="left:${(1440 - 660) / 2}px;width:660px;top:276px;text-align:center;font-size:18px;line-height:1.5;color:var(--muted)">Most outreach is a guess sent to thousands. Huntloop's starts from something that happened to them this week, and you approve every word.</p>
<div class="abs" style="left:0;right:0;top:354px;display:flex;justify-content:center;gap:10px">${ctas("See how it finds the reason")}</div>
<div class="abs" style="left:${mx}px;top:${my - 30}px;width:${mw}px;display:flex;justify-content:space-between;font-size:13px">
  <span id="lg" style="color:var(--muted)"><b style="font-weight:600;color:var(--fg)">A guess</b> · sent to everyone</span>
  <span style="color:var(--muted)">What Maya sees on Tuesday morning</span>
  <span id="lr" style="color:var(--muted)"><b style="font-weight:600;color:var(--blue)">A reason</b> · written for one person</span>
</div>
<div id="mk" class="abs card" style="left:${mx}px;top:${my}px;width:${mw}px;height:${mh}px;overflow:hidden;cursor:ew-resize">
  ${mail(false)}${mail(true)}
  <div id="seam" class="abs" style="top:0;bottom:0;width:2px;margin-left:-1px;background:var(--blue);box-shadow:0 0 24px 2px var(--mark)"></div>
  <div id="knob" class="abs" style="top:${mh / 2 - 22}px;width:44px;height:44px;margin-left:-22px;border-radius:50%;background:var(--action);color:#fff;display:grid;place-items:center;box-shadow:0 6px 18px -6px rgba(0,0,0,.5)">${ico(I.lr, 18, 2)}</div>
</div>
<p class="abs note" style="left:${mx}px;top:868px">Drag the handle. Both emails are invented examples.</p>`;
const inboxScript = `
const $ = (s) => document.querySelector(s), W = ${mw};
let user = null, userAt = -99, now = 0;
const set = (p) => {
  const x = p * W;
  $(".warm").style.clipPath = "inset(0 0 0 " + x + "px)"; $(".cold").style.filter = "saturate(.3)";
  $("#seam").style.left = x + "px"; $("#knob").style.left = x + "px";
  $("#lg").style.opacity = 0.35 + 0.65 * p; $("#lr").style.opacity = 0.35 + 0.65 * (1 - p);
};
function frame(t, T) {
  now = T; if (user !== null && T - userAt < 6) return set(user);
  const p = t < 1.2 ? 0.86 : t < 4.2 ? lerp(0.86, 0.14, inout(seg(t, 1.2, 4.2))) : t < 5.6 ? 0.14 : lerp(0.14, 0.86, inout(seg(t, 5.6, 8.6)));
  set(p);
}
const drag = (e) => { const r = local($("#mk")), k = +S.dataset.k, sr = S.getBoundingClientRect(); user = clamp(((e.clientX - sr.left) / k - r.x) / W); userAt = now; set(user); };
$("#mk").addEventListener("pointerdown", (e) => { drag(e); $("#mk").setPointerCapture(e.pointerId); $("#mk").onpointermove = drag; });
$("#mk").addEventListener("pointerup", () => { $("#mk").onpointermove = null; });`;

const HEROES = [
  { key: "4-catch", title: "Hero idea 4 · The catch", body: catchBody, script: catchScript, loop: 11, hold: 9.9,
    frames: [[1.3, "Listening: the market streams past, one moment is caught"], [3.3, "Caught: the card lands and the fit counts up"], [5.4, "A person, checked; the draft types itself"], [9.9, "Approved, sent, a reply, and a lesson learned"]], light: 9.9 },
  { key: "5-city", title: "Hero idea 5 · The market city", body: cityBody, script: cityScript, loop: 9.2, hold: 6.6,
    frames: [[0.3, "The market at rest: every company a building"], [2.6, "A scan ripples out from your desk"], [4.4, "Buildings light up, reasons fly to the queue"], [6.6, "Six reasons, six drafts waiting for you"]], light: 6.6 },
  { key: "6-maya", title: "Hero idea 6 · What Maya sees", body: inboxBody, script: inboxScript, loop: 9, hold: 4.8,
    frames: [[0.6, "Mostly the usual: a guess sent to 4,212 people"], [2.4, "The handle sweeps across by itself"], [3.4, "The reason takes over the inbox"], [4.8, "Huntloop's email: sourced, for one person"]], light: 3.0 },
];

const browser = await chromium.launch();
for (const h of HEROES) {
  const html = page(h.title, h.body, h.script, h.loop, h.hold);
  const file = `${dir}/hero-${h.key}.html`;
  writeFileSync(file, html);
  const shots = [];
  for (const th of ["dark", "light"]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    p.on("pageerror", (e) => console.log(h.key, th, "ERROR", e.message));
    await p.goto("file:///" + process.cwd().replace(/\\/g, "/") + "/" + file + "?theme=" + th);
    await p.waitForTimeout(300);
    for (const [t, cap] of th === "dark" ? h.frames : [[h.light, "Light"]]) {
      await p.evaluate((t) => window.__at(t), t);
      await p.waitForTimeout(450);
      const buf = await p.screenshot();
      if (th === "light") await p.screenshot({ path: `${dir}/hero-${h.key}-light.png` });
      else shots.push([t, cap, buf.toString("base64")]);
    }
    await p.close();
  }
  // Storyboard: four dark frames, two by two, each with its moment.
  const sb = await browser.newPage({ viewport: { width: 1480, height: 1060 }, deviceScaleFactor: 1 });
  await sb.setContent(`<style>${font}body{margin:0;background:#141414;color:#f4f4f6;font-family:M,system-ui;padding:28px 30px}h2{font-weight:500;font-size:22px;letter-spacing:-.02em;margin:0 0 18px}
    .g{display:grid;grid-template-columns:1fr 1fr;gap:22px 20px}img{width:100%;display:block;border-radius:10px}p{margin:10px 0 0;font-size:14px;color:#cfcfd6}b{color:#4d7cff;font-weight:600;margin-right:8px}</style>
    <h2>${h.title} <span style="color:#93939c;font-size:15px">· ${h.loop}s loop, plays only on screen</span></h2>
    <div class="g">${shots.map(([t, cap, b], i) => `<div><img src="data:image/png;base64,${b}"><p><b>${i + 1} · ${t.toFixed(1)}s</b>${cap}</p></div>`).join("")}</div>`);
  await sb.waitForTimeout(200);
  await sb.screenshot({ path: `${dir}/hero-${h.key}-storyboard.png`, fullPage: true });
  await sb.close();
}
await browser.close();
console.log("ok");
