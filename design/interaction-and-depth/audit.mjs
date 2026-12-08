/* eslint-disable */
// UI audit: visibility, contrast, clickability, alignment. Seeds the brochure workspace: a fictional workspace on the isolated backend, both themes.
import { open, sql, person, signIn, B } from "../../audit/pass-22/harness/lib.mjs";
const st = Date.now().toString(36), slug = "ledgerline" + st;
const p = await person(`alex@${slug}.test`);
const [o] = await sql(`insert into organizations(name,slug,onboarding_step,onboarding_completed_at) values('Ledgerline',$1,'done',now()) returning id`, [slug]);
await sql(`insert into memberships(org_id,user_id,role) values($1,$2,'owner')`, [o.id, p.id]);
await sql(`update profiles set full_name='Alex Rivera', role='founder' where id=$1`, [p.id]);
const [prod] = await sql(`insert into products(org_id,name,description) values($1,'Ledgerline Books','Bookkeeping for software companies') returning id`, [o.id]);
const [icp] = await sql(`insert into icps(org_id,name) values($1,'Funded software companies') returning id`, [o.id]);
await sql(`update icps set product_id=$2 where id=$1`, [icp.id, prod.id]).catch(() => {});
await sql(`update icps set active=true where id=$1`, [icp.id]).catch(() => sql(`update icps set is_active=true where id=$1`, [icp.id]).catch(() => {}));
const D = [["Northwind Systems", "northwind.example", "Infrastructure software", "hot", 92, "qualified", "Raised a Series B and opened two finance roles."], ["Vertex Labs", "vertexlabs.example", "Developer tools", "hot", 89, "contacted", "Announced a second office and is hiring a controller."], ["Halcyon Cloud", "halcyon.example", "Cloud infrastructure", "warm", 84, "replied", "Closed a Series A; no finance lead on the team page."], ["Pioneer Tech", "pioneertech.example", "Fintech", "warm", 78, "meeting", "Expanding into two new countries."], ["Summit Health", "summithealth.example", "Healthcare software", "watch", 61, "discovered", "Seed round; timing not established."], ["Brightwater Analytics", "brightwater.example", "Analytics", "warm", 74, "proposal", "Replaced its CFO last month."]];
const ids = [];
for (const [n, d, ind, pr, sc, stt, why] of D) {
  const [c] = await sql(`insert into companies(org_id,canonical_domain,name,industry,country,region,employee_count) values($1,$2,$3,$4,'United States','California',120) returning id`, [o.id, d, n, ind]).catch(() => sql(`insert into companies(org_id,canonical_domain,name,industry) values($1,$2,$3,$4) returning id`, [o.id, d, n, ind]));
  const [e1] = await sql(`insert into evidence(org_id,subject_type,subject_id,claim,kind,confidence,source_url,event_date) values($1,'company',$2,$3,'fact','high',$4,now()-interval '3 days') returning id`, [o.id, c.id, `Posted a Senior Accountant role`, `https://${d}/careers`]);
  await sql(`insert into company_triggers(org_id,company_id,trigger_type,event_date,evidence_id) values($1,$2,'hiring',now()-interval '3 days',$3)`, [o.id, c.id, e1.id]).catch((e) => console.log(e.message));
  const [op] = await sql(`insert into opportunities(org_id,company_id,icp_id,priority,priority_reason,status,why_now,why_now_written_at,why_this_company,identified_problem,outreach_angle,confidence,last_scored_at,estimated_value_cents,discovered_via) values($1,$2,$3,$4::text::opportunity_priority,$5,$6::text::opportunity_status,$7,now(),$8,$9,$10,'high',now(),$11,'discovery') returning id`, [o.id, c.id, icp.id, pr, why, stt, why, `${n} matches the profile on sector, size and stage.`, "Month-end close depends on one person while the company is adding entities.", "Offer to take over the close while the finance hire is in progress.", sc * 30000]);
  await sql(`insert into opportunity_scores(org_id,opportunity_id,model_version,score,icp_fit,problem_severity,evidence_strength,trigger_strength,trigger_freshness,buying_likelihood,product_relevance,decision_maker_accessibility,confidence,explanation) values($1,$2,'v1',$3,90,72,80,84,95,66,88,null,'high','Fits on sector and stage; the trigger is recent.')`, [o.id, op.id, sc]);
  await sql(`insert into evidence(org_id,subject_type,subject_id,claim,kind,confidence,source_url,event_date) values($1,'opportunity',$2,$3,'fact','high',$4,now()-interval '6 days'),($1,'opportunity',$2,'Finance is likely handled by a founder','inference','medium',null,null)`, [o.id, op.id, why, `https://${d}/news`]);
  const [pe] = await sql(`insert into people(org_id,company_id,first_name,last_name,title,is_decision_maker) values($1,$2,'Dana','Okonkwo','VP Finance',true) returning id`, [o.id, c.id]);
  await sql(`insert into contact_points(org_id,person_id,kind,value,verification_status,confidence) values($1,$2,'email',$3,'verified','high')`, [o.id, pe.id, `dana@${d}`]).catch(async (e) => { await sql(`insert into contact_points(org_id,person_id,kind,value) values($1,$2,'email',$3)`, [o.id, pe.id, `dana@${d}`]).catch((x) => console.log(x.message)); });
  ids.push(op.id);
}
await sql(`insert into campaigns(org_id,name,status,autonomy_level) values($1,'Finance hiring','active',1)`, [o.id]);
const [camp] = await sql(`select id from campaigns where org_id=$1`, [o.id]);
const [pp] = await sql(`select p.id from people p join opportunities q on q.company_id=p.company_id where q.id=$1`, [ids[0]]);
const ev = (await sql(`select id from evidence where org_id=$1 and subject_id=$2`, [o.id, ids[0]]))[0];
const cols = (await sql(`select column_name c from information_schema.columns where table_name='messages'`)).map((x) => x.c);
const to = ["to_email", "to_address", "recipient_address", "to_addr"].find((c) => cols.includes(c)); const evc = ["evidence_ids", "cited_evidence_ids"].find((c) => cols.includes(c));
await sql(`insert into messages(org_id,opportunity_id,direction,subject,body_text,ai_generated${to ? "," + to : ""}${evc ? "," + evc : ""}) values($1,$2,'outbound','The Senior Accountant role',$3,true${to ? ",'dana@northwind.example'" : ""}${evc ? `,array['${ev.id}']::uuid[]` : ""})`, [o.id, ids[0], "Hi Dana,\n\nI saw Northwind is hiring a Senior Accountant right after the Series B. Ledgerline can run the month-end close while you recruit.\n\nWould a short call next week help?"]).catch((e) => console.log("msg", e.message, cols.join()));
for (const [i, k] of [[1, "email_sent"], [2, "email_received"]]) await sql(`insert into activities(org_id,opportunity_id,kind,channel,direction,actor_type,occurred_at,summary,origin) values($1,$2,$3,'email',$4,'user',now()-interval '2 days',$5,'manual')`, [o.id, ids[i], k, i === 1 ? "outbound" : "inbound", i === 1 ? "First email sent" : "Asked for pricing"]).catch((e) => console.log(e.message));
// saved views (ML-25), so the list shows them
await sql(`insert into saved_views(org_id,user_id,page,name,state) values($1,$2,'opportunities','Hot this week','{"priority":"hot"}'),($1,$2,'opportunities','Fintech','{"query":"fintech","scope":"industry"}')`, [o.id, p.id]);
await sql(`update opportunities set next_step='Send the proposal',next_step_due_at=now() where id=$1`, [ids[3]]);
// a competitor with the team's notes and a researched profile, and a fixed battlecard answer from the simulated model
const [cmp] = await sql(`insert into competitors(org_id,name,domain,tier,our_advantage,their_advantage) values($1,'Ashford Ledger','ashfordledger.example','direct','the buyer wants the month-end close done for them, not another tool to run.','the buyer already has an in-house accountant who wants software to run themselves.') returning id`, [o.id]);
await sql(`insert into competitor_profiles(org_id,competitor_id,positioning,value_prop,target_markets) values($1,$2,'an accounting suite for growing companies','close the books faster with one system','{"finance teams","accounting firms"}')`, [o.id, cmp.id]);
const line = (text, ...factIds) => ({ text, factIds });
await fetch("http://127.0.0.1:3196/__canned", { method: "POST", body: JSON.stringify({ "summary+talkingPoints": {
  summary: [line("Ashford Ledger describes itself as an accounting suite for growing companies, sold to finance teams and accounting firms.", "f4", "f6"), line("Your team wins when the buyer wants the close done for them, and loses when an in-house accountant wants software to run.", "f1", "f2"), line("No deal has yet been won or lost against them, so the record is too thin to draw conclusions from.", "f3")],
  talkingPoints: [line("Ask who closes the books today. If it is one person, lead with taking the close off their desk.", "f1"), line("If they have an in-house accountant, accept that Ashford suits that model and talk about time saved at month end.", "f2")],
} }) });
// exchange
const buyer = await person(`buyer@by${st}.test`); const [bo] = await sql(`insert into organizations(name,slug,onboarding_step,onboarding_completed_at) values('Fieldnote',$1,'done',now()) returning id`, ["by" + st]); await sql(`insert into memberships(org_id,user_id,role) values($1,$2,'owner')`, [bo.id, buyer.id]);
const [cat] = await sql(`select id from exchange_categories where slug='accounting-tax'`); await sql(`update exchange_categories set matching_enabled=true where id=$1`, [cat.id]);
await signIn; const [pf] = await sql(`insert into exchange_provider_profiles(org_id,name,claimed_at) values($1,'Ledgerline',now()) returning id`, [o.id]).catch(async (e) => { console.log(e.message, (await sql(`select column_name c from information_schema.columns where table_name='exchange_provider_profiles'`)).map(x=>x.c).join()); throw e; });
const [of] = await sql(`insert into exchange_offerings(provider_id,category_id,title,status,serves_global) values($1,$2,'Monthly bookkeeping for startups','active',true) returning id`, [pf.id, cat.id]);
const [n] = await sql(`insert into exchange_needs(org_id,created_by,category_id,summary,visibility,status) values($1,$2,$3,'Monthly bookkeeping for a 12-person startup',2,'open') returning id`, [bo.id, buyer.id, cat.id]);
await sql(`insert into exchange_matches(need_id,offering_id,score) values($1,$2,82)`, [n.id, of.id]);
// Your data & visibility (0105): a few choices, two addresses and their history, so the page shows what it does.
await sql(`update profiles set job_title='Founder' where id=$1`, [p.id]).catch(() => {});
await sql(`insert into contact_addresses(user_id,kind,value,class,org_id,ownership_verified_at,ownership_method,affiliation_verified_at) values($1,'email','alex@ledgerline.example','work',$2,now()-interval '2 days','code',now()-interval '2 days'),($1,'email','alex.rivera@gmail.com','personal',null,null,null,null)`, [p.id, o.id]).catch((e) => console.log("addresses", e.message));
for (const [purpose, scope, surface, days] of [["profile_discoverable", "network", "onboarding", 3], ["matchmaking", "private", "onboarding", 3], ["work_email_shareable", "connections", "settings", 1]]) {
  await sql(`insert into consent_grants(purpose,user_id,granted,scope,fields,purpose_version,surface,granted_at,updated_at) select key,$1,true,$2,fields,version,$3,now()-make_interval(days=>$4),now()-make_interval(days=>$4) from consent_purposes where key=$5`, [p.id, scope, surface, days, purpose]).catch((e) => console.log("grant", e.message));
  await sql(`insert into consent_events(purpose,user_id,action,scope,fields,purpose_version,surface,actor_id,at) select key,$1,'granted',$2,fields,version,$3,$1,now()-make_interval(days=>$4) from consent_purposes where key=$5`, [p.id, scope, surface, days, purpose]).catch((e) => console.log("event", e.message));
}
await sql(`insert into consent_grants(purpose,user_id,granted,scope,fields,purpose_version,surface,withdrawn_at) select key,$1,false,'private','{}',version,'onboarding',now()-interval '3 days' from consent_purposes where key in ('intro_requests','marketing_email')`, [p.id]).catch((e) => console.log("declined", e.message));

