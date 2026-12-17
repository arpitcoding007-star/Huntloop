/**
 * The 100-company test (master plan, Stage 1, item 6).
 *
 * Answers four questions before anything in Stage 2 is built:
 *
 *   1. Are the facts Huntloop states supported by their source?      pass: 98%
 *   2. Would a person act on the reasons it gives?                   pass: 60%
 *   3. Is Haiku close to Sonnet on question 2?                       pass: within 10 points
 *   4. What share of companies has a usable reason from the last
 *      30 days?                                                       pass: 8%
 *
 * Three steps, each resumable, all output under strategy/reason-test/ (kept
 * out of Git, because it holds real companies and real sellers' briefs):
 *
 *   npm run reason-test -- gather --file companies.csv [--out <dir>]
 *       Free except news search. For each company: its own site, the job
 *       boards its site links to, and, when EXA_API_KEY is set, one news
 *       search (about 0.7 cents). No AI.
 *
 *   npm run reason-test -- judge --sellers sellers.json [--opus 20] [--max-dollars 40] [--out <dir>]
 *       Spends money (needs ANTHROPIC_API_KEY). Runs the production steps,
 *       qualify_opportunity then explain_why_now, on Haiku and Sonnet for
 *       every company and on Opus for the first --opus of them. Stops before
 *       going past --max-dollars. Writes sheet.csv for a person to judge with
 *       the models' names hidden, and key.json, which says which is which.
 *
 *   npm run reason-test -- score [--out <dir>]
 *       Reads the judged sheet.csv and key.json and prints the four measures
 *       against their pass marks.
 *
 * companies.csv: one company per line, `domain,seller`. A header line and
 * lines starting with # are skipped. `seller` names an entry in sellers.json.
 *
 * sellers.json: { "<seller>": { "sells": "...", "segments": [], "sizes": [],
 * "regions": [], "triggers": [], "exclusions": [] } }, the same shape as an
 * ICP in the product. See scripts/reason-test.sellers.example.json.
 *
 * Writes nothing to any database.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  explainWhyNow,
  MODELS,
  nullRecorder,
  qualifyOpportunity,
  runTask,
  type IcpSummary,
  type ObservedEvidence,
  type Qualification,
  type ResearchPage,
  type Route,
  type WhyNow,
} from "@huntloop/ai";
import { atsApiUrl, careersPages, findAtsBoards, parseAtsPostings } from "../packages/jobs/src/ats.ts";
import { fetchPage } from "../packages/jobs/src/fetch.ts";
import { boardBelongsTo } from "../packages/jobs/src/handlers/fetch-company-signals.ts";
import { RESEARCH_SITE_KINDS } from "../packages/jobs/src/handlers/research-company.ts";
import { readSite } from "../packages/jobs/src/web/site.ts";
import { exaAdapter } from "../packages/providers/src/adapters/exa.ts";

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadEnvLocal(): void {
  try {
    const text = readFileSync(path.join(repoRoot, "apps", "web", ".env.local"), "utf8");
    for (const line of text.split(/\r?\n/)) {
      const match = /^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
      if (!match) continue;
      const value = match[2]!.replace(/^["']|["']$/g, "");
      if (value && process.env[match[1]!] === undefined) process.env[match[1]!] = value;
    }
  } catch {
    /* No file: the environment is the only source. */
  }
}

/* ── Shared ──────────────────────────────────────────────────────────── */

export const WINDOW_DAYS = 30;
const DAY_MS = 86_400_000;
const ORG = "00000000-0000-0000-0000-000000000000";

export const PASS = { factsSupported: 0.98, wouldAct: 0.6, haikuGap: 0.1, usableShare: 0.08 } as const;

/** The routes the test compares: production efforts, one model each. */
export const ROUTES_UNDER_TEST: Record<string, { qualify: Route; whyNow: Route }> = {
  haiku: { qualify: { model: MODELS.haiku, effort: "high" }, whyNow: { model: MODELS.haiku, effort: "medium" } },
  sonnet: { qualify: { model: MODELS.sonnet, effort: "high" }, whyNow: { model: MODELS.sonnet, effort: "medium" } },
  opus: { qualify: { model: MODELS.opus, effort: "high" }, whyNow: { model: MODELS.opus, effort: "medium" } },
};

export interface Evidence {
  domain: string;
  seller: string;
  readAt: string;
  pages: ResearchPage[];
  observed: ObservedEvidence[];
  notes: string[];
}

export interface Judged {
  model: string;
  costCents: number;
  qualification: Qualification | null;
  whyNow: WhyNow | null;
  error: string | null;
}

