/* eslint-disable */
/**
 * Every screen in the visual plan, in review order. Each entry:
 *   { id: "07", slug, name, phase, purpose, disposition, kind, html() }
 * kind: "app" (1440 wide), "focus" (1440, onboarding), "mobile" (390), "board" (1440, state boards).
 * All content is synthetic: ".example" domains, invented people.
 */
import { icon, mark, btn, badge, prov, prio, score, card, field, note, header, evStrength, step, feedback, shell, askPanel, choices, focus, hubOpen, hubPill, MILESTONES } from "./lib.mjs";

/* ── Sample data ─────────────────────────────────────────────────────── */
const OPPS = [
  ["Osprey Pay", "osprey-pay.example", "hot", 88, "Hiring 3 compliance analysts after an FCA review", "6 days", 5, 2],
  ["Tallis Lending", "tallis.example", "hot", 84, "New Head of Risk started 2 weeks ago", "11 days", 4, 1],
  ["Ridgeway Payroll", "ridgeway.example", "warm", 71, "Expanding to EU, needs a second regulator report", "19 days", 3, 1],
  ["Calder Wealth", "calder.example", "warm", 68, "Raised a Series B, compliance team of 2", "24 days", 3, 0],
  ["Lumen Remit", "lumen-remit.example", "watch", 55, "Possible fit: evidence is thin", "41 days", 1, 0],
];
const GOOGLE = `<svg width="16" height="16" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.7 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8l3.6-2.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.1-3.1A11 11 0 0 0 2.1 7.1l3.6 2.8C6.6 7.4 9.1 5.4 12 5.4z"/></svg>`;
const sampleTag = `<span class="badge b-warning">${icon("flask-conical", 12)}Sample</span>`;

function oppCard([name, domain, p, s, why, age, n, fp], o = {}) {
  return `<div class="pad" style="padding:14px 16px"><div class="row between"><div class="row g6 grow"><span class="b6 t15">${name}</span>${prio(p)}<span class="mono muted">${domain}</span>${o.sample ? sampleTag : ""}</div>${score(s)}</div>
  <div class="row between mt8"><span class="t13 sec">${why}</span>${o.fb === false ? "" : feedback()}</div>
  <div class="row mt8 g12">${evStrength(n, age, fp)}${n < 2 ? badge("Evidence is thin", "warning", "triangle-alert") : ""}</div></div>`;
}

/* ── Shared fragments ────────────────────────────────────────────────── */
const researchLine = (pct, text = "Reading northbeam.example · 3 of 5 · you can keep working") =>
  `<div class="row g12 card" style="padding:10px 14px"><span class="tile ai" style="width:28px;height:28px">${icon("loader", 15)}</span><span class="t13 grow">${text}</span><div class="bar" style="width:140px"><i style="width:${pct}%"></i></div><span class="btn ghost sm">Details</span></div>`;

function starting(items, cols = 3) {
  return `<div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:12px" class="mt12">${items
    .map(([ic, t, d, rec]) => `<div class="card" style="padding:14px;display:flex;gap:12px;align-items:flex-start;${rec ? "border-color:var(--hl-brand-border)" : ""}"><span class="tile">${icon(ic, 16)}</span><div class="grow"><div class="row g6"><span class="b6 t14">${t}</span>${rec ? badge("Suggested", "brand") : ""}</div><div class="t12 muted mt4">${d}</div></div>${icon("arrow-right", 15, "faint")}</div>`)
    .join("")}</div>`;
}
const START_HUNT = [
  ["compass", "Find companies", "Matches for what you sell, with why each one matters now", true],
  ["users", "Find contacts", "The right person at a company, and how to reach them"],
  ["globe", "Research a company", "Paste a website, get a sourced read in about a minute"],
  ["upload", "Import a list", "Upload a CSV, Huntloop reads and ranks it"],
  ["pen-line", "Draft outreach", "Messages grounded in the evidence"],
  ["sparkles", "Ask Huntloop", "Tell it what you want done, in plain words"],
];

/* ── Screens ─────────────────────────────────────────────────────────── */
export const SCREENS = [];
const add = (s) => SCREENS.push({ ...s, id: String(SCREENS.length + 1).padStart(2, "0") });

/* ── Onboarding ── */
add({
  slug: "signup", name: "Sign up", phase: "Onboarding", kind: "focus", disposition: "improve",
  purpose: "Google first, magic link second. No password. One promise line.",
  html: () => focus(`<h1 class="title">Create your Huntloop account</h1><p class="desc t14" style="margin-top:8px">Find out who to pursue next, and why. Free to start.</p>
    <div class="col g12 mt24">${btn(`${GOOGLE} Continue with Google`, { lg: true, full: true })}
    <div class="row g12 muted t12" style="margin:4px 0"><span style="flex:1;height:1px;background:var(--hl-border-subtle)"></span>or<span style="flex:1;height:1px;background:var(--hl-border-subtle)"></span></div>
    ${field("Work email", "you@company.com", { ph: true })}${btn("Email me a sign-in link", { lg: true, full: true, v: "primary" })}</div>
    <p class="t12 muted mt16">No password to remember. By continuing you agree to the Terms and Privacy notice.</p>
    <p class="t13 mt24">Have an account? <span style="color:var(--hl-brand-text)">Sign in</span></p>`, { right: "Sign in" }),
});
add({
  slug: "signup-from-discover", name: "Sign up after /discover", phase: "Onboarding", kind: "focus", disposition: "improve",
  purpose: "The domain researched before sign-up is carried in, so nothing is retyped.",
  html: () => focus(`<div class="card pad row g12" style="align-items:flex-start">${`<span class="tile ok">${icon("check", 16)}</span>`}<div><div class="b6 t14">We've already read northbeam.example</div><div class="t13 muted mt4">Compliance analytics for UK fintechs · 6 cited findings. Create an account to see who to pursue.</div></div></div>
    <h1 class="title mt24">Keep going</h1><div class="col g12 mt16">${btn(`${GOOGLE} Continue with Google`, { lg: true, full: true })}${field("Work email", "maya@northbeam.example")}${btn("Email me a sign-in link", { lg: true, full: true, v: "primary" })}</div>`),
});
add({
  slug: "check-email", name: "Check your email", phase: "Onboarding", kind: "focus", disposition: "improve",
  purpose: "Magic-link path only. Opens the mailbox directly. Resend timer. The tab stays useful.",
  html: () => focus(`<span class="tile" style="width:44px;height:44px;border-radius:12px">${icon("mail", 22)}</span><h1 class="title mt16">Check your inbox</h1><p class="t14 sec mt8">We sent a sign-in link to <b>maya@northbeam.example</b>. It works once and expires in 15 minutes.</p>
    <div class="row g12 mt24">${btn("Open Gmail", { icon: "external-link" })}${btn("Open Outlook", { icon: "external-link" })}</div>
    <div class="note n-quiet mt24">${icon("info", 16)}<div>Wrong address? <span style="color:var(--hl-brand-text)">Change it</span>. Nothing arrived? You can resend in 0:42.</div></div>`),
});
const aboutYou = ({ variant }) => {
  const noCo = variant === "noco";
  const err = variant === "err";
  return focus(`<div class="t12 muted">1 of 2</div><h1 class="title mt8">About you</h1><p class="desc t14">So Huntloop starts in the right place. You can change any of this later.</p>
  <div class="card padl mt24 col g16">
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">${field("Your name", err ? "" : "Maya Reyes", { tagged: err ? "" : `<span class="badge b-neutral" style="height:18px">from Google</span>`, err, hint: err ? "Add your name so teammates know who did what." : "", ph: err })}${field("Company", noCo ? "—" : "Northbeam", { tagged: noCo ? "" : `<span class="badge b-neutral" style="height:18px">from your email</span>`, ph: noCo })}</div>
    <label class="row t13 sec" style="margin-top:-6px"><span class="box" style="${noCo ? "background:var(--hl-brand);border-color:var(--hl-brand)" : ""}">${noCo ? icon("check", 12) : ""}</span>I don't have a company yet, or I'm exploring for myself</label>
    ${noCo ? "" : field("Company website <span class='muted' style='text-transform:none;letter-spacing:0'>· optional</span>", "northbeam.example", { icon: "globe", hint: "Huntloop reads it in the background while you look around. Nothing is sent anywhere." })}
    <div><div class="flabel">Your role</div><div class="row wrap g6">${["Founder or CEO", "Founder-led sales", "Account Executive", "SDR / BDR", "RevOps / Growth", "Marketing", "Agency or consultant"].map((r, i) => `<span class="chip ${i === 0 && !err ? "on" : ""}">${r}</span>`).join("")}</div>
    ${err ? `<div class="hint" style="color:var(--hl-danger-text)">Pick the closest one. It only changes what you see first.</div>` : `<div class="hint">You'll see what changed in your market first, then who deserves your next hour.</div>`}</div>
  </div><div class="row between mt24"><span class="t13 muted">${noCo ? "Personal workspace. Add a company any time." : ""}</span>${btn("Continue", { v: "primary", lg: true, after: "arrow-right" })}</div>`, { right: `<span class="avatar">MR</span>` });
};
add({ slug: "about-you", name: "About you, pre-filled", phase: "Onboarding", kind: "focus", disposition: "improve", purpose: "Name from Google and company from the email domain. Website optional. One row of role chips.", html: () => aboutYou({}) });
add({ slug: "about-you-no-company", name: "About you, no company or website", phase: "Onboarding", kind: "focus", disposition: "improve", purpose: "Branch: the user is exploring alone. A personal workspace, nothing blocked.", html: () => aboutYou({ variant: "noco" }) });
add({ slug: "about-you-error", name: "About you, missing fields", phase: "Onboarding", kind: "focus", disposition: "improve", purpose: "Error state: what's missing, and why it's asked, in place.", html: () => aboutYou({ variant: "err" }) });
const OBJ = [
  ["compass", "Find new customers", "Companies that fit, with why now"],
  ["globe", "Research a company", "A sourced read on any account"],
  ["upload", "Work through my list", "Rank a list I already have"],
  ["users", "Find the right contacts", "Who to talk to, and how to reach them"],
  ["pen-line", "Write outreach", "Drafts grounded in evidence"],
  ["bar-chart-3", "See what's working", "Which signals and messages convert"],
];
const objectives = (on) => focus(`<div class="t12 muted">2 of 2</div><h1 class="title mt8">What do you want Huntloop to help with?</h1><p class="desc t14">Pick any. You'll still have everything. This only decides what you see first.</p>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px" class="mt24">${OBJ.map(([ic, t, d], i) => `<div class="opt ${on.includes(i) ? "on" : ""}"><span class="box">${on.includes(i) ? icon("check", 12) : ""}</span><div class="grow"><div class="row g6 b6 t14">${icon(ic, 15)}${t}</div><div class="t12 muted mt4">${d}</div></div></div>`).join("")}</div>
  <div class="row between mt24"><span class="btn ghost">Skip for now</span>${btn(on.length ? `Open my workspace` : "Continue", { v: "primary", lg: true, after: "arrow-right" })}</div>
  ${on.length ? `<p class="t12 muted mt12" style="text-align:right">Your home will start with: Find companies, Find contacts</p>` : ""}`, { width: 640, right: `<span class="avatar">MR</span>` });
add({ slug: "objectives", name: "Objectives, none picked", phase: "Onboarding", kind: "focus", disposition: "merge", purpose: "Replaces the first-job fork and the goals step. Multi-select. Skippable.", html: () => objectives([]) });
add({ slug: "objectives-picked", name: "Objectives, two picked", phase: "Onboarding", kind: "focus", disposition: "merge", purpose: "Says what the choice changes before the user commits.", html: () => objectives([0, 3]) });
add({
  slug: "join-existing", name: "A teammate's workspace exists", phase: "Onboarding", kind: "focus", disposition: "retain",
  purpose: "Branch: same email domain. Ask to join, or start a separate workspace.",
  html: () => focus(`<h1 class="title">Northbeam is already on Huntloop</h1><p class="desc t14">2 people from northbeam.example work in this workspace.</p>
  <div class="col g10 mt24" style="gap:10px"><div class="opt on"><span class="box">${icon("check", 12)}</span><div class="grow"><div class="b6 t14">Ask to join Northbeam</div><div class="t12 muted mt4">An admin approves you. You'll see the team's companies, contacts and pipeline.</div></div><div class="row" style="margin-left:-4px"><span class="avatar">JK</span><span class="avatar" style="margin-left:-8px;background:var(--hl-success-surface);color:var(--hl-success-text)">AT</span></div></div>
  <div class="opt"><span class="box"></span><div class="grow"><div class="b6 t14">Start my own workspace</div><div class="t12 muted mt4">Separate from the team. You can join theirs later.</div></div></div></div>
  <div class="row between mt24"><span class="t13 muted">Join requests show in the admin's notifications.</span>${btn("Send request", { v: "primary", lg: true })}</div>`),
});

