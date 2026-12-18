/* eslint-disable @typescript-eslint/no-unused-vars -- throwaway mockup geometry */
// Mockup only: the owner's isometric reference applied to Huntloop's pipeline, dark mode.
import { writeFileSync, readFileSync, readdirSync } from "node:fs";
import { chromium } from "playwright";
const here = "design/mockups/iso-dark";
const fontFile = readdirSync("brochure/fonts").find((f) => /\.(woff2|ttf|otf)$/i.test(f) && !/mono/i.test(f));
const font = fontFile ? `@font-face{font-family:M;src:url(data:font/${fontFile.split(".").pop()};base64,${readFileSync("brochure/fonts/" + fontFile).toString("base64")});font-weight:100 900}` : "";

const W = 1000, H = 760, OX = 190, OY = 470;
const c = Math.cos(Math.PI / 6), s = 0.5;
// x runs down-right to the back of the row, y runs down-left (depth)
const pt = (x, y, z) => [OX + (x + y) * c, OY + (y - x) * s - z];
const P = (a) => a.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ");
const poly = (a, fill, stroke, w = 1.1) => `<polygon points="${P(a)}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round"/>`;
const line = (a, b, stroke, w = 1) => `<path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" stroke="${stroke}" stroke-width="${w}" fill="none"/>`;

function box(x, y, z, dx, dy, h, o) {
  const A = pt(x, y + dy, z), B = pt(x + dx, y + dy, z), C = pt(x + dx, y, z);
  const A2 = pt(x, y + dy, z + h), B2 = pt(x + dx, y + dy, z + h), C2 = pt(x + dx, y, z + h), D2 = pt(x, y, z + h), D = pt(x, y, z);
  let out = poly([D, A, A2, D2], o.left, o.stroke) + poly([A, B, B2, A2], o.right, o.stroke) + poly([D2, A2, B2, C2], o.top, o.stroke);
  for (let k = 9; k < h; k += o.every ?? 9999) out += line(pt(x, y, z + k), pt(x, y + dy, z + k), o.floor) + line(pt(x, y + dy, z + k), pt(x + dx, y + dy, z + k), o.floor);
  if (o.mark !== undefined) {
    out += line(pt(x, y, z + o.mark), pt(x, y + dy, z + o.mark), "#fff", 1.6) + line(pt(x, y + dy, z + o.mark), pt(x + dx, y + dy, z + o.mark), "#fff", 1.6);
  }
  return out;
}
const plain = { left: "#2c2c31", right: "#232327", top: "#38383e", stroke: "none", floor: "none" };
const dim = { ...plain, left: "#222226", right: "#1d1d20", top: "#2a2a2f" };
const lit = { left: "#2a5fe6", right: "#1f4bbd", top: "#5c89ff", stroke: "none", floor: "none" };

// the loop today: name, companies, height
const stages = [["Found", 48, 70], ["Scored", 21, 104], ["Hot", 3, 226], ["Drafted", 2, 84], ["Replied", 1, 46]];
const SEL = 2, DX = 92, GAP = 40, DY = 96;
let grid = "";
for (let i = -16; i <= 26; i++) {
  grid += line(pt(i * 44, -700, 0), pt(i * 44, 700, 0), "rgba(255,255,255,.065)");
  grid += line(pt(-700, i * 44, 0), pt(900, i * 44, 0), "rgba(255,255,255,.065)");
}
const total = stages.length * (DX + GAP) - GAP;
let solid = box(-14, -14, 0, total + 28, DY + 28, 12, { ...plain, every: 9999 });
let tags = "";
for (let i = stages.length - 1; i >= 0; i--) {
  const [name, n, h] = stages[i], x = i * (DX + GAP), sel = i === SEL;
  const o = sel ? lit : i === 4 ? dim : plain;
  const lower = Math.round(h * 0.46);
  solid += box(x, 0, 12, DX, DY, lower, o) + box(x + 6, 6, 12 + lower, DX - 12, DY - 12, 7, o) + box(x, 0, 19 + lower, DX, DY, h - lower, { ...o, mark: undefined });
  const [tx, ty] = pt(x + DX / 2, DY + 58, 0);
  tags += `<g><rect x="${tx - 17}" y="${ty - 15}" width="34" height="30" rx="7" fill="${sel ? "#2f6bff" : "#262629"}" /><text x="${tx}" y="${ty + 5}" text-anchor="middle" font-size="13" font-weight="600" fill="${sel ? "#fff" : "#e8e8ec"}">${n}</text><text x="${tx - 24}" y="${ty + 31}" text-anchor="end" font-size="12" fill="${sel ? "#fff" : "#8a8a92"}">${name}</text></g>`;
  if (sel) {
    const [lx, ly] = pt(x, 0, 19 + lower + 58);
    const top = 19 + h, br = (a, b) => { const [px, py] = pt(a, b, top); return `<circle cx="${px}" cy="${py}" r="2.5" fill="#4d7dff"/>`; };
    tags += `<text text-anchor="end" x="${lx - 24}" y="${ly + 4}" font-size="12.5" font-weight="600" fill="#fff" letter-spacing=".6">ALPHIO AI · HOT</text><text text-anchor="end" x="${lx - 24}" y="${ly + 21}" font-size="12" fill="#8a8a92">Raised $12m, 3 days ago</text>` ;
  }
}