// ---- the audit ----
const { chromium } = await import("playwright");
const axeSrc = (await import("node:fs")).readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const PAGES = ["dashboard", "needs-you", "opportunities", "companies", "contacts", "contacts/network", "contacts/lists", "outreach", "inbox", "pipeline", "demand", "analyze", "sources", "competitors", "imports", "intelligence", "memory", "learn", "learn/experiments", "analytics", "performance", "team", "exchange", "updates", "whats-new", "ops", "assistant",
  "settings", "settings/you", "settings/visibility", "settings/projects", "settings/product", "settings/icp", "settings/scoring", "settings/integrations", "settings/mailboxes", "settings/sending", "settings/usage", "settings/privacy", "settings/activity"].map((p) => [p, "/" + slug + "/" + p])
  .concat([["public: home", "/"], ["public: find", "/find"], ["public: compare", "/compare"], ["public: privacy", "/privacy"], ["public: changelog", "/changelog"]]);
const VIEWS = [["desktop", { width: 1440, height: 900 }], ["phone", { width: 390, height: 844, isMobile: true, hasTouch: true }]];
const out = [];
const br = await chromium.launch();
for (const theme of ["dark", "light"]) for (const [vname, vp] of VIEWS) {
  const ctx = await br.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch, colorScheme: theme, deviceScaleFactor: 1 });
  await signIn(ctx, p); await ctx.addCookies([{ name: "hl-theme", value: theme, url: B }]);
  const pg = await ctx.newPage(); pg.setDefaultTimeout(20000);
  for (const [name, path] of PAGES) {
    const rec = { page: name, theme, view: vname };
    try {
      const res = await pg.goto(B + path, { waitUntil: "networkidle" });
      rec.status = res?.status(); rec.url = pg.url().replace(B, "");
      await pg.evaluate((x) => document.documentElement.setAttribute("data-theme", x), theme); await pg.waitForTimeout(350);
      await pg.addScriptTag({ content: axeSrc });
      const axe = await pg.evaluate(async () => { const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations"] });
        return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, sample: v.nodes.slice(0, 3).map((n) => ({ t: n.target.join(" "), s: (n.failureSummary || "").split("\n").slice(1, 2).join("").slice(0, 160), html: n.html.slice(0, 140) })) })); });
      rec.axe = axe;
      rec.custom = await pg.evaluate((phone) => {
        const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && +cs.opacity > 0.05; };
        const INTER = "a[href],button,input,select,textarea,summary,label,[role=button],[role=link],[role=tab],[role=menuitem],[role=option],[role=checkbox],[role=switch],[role=radio],[tabindex]:not([tabindex='-1'])";
        const name = (e) => (e.getAttribute("aria-label") || e.textContent || e.getAttribute("title") || e.tagName).trim().replace(/\s+/g, " ").slice(0, 50);
        const fake = [...document.querySelectorAll("body *")].filter((e) => vis(e) && getComputedStyle(e).cursor === "pointer" && !e.closest(INTER) && !e.matches("svg *, svg")).map(name);
        const min = phone ? 44 : 24;
        const small = [...document.querySelectorAll("a[href],button,[role=button],[role=tab],input[type=checkbox],input[type=radio],select")].filter((e) => vis(e) && !e.closest("p, li > p, [data-inline]")).filter((e) => { const r = e.getBoundingClientRect(); const inline = getComputedStyle(e).display === "inline"; return !inline && (r.width < min || r.height < min); }).map((e) => { const r = e.getBoundingClientRect(); return name(e) + " " + Math.round(r.width) + "x" + Math.round(r.height); });
        const overflowX = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        const lum = (c) => { const m = c.match(/[\d.]+/g); if (!m) return null; const [r, g, b] = m.slice(0, 3).map((v) => { v = v / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const ratio = (a, b) => { const x = lum(a), y = lum(b); if (x == null || y == null) return null; return +((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(3); };
        const bgOf = (e) => { while (e) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba\(.*, 0\)|transparent/.test(c)) return c; e = e.parentElement; } return "rgb(255,255,255)"; };
        const slab = document.querySelector(".hl-slab, [class*='bg-slab']");
        const slabInfo = slab && vis(slab) ? { slab: getComputedStyle(slab).backgroundColor, under: bgOf(slab.parentElement), ratio: ratio(getComputedStyle(slab).backgroundColor, bgOf(slab.parentElement)), shadow: getComputedStyle(slab).boxShadow !== "none" } : null;
        // cards that sit on their parent with almost no step and no shadow are invisible layers
        const flat = [...document.querySelectorAll("section, article, [class*='rounded']")].filter((e) => vis(e) && e.getBoundingClientRect().width > 160 && e.getBoundingClientRect().height > 48).filter((e) => { const own = getComputedStyle(e).backgroundColor; if (/rgba\(.*, 0\)|transparent/.test(own)) return false; const r = ratio(own, bgOf(e.parentElement)); const cs = getComputedStyle(e); return r !== null && r < 1.04 && cs.boxShadow === "none" && cs.borderTopWidth === "0px" && own !== bgOf(e.parentElement); }).length;
        const root = getComputedStyle(document.documentElement);
        const brand = getComputedStyle(Object.assign(document.createElement("i"), {})).color;
        const tmp = document.createElement("i"); tmp.style.background = "var(--hl-brand)"; document.body.appendChild(tmp); const brandBg = getComputedStyle(tmp).backgroundColor; tmp.style.color = "var(--hl-brand-text)"; const brandText = getComputedStyle(tmp).color; tmp.remove();
        const primaries = [...document.querySelectorAll("a[href],button")].filter((e) => vis(e) && getComputedStyle(e).backgroundColor === brandBg).map(name);
        const blueText = [...document.querySelectorAll("body *")].filter((e) => vis(e) && e.children.length === 0 && (e.textContent || "").trim() && getComputedStyle(e).color === brandText && !e.closest(INTER)).map(name).slice(0, 12);
        const pills = [...document.querySelectorAll("span, div")].filter((e) => vis(e) && parseFloat(getComputedStyle(e).borderRadius) >= 999 && e.getBoundingClientRect().height < 30 && (e.textContent || "").trim().length > 1).map(name).slice(0, 12);
        // left edges of top-level blocks in main, to spot misaligned columns
        const main = document.querySelector("main") || document.body;
        const edges = [...new Set([...main.querySelectorAll(":scope > * > *, :scope > *")].filter(vis).map((e) => Math.round(e.getBoundingClientRect().left)))].sort((a, b) => a - b).slice(0, 8);
        return { fake: fake.slice(0, 15), fakeN: fake.length, small: small.slice(0, 15), smallN: small.length, overflowX, slab: slabInfo, flatLayers: flat, primaries, blueText, pills, edges };
      }, vname === "phone");
      await pg.screenshot({ path: "design/interaction-and-depth/audit-shots/" + name.replace(/[^a-z0-9]+/gi, "-") + "-" + vname + "-" + theme + ".png" });
    } catch (e) { rec.error = String(e.message).slice(0, 200); }
    out.push(rec); process.stdout.write(".");
  }
  await ctx.close();
}
await br.close();
(await import("node:fs")).writeFileSync("design/interaction-and-depth/audit-raw.json", JSON.stringify(out, null, 1));
console.log("\ndone", out.length);