/* ── First-run Home ── */
const homeStart = ({ role = "founder", noSite = false, list = false, hub = "open", research = 45 } = {}) => {
  const items = list
    ? [["upload", "Import a list", "Upload a CSV, Huntloop reads and ranks it", true], START_HUNT[1], START_HUNT[2], START_HUNT[0], START_HUNT[4], START_HUNT[5]]
    : noSite
      ? [START_HUNT[2], ["upload", "Import a list", "Upload a CSV, Huntloop reads and ranks it", true], START_HUNT[5], START_HUNT[0], START_HUNT[1], START_HUNT[4]]
      : START_HUNT;
  const main = `<h1 class="ptitle">Good morning, Maya</h1><p class="desc">${list ? "Start with the list you already have. Huntloop ranks it and finds the people." : noSite ? "You're exploring on your own. Pick anything. Huntloop asks what it needs as you go." : "Huntloop is reading your website. Start anywhere, nothing waits for it."}</p>
    ${noSite || list ? "" : `<div class="mt16">${researchLine(research)}</div>`}
    <div class="row between mt24"><span class="label">Start here</span><span class="t12 muted">Picked for: ${list ? "Work through my list · SDR" : noSite ? "Exploring" : "Find new customers · Find contacts"}</span></div>${starting(items, hub === "open" ? 2 : 3)}
    <div class="card pad mt24 row g12"><span class="tile ai">${icon("sparkles", 16)}</span><div class="grow"><div class="b6 t14">Or just say what you want</div><div class="t12 muted mt4">"Find 20 UK fintechs hiring for compliance" · "Who should I call this week?"</div></div>${btn("Ask Huntloop", { icon: "sparkles" })}</div>
    <p class="t12 muted mt24">Your Command Center fills in as Huntloop finds companies and you start working them. Nothing here is a placeholder.</p>`;
  return shell({ section: "home", hub: hub === "pill" ? "pill" : undefined, maxw: hub === "open" ? 1280 : 1080,
    body: hub === "open" ? `<div style="display:grid;grid-template-columns:1fr 280px;gap:24px;align-items:start"><div>${main}</div><div style="margin-top:4px">${hubOpen()}</div></div>` : main });
};
add({ slug: "home-first-run", name: "Home, first run (founder, website given)", phase: "First-run workspace", kind: "app", disposition: "improve", purpose: "No empty metrics. Six starting actions ordered by objectives. Research runs in the background. The Hub is open.", html: () => homeStart() });
add({ slug: "home-first-run-personal", name: "Home, first run (no website)", phase: "First-run workspace", kind: "app", disposition: "improve", purpose: "Branch: personal workspace. Actions that need no company come first.", html: () => homeStart({ noSite: true }) });
add({ slug: "home-first-run-list", name: "Home, first run (SDR with a list)", phase: "First-run workspace", kind: "app", disposition: "improve", purpose: "Objective 'Work through my list' leads with Import.", html: () => homeStart({ list: true, hub: "pill" }) });
add({
  slug: "hub-expanded", name: "Onboarding Hub, expanded", phase: "First-run workspace", kind: "app", disposition: "replace",
  purpose: "Milestones come from real rows (org_activation). One action each. Collapse and dismiss. Never a wizard.",
  html: () => shell({ section: "discover", active: "opportunities", trail: "Discover", hub: "open", body: `${header("Opportunities", "Companies that fit your profile, ranked by priority and why now.", btn("Find companies", { v: "primary", icon: "compass" }))}<div class="card mt24" style="padding:48px;text-align:center"><span class="tile" style="margin:0 auto;width:44px;height:44px">${icon("compass", 20)}</span><div class="b6 t16 mt12">No companies yet</div><div class="t13 muted mt4">Run a first search. It starts with a small sample so you see the hit rate before spending more.</div><div class="mt16">${btn("Find companies", { v: "primary" })}</div></div>` }),
});
add({
  slug: "hub-collapsed", name: "Onboarding Hub, collapsed and dismissed", phase: "First-run workspace", kind: "app", disposition: "replace",
  purpose: "Collapsed: a pill with progress. Dismissed: reopen from the account menu or ⌘K 'Setup'.",
  html: () => shell({ section: "home", hub: "pill", maxw: 1080, body: `<h1 class="ptitle">Good morning, Maya</h1><p class="desc">Huntloop is reading your website. Start anywhere.</p><div class="mt16">${researchLine(70, "Reading northbeam.example · 4 of 5")}</div>${starting(START_HUNT)}
    <div class="card mt24" style="width:280px;padding:6px;margin-left:auto"><div class="t11 muted" style="padding:6px 10px">Account menu, after the Hub is dismissed</div>${["What Huntloop knows about you", "Setup guide · 2 of 8", "Account & privacy", "Theme", "Sign out"].map((t, i) => `<div class="ni" style="${i === 1 ? "background:var(--hl-nav-active);color:var(--hl-brand-text)" : ""}">${t}</div>`).join("")}</div>` }),
});
add({
  slug: "home-research-done", name: "Home, research finished: confirm", phase: "First-run workspace", kind: "app", disposition: "improve",
  purpose: "The background research becomes a short card of what was understood, each line tagged and cited. One press confirms.",
  html: () => shell({ section: "home", hub: "pill", maxw: 1080, body: `<h1 class="ptitle">Good morning, Maya</h1><p class="desc">Huntloop finished reading your website.</p>
  <div class="card mt16"><div class="padl row between" style="border-bottom:1px solid var(--hl-border-subtle)"><div><div class="b6 t16">Here's what I understood about Northbeam</div><div class="t12 muted mt4">From northbeam.example and 3 public sources · 2 minutes ago</div></div><div class="row">${btn("Edit")}${btn("Looks right", { v: "primary", icon: "check" })}</div></div>
  <div class="div">${[["What you sell", "Compliance analytics that turn transaction data into regulator-ready reports", "verified"], ["Who buys it", "UK fintechs, 50–500 staff: payments, lending, wealth", "assumed"], ["Who signs", "Head of Compliance, Chief Risk Officer", "assumed"], ["Why they buy now", "A regulator review, a new risk hire, entering a new market", "assumed"], ["Competitors", "ComplyGrid, Ledgerwise", "verified"]].map(([k, v, p]) => `<div class="row g16" style="padding:12px 24px"><span class="t12 muted" style="width:140px">${k}</span><span class="t13 grow">${v}</span>${prov(p)}<span class="btn ghost sm">${icon("pencil", 13)}</span></div>`).join("")}</div>
  <div class="padl t12 muted" style="border-top:1px solid var(--hl-border-subtle)">Confirming saves this as your business profile. Every search and score uses it. Change it any time in Learn → Business profile.</div></div>${starting(START_HUNT.slice(0, 3))}` }),
});
add({
  slug: "home-research-failed", name: "Home, research partial or failed", phase: "First-run workspace", kind: "app", disposition: "improve",
  purpose: "Honest state: what worked, what didn't, what to do. Nothing else is blocked.",
  html: () => shell({ section: "home", hub: "pill", maxw: 1080, body: `<h1 class="ptitle">Good morning, Maya</h1><p class="desc">Start anywhere.</p>
  <div class="mt16">${note("warn", "triangle-alert", `<div class="b6">I could only read part of northbeam.example</div><div class="t13 sec mt4">The pricing and customer pages didn't load (the site blocked automated reading). I found what you sell, but not who you sell to.</div><div class="row mt8">${btn("Tell me in one sentence", { sm: true, v: "primary" })}${btn("Try another page", { sm: true })}${btn("Skip", { sm: true, v: "ghost" })}</div>`)}</div>${starting(START_HUNT)}` }),
});

/* ── Progressive setup in Discover ── */
add({
  slug: "discover-first-visit", name: "Discover, first visit: confirm the assumptions", phase: "Progressive setup", kind: "app", disposition: "relocate",
  purpose: "The ICP is asked only now, drafted from the research, as collapsed 'We assumed' rows. The detailed form is one click away.",
  html: () => shell({ section: "discover", active: "opportunities", trail: "Discover", hub: "pill", body: `${header("Find companies", "Huntloop searches for companies like your best customers, then checks each one for a reason to buy now.")}
  <div class="card mt24"><div class="padl"><div class="b6 t16">Before the first search, check what I assumed</div><div class="t13 muted mt4">Drafted from your website. Change anything, or search as it is.</div></div>
  <div class="div" style="border-top:1px solid var(--hl-border-subtle)">${[["Industries", "Payments · Lending · Wealth management", "assumed"], ["Company size", "50–500 staff", "assumed"], ["Regions", "United Kingdom", "verified"], ["Buying triggers", "Regulator review · New risk or compliance hire · New market", "assumed"], ["Leave out", "Banks over 5,000 staff · Your current customers (none imported)", "you"]].map(([k, v, p]) => `<div class="row g16" style="padding:12px 24px"><span class="t12 muted" style="width:140px">${k}</span><span class="t13 grow">${v}</span>${prov(p)}${icon("chevron-down", 15, "faint")}</div>`).join("")}</div>
  <div class="padl row between" style="border-top:1px solid var(--hl-border-subtle)"><span class="t13 sec">${icon("radar", 14)} 6 sources will be watched for news about these companies. <span style="color:var(--hl-brand-text)">Review</span></span><div class="row">${btn("Edit in detail", { v: "ghost" })}${btn("Search with these", { v: "primary", after: "arrow-right" })}</div></div></div>` }),
});
add({
  slug: "hunt-estimate", name: "Sample search: estimate and confirm", phase: "Progressive setup", kind: "app", disposition: "replace",
  purpose: "Replaces 'Hunt now'. Shows what it will use against what's left, a cap and an early stop, then asks.",
  html: () => shell({ section: "discover", active: "opportunities", trail: "Discover", body: `${header("Find companies", "")}
  <div class="card mt16" style="max-width:640px"><div class="padl"><div class="b6 t16">Start with a sample of 25</div><div class="t13 muted mt4">I'll check 25 companies first and show you how many really fit. Then you decide whether to run the rest.</div></div>
  <div class="padl col g12" style="border-top:1px solid var(--hl-border-subtle)">
    <div class="row between t13"><span class="sec">Research runs</span><span><b>about 25</b> <span class="muted">of 90 left this month</span></span></div><div class="bar"><i style="width:28%"></i></div>
    <div class="row between t13"><span class="sec">Contact lookups</span><span><b>0</b> <span class="muted">not used until you ask for contacts</span></span></div>
    <div class="row g12 mt8"><div class="grow">${field("Use at most", "30 research runs", { end: icon("chevrons-up-down", 14, "faint") })}</div><div class="grow">${field("Stop early if", "fewer than 30% fit", { end: icon("chevrons-up-down", 14, "faint") })}</div></div></div>
  <div class="padl row between" style="border-top:1px solid var(--hl-border-subtle)"><span class="t12 muted">Takes about 2 minutes. You can leave this page.</span><div class="row">${btn("Cancel", { v: "ghost" })}${btn("Run the sample", { v: "primary" })}</div></div></div>` }),
});
add({
  slug: "hunt-running", name: "Sample search running", phase: "Progressive setup", kind: "app", disposition: "replace",
  purpose: "Real stage progress from the job queue. Results appear as they're scored. The rest of the app stays usable.",
  html: () => shell({ section: "discover", active: "opportunities", trail: "Discover", body: `${header("Find companies", "Sample of 25 · started 48 seconds ago")}
  <div style="display:grid;grid-template-columns:300px 1fr;gap:16px" class="mt24"><div class="card pad">${step("done", "Found 25 companies that match", "From your profile and 2 look-alikes")}${step("done", "Filled in what's known", "25 of 25")}${step("run", "Judging each against your profile", "14 of 25")}${step("next", "Working out why each matters now")}<div class="t12 muted mt12">Used so far: 14 research runs</div></div>
  <div class="card" style="overflow:hidden"><div class="row between" style="padding:12px 16px;border-bottom:1px solid var(--hl-border-subtle)"><span class="b6 t14">Scored so far</span><span class="t12 muted">8 fit · 6 don't</span></div><div class="div">${OPPS.slice(0, 3).map((o) => oppCard(o, { fb: false })).join("")}<div class="pad col g8"><div class="sk" style="width:40%"></div><div class="sk" style="width:70%"></div></div></div></div></div>` }),
});
add({
  slug: "hunt-result", name: "Sample result: hit rate, estimate, run the rest?", phase: "Progressive setup", kind: "app", disposition: "replace",
  purpose: "Apollo's best moment, Huntloop's way: the hit rate, the share with cited evidence, an estimate, the assumption check, then a choice.",
  html: () => shell({ section: "discover", active: "opportunities", trail: "Discover", body: `${header("Find companies", "Sample finished · 2 minutes")}
  <div class="card mt16"><div class="padl row g24"><div><div class="t12 muted">Fit your profile</div><div style="font-size:28px;font-weight:650">14 <span class="t14 muted b5">of 25 · 56%</span></div></div><div><div class="t12 muted">Have cited evidence</div><div style="font-size:28px;font-weight:650">12 <span class="t14 muted b5">of 14</span></div></div><div><div class="t12 muted">If you run all 140 matches</div><div style="font-size:28px;font-weight:650">≈ 75 <span class="t14 muted b5">likely fits · about 115 runs</span></div></div></div>
  <div class="padl" style="border-top:1px solid var(--hl-border-subtle)">${note("info", "sparkles", `I assumed you sell to <b>UK payments, lending and wealth firms of 50–500 staff</b>. Right? <span class="row mt8">${btn("Yes", { sm: true })}${btn("Adjust", { sm: true })}</span>`)}</div>
  <div class="padl row between" style="border-top:1px solid var(--hl-border-subtle)"><span class="t13 muted">115 companies not yet researched. You have 65 runs left this month.</span><div class="row">${btn("Keep these 14", {})}${btn("Run 65 more now", { v: "primary" })}</div></div></div>
  <div class="card mt16 div">${OPPS.slice(0, 3).map((o) => oppCard(o)).join("")}</div>` }),
});
add({
  slug: "opportunities", name: "Opportunities, steady state", phase: "Progressive setup", kind: "app", disposition: "improve",
  purpose: "Adds the evidence-strength line and one-tap fit feedback with a reason. Sticky toolbar (unchanged).",
  html: () => shell({ section: "discover", active: "opportunities", trail: "Discover", counts: { opportunities: 14 }, body: `${header("Opportunities", "14 companies scored against your profile.", btn("Find companies", { v: "primary", icon: "compass" }))}
  <div class="row between mt16"><div class="row g6"><span class="chip on">All 14</span><span class="chip">${prio("hot")} 2</span><span class="chip">${prio("warm")} 9</span><span class="chip">${prio("watch")} 3</span></div><div class="row">${btn("Filters", { icon: "sliders-horizontal", sm: true })}${btn("Sort: priority", { sm: true })}</div></div>
  <div class="card mt12 div">${OPPS.map((o) => oppCard(o)).join("")}</div>
  <div class="card pad mt12" style="max-width:520px;margin-left:auto"><div class="t12 muted">After 👎 on Lumen Remit</div><div class="row wrap g6 mt8">${["Too small", "Wrong industry", "Already a customer", "No budget", "Other…"].map((c, i) => `<span class="chip ${i === 0 ? "on" : ""}">${c}</span>`).join("")}</div><div class="t12 muted mt8">Recorded. Huntloop tests it before changing future scores.</div></div>` }),
});
add({
  slug: "opportunity-detail", name: "Opportunity detail", phase: "Progressive setup", kind: "app", disposition: "improve",
  purpose: "Verdict, why now with evidence, the evidence-strength line, feedback, next step, share. Contact discovery inline.",
  html: () => shell({ section: "discover", active: "opportunities", trail: "Discover / <span style='color:var(--hl-text)'>Opportunities</span>", body: `<div class="row between"><div><div class="row g12"><h1 class="ptitle">Osprey Pay</h1>${prio("hot")}${score(88)}</div><div class="t13 muted mt4 mono">osprey-pay.example · Payments · 180 staff · London</div></div><div class="row">${btn("Share", { icon: "share-2" })}${btn("Not a fit", { icon: "thumbs-down" })}${btn("Find contacts", { v: "primary", icon: "users" })}</div></div>
  <div style="display:grid;grid-template-columns:1fr 340px;gap:16px" class="mt24"><div class="col g16"><div class="card pad"><div class="row between"><span class="label">Why now</span>${evStrength(5, "6 days", 2)}</div><div class="t15 b6 mt8">Hiring 3 compliance analysts six weeks after an FCA review</div>
    <div class="col g8 mt12">${[["verified", "3 open roles: Compliance Analyst (x2), Regulatory Reporting Lead", "careers page · 6 days"], ["verified", "FCA review mentioned in the CEO's Q3 update", "company blog · 3 weeks"], ["assumed", "Likely building regulator reporting in-house now", "from the two above"]].map(([p, t, s]) => `<div class="row g12 well" style="padding:10px 12px">${prov(p)}<span class="t13 grow">${t}</span><span class="t12 muted">${s}</span></div>`).join("")}</div></div>
    <div class="card pad"><span class="label">Score breakdown</span><div class="col g8 mt12">${[["Industry fit", 95], ["Size", 90], ["Trigger strength", 85], ["Timing", 80]].map(([k, v]) => `<div class="row g12"><span class="t13" style="width:140px">${k}</span><div class="bar grow"><i style="width:${v}%"></i></div><span class="t12 muted" style="width:28px">${v}</span></div>`).join("")}</div><div class="row between mt12"><span class="t12 muted">Disagree with a part?</span><span class="btn ghost sm">This seems off</span></div></div></div>
  <div class="col g16"><div class="card pad"><span class="label">Next step</span><div class="t13 mt8">Find the Head of Compliance and draft a first message.</div><div class="row mt12">${btn("Find contacts", { sm: true, v: "primary" })}${btn("Set a different step", { sm: true })}</div></div><div class="card pad"><span class="label">Good fit?</span><div class="row mt8">${btn("Good fit", { sm: true, icon: "thumbs-up" })}${btn("Not a fit", { sm: true, icon: "thumbs-down" })}</div><div class="t12 muted mt8">Your answer is tested against outcomes before it changes scoring.</div></div></div></div>` }),
});
add({
  slug: "contacts-first-visit", name: "Contacts, first visit: who do you talk to?", phase: "Progressive setup", kind: "app", disposition: "introduce",
  purpose: "A new page over existing contacts. Personas are asked here, inferred first. One question, with the reason.",
  html: () => shell({ section: "contacts", active: "people", trail: "Contacts", body: `${header("People", "The people to reach at your companies.")}
  <div class="card mt24 padl"><div class="row g12" style="align-items:flex-start"><span class="tile ai">${icon("sparkles", 16)}</span><div class="grow"><div class="b6 t15">Who do you usually talk to first?</div><div class="t13 muted mt4">Why I'm asking: so contact lookups find the right person and don't spend on the wrong one. I suggested these from your profile.</div>
  <div class="row wrap g6 mt12">${["Head of Compliance", "Chief Risk Officer", "MLRO", "COO", "CFO", "+ Add a role"].map((c, i) => `<span class="chip ${i < 2 ? "on" : ""}">${i < 2 ? icon("check", 13) : ""}${c}</span>`).join("")}</div>
  <div class="row mt16">${btn("Save and find contacts at 2 hot companies", { v: "primary" })}${btn("Not now", { v: "ghost" })}</div></div></div></div>
  <div class="card mt16" style="padding:40px;text-align:center"><div class="t13 muted">No contacts yet. Contacts appear here when you look them up from a company, or import them.</div><div class="row mt12" style="justify-content:center">${btn("Import contacts", { icon: "upload" })}</div></div>` }),
});
add({
  slug: "contacts-list", name: "Contacts list, with a lookup limit", phase: "Progressive setup", kind: "app", disposition: "introduce",
  purpose: "People across companies, with verified state and fit feedback. The plan limit shows inline with a fitting alternative.",
  html: () => shell({ section: "contacts", active: "people", trail: "Contacts", body: `${header("People", "9 people at 4 companies.", btn("Find more", { v: "primary", icon: "search" }))}
  <div class="mt16">${note("warn", "gauge", `<b>You've used 48 of 50 contact lookups this month.</b> Finding the 6 people you selected needs 6. <span class="row mt8">${btn("Find the top 2 now", { sm: true, v: "primary" })}${btn("Queue the rest for 1 Jan", { sm: true })}${btn("See plans", { sm: true, v: "ghost" })}</span>`)}</div>
  <div class="card mt16" style="overflow:hidden"><table class="tbl"><thead><tr><th style="width:28px"></th><th>Name</th><th>Role</th><th>Company</th><th>Email</th><th>Fit</th><th></th></tr></thead><tbody>${[["Hannah Okafor", "Head of Compliance", "Osprey Pay", "verified", "Right person"], ["Daniel Price", "Chief Risk Officer", "Tallis Lending", "verified", ""], ["Sofia Marin", "MLRO", "Ridgeway Payroll", "guessed", ""], ["Tom Ellery", "COO", "Calder Wealth", "none", ""]].map(([n, r, c, e, f], i) => `<tr><td><span class="box" style="${i < 2 ? "background:var(--hl-brand);border-color:var(--hl-brand)" : ""}">${i < 2 ? icon("check", 12) : ""}</span></td><td class="b5">${n}</td><td class="sec">${r}</td><td>${c}</td><td>${e === "verified" ? badge("Verified", "success", "badge-check") : e === "guessed" ? badge("Pattern guess", "ai") : `<span class="muted t12">Not looked up</span>`}</td><td>${f ? badge(f, "neutral", "thumbs-up") : feedback()}</td><td>${btn("Draft", { sm: true })}</td></tr>`).join("")}</tbody></table></div>` }),
});
add({
  slug: "outreach-first-draft", name: "Outreach, first draft with inline questions", phase: "Progressive setup", kind: "app", disposition: "improve",
  purpose: "Sign-off and length are asked beside the first draft (existing catalog questions), never up front.",
  html: () => shell({ section: "outreach", active: "drafts", trail: "Outreach", body: `${header("Draft for Hannah Okafor", "Osprey Pay · Head of Compliance")}
  <div style="display:grid;grid-template-columns:1fr 320px;gap:16px" class="mt24"><div class="card padl"><div class="t12 muted">Subject</div><div class="t14 b5 mt4">Regulatory reporting after the FCA review</div><div class="t14 mt16" style="line-height:1.65">Hi Hannah,<br><br>Saw Osprey is hiring three compliance analysts after the FCA review mentioned in Q3. Teams in that spot usually spend the first months rebuilding reports by hand.<br><br>Northbeam turns your transaction data into regulator-ready reports, so the new hires start on analysis, not spreadsheets.<br><br>Worth 20 minutes next week?<br><br><span class="muted">[sign-off]</span></div>
  <div class="row between mt16"><span class="t12 muted">${icon("file-text", 13)} Grounded in 2 cited facts · <span style="color:var(--hl-brand-text)">Why this line?</span></span><div class="row">${btn("Redraft")}${btn("Approve", { v: "primary" })}</div></div></div>
  <div class="col g12"><div class="card pad"><div class="row g6 b6 t14">${icon("message-square", 15)}How do you sign your emails?</div><div class="t12 muted mt4">So drafts end the way you would. Asked once.</div><div class="mt8">${field("", "Best,<br>Maya")}</div><div class="row mt8">${btn("Save", { sm: true, v: "primary" })}${btn("Skip", { sm: true, v: "ghost" })}</div></div>
  <div class="card pad"><div class="row g6 b6 t14">${icon("ruler", 15)}How long should a first email be?</div><div class="col g6 mt8">${["Short, under 80 words", "Medium, 80 to 150", "Whatever it needs"].map((c, i) => `<span class="chip ${i === 0 ? "on" : ""}" style="justify-content:flex-start">${c}</span>`).join("")}</div></div></div></div>` }),
});
add({
  slug: "outreach-connect-mailbox", name: "Sending needs a mailbox: asked at the moment of need", phase: "Progressive setup", kind: "app", disposition: "relocate",
  purpose: "Mailbox and channel are asked on the first send, with alternatives that need no connection.",
  html: () => shell({ section: "outreach", active: "drafts", trail: "Outreach", body: `${header("Drafts & campaigns", "3 drafts approved.")}
  <div class="card mt24" style="max-width:620px"><div class="padl"><div class="b6 t16">How should these 3 messages go out?</div><div class="t13 muted mt4">Nothing is sent without your OK. You can change this later.</div></div>
  <div class="padl col g10" style="border-top:1px solid var(--hl-border-subtle);gap:10px"><div class="opt on"><span class="box">${icon("check", 12)}</span><div class="grow"><div class="b6 t14">From my work email</div><div class="t12 muted mt4">Connect Gmail or Outlook. Each message waits for your approval.</div><div class="row mt8">${btn("Connect Gmail", { sm: true, v: "primary" })}${btn("Connect Outlook", { sm: true })}</div></div></div>
  <div class="opt"><span class="box"></span><div class="grow"><div class="b6 t14">I'll send them myself</div><div class="t12 muted mt4">Copy each one. Mark it sent so Huntloop tracks replies.</div></div></div><div class="opt"><span class="box"></span><div class="grow"><div class="b6 t14">Export to my CRM or sequencer</div><div class="t12 muted mt4">CSV now, or HubSpot once connected.</div></div></div></div>
  <div class="padl" style="border-top:1px solid var(--hl-border-subtle)">${note("quiet", "info", "Sending from Huntloop needs a paid plan. Drafting and copying are free.")}</div></div>` }),
});
add({
  slug: "import-list", name: "Import a list", phase: "Progressive setup", kind: "app", disposition: "improve",
  purpose: "Columns are inferred, then confirmed. Ranks against the profile, or by fit signals when there is no profile yet.",
  html: () => shell({ section: "discover", active: "import", trail: "Discover", body: `${header("Import a list", "accounts-q1.csv · 212 rows")}
  <div class="card mt24"><div class="padl b6 t15">I matched your columns. Check them.</div><table class="tbl"><thead><tr><th>Your column</th><th>Huntloop field</th><th>Example</th><th></th></tr></thead><tbody>${[["Company Name", "Company", "Osprey Pay", "verified"], ["Website", "Domain", "osprey-pay.example", "verified"], ["Owner", "Assigned to", "Maya Reyes", "assumed"], ["Notes", "Keep as a note", "Met at Money20/20", "assumed"], ["Tier", "Don't import", "A", ""]].map(([a, b, c, p]) => `<tr><td class="b5">${a}</td><td>${field("", b, { end: icon("chevrons-up-down", 14, "faint") }).replace('class="field', 'style="height:32px" class="field')}</td><td class="mono muted">${c}</td><td>${p ? prov(p) : ""}</td></tr>`).join("")}</tbody></table>
  <div class="padl row between" style="border-top:1px solid var(--hl-border-subtle)"><span class="t13 muted">3 rows have no website. I'll try to find them (no cost).</span><div class="row">${btn("Back", { v: "ghost" })}${btn("Import and rank 212", { v: "primary" })}</div></div></div>` }),
});
add({
  slug: "research-company", name: "Research a company", phase: "Progressive setup", kind: "app", disposition: "improve",
  purpose: "Renamed from 'Analyze a URL'. Cost is shown before it runs. The result is fully cited.",
  html: () => shell({ section: "discover", active: "research", trail: "Discover", body: `${header("Research a company", "Paste a website. You get a sourced read in about a minute.")}
  <div class="row g12 mt16"><div class="grow">${field("", "tallis.example", { icon: "globe" })}</div>${btn("Research · 1 run", { v: "primary", lg: true })}</div>
  <div class="card mt16"><div class="padl row between" style="border-bottom:1px solid var(--hl-border-subtle)"><div class="row g12"><span class="b6 t16">Tallis Lending</span>${prio("hot")}${score(84)}</div><div class="row">${btn("Add to opportunities", { v: "primary", sm: true })}${btn("Find contacts", { sm: true })}</div></div>
  <div class="div">${[["What they do", "Consumer lending app, 240 staff, FCA-authorised", "verified", "company site"], ["Recent change", "New Head of Risk started 2 weeks ago", "verified", "LinkedIn post"], ["Fit with you", "Strong: lending, UK, in your size band", "assumed", "your profile"], ["Unknown", "Current reporting tool", "unknown", ""]].map(([k, v, p, s]) => `<div class="row g16" style="padding:12px 24px"><span class="t12 muted" style="width:120px">${k}</span><span class="t13 grow">${v}</span>${p === "unknown" ? badge("Not established", "neutral") : prov(p)}<span class="t12 muted" style="width:100px;text-align:right">${s}</span></div>`).join("")}</div></div>` }),
});

/* ── Ask Huntloop ── */
const oppsBody = `${header("Opportunities", "14 companies scored against your profile.", btn("Find companies", { v: "primary", icon: "compass" }))}<div class="card mt24 div">${OPPS.slice(0, 4).map((o, i) => oppCard(o, { fb: false }).replace('<div class="pad"', `<div class="pad" ${i > 0 && i < 3 ? 'style="background:var(--hl-brand-surface);padding:14px 16px"' : ""}`)).join("")}</div>`;
add({
  slug: "ask-launcher", name: "Ask Huntloop, closed", phase: "Ask Huntloop", kind: "app", disposition: "replace",
  purpose: "Out of the nav. A launcher in the global bar (⌘J) on every page, and ⌘K hands questions to it.",
  html: () => shell({ section: "discover", active: "opportunities", trail: "Discover", body: oppsBody + `<div class="card mt16" style="width:560px;margin:0 auto;padding:8px"><div class="search" style="width:100%;background:var(--hl-surface);border:1px solid var(--hl-border-default)">${icon("search", 15)}<span class="grow" style="color:var(--hl-text)">who replied this week</span></div><div class="ni mt8" style="background:var(--hl-nav-active);color:var(--hl-brand-text)">${icon("sparkles", 15)}<span class="grow">Ask Huntloop: "who replied this week"</span><span class="kbd">↵</span></div><div class="ni">${icon("inbox", 15)}Open Inbox</div></div>` }),
});
add({
  slug: "ask-panel-context", name: "Ask Huntloop, open with page context", phase: "Ask Huntloop", kind: "app", disposition: "replace",
  purpose: "Docked, resizable, collapsible. Knows the page and the 2 selected rows. Shows what it used. Suggests from state.",
  html: () => shell({ section: "discover", active: "opportunities", trail: "Discover", askWidth: 400, body: oppsBody, ask: askPanel(`<div class="msg-a"><div class="b6">What would you like to do with these?</div><div class="t12 muted mt4">You selected Tallis Lending and Ridgeway Payroll.</div></div>${choices([["Find the right contacts at both", "about 2 lookups"], ["Compare them side by side", ""], ["Draft a first message to each", ""], ["Why is Ridgeway only warm?", ""]])}`, { using: ["Opportunities page", "2 selected", "Business profile"] }) }),
});
add({
  slug: "ask-plan", name: "Ask Huntloop, multi-step plan", phase: "Ask Huntloop", kind: "app", disposition: "introduce",
  purpose: "A plan with real progress from the job queue: done, running, next. The page stays usable.",
  html: () => shell({ section: "home", maxw: 900, body: `<h1 class="ptitle">Good morning, Maya</h1><p class="desc">2 things need you.</p>${starting(START_HUNT.slice(0, 3))}`, ask: askPanel(`<div class="msg-u">Find 20 UK fintechs hiring for compliance and get me the right person at each</div><div class="msg-a">Here's the plan. I'll check with you before anything spends.</div><div class="card pad" style="padding:10px 14px">${step("done", "Turn this into a search", "Payments, lending, wealth · UK · hiring compliance roles")}${step("done", "Sample 25 companies", "14 fit · used 25 runs")}${step("run", "Rank the 14 and pick the top 20…", "only 14 fit, so 14")}${step("next", "Find the Head of Compliance at each", "needs approval · about 14 lookups")}</div><div class="t12 muted">You can close this panel. I'll keep going and tell you when it needs you.</div>`, { using: ["Business profile"] }) }),
});
add({
  slug: "ask-approval", name: "Ask Huntloop, approval before spending", phase: "Ask Huntloop", kind: "app", disposition: "introduce",
  purpose: "The same approval rules as the manual button, checked on the server. Cost against what's left, a cap, Confirm / Change / Cancel.",
  html: () => shell({ section: "home", maxw: 900, body: `<h1 class="ptitle">Good morning, Maya</h1><p class="desc">2 things need you.</p>${starting(START_HUNT.slice(0, 3))}`, ask: askPanel(`<div class="msg-a">The 14 companies are ranked. Next I'd find the Head of Compliance at each.</div><div class="card" style="border-color:var(--hl-brand-border)"><div class="pad" style="padding:12px 14px"><div class="row g6 b6 t14">${icon("shield-check", 15)}Needs your OK</div><div class="t13 mt8">Find contacts at 14 companies</div><div class="col g6 mt12"><div class="row between t13"><span class="sec">Contact lookups</span><span><b>about 14</b> <span class="muted">of 50 left</span></span></div><div class="bar"><i style="width:28%"></i></div><div class="row between t13 mt4"><span class="sec">Stop at</span><span class="b5">20 lookups</span></div></div></div><div class="row" style="padding:10px 14px;border-top:1px solid var(--hl-border-subtle)">${btn("Confirm", { v: "primary", sm: true })}${btn("Change", { sm: true })}${btn("Cancel", { sm: true, v: "ghost" })}</div></div><div class="t12 muted">Same check as the Find contacts button. Viewers can't approve spends.</div>`) }),
});
add({
  slug: "ask-partial", name: "Ask Huntloop, partial result with evidence", phase: "Ask Huntloop", kind: "app", disposition: "introduce",
  purpose: "Says what's done and what isn't, cites each record, names its limits, and offers next steps as one tap.",
  html: () => shell({ section: "contacts", active: "people", trail: "Contacts", body: `${header("People", "11 people at 14 companies.")}<div class="card mt24" style="height:400px"></div>`, ask: askPanel(`<div class="msg-a"><b>Found the right person at 11 of 14.</b><div class="col g6 mt8">${[["Hannah Okafor", "Osprey Pay", "verified email"], ["Daniel Price", "Tallis Lending", "verified email"], ["Sofia Marin", "Ridgeway Payroll", "pattern guess"]].map(([n, c, e]) => `<div class="row g6 t13">${icon("user-round", 13, "faint")}<span class="b5">${n}</span><span class="muted">· ${c}</span><span class="grow"></span>${e.startsWith("verified") ? badge("Verified", "success") : badge("Guess", "ai")}</div>`).join("")}<div class="t12 muted">+ 8 more in Contacts</div></div></div>
  ${note("quiet", "info", `<b>3 not found:</b> Calder Wealth, Lumen Remit, Harbor Pay have no public compliance lead. Used 14 lookups.`)}${choices([["Try the CRO at those 3 instead", "3 lookups"], ["Draft first messages to the 11", ""], ["Save the 11 as a list", ""]])}`, { using: ["Contacts page"] }) }),
});
add({
  slug: "ask-limit", name: "Ask Huntloop, plan limit with alternatives", phase: "Ask Huntloop", kind: "app", disposition: "introduce",
  purpose: "Exact numbers in the sentence, a default that fits the plan, and the reset date. The work so far stays.",
  html: () => shell({ section: "discover", active: "opportunities", trail: "Discover", body: oppsBody, ask: askPanel(`<div class="msg-u">Run all 140</div><div class="card" style="border-color:var(--hl-warning-border)"><div class="pad" style="padding:12px 14px"><div class="row g6 b6 t14">${icon("gauge", 15)}That needs 115 research runs. You have 65.</div><div class="t13 sec mt8">Your runs reset on 1 January. Nothing you've found so far is lost.</div></div><div class="col g6" style="padding:0 14px 12px">${choices([["Run the 65 most likely now", "Recommended"], ["Run 65 now, the rest on 1 Jan", "queued"], ["See plans", ""]])}</div></div>`) }),
});
add({
  slug: "ask-full-screen", name: "Learn › AI Assistant: Conversations (full page)", phase: "Ask Huntloop", kind: "app", disposition: "improve",
  purpose: "The full-page assistant stays in Learn. Same threads as the top-bar panel: expanding the panel opens this page on the same conversation; 'Back to panel' returns to where you were.",
  html: () => shell({ section: "learn", active: "assistant", trail: "Learn / AI Assistant", maxw: 1400, body: `<div style="display:grid;grid-template-columns:260px 1fr;gap:0;height:780px" class="card"><div style="border-right:1px solid var(--hl-border-subtle);padding:12px" class="col g4">${btn("New conversation", { icon: "plus", full: true })}<div style="margin:6px 0">${field("", "Search conversations", { icon: "search" })}</div><div class="ngroup">Today</div><div class="ni on">UK fintechs hiring compliance</div><div class="ni">Why is Ridgeway warm?</div><div class="ngroup">This week</div><div class="ni">Reply rate by trigger</div><div class="ni">Competitors in lending</div></div>
  <div class="col" style="min-height:0"><div class="row between" style="padding:12px 20px;border-bottom:1px solid var(--hl-border-subtle)"><span class="b6">UK fintechs hiring compliance</span><span class="row g6">${badge("Focus: Compliance reports", "neutral")}${btn("Back to panel", { sm: true, icon: "minimize-2" })}</span></div>
  <div class="col g16" style="padding:24px 20%;flex:1"><div class="msg-u">Find 20 UK fintechs hiring for compliance and get me the right person at each</div><div class="card pad">${step("done", "Sample 25 companies", "14 fit")}${step("done", "Rank the 14")}${step("done", "Find contacts", "11 of 14 found · 14 lookups")}</div><div class="msg-a"><b>Done.</b> 11 people at 11 companies, saved as the list "UK fintech compliance, Dec". Hannah Okafor at Osprey Pay is the strongest: <span style="color:var(--hl-brand-text)">[Osprey Pay · careers page]</span> <span style="color:var(--hl-brand-text)">[CEO Q3 update]</span>.</div></div>
  <div style="padding:12px 20%"><div class="input"><span class="grow">Ask a follow-up…</span><span class="btn primary sm" style="padding:0 8px">${icon("arrow-up", 14)}</span></div></div></div></div>` }),
});
add({
  slug: "ask-onboarding", name: "Ask Huntloop, conversational setup", phase: "Ask Huntloop", kind: "app", disposition: "introduce",
  purpose: "Branch: no company or website. The assistant asks follow-ups and writes the same profile fields, with a diff to confirm.",
  html: () => shell({ section: "home", maxw: 900, body: `<h1 class="ptitle">Good morning, Maya</h1><p class="desc">You're exploring on your own.</p>${starting(START_HUNT.slice(2, 5))}`, ask: askPanel(`<div class="msg-u">I want to start finding customers, but I don't have a website yet</div><div class="msg-a">No problem. Tell me in a sentence what you sell, and who you think buys it.</div><div class="msg-u">Bookkeeping for independent dental practices in the north of England</div><div class="msg-a">Here's what I'd save as your business profile:</div><div class="card pad" style="padding:10px 14px">${[["What you sell", "Bookkeeping for independent dental practices"], ["Who buys it", "Practice owners, 1–15 staff"], ["Regions", "North of England"]].map(([k, v]) => `<div class="row g6 t13" style="padding:4px 0"><span class="muted" style="width:100px">${k}</span><span class="grow">${v}</span>${prov("you")}</div>`).join("")}<div class="row mt8">${btn("Save", { sm: true, v: "primary" })}${btn("Change", { sm: true })}</div></div>`) }),
});
add({
  slug: "mobile-ask", name: "Mobile: Ask Huntloop as a sheet", phase: "Ask Huntloop", kind: "mobile", disposition: "replace",
  purpose: "Below lg, the panel is a full-height sheet from the bottom bar's Ask tab.",
  html: () => `<div class="mob"><div class="mtop">${icon("chevron-down", 18)}<span class="b6 grow">Ask Huntloop</span>${icon("history", 17, "faint")}</div><div class="col g12" style="padding:16px;flex:1"><div class="msg-u">Who should I call this week?</div><div class="msg-a"><b>Start with Hannah Okafor at Osprey Pay.</b> They're hiring 3 compliance analysts after an FCA review, and her email is verified.</div>${choices([["Draft a message to Hannah", ""], ["Show the other 4", ""]])}</div><div style="padding:12px;border-top:1px solid var(--hl-border-subtle);margin-bottom:64px"><div class="input" style="min-height:48px"><span class="grow">Ask…</span><span class="btn primary sm" style="padding:0 8px">${icon("arrow-up", 14)}</span></div></div>${mobBar("ask")}</div>`,
});

/* ── Home evolution ── */
add({
  slug: "home-early", name: "Home, early stage (week 1)", phase: "Home grows", kind: "app", disposition: "improve",
  purpose: "First real data: the Today queue, new since your last visit, first results, next-best actions. Starting actions shrink to a row.",
  html: () => shell({ section: "home", hub: "pill", maxw: 1200, body: `<h1 class="ptitle">Good morning, Maya</h1><p class="desc">3 things need you. 4 new since Tuesday.</p>
  <div style="display:grid;grid-template-columns:1fr 340px;gap:16px" class="mt24"><div class="col g16"><div><div class="row between"><span class="label">Who to pursue next</span><span class="t12" style="color:var(--hl-brand-text)">All 14 →</span></div><div class="card mt8 div">${OPPS.slice(0, 3).map((o) => oppCard(o)).join("")}</div></div>
  <div><span class="label">Suggested next</span><div class="col g8 mt8">${[["users", "Find contacts at your 2 hot companies", "about 2 lookups"], ["pen-line", "Draft a first message to Hannah Okafor", "Osprey Pay"], ["plug", "Connect a mailbox to send 3 approved drafts", ""]].map(([ic, t, s]) => `<div class="card row g12" style="padding:10px 14px"><span class="tile n" style="width:28px;height:28px">${icon(ic, 15)}</span><span class="t13 grow">${t}</span><span class="t12 muted">${s}</span>${btn("Do it", { sm: true })}</div>`).join("")}</div></div></div>
  <div class="col g16"><div><span class="label">Needs you · 3</span><div class="col g8 mt8">${[["Reply from Daniel Price", "Tallis Lending · 2h"], ["3 drafts waiting for approval", "Outreach"], ["Calder Wealth went quiet", "no reply in 7 days"]].map(([t, s]) => `<div class="card" style="padding:10px 14px"><div class="t13 b5">${t}</div><div class="t12 muted">${s}</div></div>`).join("")}</div></div>
  <div class="card pad"><span class="label">New since Tuesday</span><div class="col g6 mt8 t13"><span>4 companies found</span><span>2 triggers recorded</span><span>1 reply</span></div></div></div></div>
  <div class="row g8 mt24"><span class="t12 muted">Start something:</span>${START_HUNT.map(([ic, t]) => btn(t, { sm: true, icon: ic })).join("")}</div>` }),
});
add({
  slug: "home-command-center", name: "Home, Command Center (mature workspace)", phase: "Home grows", kind: "app", disposition: "improve",
  purpose: "Today's dashboard, re-cut: the queue first, then priority, why now and the loop. Every section has data, or it doesn't appear.",
  html: () => shell({ section: "home", maxw: 1440, body: `<div class="row between"><div><h1 class="ptitle">Command Center</h1><p class="desc">212 opportunities scored · what changed in your market, and who deserves your next hour.</p></div><div class="row">${btn("Find companies", { v: "primary", icon: "compass" })}</div></div>
  <div style="display:grid;grid-template-columns:1fr 320px;gap:16px" class="mt24"><div class="col g16"><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px">${[["Hot", 12, "hot"], ["Warm", 48, "warm"], ["Watch", 61, "watch"], ["Ignore", 91, "ignore"]].map(([l, v, p]) => `<div class="card pad"><div class="row between">${prio(p)}<span class="t12 muted">Open →</span></div><div style="font-size:28px;font-weight:650;margin-top:6px">${v}</div></div>`).join("")}</div>
  <div><span class="label">Why now</span><div class="card mt8 div">${OPPS.slice(0, 2).map((o) => oppCard(o)).join("")}</div></div>
  <div><span class="label">Loop this week</span><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px" class="mt8">${[["Discovered", 38], ["Researched", 31], ["Contacted", 22], ["Replied", 5]].map(([l, v]) => `<div class="card pad"><div class="t12 muted">${l}</div><div style="font-size:24px;font-weight:650">${v}</div></div>`).join("")}</div></div></div>
  <div class="col g16"><div><span class="label">Needs you · 6</span><div class="col g8 mt8">${[["Reply from Daniel Price", "Tallis · 2h"], ["5 drafts to approve", "Outreach"], ["Calder Wealth went quiet", "No reply in 7 days · follow-up drafted"]].map(([t, s]) => `<div class="card" style="padding:10px 14px"><div class="t13 b5">${t}</div><div class="t12 muted">${s}</div></div>`).join("")}</div></div>
  <div class="card pad" style="border-color:var(--hl-violet-surface)"><div class="row g6"><span class="label">What I learned</span>${prov("learned")}</div><div class="t13 mt8">Firms that hired a new risk lead in the last 30 days replied 3× more. I now rank that trigger higher.</div><div class="row mt8">${btn("See the test", { sm: true })}${btn("Undo", { sm: true, v: "ghost" })}</div></div></div></div>` }),
});

/* ── Learn ── */
const profileRows = (editing) => [
  ["What you sell", "Compliance analytics that turn transaction data into regulator-ready reports", "you", "Maya · 3 Dec"],
  ["Who buys it", "UK fintechs, 50–500 staff: payments, lending, wealth", editing ? "you" : "assumed", editing ? "Maya · just now" : "from your website · medium"],
  ["Buyer personas", "Head of Compliance · Chief Risk Officer", "you", "Maya · Contacts"],
  ["Buying triggers", "Regulator review · new risk hire · new market", "assumed", "from 4 sources · high"],
  ["Trigger weight", "A new risk lead in the last 30 days counts more", "learned", "test #12 · 3× replies"],
  ["Competitors", "ComplyGrid · Ledgerwise", "verified", "2 sources"],
];
add({
  slug: "business-profile", name: "Business knowledge with provenance", phase: "Learn", kind: "app", disposition: "merge",
  purpose: "Product, ICP, personas, triggers, competitors and memory in one place. Every item: provenance, evidence, confidence, edit.",
  html: () => shell({ section: "learn", active: "knowledge", trail: "Learn / AI Assistant", maxw: 980, body: `${header("Business knowledge", "What Huntloop knows about Northbeam. Every search, score and draft reads from here.", btn("History", { icon: "history" }))}
  <div class="row wrap g16 mt16 t12 muted">${[["verified","observed at a source"],["you","entered or confirmed by a person"],["assumed","inferred, not confirmed"],["learned","proven by an experiment"]].map(([k,t])=>`<span class="row g6" style="white-space:nowrap">${prov(k)}${t}</span>`).join("")}</div>
  <div class="card mt16 div">${profileRows().map(([k, v, p, s]) => `<div class="row g16" style="padding:14px 20px;align-items:flex-start"><span class="t12 muted" style="width:130px;padding-top:2px">${k}</span><div class="grow"><div class="t14">${v}</div><div class="t12 muted mt4">${s}</div></div>${prov(p)}${p === "assumed" ? btn("Confirm", { sm: true }) : ""}<span class="btn ghost sm">${icon("pencil", 13)}</span></div>`).join("")}</div>
  <div class="mt16">${note("info", "sparkles", `<b>Suggested change:</b> research shows you now also mention "EU e-money firms" on your site. Add the EU to regions? <span class="row mt8">${btn("Add", { sm: true })}${btn("Not now", { sm: true, v: "ghost" })}</span>`)}</div>` }),
});
add({
  slug: "business-profile-edit", name: "Business knowledge, correcting an assumption", phase: "Learn", kind: "app", disposition: "merge",
  purpose: "Inline edit. An Assumed item becomes You said. Huntloop never overwrites what a person said; it proposes instead.",
  html: () => shell({ section: "learn", active: "knowledge", trail: "Learn / AI Assistant", maxw: 980, body: `${header("Business knowledge", "What Huntloop knows about Northbeam.")}
  <div class="card mt24"><div class="row g16" style="padding:14px 20px;align-items:flex-start;background:var(--hl-field)"><span class="t12 muted" style="width:130px;padding-top:10px">Who buys it</span><div class="grow col g12"><div class="row wrap g6">${["Payments", "Lending", "Wealth", "Insurtech", "+ Add"].map((c, i) => `<span class="chip ${i < 2 || i === 3 ? "on" : ""}">${c}</span>`).join("")}</div><div class="row g12"><div class="grow">${field("Size", "50–1,000 staff")}</div><div class="grow">${field("Regions", "United Kingdom")}</div></div><div class="t12 muted">Why it said "Wealth": your case study page names Calder Wealth. <span style="color:var(--hl-brand-text)">Open source</span></div><div class="row">${btn("Save", { v: "primary", sm: true })}${btn("Cancel", { sm: true, v: "ghost" })}<span class="t12 muted">Saving changes 212 scores. Takes about a minute.</span></div></div>${prov("you")}</div></div>` }),
});
add({
  slug: "learning", name: "Learn › What we've learned: what changed and why", phase: "Learn", kind: "app", disposition: "merge",
  purpose: "What we've learned plus Performance. Each change is a tested hypothesis with its result and an undo. Feedback alone proves nothing.",
  html: () => shell({ section: "learn", active: "learned", trail: "Learn", body: `${header("Learning", "What Huntloop changed, the test behind it, and the results.")}
  <div class="row g6 mt16"><span class="chip on">Changes</span><span class="chip">Being tested · 2</span><span class="chip">Results</span></div>
  <div class="card mt12 div">${[["learned", "Rank 'new risk lead in 30 days' higher", "Test #12: 18 vs 6% reply rate over 64 sends · significant", "Active since 28 Nov"], ["learned", "Stop favouring firms under 20 staff", "Test #9: 0 of 9 replied vs 4 of 22 · significant", "Active since 19 Nov"], ["assumed", "Shorter first emails get more replies", "Test #14 running: 23 of 60 sends · not enough data yet", "Proposed from your edits"]].map(([p, t, r, s]) => `<div class="pad row g16" style="padding:14px 18px;align-items:flex-start">${prov(p === "assumed" ? "assumed" : "learned")}<div class="grow"><div class="b6 t14">${t}</div><div class="t13 sec mt4">${r}</div><div class="t12 muted mt4">${s}</div></div>${p === "assumed" ? btn("Stop test", { sm: true }) : btn("Undo", { sm: true })}</div>`).join("")}</div>
  <div class="mt16">${note("quiet", "info", "Your 👍 and 👎, edits and replies propose changes. A change goes live only when a test shows it helps.")}</div>` }),
});
add({
  slug: "market", name: "Learn › Intelligence: market and competitors", phase: "Learn", kind: "app", disposition: "merge",
  purpose: "Intelligence, Competitors and Prospect demand on one page with tabs.",
  html: () => shell({ section: "learn", active: "intelligence", trail: "Learn", body: `${header("Market", "What's moving in your market, your competitors, and what prospects ask for.")}
  <div class="row g6 mt16"><span class="chip on">Signals</span><span class="chip">Competitors · 2</span><span class="chip">What prospects ask for</span></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px" class="mt12"><div class="card div">${[["3 UK lenders announced FCA reviews this month", "4 sources", "verified"], ["ComplyGrid raised prices 20% for teams over 50", "ComplyGrid blog", "verified"], ["Demand for EU reporting is rising in your replies", "from 5 replies", "assumed"]].map(([t, s, p]) => `<div class="pad"><div class="row between"><span class="t14 b5">${t}</span>${prov(p)}</div><div class="t12 muted mt4">${s}</div></div>`).join("")}</div>
  <div class="card pad"><span class="label">Competitors</span>${[["ComplyGrid", "Seen in 4 of your deals · lost 1"], ["Ledgerwise", "Seen in 1 deal"]].map(([n, s]) => `<div class="row between mt12"><span class="b5 t14">${n}</span><span class="t12 muted">${s}</span></div>`).join("")}<div class="mt16">${btn("Add competitor", { sm: true, icon: "plus" })}</div></div></div>` }),
});

/* ── Navigation, settings, admin ── */
add({
  slug: "navigation", name: "Navigation: seven sections", phase: "Navigation & settings", kind: "app", disposition: "simplify",
  purpose: "Home, Discover, Contacts, Outreach, Pipeline, Learn, Settings. Learn keeps its name and gains the AI Assistant. The old routes redirect.",
  html: () => shell({ section: "discover", active: "searches", trail: "Discover", body: `${header("Searches & sources", "What Huntloop keeps looking for, and where it looks.")}
  <div class="card mt24" style="overflow:hidden"><table class="tbl"><thead><tr><th>Today</th><th>Becomes</th></tr></thead><tbody>${[["Hunt: Opportunities, Companies, Analyze, Imports", "Discover"], ["Company: Sources", "Discover → Searches & sources"], ["Engage: Needs you", "Home → Needs you"], ["Engage: Outreach, Outreach log, Inbox", "Outreach"], ["Engage: Pipeline", "Pipeline"], ["(none)", "Contacts → People (new)"], ["Company: Product, ICP", "Learn → AI Assistant → Business knowledge"], ["Learn: Intelligence · Company: Competitors", "Learn → Intelligence"], ["Learn: Performance, What we've learned, Memory, Prospect demand", "Learn (same names)"], ["(none)", "Learn → Experiments (new)"], ["Learn: Ask Huntloop", "Learn → AI Assistant (full page) + AI Assistant button in the top bar (⌘J)"], ["Team · Operate", "Settings → Team · Settings → Admin"]].map(([a, b]) => `<tr><td class="sec">${a}</td><td class="b5">${b}</td></tr>`).join("")}</tbody></table></div>` }),
});
add({
  slug: "settings", name: "Settings, with Admin set apart", phase: "Navigation & settings", kind: "app", disposition: "simplify",
  purpose: "Team moves in. Engine, AI spend and Activity log sit under Admin, which only owners and admins see.",
  html: () => shell({ section: "settings", active: "workspace", trail: "Settings", maxw: 880, body: `${header("Workspace", "Name, plan and defaults for Northbeam.")}
  <div class="card mt24 padl col g16">${field("Workspace name", "Northbeam")}${field("Address", "huntloop.pro/northbeam", { icon: "link" })}</div>
  <div class="card mt16 padl"><div class="row between"><div><div class="b6 t15">Plan & usage</div><div class="t12 muted mt4">Free · resets 1 January</div></div>${btn("See plans")}</div><div class="col g12 mt16">${[["Research runs", 25, 90], ["Contact lookups", 48, 50], ["Messages sent", 0, 0]].map(([l, u, m]) => `<div><div class="row between t13"><span>${l}</span><span class="muted">${m ? `${u} of ${m}` : "Needs a paid plan"}</span></div><div class="bar mt4"><i style="width:${m ? (u / m) * 100 : 0}%;${u / m > 0.8 ? "background:var(--hl-warning)" : ""}"></i></div></div>`).join("")}</div></div>` }),
});
add({
  slug: "plan-limit", name: "Plan & usage: upgrade path", phase: "Navigation & settings", kind: "app", disposition: "improve",
  purpose: "Plain names, not internal ones. Two variants of the upgrade path while billing is undecided (owner decision O-3).",
  html: () => shell({ section: "settings", active: "workspace", trail: "Settings", maxw: 980, body: `${header("Plans", "You're on Free.")}
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px" class="mt24">${[["Free", "£0", ["90 research runs", "50 contact lookups", "Drafts, no sending"], false], ["Team", "£—", ["600 research runs", "400 contact lookups", "Send from 3 mailboxes"], true], ["Scale", "Talk to us", ["Custom limits", "SSO, audit export", "Priority support"], false]].map(([n, p, f, rec]) => `<div class="card pad" style="${rec ? "border-color:var(--hl-brand)" : ""}"><div class="row between"><span class="b6 t16">${n}</span>${rec ? badge("Fits your usage", "brand") : n === "Free" ? badge("Current", "neutral") : ""}</div><div class="t20 b6 mt8">${p}</div><div class="col g6 mt12 t13 sec">${f.map((x) => `<span class="row g6">${icon("check", 14)}${x}</span>`).join("")}</div><div class="mt16">${n === "Free" ? "" : btn(rec ? "Upgrade" : "Contact us", { v: rec ? "primary" : "", full: true })}</div></div>`).join("")}</div>
  <div class="mt16">${note("quiet", "info", "<b>Variant B, if billing isn't built yet (O-3):</b> every 'Upgrade' becomes 'Ask for more' and sends a request to the Huntloop team, with the usage attached. No dead 'contact support' text.")}</div>` }),
});
add({
  slug: "admin-engine", name: "Admin: Engine diagnostics", phase: "Navigation & settings", kind: "app", disposition: "relocate",
  purpose: "Technical detail lives only here: queue health, schedule, provider keys. Members see one plain line elsewhere.",
  html: () => shell({ section: "settings", active: "engine", trail: "Settings / Admin", maxw: 980, body: `${header("Engine", "Is discovery running, and what's stopping it?", badge("Admins only", "neutral", "lock"))}
  <div class="mt16">${note("danger", "circle-alert", "<b>Discovery is paused.</b> The scheduler hasn't run since 1 Dec, 09:14. <span class='mono'>CRON_SECRET</span> is not set on this deployment. <span style='color:var(--hl-brand-text)'>How to fix</span>")}</div>
  <div class="card mt16" style="overflow:hidden"><table class="tbl"><thead><tr><th>Check</th><th>State</th><th>Detail</th></tr></thead><tbody>${[["Scheduler", "danger", "Last tick 1 Dec 09:14 · 0 of 100 succeeded"], ["Job queue", "success", "0 waiting · 0 failed in 24h"], ["AI provider", "success", "Configured · 3% of monthly budget"], ["Contact data provider", "warning", "Key set, never called"], ["Mail sending", "neutral", "Not configured"]].map(([c, s, d]) => `<tr><td class="b5">${c}</td><td>${badge({ danger: "Failing", success: "OK", warning: "Unverified", neutral: "Off" }[s], s)}</td><td class="mono muted">${d}</td></tr>`).join("")}</tbody></table></div>
  <div class="card pad mt16"><div class="t12 muted">What a member sees on Discover meanwhile:</div><div class="mt8">${note("quiet", "info", "New companies aren't being found right now. An admin has been told.")}</div></div>` }),
});

/* ── State boards ── */
add({
  slug: "states-core", name: "States: loading, empty, error, partial, success", phase: "States", kind: "board", disposition: "introduce",
  purpose: "One component per state. Loading keeps the final size. Empty names one action. Partial says what's missing.",
  html: () => `<div class="board" style="grid-template-columns:repeat(3,1fr)">
  <div><div class="cap">Loading · skeleton at final size</div>${card(`<div class="col g12"><div class="sk" style="width:45%;height:14px"></div><div class="sk" style="width:80%"></div><div class="sk" style="width:65%"></div><div class="sk" style="width:30%"></div></div>`)}</div>
  <div><div class="cap">Empty · one next action</div>${card(`<div style="text-align:center;padding:12px"><span class="tile" style="margin:0 auto">${icon("inbox", 16)}</span><div class="b6 t14 mt8">No replies yet</div><div class="t12 muted mt4">Replies appear here once a message is sent.</div><div class="mt12">${btn("Draft a message", { sm: true })}</div></div>`)}</div>
  <div><div class="cap">Error · what happened, retry</div>${card(note("danger", "circle-alert", `<b>Couldn't load contacts.</b><div class="t12 sec mt4">The connection dropped. Nothing was lost.</div><div class="mt8">${btn("Try again", { sm: true })}</div>`), "pad")}</div>
  <div><div class="cap">Partial success · PartialResult (new)</div>${card(`<div class="row g6 b6 t14">${icon("circle-check", 15)}11 of 14 done</div><div class="t13 sec mt4">3 companies have no public compliance lead.</div><div class="row mt12">${btn("Try another role", { sm: true })}${btn("Skip them", { sm: true, v: "ghost" })}</div>`)}</div>
  <div><div class="cap">Success · inline, with undo</div>${card(note("ok", "circle-check", `Saved as your business profile. <span style="color:var(--hl-brand-text)">Undo</span>`), "pad")}</div>
  <div><div class="cap">Busy · label changes, no jump</div>${card(`<div class="row between"><span class="t13">Reply-rate report</span>${btn("Generating…", { sm: true, icon: "loader" })}</div>`)}</div></div>`,
});
add({
  slug: "states-limits", name: "States: unavailable, restricted, plan limit, sample", phase: "States", kind: "board", disposition: "introduce",
  purpose: "Unavailable integration, permission-restricted, plan-limited, and sample or demo data, each with a word as well as a colour.",
  html: () => `<div class="board" style="grid-template-columns:repeat(2,1fr)">
  <div><div class="cap">Unavailable · Unavailable (new): no env names for members</div>${card(note("quiet", "plug-zap", `<b>Research isn't available right now.</b><div class="t12 sec mt4">An admin has been told. You can still import lists and work your pipeline.</div>`), "pad")}</div>
  <div><div class="cap">Permission-restricted · says who can</div>${card(`<div class="row g12"><span class="tile n">${icon("lock", 16)}</span><div class="grow"><div class="b6 t14">Only admins can change scoring</div><div class="t12 muted mt4">Jordan Kim and Amara Tunde are admins here.</div></div>${btn("Ask an admin", { sm: true })}</div>`)}</div>
  <div><div class="cap">Plan-limited · exact numbers, fitting default</div>${card(note("warn", "gauge", `<b>This needs 14 contact lookups. You have 2.</b><div class="row mt8">${btn("Find the top 2", { sm: true, v: "primary" })}${btn("Queue for 1 Jan", { sm: true })}${btn("See plans", { sm: true, v: "ghost" })}</div>`), "pad")}</div>
  <div><div class="cap">Sample and demo · SampleLabel (new) + shell banner</div>${card(`<div class="note n-warn">${icon("flask-conical", 16)}<div><b>Demo workspace.</b> Every company and person here is invented. Nothing is sent.</div></div><div class="row between mt12"><span class="b6 t14">Osprey Pay</span>${badge("Sample", "warning", "flask-conical")}</div><div class="t12 muted mt4">Sample result from 25 of 140. Not the full search.</div>`)}</div>
  <div><div class="cap">Provenance tags · always a word</div>${card(`<div class="row wrap g6">${prov("verified")}${prov("you")}${prov("assumed")}${prov("learned")}${badge("Not established", "neutral")}</div>`)}</div>
  <div><div class="cap">Stale evidence · amber</div>${card(`<div class="row g12">${evStrength(1, "94 days")}${badge("Evidence is old", "warning", "triangle-alert")}</div>`)}</div></div>`,
});

/* ── Mobile ── */
function mobBar(on) {
  return `<div class="mbot">${[["home", "house", "Home"], ["discover", "compass", "Discover"], ["contacts", "users", "Contacts"], ["outreach", "send", "Outreach"], ["ask", "sparkles", "Ask"]].map(([k, ic, l]) => `<div class="mbi ${k === on ? "on" : ""}">${icon(ic, 20)}<span>${l}</span></div>`).join("")}</div>`;
}
add({
  slug: "mobile-home", name: "Mobile: Home, first run", phase: "Mobile", kind: "mobile", disposition: "improve",
  purpose: "Bottom bar with the five daily destinations. Starting actions stack. The Hub is a pill above the bar.",
  html: () => `<div class="mob"><div class="mtop"><span class="ws" style="border:0;padding:0"><span class="m" style="width:24px;height:24px;border-radius:7px;background:var(--hl-brand);color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700">N</span></span><span class="b6 grow">Northbeam</span>${icon("search", 18, "faint")}${icon("bell", 18, "faint")}<span class="avatar">MR</span></div>
  <div style="padding:16px" class="col g12"><h1 class="ptitle" style="font-size:22px">Good morning, Maya</h1>${researchLine(45, "Reading your website · 3 of 5").replace("width:140px", "width:60px")}${START_HUNT.slice(0, 5).map(([ic, t, d, rec]) => `<div class="card row g12" style="padding:12px;${rec ? "border-color:var(--hl-brand-border)" : ""}"><span class="tile">${icon(ic, 16)}</span><div class="grow"><div class="b6 t14">${t}</div><div class="t12 muted">${d}</div></div></div>`).join("")}</div>
  <div class="hubpill" style="bottom:76px;left:16px">${"Get set up"} <span class="muted">2 of 8</span>${icon("chevron-up", 14, "faint")}</div>${mobBar("home")}</div>`,
});
add({
  slug: "mobile-about-you", name: "Mobile: About you", phase: "Mobile", kind: "mobile", disposition: "improve",
  purpose: "The same two onboarding screens at 390px. Chips wrap. The primary action stays reachable.",
  html: () => `<div class="mob"><div class="mtop">${mark(22)}<span class="b6 grow">Huntloop</span><span class="t12 muted">1 of 2</span></div><div style="padding:20px 16px 100px" class="col g16"><h1 class="title" style="font-size:22px">About you</h1>${field("Your name", "Maya Reyes")}${field("Company", "Northbeam")}${field("Website · optional", "northbeam.example", { icon: "globe" })}<div><div class="flabel">Your role</div><div class="row wrap g6">${["Founder or CEO", "Founder-led sales", "Account Executive", "SDR / BDR", "RevOps", "Marketing", "Agency"].map((r, i) => `<span class="chip ${i === 0 ? "on" : ""}">${r}</span>`).join("")}</div></div></div><div style="position:absolute;bottom:0;left:0;right:0;padding:12px 16px;border-top:1px solid var(--hl-border-subtle);background:var(--hl-canvas)">${btn("Continue", { v: "primary", lg: true, full: true })}</div></div>`,
});
add({
  slug: "mobile-hub", name: "Mobile: Onboarding Hub as a sheet", phase: "Mobile", kind: "mobile", disposition: "replace",
  purpose: "Tapping the pill opens a sheet. Same milestones, same single action each.",
  html: () => `<div class="mob"><div class="mtop"><span class="b6 grow">Northbeam</span><span class="avatar">MR</span></div><div style="padding:16px"><h1 class="ptitle" style="font-size:22px">Good morning, Maya</h1></div><div class="scrim"></div><div class="sheet" style="bottom:0"><div style="width:36px;height:4px;border-radius:2px;background:var(--hl-border-strong);margin:8px auto"></div>${hubOpen(MILESTONES, 2, "inline").replace('class="hub inline"', 'style="padding-bottom:70px"')}</div></div>`,
});

/* ── Additions, round 2 (usage, settings, outbound, lists, enrichment) ── */
const sRow = (k, v, extra = "") => `<div class="row g16" style="padding:12px 20px"><span class="t13 b5" style="width:200px">${k}</span><span class="t13 grow sec">${v}</span>${extra}</div>`;
const dns = (s) => badge({ pass: "Pass", warn: "Warning", fail: "Fails" }[s], { pass: "success", warn: "warning", fail: "danger" }[s], { pass: "circle-check", warn: "triangle-alert", fail: "circle-x" }[s]);
add({
  slug: "usage-popover", name: "Top bar: usage chip and popover", phase: "Additions", kind: "app", disposition: "introduce",
  purpose: "What's left this month is one glance away from anywhere. Plain names, the limit that runs out first, and one way to more.",
  html: () => shell({ section: "discover", active: "opportunities", trail: "Discover", usage: true, body: oppsBody }),
});
add({
  slug: "settings-overview", name: "Settings overview", phase: "Additions", kind: "app", disposition: "introduce",
  purpose: "Settings opens on a map, not the first form. Anything that needs attention is on top. Search finds a setting by what it does.",
  html: () => shell({ section: "settings", active: "overview", trail: "Settings", maxw: 980, body: `${header("Settings", "How Northbeam is set up. Nothing here is needed to start.")}
  <div class="mt16">${note("warn", "triangle-alert", `<b>2 things need you.</b> northbeam.example has no DMARC record, so some inboxes may file your mail as spam. Contact lookups: 2 left this month. <span class="row mt8">${btn("Fix DMARC", { sm: true, v: "primary" })}${btn("See usage", { sm: true })}</span>`)}</div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px" class="mt16">${[["building", "Workspace", "Name, address, plan, team, usage", ["General", "You", "Team · 3", "Usage & activity"]], ["mail-check", "Outbound", "Where mail comes from and the rules it follows", ["Mailboxes & domains · 1 warning", "Sending rules"]], ["gauge", "Data", "How companies are scored and where data goes", ["Scoring", "Integrations · 1 on", "Data & privacy"]]].map(([ic, t, d, items]) => `<div class="card pad"><div class="row g8 b6 t15">${icon(ic, 16)}${t}</div><div class="t12 muted mt4">${d}</div><div class="col g6 mt12 t13">${items.map((x) => `<span class="row between"><span>${x.split(" · ")[0]}</span><span class="muted t12">${x.split(" · ")[1] || ""}</span></span>`).join("")}</div></div>`).join("")}</div>
  <div class="card pad mt12 row between"><div class="row g8">${icon("lock", 15, "faint")}<span class="t13"><b>Admin</b> <span class="muted">· Engine, AI spend. Owners and admins only.</span></span></div>${btn("Open", { sm: true, v: "ghost" })}</div>` }),
});
add({
  slug: "settings-search", name: "Settings search: find by what it does", phase: "Additions", kind: "app", disposition: "introduce",
  purpose: "Matches names, descriptions and synonyms (\"spam\" finds DMARC). Each result says where it lives. Admin results show a lock for members.",
  html: () => shell({ section: "settings", active: "overview", trail: "Settings", maxw: 980, body: `${header("Settings", "How Northbeam is set up. Nothing here is needed to start.")}
  <div class="card mt16" style="max-width:620px;box-shadow:0 12px 32px rgba(0,0,0,.14)"><div class="padl" style="padding-bottom:12px">${field("", "spam", { icon: "search" })}</div>
  <div class="div" style="border-top:1px solid var(--hl-border-subtle)">${[["mail-check", "Domain authentication (SPF, DKIM, DMARC)", "Outbound › Mailboxes & domains", "1 warning"], ["send", "Daily sending limit", "Outbound › Sending rules", ""], ["send", "Unsubscribe line", "Outbound › Sending rules", ""], ["shield-check", "Never contact", "Outbound › Sending rules", ""]].map(([ic, t, w, b], i) => `<div class="row g12" style="padding:10px 20px;${i === 0 ? "background:var(--hl-brand-surface)" : ""}">${icon(ic, 15, "faint")}<div class="grow"><div class="t13 b5">${t}</div><div class="t12 muted">${w}</div></div>${b ? badge(b, "warning") : ""}</div>`).join("")}</div>
  <div class="padl t12 muted row between" style="border-top:1px solid var(--hl-border-subtle)"><span>↑↓ to move · ↵ to open</span><span>Press / anywhere in Settings</span></div></div>` }),
});
add({
  slug: "settings-mailboxes", name: "Outbound: Mailboxes & domains", phase: "Additions", kind: "app", disposition: "relocate",
  purpose: "The domain check that already runs (MX, SPF, DMARC, DKIM) gets a home. Each record says what it means and how to fix it.",
  html: () => shell({ section: "settings", active: "mailboxes", trail: "Settings / Outbound", maxw: 980, body: `${header("Mailboxes & domains", "Where your mail comes from, and whether inboxes will trust it.", btn("Connect a mailbox", { v: "primary", icon: "plus" }))}
  <div class="card mt24" style="overflow:hidden"><table class="tbl"><thead><tr><th>Mailbox</th><th>Provider</th><th>Sends today</th><th>State</th><th></th></tr></thead><tbody><tr><td class="b5">maya@northbeam.example</td><td>${GOOGLE}</td><td class="muted">0 of 30</td><td>${badge("Connected", "success")}</td><td>${btn("Manage", { sm: true, v: "ghost" })}</td></tr></tbody></table></div>
  <div class="card mt16"><div class="padl row between" style="border-bottom:1px solid var(--hl-border-subtle)"><div><div class="b6 t15">northbeam.example</div><div class="row g6 t12 muted mt4">Checked 2 hours ago · read from public DNS ${prov("verified")}</div></div>${btn("Check again", { sm: true, icon: "refresh-cw" })}</div>
  <div class="div">${[["MX", "pass", "Mail to this domain can be received."], ["SPF", "pass", "Says which servers may send as you. Found: include:_spf.google.com"], ["DKIM", "pass", "Signs each message. Found under selector \"google\"."], ["DMARC", "warn", "Missing. Some inboxes treat your mail as less trusted. Add a TXT record at _dmarc.northbeam.example"]].map(([k, s, d]) => `<div class="row g16" style="padding:12px 20px"><span class="mono b6 t13" style="width:64px">${k}</span><span style="width:96px">${dns(s)}</span><span class="t13 grow sec">${d}</span>${s === "warn" ? btn("Show the record", { sm: true }) : ""}</div>`).join("")}</div></div>
  <div class="mt16">${note("quiet", "info", "DKIM can only be checked under common selectors. If yours is custom, \"not found\" may be wrong. Ask whoever runs your mail.")}</div>` }),
});
add({
  slug: "settings-outbound", name: "Outbound: Sending rules", phase: "Additions", kind: "app", disposition: "merge",
  purpose: "Sending rules scattered across onboarding questions and Outreach live in one place. Defaults are safe; nothing sends without approval.",
  html: () => shell({ section: "settings", active: "outbound", trail: "Settings / Outbound", maxw: 880, body: `${header("Sending rules", "How and when Huntloop sends for you. Applies to every mailbox.")}
  <div class="card mt24 div">${sRow("Approval", "Every message waits for a person to approve it", badge("Always on", "neutral", "lock"))}${sRow("Daily limit per mailbox", "30 a day, spread across the send window", btn("Change", { sm: true, v: "ghost" }))}${sRow("Send window", "Weekdays, 08:30 to 17:30 in the contact's time zone", btn("Change", { sm: true, v: "ghost" }))}${sRow("Follow-ups", "Up to 2, at least 4 working days apart. Stops on any reply.", btn("Change", { sm: true, v: "ghost" }))}${sRow("Sign-off", "Best,<br>Maya", btn("Edit", { sm: true, v: "ghost" }))}${sRow("Unsubscribe line", "\"Not relevant? Reply 'no' and I won't write again.\"", btn("Edit", { sm: true, v: "ghost" }))}${sRow("Never contact", "4 domains, 12 people", btn("Manage", { sm: true, v: "ghost" }))}</div>
  <div class="mt16">${note("quiet", "info", "The sign-off was answered beside your first draft. It's kept here so you can change it later.")}</div>` }),
});
add({
  slug: "contacts-saved-lists", name: "Contacts: saved lists", phase: "Additions", kind: "app", disposition: "introduce",
  purpose: "Lists are real, named sets of people or companies: static, or kept up to date by a saved filter. They feed outreach and exports.",
  html: () => shell({ section: "contacts", active: "lists", trail: "Contacts", body: `${header("Saved lists", "4 lists. Use one to draft, export or follow up in bulk.", btn("New list", { v: "primary", icon: "list-plus" }))}
  <div class="card mt24" style="overflow:hidden"><table class="tbl"><thead><tr><th>List</th><th>Kind</th><th>Size</th><th>Updated</th><th>Owner</th><th></th></tr></thead><tbody>${[["UK compliance leads", "Live filter", "Role contains Compliance · UK · Fit hot", "11 people", "today"], ["Money20/20 follow-ups", "Static", "Imported 28 Nov", "23 people", "28 Nov"], ["Lenders, 100–500 staff", "Live filter", "Industry Lending · Size 100–500", "38 companies", "today"], ["Replied 'not now'", "Static", "Added from Inbox", "6 people", "1 Dec"]].map(([n, k, d, sz, u]) => `<tr><td><div class="b5">${n}</div><div class="t12 muted">${d}</div></td><td>${k === "Live filter" ? badge("Live filter", "brand", "refresh-cw") : badge("Static", "neutral")}</td><td>${sz}</td><td class="muted">${u}</td><td><span class="avatar" style="width:22px;height:22px;font-size:10px">MR</span></td><td>${btn("Draft for all", { sm: true })}</td></tr>`).join("")}</tbody></table></div>
  <div class="mt16">${note("quiet", "info", "Saved views on Companies and Opportunities become live-filter lists. Nothing you saved is lost.")}</div>` }),
});
add({
  slug: "import-enrich", name: "Import people, with enrichment and its cost", phase: "Additions", kind: "app", disposition: "improve",
  purpose: "An imported people list is matched to companies, then optionally enriched (role, verified email). The cost and what's left show before it runs.",
  html: () => shell({ section: "discover", active: "import", trail: "Discover", body: `${header("Import a list", "money2020-contacts.csv · 23 people at 17 companies")}
  <div class="row mt16 t13" style="gap:10px">${[["done", "Columns"], ["done", "Match companies"], ["on", "Enrich"], ["", "Review"]].map(([s, l], i) => `<span class="row g6 ${s === "on" ? "b6" : "muted"}"><span style="width:18px;height:18px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;${s === "on" ? "background:var(--hl-brand);color:#fff" : s === "done" ? "background:var(--hl-brand-surface);color:var(--hl-brand-text)" : "border:1px solid var(--hl-border-default)"}">${s === "done" ? icon("check", 11) : `<span class="t11">${i + 1}</span>`}</span>${l}</span>${i < 3 ? icon("chevron-right", 13, "faint") : ""}`).join("")}</div>
  <div style="display:grid;grid-template-columns:1fr 340px;gap:16px" class="mt16"><div class="card"><div class="padl b6 t15">What should I add to these 23 people?</div><div class="div" style="border-top:1px solid var(--hl-border-subtle)">${[[true, "Match to companies and score them", "17 companies · 14 already in Huntloop", "Free"], [true, "Fill in role and seniority", "From public profiles and company sites", "Free"], [true, "Find and verify work email", "19 have no email · 4 have one to check", "1 lookup each"], [false, "Find 1 more person per company", "Same role you target, where they're missing", "1 lookup each"]].map(([on, t, d, c]) => `<div class="row g12" style="padding:12px 20px"><span class="box" style="${on ? "background:var(--hl-brand);border-color:var(--hl-brand)" : ""}">${on ? icon("check", 12) : ""}</span><div class="grow"><div class="t13 b5">${t}</div><div class="t12 muted">${d}</div></div><span class="t12 ${c === "Free" ? "muted" : "b5"}">${c}</span></div>`).join("")}</div></div>
  <div class="card pad col g12"><div class="b6 t14">Cost</div><div class="row between t13"><span>Email lookups needed</span><span class="b6">23</span></div><div class="row between t13"><span>You have left</span><span>2</span></div><div class="ubar"><i style="width:96%;background:var(--hl-warning)"></i></div>${note("warn", "gauge", "Not enough for all 23. Choose how to go on.")}<div class="col g6">${btn("Verify the 2 best-fit now, queue 21", { v: "primary", full: true })}${btn("Import without emails", { full: true })}${btn("See plans", { v: "ghost", full: true })}</div><div class="t11 muted">Queued lookups run on 1 Jan, or as soon as you add more.</div></div></div>` }),
});

/* ── Learn › AI Assistant (one system, two surfaces) ── */
const lives = (where) => `<span class="t12 muted row g4" style="width:210px;justify-content:flex-end">${icon("corner-down-right", 12, "faint")}${where}</span>`;
add({
  slug: "learn-ai-context", name: "Learn › AI Assistant: AI context", phase: "Learn", kind: "app", disposition: "improve",
  purpose: "What the assistant reads, in one list. Nothing is stored here: each row points to the one place that thing lives, so the panel and the full page can never disagree.",
  html: () => shell({ section: "learn", active: "context", trail: "Learn / AI Assistant", maxw: 980, body: `${header("AI context", "Everything the assistant can see when it answers you, in the panel or here.")}
  <div class="card mt24 div">${[["building", "Business knowledge", "What Northbeam sells, to whom, and why", "on", "Learn › Business knowledge"], ["brain", "Memory", "14 notes the team taught it", "on", "Learn › Memory"], ["sliders-horizontal", "Your preferences", "5 learned, 1 custom instruction · only you", "on", "Learn › Preferences"], ["flame", "Opportunities and pipeline", "Scores, stages, the Needs you queue", "on", "Discover · Pipeline"], ["chart-line", "Performance", "Last 30 days of replies and meetings", "on", "Learn › Performance"], ["radar", "Intelligence and demand", "Competitors, market moves, prospect questions", "on", "Learn › Intelligence"], ["plug", "HubSpot", "Not connected", "off", "Settings › Integrations"]].map(([ic, t, d, s, w]) => `<div class="row g12" style="padding:12px 20px">${icon(ic, 16, "faint")}<div class="grow"><div class="t13 b5">${t}</div><div class="t12 muted">${d}</div></div>${s === "on" ? badge("Used", "success") : badge("Off", "neutral")}${lives(w)}</div>`).join("")}</div>
  <div class="card pad mt16"><div class="b6 t14">Never used</div><div class="t13 sec mt8">Anything outside this workspace. A colleague's private conversations and preferences. Drafts nobody has approved, as facts.</div></div>
  <div class="mt16">${note("quiet", "info", "The page you're on is added to each question automatically. You see it as a chip under the input, and can remove it.")}</div>` }),
});
add({
  slug: "learn-preferences", name: "Learn › AI Assistant: Preferences & instructions", phase: "Learn", kind: "app", disposition: "improve",
  purpose: "What it learned from your corrections, with where it learned it, and your own standing instructions. Personal by default; admins can add workspace-wide ones.",
  html: () => shell({ section: "learn", active: "preferences", trail: "Learn / AI Assistant", maxw: 980, body: `${header("Preferences & instructions", "How the assistant answers you. Used in the panel and here.")}
  <div class="card mt24"><div class="padl row between" style="border-bottom:1px solid var(--hl-border-subtle)"><div><div class="b6 t15">Learned from you</div><div class="t12 muted mt4">Each came from something you said. Remove any that's wrong.</div></div></div>
  <div class="div">${[["Keep answers short; lead with the answer", "You said \"shorter\" · 28 Nov"], ["Use bullets for lists of companies", "You said \"as bullets\" · 29 Nov"], ["Skip companies under 50 staff", "You said \"from now on…\" · 1 Dec"], ["Show reply rates as a percentage and a count", "You corrected an answer · 2 Dec"]].map(([t, s]) => `<div class="row g12" style="padding:12px 20px"><div class="grow"><div class="t13 b5">${t}</div><div class="t12 muted">${s} · <span style="color:var(--hl-brand-text)">see conversation</span></div></div>${prov("assumed")}${btn("Remove", { sm: true, v: "ghost" })}</div>`).join("")}</div></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px" class="mt16"><div class="card pad"><div class="b6 t14">Your instructions</div><div class="t12 muted mt4">Only you. Applied to every answer.</div><div class="mt12 card" style="padding:12px;min-height:84px;background:var(--hl-field)"><span class="t13">I sell to compliance teams. Call them "risk and compliance", never "legal". British spelling.</span></div><div class="row mt12">${btn("Save", { sm: true, v: "primary" })}</div></div>
  <div class="card pad"><div class="row between"><span class="b6 t14">Workspace instructions</span>${badge("Admins edit", "neutral", "lock")}</div><div class="t12 muted mt4">Everyone at Northbeam. Yours win where they conflict.</div><div class="mt12 card" style="padding:12px;min-height:84px;background:var(--hl-field)"><span class="t13">Never promise pricing. Quote case studies only from Business knowledge.</span></div></div></div>` }),
});
add({
  slug: "learn-assistant-settings", name: "Learn › AI Assistant: Assistant settings", phase: "Learn", kind: "app", disposition: "introduce",
  purpose: "What the assistant may do without asking. One set of rules for the panel and the full page; anything that spends or sends always asks.",
  html: () => shell({ section: "learn", active: "assistant-settings", trail: "Learn / AI Assistant", maxw: 980, body: `${header("Assistant settings", "What it may do on its own, and what it keeps.")}
  <div class="card mt24" style="overflow:hidden"><table class="tbl"><thead><tr><th>Action</th><th>Without asking</th><th>Notes</th></tr></thead><tbody>${[["Read and answer", "Yes", "success", "From AI context only"], ["Open pages, filter, build lists", "Yes", "success", "Undo on every change"], ["Draft messages", "Yes", "success", "Drafts wait in Outreach"], ["Research runs, contact lookups", "Ask above 5", "warning", "Shows the cost first · uses your plan"], ["Send email", "Never", "danger", "Approval is always on (Settings › Sending rules)"], ["Change settings", "Never", "danger", "Links you to the setting instead"]].map(([a, v, t, n]) => `<tr><td class="b5">${a}</td><td>${badge(v, t)}</td><td class="muted">${n}</td></tr>`).join("")}</tbody></table></div>
  <div class="card mt16 div">${sRow("Conversation history", "Kept 12 months · private to you unless you share one", btn("Change", { sm: true, v: "ghost" }))}${sRow("Remember from corrections", "On: \"from now on…\" becomes a preference you can review", btn("Change", { sm: true, v: "ghost" }))}${sRow("Open with", "⌘J, or the AI Assistant button in the top bar", "")}${sRow("Panel width", "Remembered per person · drag the edge to resize", "")}</div>
  <div class="mt16">${note("quiet", "lock", "Model and monthly AI spend cap are admin settings: Settings › Admin › AI spend.")}</div>` }),
});
add({
  slug: "assistant-one-system", name: "AI Assistant: two surfaces, one system", phase: "Learn", kind: "board", disposition: "introduce",
  purpose: "The top-bar panel is for doing; Learn › AI Assistant is for depth and set-up. Both read and write the same stores, so nothing is held twice.",
  html: () => `<div class="board" style="grid-template-columns:1fr 1.1fr 1fr;align-items:start">
  <div><div class="cap">Top-bar panel · on every page (⌘J)</div>${card(`<div class="col g8 t13">${[["zap", "Quick questions about the page you're on"], ["list-checks", "Run a task: find, rank, draft, build a list"], ["mouse-pointer-click", "Act without leaving the page"], ["panel-right", "Resize, collapse, or expand to the full page"]].map(([i, t]) => `<span class="row g8">${icon(i, 15, "faint")}${t}</span>`).join("")}</div>`)}</div>
  <div><div class="cap">One system · each thing stored once</div>${card(`<div class="col g6">${[["messages-square", "Conversations", "both read & write"], ["brain", "Memory", "Learn › Memory"], ["building", "Business knowledge", "Learn › AI Assistant"], ["sliders-horizontal", "Preferences & instructions", "Learn › AI Assistant"], ["shield-check", "Permissions", "Assistant settings"], ["eye", "AI context", "points to the above"]].map(([i, t, w]) => `<div class="row g8" style="padding:8px 10px;border:1px solid var(--hl-border-subtle);border-radius:8px">${icon(i, 15)}<span class="t13 b5 grow">${t}</span><span class="t11 muted">${w}</span></div>`).join("")}</div>`)}</div>
  <div><div class="cap">Learn › AI Assistant · full page</div>${card(`<div class="col g8 t13">${[["messages-square", "Long conversations and research"], ["history", "Search and reopen every past chat"], ["building", "Manage business knowledge and context"], ["sliders-horizontal", "Review preferences, write instructions"], ["settings-2", "Set what it may do on its own"]].map(([i, t]) => `<span class="row g8">${icon(i, 15, "faint")}${t}</span>`).join("")}</div>`)}</div>
  <div style="grid-column:1/-1">${note("quiet", "info", "<b>Hand-off:</b> 'Expand' in the panel opens Learn › Conversations on the same thread. 'Back to panel' returns to the page you came from with the thread still open. A correction made in either place shows up in Preferences once.")}</div></div>`,
});