const icon = (d, on) => `<div class="ri${on ? " on" : ""}"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg></div>`;
const I = {
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5a3.5 3.5 0 010 6M18 14c2 .8 3 3 3 6"/>', send: '<path d="M21 3L3 10l7 3 3 8z"/>',
  board: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 8v8M15 8v4"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>',
};
const html = `<!doctype html><meta charset="utf-8"><style>${font}
*{box-sizing:border-box;margin:0}body{width:1440px;height:900px;background:#0a0a0b;color:#fff;font-family:M,Outfit,system-ui,sans-serif;display:flex;gap:12px;padding:12px}
svg text{font-family:inherit}
.rail{width:60px;display:flex;flex-direction:column;justify-content:space-between}.cap{background:#171719;border-radius:18px;padding:8px;display:flex;flex-direction:column;gap:6px}
.ri{width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;color:#8f8f98}.ri.on{background:#262629;color:#2f6bff}
.main{flex:1;position:relative;background:#151517;border-radius:22px;overflow:hidden}
.stage{position:absolute;left:300px;top:70px}
.fade{position:absolute;inset:0;background:radial-gradient(ellipse 70% 62% at 60% 56%,transparent 45%,#151517 100%)}
.head{position:absolute;left:40px;top:34px}.eyebrow{font-size:14px;font-weight:500}.big{font-size:128px;font-weight:300;line-height:1.05;letter-spacing:-.04em}.sub{color:#8a8a92;font-size:14px;line-height:1.7;margin-top:6px}
.tools{position:absolute;right:28px;top:28px;display:flex;flex-direction:column;align-items:flex-end;gap:18px}
.btn{height:40px;padding:0 16px;border-radius:10px;background:#232327;display:flex;align-items:center;font-size:13px;font-weight:500}
.seg{background:#222225;border-radius:10px;padding:3px;display:flex;flex-direction:column;gap:2px}.seg i{width:32px;height:30px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-style:normal;color:#77777f;font-size:14px}.seg i.on{background:#101012;color:#fff}
.list{position:absolute;left:40px;top:330px;width:240px;display:flex;flex-direction:column;gap:4px}.row{display:flex;justify-content:space-between;padding:10px 12px;border-radius:10px;font-size:14px;color:#b9b9c0}.row.on{background:#222225;color:#fff}.row span:last-child{color:#8a8a92}.row.on span:last-child{color:#7ea2ff}
.foot{position:absolute;left:40px;bottom:32px;display:flex;align-items:center;gap:22px}.primary{height:40px;padding:0 20px;border-radius:10px;background:#fff;color:#0c0c0e;font-size:13.5px;font-weight:600;display:flex;align-items:center}
.row.two{flex-direction:column;gap:3px;padding:12px}.row.two span:last-child{font-size:12.5px}.btn.blue{background:#2f6bff;border-color:#2f6bff}.why{position:absolute;right:28px;bottom:28px;width:330px;background:#1f1f22;border-radius:14px;padding:20px}.why p{font-size:14px;line-height:1.6;margin-top:10px;color:#dcdce2}.why em{font-style:normal;font-size:12px;color:#7ea2ff;margin-left:8px}.foot{gap:10px}
</style><body>
<div class="rail"><div class="cap">${icon(I.home, true)}${icon(I.compass)}${icon(I.users)}${icon(I.send)}${icon(I.board)}</div><div class="cap">${icon(I.gear)}${icon(I.sun)}</div></div>
<div class="main">
<svg class="stage" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" overflow="visible">${solid}${tags}</svg><div class="fade"></div>
<div class="head"><div class="eyebrow">Needs you</div><div class="big">3</div><div class="sub">things waiting in Demo workspace<br>Nothing sends until you approve it</div></div>
<div class="list">${[["Reply", "Positive reply, today"], ["Alphio AI", "Nobody has reached out", 1], ["Review draft", "One email to approve"]].map(([n, v, on]) => `<div class="row two${on ? " on" : ""}"><span>${n}</span><span>${v}</span></div>`).join("")}</div>
<div class="tools"><div style="display:flex;gap:10px"><div class="btn">Sources</div><div class="btn">Hunt now</div><div class="btn blue">Analyze a URL</div></div></div>
<div class="why"><div class="eyebrow">Why now <em>Inference</em></div><p>The Series A has closed and the launch post is public, so the permissioning problem is likely blocking this quarter.</p><div class="sub">Reach Dana Okonkwo, Co-founder &amp; CTO</div></div>
<div class="foot"><div class="primary">Open Alphio AI</div><div class="btn">Draft</div><div class="btn">Log touch</div></div>
</div></body>`;
writeFileSync(`${here}/home-dark.html`, html);
const br = await chromium.launch();
const pg = await br.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await pg.setContent(html, { waitUntil: "networkidle" });
await pg.screenshot({ path: `${here}/home-dark.png` });
await br.close();