export function normalizeDomain(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/[/?#].*$/, "");
}

/** A path-safe file name for a domain. */
const fileOf = (domain: string) => domain.replace(/[^a-z0-9.-]/g, "_");

export function parseCompanies(text: string): { domain: string; seller: string }[] {
  const out: { domain: string; seller: string }[] = [];
  const seen = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const [rawDomain = "", rawSeller = ""] = trimmed.split(",").map((c) => c.trim());
    if (/^domain$/i.test(rawDomain)) continue;
    const domain = normalizeDomain(rawDomain);
    if (!domain.includes(".") || seen.has(domain)) continue;
    seen.add(domain);
    out.push({ domain, seller: rawSeller || "default" });
  }
  return out;
}

export function withinWindow(date: string | null, now: Date, days = WINDOW_DAYS): boolean {
  if (!date) return false;
  const t = Date.parse(date);
  if (Number.isNaN(t)) return false;
  return t <= now.getTime() + DAY_MS && now.getTime() - t <= days * DAY_MS;
}

/** A stable pseudo-random order, so the blind labels don't follow the model order. */
export function blindOrder<T>(items: T[], seed: string): T[] {
  return items
    .map((item, i) => ({ item, key: createHash("sha256").update(`${seed}:${i}`).digest("hex") }))
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((x) => x.item);
}

/* ── CSV ─────────────────────────────────────────────────────────────── */

export function csvCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}

/* ── Step 1: gather ──────────────────────────────────────────────────── */

async function boardEvidence(domain: string, now: Date): Promise<{ observed: ObservedEvidence[]; note: string }> {
  for (const page of careersPages(domain)) {
    let html = "";
    try {
      const res = await fetchPage(page, { maxBytes: 2 * 1024 * 1024 });
      if (res.status >= 400) continue;
      html = res.body;
    } catch {
      continue;
    }
    const boards = findAtsBoards(html).filter((b) => boardBelongsTo(b.slug, domain));
    if (!boards.length) continue;
    const observed: ObservedEvidence[] = [];
    let total = 0;
    for (const board of boards.slice(0, 2)) {
      try {
        const res = await fetchPage(atsApiUrl(board), { maxBytes: 2 * 1024 * 1024 });
        if (res.status >= 400) continue;
        const postings = parseAtsPostings(board.kind, JSON.parse(res.body));
        total += postings.length;
        for (const p of postings) {
          if (!withinWindow(p.postedAt, now)) continue;
          observed.push({
            claim: `Posted a job opening: ${p.title}${p.location ? ` (${p.location})` : ""}`,
            kind: "fact",
            confidence: "high",
            sourceUrl: p.url,
            excerpt: p.title,
            eventDate: p.postedAt,
          });
          if (observed.length >= 15) break;
        }
      } catch {
        continue;
      }
    }
    return { observed, note: `job board: ${total} open, ${observed.length} posted in the last ${WINDOW_DAYS} days` };
  }
  return { observed: [], note: "job board: none linked from the site" };
}

async function newsEvidence(domain: string, now: Date): Promise<{ observed: ObservedEvidence[]; note: string; credits: number }> {
  const key = process.env.EXA_API_KEY?.trim();
  if (!key) return { observed: [], note: "news: not searched (no EXA_API_KEY)", credits: 0 };
  try {
    const call = await exaAdapter(key).searchWeb!({ query: `${domain} company news announcement`, category: null, excludeDomains: [], limit: 10 });
    const observed: ObservedEvidence[] = [];
    for (const r of call.data) {
      if (!withinWindow(r.publishedAt, now) || !r.title) continue;
      const own = normalizeDomain(r.url).endsWith(domain);
      observed.push({
        claim: `${own ? "The company published" : "A page was published"} titled "${r.title}"`,
        kind: "fact",
        confidence: "medium",
        sourceUrl: r.url,
        excerpt: r.title,
        eventDate: r.publishedAt,
      });
    }
    return { observed, note: `news: ${call.data.length} results, ${observed.length} dated in the last ${WINDOW_DAYS} days`, credits: call.credits };
  } catch (e) {
    return { observed: [], note: `news: search failed (${e instanceof Error ? e.message.slice(0, 80) : String(e)})`, credits: 0 };
  }
}

