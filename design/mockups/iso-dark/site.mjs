// Mockup only: the homepage drawn in the owner's isometric reference style (dark).
import { writeFileSync, readFileSync } from "node:fs";
import { chromium } from "playwright";
const here = "design/mockups/iso-dark";
const font = `@font-face{font-family:M;src:url(data:font/woff2;base64,${readFileSync("brochure/fonts/geist-latin.woff2").toString("base64")});font-weight:100 900}`;
const c = Math.cos(Math.PI / 6);
function scene(W, H, OX, OY) {
  const pt = (x, y, z) => [OX + (x - y) * c, OY + (x + y) * 0.5 - z];
  const P = (a) => a.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ");
  const poly = (a, f, s) => `<polygon points="${P(a)}" fill="${f}" stroke="${s}" stroke-width="1.1" stroke-linejoin="round"/>`;
  const line = (a, b, s, w = 1) => `<path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" stroke="${s}" stroke-width="${w}" fill="none"/>`;
  return {
    pt, line,
    grid(n = 26, g = 44) { let o = ""; for (let i = -n; i <= n; i++) o += line(pt(i * g, -n * g, 0), pt(i * g, n * g, 0), "rgba(255,255,255,.06)") + line(pt(-n * g, i * g, 0), pt(n * g, i * g, 0), "rgba(255,255,255,.06)"); return o; },
    box(x, y, z, d, h, kind = "plain") {
      const k = { plain: ["#141416", "#101012", "#19191c", "#cfcfd5", "rgba(255,255,255,.13)", 16], dim: ["#111113", "#0f0f11", "#141416", "#4c4c53", "rgba(255,255,255,.05)", 16], lit: ["#111a35", "#0d1429", "#172653", "#4d7dff", "rgba(77,125,255,.45)", 9] }[kind];
      const A = pt(x, y + d, z), B = pt(x + d, y + d, z), C = pt(x + d, y, z), A2 = pt(x, y + d, z + h), B2 = pt(x + d, y + d, z + h), C2 = pt(x + d, y, z + h), D2 = pt(x, y, z + h);
      let o = poly([A, B, B2, A2], k[0], k[3]) + poly([B, C, C2, B2], k[1], k[3]) + poly([D2, C2, B2, A2], k[2], k[3]);
      for (let l = 9; l < h - 3; l += k[5]) o += line(pt(x, y + d, z + l), pt(x + d, y + d, z + l), k[4]) + line(pt(x + d, y + d, z + l), pt(x + d, y, z + l), k[4]);
      return o;
    },
  };
}
const svg = (W, H, body) => `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`;

// hero: a market of companies, one of which has a reason today
const h = scene(1320, 520, 660, 50);
const hs = [[40,70,34,52,28,44],[60,38,92,30,66,36],[30,84,46,70,34,58],[72,32,56,230,48,30],[44,62,30,52,88,40],[26,40,66,34,42,70]];
let city = h.grid();
for (let sum = 0; sum <= 10; sum++) for (let i = 0; i < 6; i++) {
  const j = sum - i; if (j < 0 || j > 5) continue;
  const lit = i === 3 && j === 3, far = Math.abs(i - 3) + Math.abs(j - 3) > 3;
  city += h.box(i * 78, j * 78, 0, 56, hs[j][i], lit ? "lit" : far ? "dim" : "plain");
}
const [ax, ay] = h.pt(3 * 78, 3 * 78 + 56, 170);
city += `${h.line([ax, ay], [ax - 330, ay], "#fff", 1.6)}<circle cx="${ax}" cy="${ay}" r="3.5" fill="#fff"/><text x="${ax - 340}" y="${ay - 4}" text-anchor="end" font-size="14" font-weight="600" letter-spacing=".8" fill="#fff">HALDEN HEALTH · 92</text><text x="${ax - 340}" y="${ay + 17}" text-anchor="end" font-size="13" fill="#8a8a92">New CFO, 3 days ago · 2 sources</text>`;

// sieve: everyone -> fit -> a reason
const sieve = [["1,000", "companies that match", 25, 5], ["80", "fit what you sell", 9, 5], ["6", "have a reason this week", 6, 3]].map(([n, label, count, cols], i) => {
  const s = scene(400, 230, 200, 135); let o = "";
  for (let k = 0; k < count; k++) o += s.box((k % cols) * 34 - (cols * 17), Math.floor(k / cols) * 34 - (Math.ceil(count / cols) * 17), 0, 24, i === 2 ? 70 : 22, i === 2 ? "lit" : i === 0 ? "dim" : "plain");
  return `<div class="card">${svg(400, 230, s.grid(8, 34) + o)}<div class="n${i === 2 ? " blue" : ""}">${n}</div><p>${label}</p></div>`;
}).join("");