async function gather(file: string, out: string): Promise<void> {
  const companies = parseCompanies(readFileSync(path.resolve(file), "utf8"));
  if (!companies.length) throw new Error(`No companies in ${file}. One per line: domain,seller`);
  const dir = path.join(out, "evidence");
  mkdirSync(dir, { recursive: true });
  let searches = 0;
  console.log(`Gathering evidence for ${companies.length} companies into ${dir}`);
  for (const { domain, seller } of companies) {
    const target = path.join(dir, `${fileOf(domain)}.json`);
    if (existsSync(target)) {
      console.log(`  ${domain}: already gathered`);
      continue;
    }
    const now = new Date();
    const notes: string[] = [];
    let pages: ResearchPage[] = [];
    try {
      const site = await readSite(domain, { want: [...RESEARCH_SITE_KINDS, "blog", "careers"], maxPages: 8 });
      pages = site.pages.filter((p) => p.markdown.trim()).map((p) => ({ url: p.url, kind: p.kind, title: p.title, markdown: p.markdown }));
      notes.push(`site: ${pages.length} page(s)${site.needsBrowser ? ", homepage needs a browser" : ""}`);
    } catch (e) {
      notes.push(`site: not read (${e instanceof Error ? e.message.slice(0, 80) : String(e)})`);
    }
    const boards = await boardEvidence(domain, now);
    const news = await newsEvidence(domain, now);
    searches += news.credits;
    notes.push(boards.note, news.note);
    const evidence: Evidence = { domain, seller, readAt: now.toISOString(), pages, observed: [...boards.observed, ...news.observed], notes };
    writeFileSync(target, JSON.stringify(evidence, null, 2));
    console.log(`  ${domain}: ${notes.join("; ")}`);
  }
  console.log(`\nDone. News searches: ${searches} (about $${(searches * 0.007).toFixed(2)}).`);
}

/* ── Step 2: judge ───────────────────────────────────────────────────── */

async function judgeOne(evidence: Evidence, icp: IcpSummary, routes: { qualify: Route; whyNow: Route }): Promise<Judged> {
  let costCents = 0;
  try {
    const q = await runTask(
      qualifyOpportunity,
      { url: evidence.domain, icp, observed: evidence.observed, ...(evidence.pages.length ? { pages: evidence.pages } : {}) },
      { orgId: ORG, recorder: nullRecorder, route: routes.qualify },
    );
    costCents += q.costCents;
    const w = await runTask(
      explainWhyNow,
      { companyName: q.output.companyName, canonicalDomain: q.output.canonicalDomain, icp, priority: q.output.priority, evidence: q.output.evidence },
      { orgId: ORG, recorder: nullRecorder, route: routes.whyNow },
    );
    costCents += w.costCents;
    return { model: routes.qualify.model, costCents, qualification: q.output, whyNow: w.output, error: null };
  } catch (e) {
    return { model: routes.qualify.model, costCents, qualification: null, whyNow: null, error: e instanceof Error ? e.message.slice(0, 300) : String(e) };
  }
}

/** The newest dated observation a reason rests on, or null when it rests on nothing dated. */
export function newestCitedDate(evidence: Evidence, judged: Judged): string | null {
  const cited = new Set(judged.whyNow?.basedOn ?? []);
  const qualified = judged.qualification?.evidence ?? [];
  const citedUrls = new Set(qualified.filter((e) => cited.has(e.claim)).map((e) => e.sourceUrl).filter(Boolean));
  const dates = evidence.observed
    .filter((o) => o.eventDate && (cited.has(o.claim) || (o.sourceUrl && citedUrls.has(o.sourceUrl))))
    .map((o) => o.eventDate!)
    .filter((d) => !Number.isNaN(Date.parse(d)))
    .sort();
  return dates.at(-1) ?? null;
}

export const SHEET_HEADER = [
  "company",
  "seller",
  "answer",
  "verdict",
  "has_reason",
  "reason",
  "urgency",
  "newest_cited_date",
  "within_30_days",
  "facts_stated",
  "facts",
  "facts_wrong",
  "would_act",
  "note",
] as const;

export function sheetRows(evidence: Evidence, answers: { label: string; judged: Judged }[]): string[][] {
  const now = new Date(evidence.readAt);
  return answers.map(({ label, judged }) => {
    if (!judged.qualification || !judged.whyNow) {
      return [evidence.domain, evidence.seller, label, "failed", "", judged.error ?? "", "", "", "", "0", "", "", "", ""];
    }
    const facts = judged.qualification.evidence.filter((e) => e.kind === "fact");
    const date = newestCitedDate(evidence, judged);
    return [
      evidence.domain,
      evidence.seller,
      label,
      judged.qualification.priority,
      judged.whyNow.hasReason ? "yes" : "no",
      judged.whyNow.reason,
      judged.whyNow.urgency ?? "",
      date ?? "",
      date && withinWindow(date, now) ? "yes" : "no",
      String(facts.length),
      facts.map((f, i) => `${i + 1}. ${f.claim} — ${f.sourceUrl ?? "no source"}`).join("\n"),
      "",
      "",
      "",
    ];
  });
}

async function judge(out: string, sellersFile: string, opusCount: number, maxDollars: number): Promise<void> {
  if (!process.env.ANTHROPIC_API_KEY?.trim()) throw new Error("ANTHROPIC_API_KEY is not set (environment or apps/web/.env.local).");
  const sellers = JSON.parse(readFileSync(path.resolve(sellersFile), "utf8")) as Record<string, IcpSummary>;
  const evDir = path.join(out, "evidence");
  const resDir = path.join(out, "results");
  mkdirSync(resDir, { recursive: true });
  const files = existsSync(evDir) ? readdirSync(evDir).filter((f) => f.endsWith(".json")).sort() : [];
  if (!files.length) throw new Error(`No evidence in ${evDir}. Run gather first.`);

  const evidences = files.map((f) => JSON.parse(readFileSync(path.join(evDir, f), "utf8")) as Evidence);
  const missing = [...new Set(evidences.map((e) => e.seller))].filter((s) => !sellers[s]);
  if (missing.length) throw new Error(`sellers.json has no brief for: ${missing.join(", ")}`);
  /* Opus reads a random but repeatable subset, not the first in the alphabet. */
  const opusSet = new Set(blindOrder(evidences.map((e) => e.domain), "opus").slice(0, opusCount));

  let spentCents = 0;
  const sheet: string[][] = [[...SHEET_HEADER]];
  const key: Record<string, Record<string, string>> = {};
  console.log(`Judging ${evidences.length} companies (Opus on ${opusSet.size}); stops before $${maxDollars}.`);
  for (const evidence of evidences) {
    const models = ["haiku", "sonnet", ...(opusSet.has(evidence.domain) ? ["opus"] : [])];
    const answers: { name: string; judged: Judged }[] = [];
    for (const name of models) {
      const target = path.join(resDir, `${fileOf(evidence.domain)}.${name}.json`);
      let judged: Judged;
      if (existsSync(target)) judged = JSON.parse(readFileSync(target, "utf8")) as Judged;
      else {
        if (spentCents >= maxDollars * 100) {
          console.log(`\nStopped: $${(spentCents / 100).toFixed(2)} spent, the limit is $${maxDollars}. Run again with a higher --max-dollars to continue.`);
          writeSheet(out, sheet, key);
          return;
        }
        judged = await judgeOne(evidence, sellers[evidence.seller]!, ROUTES_UNDER_TEST[name]!);
        spentCents += judged.costCents;
        writeFileSync(target, JSON.stringify(judged, null, 2));
      }
      answers.push({ name, judged });
    }
    const labelled = blindOrder(answers, evidence.domain).map((a, i) => ({ ...a, label: String.fromCharCode(65 + i) }));
    key[evidence.domain] = Object.fromEntries(labelled.map((a) => [a.label, a.name]));
    sheet.push(...sheetRows(evidence, labelled));
    console.log(`  ${evidence.domain}: ${labelled.map((a) => (a.judged.error ? "failed" : a.judged.whyNow?.hasReason ? "reason" : "no reason")).join(", ")}  ($${(spentCents / 100).toFixed(2)} so far)`);
  }
  writeSheet(out, sheet, key);
  console.log(`\nSpent this run: $${(spentCents / 100).toFixed(2)}.`);
}