// the loop: four steps rising
const steps = scene(1320, 340, 322, 190);
let st = steps.grid(30, 44);
const names = [["01", "Watch"], ["02", "Show evidence"], ["03", "You approve"], ["04", "Learn"]];
names.forEach(([n, name], i) => {
  const x = i * 130, y = -i * 130;
  st += steps.box(x, y, 0, 96, 40 + i * 34, i === 2 ? "lit" : "plain");
  const [tx, ty] = steps.pt(x + 96, y + 96, 0);
  st += `<rect x="${tx - 18}" y="${ty + 14}" width="36" height="30" rx="7" fill="${i === 2 ? "#2f6bff" : "#17171a"}" stroke="${i === 2 ? "#2f6bff" : "#2c2c31"}"/><text x="${tx}" y="${ty + 34}" text-anchor="middle" font-size="13" font-weight="600" fill="#fff">${n}</text><text x="${tx + 30}" y="${ty + 34}" font-size="14" fill="${i === 2 ? "#fff" : "#9a9aa2"}">${name}</text>`;
});

const html = `<!doctype html><meta charset="utf-8"><style>${font}
*{box-sizing:border-box;margin:0}body{width:1440px;background:#0a0a0b;color:#fff;font-family:M,system-ui,sans-serif;padding:12px;display:flex;flex-direction:column;gap:12px}svg{display:block}svg text{font-family:inherit}
section{background:#151517;border-radius:22px;position:relative;overflow:hidden;padding:48px}
nav{display:flex;align-items:center;justify-content:space-between;font-size:14px}.brand{font-weight:600;font-size:18px;display:flex;gap:10px;align-items:center}.brand i{width:14px;height:14px;background:#2f6bff;border-radius:4px}.links{display:flex;gap:34px;color:#a5a5ad}
.btn{height:42px;padding:0 20px;border-radius:10px;display:inline-flex;align-items:center;font-size:14px;font-weight:600}.w{background:#fff;color:#0c0c0e}.g{border:1px solid #2c2c31;background:#17171a}
.hero{display:grid;grid-template-columns:1fr 400px;gap:48px;margin-top:76px;align-items:end}h1{font-size:74px;font-weight:400;letter-spacing:-.035em;line-height:1.04}.lead{color:#9a9aa2;font-size:17px;line-height:1.65}.cta{display:flex;gap:12px;margin-top:24px}
.city{margin:8px -48px -48px;position:relative}.city svg{margin:0 auto}
h2{font-size:46px;font-weight:400;letter-spacing:-.03em;line-height:1.1}
.three{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:36px}.card{background:#0f0f11;border-radius:14px;overflow:hidden;padding-bottom:24px}.card svg{width:100%}.n{font-size:64px;font-weight:300;letter-spacing:-.03em;padding:0 24px}.blue{color:#5c89ff}.card p{padding:0 24px;color:#9a9aa2;font-size:15px}
.close{display:flex;justify-content:space-between;align-items:center}.close h2{max-width:700px}
</style><body>
<section><nav><div class="brand"><i></i>Huntloop</div><div class="links"><span>How it works</span><span>Who it is for</span><span>Compare</span><span>Changelog</span></div><div class="btn w">Start with your website</div></nav>
<div class="hero"><h1>Know who needs you<br>before you reach out</h1><div><p class="lead">Huntloop watches for the moment a company needs what you sell, shows you the evidence, and drafts the first message for your approval.</p><div class="cta"><div class="btn w">Find my first company</div><div class="btn g">See the tour</div></div></div></div>
<div class="city">${svg(1320, 520, city)}</div></section>
<section><h2>From everyone to the few<br>with a reason.</h2><div class="three">${sieve}</div></section>
<section><h2>One loop. Nothing goes out without you.</h2><div style="margin:20px -48px -48px">${svg(1320, 340, st)}</div></section>
<section class="close"><h2>Someone needs what you sell this week. Find them first.</h2><div class="btn w">Start with your website</div></section>
</body>`;
writeFileSync(`${here}/site-dark.html`, html);
const br = await chromium.launch();
const pg = await br.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
await pg.setContent(html, { waitUntil: "networkidle" });
await pg.screenshot({ path: `${here}/site-dark.png`, fullPage: true });
await br.close();