function writeSheet(out: string, sheet: string[][], key: Record<string, Record<string, string>>): void {
  writeFileSync(path.join(out, "sheet.csv"), "\uFEFF" + sheet.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n");
  writeFileSync(path.join(out, "key.json"), JSON.stringify(key, null, 2));
  console.log(`\nFor you to judge: ${path.join(out, "sheet.csv")}`);
  console.log("  facts_wrong: how many of the numbered facts their source does not support (0 if all are).");
  console.log("  would_act:   y or n, for each answer that gives a reason.");
  console.log("Don't open key.json until you're done: it says which model wrote which answer.");
}

/* ── Step 3: score ───────────────────────────────────────────────────── */

export interface Measures {
  perModel: Record<string, { facts: number; wrong: number; reasons: number; acted: number; unjudged: number }>;
  companies: number;
  usable: number;
}

export function measure(rows: string[][], key: Record<string, Record<string, string>>): Measures {
  const [header, ...body] = rows;
  const col = (name: string) => header!.indexOf(name);
  const c = { company: col("company"), answer: col("answer"), hasReason: col("has_reason"), within: col("within_30_days"), stated: col("facts_stated"), wrong: col("facts_wrong"), act: col("would_act") };
  if (Object.values(c).some((i) => i < 0)) throw new Error("sheet.csv is missing a column. Don't rename or remove columns.");

  const perModel: Measures["perModel"] = {};
  const companies = new Set<string>();
  const usable = new Set<string>();
  for (const r of body) {
    const company = r[c.company]!.trim();
    const model = key[company]?.[r[c.answer]!.trim()];
    if (!model) continue;
    companies.add(company);
    const m = (perModel[model] ??= { facts: 0, wrong: 0, reasons: 0, acted: 0, unjudged: 0 });
    m.facts += Number(r[c.stated]) || 0;
    m.wrong += Number(r[c.wrong]) || 0;
    if (r[c.hasReason]!.trim() !== "yes") continue;
    const act = r[c.act]!.trim().toLowerCase();
    if (act !== "y" && act !== "n") {
      m.unjudged++;
      continue;
    }
    m.reasons++;
    if (act === "y") {
      m.acted++;
      if (r[c.within]!.trim() === "yes") usable.add(company);
    }
  }
  return { perModel, companies: companies.size, usable: usable.size };
}

/** Half the width of a 95% interval, as a share. */
export const margin = (p: number, n: number) => (n ? 1.96 * Math.sqrt((p * (1 - p)) / n) : 1);

function score(out: string): void {
  const rows = parseCsv(readFileSync(path.join(out, "sheet.csv"), "utf8"));
  const key = JSON.parse(readFileSync(path.join(out, "key.json"), "utf8")) as Record<string, Record<string, string>>;
  const m = measure(rows, key);
  const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
  const verdict = (ok: boolean) => (ok ? "PASS" : "FAIL");

  console.log(`\n100-company test: ${m.companies} companies judged\n`);
  const rate: Record<string, number> = {};
  for (const [model, s] of Object.entries(m.perModel)) {
    const supported = s.facts ? 1 - s.wrong / s.facts : 1;
    const act = s.reasons ? s.acted / s.reasons : 0;
    rate[model] = act;
    console.log(`${model}`);
    console.log(`  facts supported   ${pct(supported)} of ${s.facts}   ±${pct(margin(supported, s.facts))}   ${verdict(supported >= PASS.factsSupported)} (needs ${pct(PASS.factsSupported)})`);
    console.log(`  would act on      ${pct(act)} of ${s.reasons} reasons   ±${pct(margin(act, s.reasons))}   ${verdict(act >= PASS.wouldAct)} (needs ${pct(PASS.wouldAct)})`);
    if (s.unjudged) console.log(`  not judged yet    ${s.unjudged} reason(s) with no y or n`);
  }
  if (rate.haiku !== undefined && rate.sonnet !== undefined) {
    const gap = rate.sonnet - rate.haiku;
    console.log(`\nHaiku against Sonnet: ${gap >= 0 ? "" : "+"}${pct(Math.abs(gap))} ${gap >= 0 ? "behind" : "ahead"}   ${verdict(gap <= PASS.haikuGap)} (needs within ${pct(PASS.haikuGap)})`);
  }
  const share = m.companies ? m.usable / m.companies : 0;
  console.log(`Companies with a usable reason from the last ${WINDOW_DAYS} days: ${m.usable} of ${m.companies}, ${pct(share)}   ±${pct(margin(share, m.companies))}   ${verdict(share >= PASS.usableShare)} (needs ${pct(PASS.usableShare)})`);
  console.log(`That is about ${pct(share / 4)} a week; the plan's Gate 1 asks for about 2%.`);
}

/* ── Entry ───────────────────────────────────────────────────────────── */

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}

async function main(): Promise<void> {
  loadEnvLocal();
  const [command, ...args] = process.argv.slice(2);
  const out = path.resolve(flag(args, "--out") ?? path.join(repoRoot, "strategy", "reason-test", new Date().toISOString().slice(0, 7)));
  mkdirSync(out, { recursive: true });
  if (command === "gather") {
    const file = flag(args, "--file");
    if (!file) throw new Error("Name the list: npm run reason-test -- gather --file companies.csv");
    await gather(file, out);
  } else if (command === "judge") {
    const sellers = flag(args, "--sellers");
    if (!sellers) throw new Error("Name the briefs: npm run reason-test -- judge --sellers sellers.json");
    await judge(out, sellers, Number(flag(args, "--opus") ?? 20), Number(flag(args, "--max-dollars") ?? 40));
  } else if (command === "score") {
    score(out);
  } else {
    console.error("Usage: npm run reason-test -- gather --file companies.csv | judge --sellers sellers.json | score   (see the top of scripts/reason-test.ts)");
    process.exit(2);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
