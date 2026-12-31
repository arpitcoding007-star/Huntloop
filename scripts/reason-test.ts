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
 *       Free except news search. For each company: its own site, the posts it
 *       published in the last 30 days, the job boards its site links to, and,
 *       when EXA_API_KEY is set, one news search (about 0.7 cents). No AI.
 *       Evidence gathered before posts were read is topped up with them.
 *
 *   npm run reason-test -- judge --sellers sellers.json [--opus 20] [--max-dollars 40] [--out <dir>]
 *       Spends money (needs ANTHROPIC_API_KEY). Runs the production steps,
 *       qualify_opportunity then explain_why_now, on Haiku and Sonnet for
 *       every company and on Opus for the first --opus of them. Never starts an
 *       answer that could take the total, earlier runs included, past
 *       --max-dollars. Run it again to get answers that never came back. Writes
 *       sheet.csv for a person to judge with the models' names hidden, and
 *       key.json, which says which is which.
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
  eventDateOf,
  explainWhyNow,
  MODELS,
  qualifyOpportunity,
  runTask,
  type IcpSummary,
  type ObservedEvidence,
  type Qualification,
  type ResearchPage,
  type Route,
  type RunRecorder,
  type WhyNow,
} from "@huntloop/ai";
import { atsApiUrl, careersPages, findAtsBoards, parseAtsPostings } from "../packages/jobs/src/ats.ts";
import { fetchPage } from "../packages/jobs/src/fetch.ts";
import { boardBelongsTo } from "../packages/jobs/src/handlers/fetch-company-signals.ts";
import { RESEARCH_SITE_KINDS } from "../packages/jobs/src/handlers/research-company.ts";
import { extractDocument, politeFetch, readPage } from "../packages/jobs/src/web/read.ts";
import { linksOf, readSite, sameSite } from "../packages/jobs/src/web/site.ts";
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
  /** The company's own recent posts have been looked for. Absent on evidence gathered before they were. */
  postsRead?: boolean;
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

/** Runs `work` over every item, at most `size` at a time. */
export async function pool<T>(items: readonly T[], size: number, work: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(Math.max(1, size), items.length) }, async () => {
      while (next < items.length) await work(items[next++]!);
    }),
  );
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

/* A company's own posts. The site reader keeps one page per kind, so it sees
   the blog's front page but not the posts on it, nor when they were published. */

const POST_SECTION = /^(?:blog|news|press|newsroom|insights|resources?|updates|announcements?|articles?|posts?|newsposts?|press-releases?|media|stories)$/i;
const NOT_A_POST = /^(?:author|authors|category|categories|tag|tags|topic|topics|page|feed|search|archive)$/i;
const MAX_POSTS_OPENED = 16;
const MAX_POSTS_KEPT = 8;
/* The opening of a post carries its news, and the text sent to the model is capped. */
const MAX_POST_CHARS = 2_500;

const segmentsOf = (url: string): string[] => {
  try {
    return new URL(url).pathname.split("/").filter(Boolean);
  } catch {
    return [];
  }
};

/** A single post: inside a news section, with a title-like last segment. */
export function isPostUrl(url: string): boolean {
  const segments = segmentsOf(url);
  const last = segments.at(-1) ?? "";
  const section = segments.findIndex((s) => POST_SECTION.test(s));
  if (section < 0 || section === segments.length - 1) return false;
  return !segments.some((s) => NOT_A_POST.test(s)) && !POST_SECTION.test(last) && last.length >= 8;
}

/** The front page of a news section: /blog, /en/news, /resource/news. */
export const isPostListing = (url: string): boolean => {
  const segments = segmentsOf(url);
  return segments.length > 0 && segments.length <= 3 && POST_SECTION.test(segments.at(-1)!);
};

const MONTH_SHORT = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** The first full date written in a text, as YYYY-MM-DD. Month-only and day/month-ambiguous dates don't count. */
export function dateInText(text: string): string | null {
  const month = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
  const found: { at: number; y: number; m: number; d: number }[] = [];
  const iso = /\b(20\d{2})-(\d{2})-(\d{2})\b/.exec(text);
  if (iso) found.push({ at: iso.index, y: +iso[1]!, m: +iso[2]!, d: +iso[3]! });
  const md = new RegExp(`\\b${month}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d{2})\\b`, "i").exec(text);
  if (md) found.push({ at: md.index, y: +md[3]!, m: MONTH_SHORT.indexOf(md[1]!.toLowerCase()) + 1, d: +md[2]! });
  const dm = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${month},?\\s+(20\\d{2})\\b`, "i").exec(text);
  if (dm) found.push({ at: dm.index, y: +dm[3]!, m: MONTH_SHORT.indexOf(dm[2]!.toLowerCase()) + 1, d: +dm[1]! });
  for (const f of found.sort((a, b) => a.at - b.at)) {
    const date = new Date(Date.UTC(f.y, f.m - 1, f.d));
    if (date.getUTCMonth() === f.m - 1 && date.getUTCDate() === f.d) return date.toISOString().slice(0, 10);
  }
  return null;
}

/** When a post says it was published: its structured data, then its tags, then the date by its title. */
export function publishedDate(page: { html: string | null; publishedAt: string | null; markdown: string }): string | null {
  const data = /"datePublished"\s*:\s*"([^"]+)"/i.exec(page.html ?? "")?.[1];
  if (data && !Number.isNaN(Date.parse(data))) return new Date(data).toISOString();
  return page.publishedAt ?? dateInText(page.markdown.slice(0, 1_500));
}

/** Posts a sitemap says changed in the window, newest first. Only a hint of what to open: the post gives its own date. */
export function sitemapPosts(xml: string, now: Date): string[] {
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/gi)]
    .map((m) => ({
      url: /<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)/i.exec(m[1]!)?.[1]?.replace(/&amp;/g, "&") ?? "",
      changed: /<lastmod>\s*([^<\s]+)/i.exec(m[1]!)?.[1] ?? "",
    }))
    .filter((e) => isPostUrl(e.url) && withinWindow(e.changed, now))
    .sort((a, b) => Date.parse(b.changed) - Date.parse(a.changed))
    .map((e) => e.url);
}

/**
 * One from each list in turn, without repeats. No single source of posts can use
 * up the reads: a homepage links old favourites, and a sitemap can call every
 * page changed. Translations come after everything else.
 */
export function takeTurns(lists: string[][], limit: number): string[] {
  const out = new Map<string, string>();
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++) for (const list of lists) if (list[i] && !out.has(urlKey(list[i]!))) out.set(urlKey(list[i]!), list[i]!);
  const translated = (url: string) => /^(?!en)[a-z]{2}(?:-[a-z]{2})?$/i.test(segmentsOf(url)[0] ?? "");
  const all = [...out.values()];
  return [...all.filter((u) => !translated(u)), ...all.filter(translated)].slice(0, limit);
}

const urlKey = (url: string) => url.trim().toLowerCase().replace(/^https?:\/\/(?:www\.)?/, "").replace(/[?#].*$/, "").replace(/\/+$/, "");

async function recentSitemapPosts(domain: string, now: Date): Promise<string[]> {
  const read = async (url: string) => {
    try {
      return (await politeFetch(url, { maxBytes: 5 * 1024 * 1024, accept: "application/xml, text/xml, */*;q=0.5" })).body;
    } catch {
      return "";
    }
  };
  const root = await read(`https://${domain}/sitemap.xml`);
  if (!/<sitemapindex[\s>]/i.test(root.slice(0, 2_000))) return sitemapPosts(root, now);
  const children = [...root.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)/gi)]
    .map((m) => m[1]!.replace(/&amp;/g, "&"))
    .filter((u) => sameSite(normalizeDomain(u), domain) && /post|news|blog|press|announce|article|resource/i.test(u));
  const out: string[] = [];
  for (const child of children.slice(0, 4)) out.push(...sitemapPosts(await read(child), now));
  return out;
}

async function postEvidence(domain: string, sitePages: ResearchPage[], now: Date): Promise<{ observed: ObservedEvidence[]; pages: ResearchPage[]; note: string }> {
  if (!sitePages.length) return { observed: [], pages: [], note: "posts: site not read" };
  const queue = ["blog", "home"].flatMap((kind) => sitePages.filter((p) => p.kind === kind).map((p) => p.url));
  const listings = new Set<string>();
  const linked: string[][] = [];
  const feeds = new Set<string>();
  for (let i = 0; i < queue.length && listings.size < 5; i++) {
    const url = queue[i]!;
    if (listings.has(urlKey(url))) continue;
    listings.add(urlKey(url));
    try {
      const page = await politeFetch(url, { maxBytes: 2 * 1024 * 1024 });
      for (const feed of (await extractDocument(page)).discoveredFeeds) if (!/comments/i.test(feed)) feeds.add(feed);
      const links = linksOf(page.body, page.url, domain);
      linked.push(links.filter(isPostUrl));
      queue.push(...links.filter(isPostListing));
    } catch {
      continue;
    }
  }

  const fed: string[] = [];
  for (const feed of [...feeds].slice(0, 2)) {
    try {
      const { documents } = await extractDocument(await politeFetch(feed, { maxBytes: 2 * 1024 * 1024 }));
      for (const d of documents) if (withinWindow(d.publishedAt, now) && sameSite(normalizeDomain(d.url), domain)) fed.push(d.url);
    } catch {
      continue;
    }
  }

  const kept: { url: string; title: string; markdown: string; date: string }[] = [];
  let undated = 0;
  const open = takeTurns([fed, ...linked, await recentSitemapPosts(domain, now)], MAX_POSTS_OPENED);
  for (const url of open) {
    try {
      const page = await readPage(url);
      const date = publishedDate(page);
      if (!date) undated++;
      if (!withinWindow(date, now) || !page.title || !page.markdown.trim()) continue;
      if (kept.some((k) => urlKey(k.url) === urlKey(page.url) || k.title === page.title!.trim())) continue;
      kept.push({ url: page.url, title: page.title.trim(), markdown: page.markdown.trim().slice(0, MAX_POST_CHARS), date: date! });
    } catch {
      continue;
    }
  }
  kept.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const newest = kept.slice(0, MAX_POSTS_KEPT);
  return {
    observed: newest.map((p) => ({
      claim: `The company published "${p.title}" on its own site`,
      kind: "fact",
      confidence: "high",
      sourceUrl: p.url,
      excerpt: p.title,
      eventDate: p.date,
    })),
    pages: newest.map((p) => ({ url: p.url, kind: "news", title: p.title, markdown: p.markdown })),
    note: `posts: ${open.length} opened, ${kept.length} from the last ${WINDOW_DAYS} days${undated ? `, ${undated} with no date` : ""}`,
  };
}

/** Adds the company's recent posts: right after the homepage, so the cap on supplied text never drops them. */
async function withPosts(evidence: Evidence): Promise<Evidence> {
  const posts = await postEvidence(evidence.domain, evidence.pages, new Date(evidence.readAt));
  const have = new Set(posts.pages.map((p) => urlKey(p.url)));
  const rest = evidence.pages.filter((p) => !have.has(urlKey(p.url)));
  return {
    ...evidence,
    pages: [...rest.slice(0, 1), ...posts.pages, ...rest.slice(1)],
    observed: [...evidence.observed, ...posts.observed],
    notes: [...evidence.notes, posts.note],
    postsRead: true,
  };
}

async function gather(file: string, out: string, parallel: number): Promise<void> {
  const companies = parseCompanies(readFileSync(path.resolve(file), "utf8"));
  if (!companies.length) throw new Error(`No companies in ${file}. One per line: domain,seller`);
  const dir = path.join(out, "evidence");
  mkdirSync(dir, { recursive: true });
  let searches = 0;
  console.log(`Gathering evidence for ${companies.length} companies into ${dir}`);
  await pool(companies, parallel, async ({ domain, seller }) => {
    const target = path.join(dir, `${fileOf(domain)}.json`);
    if (existsSync(target)) {
      const saved = JSON.parse(readFileSync(target, "utf8")) as Evidence;
      if (saved.postsRead) {
        console.log(`  ${domain}: already gathered`);
        return;
      }
      const topped = await withPosts(saved);
      writeFileSync(target, JSON.stringify(topped, null, 2));
      console.log(`  ${domain}: ${topped.notes.at(-1)}`);
      return;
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
    const evidence = await withPosts({ domain, seller, readAt: now.toISOString(), pages, observed: [...boards.observed, ...news.observed], notes });
    writeFileSync(target, JSON.stringify(evidence, null, 2));
    console.log(`  ${domain}: ${evidence.notes.join("; ")}`);
  });
  console.log(`\nDone. News searches: ${searches} (about $${(searches * 0.007).toFixed(2)}).`);
}

/* ── Step 2: judge ───────────────────────────────────────────────────── */

/**
 * What an answer is held at until its real cost is known, in cents: well above
 * a normal one, so answers running side by side can't pass the limit together.
 */
export const HOLD_CENTS: Record<string, number> = { haiku: 10, sonnet: 60, opus: 120 };

/** Money, counted before it is spent. */
export class Budget {
  spent: number;
  private held = 0;
  readonly limit: number;
  constructor(limitCents: number, spentCents = 0) {
    this.limit = limitCents;
    this.spent = spentCents;
  }
  /** Sets `cents` aside, or refuses because the limit could be passed. */
  hold(cents: number): boolean {
    if (this.spent + this.held + cents > this.limit) return false;
    this.held += cents;
    return true;
  }
  settle(held: number, actual: number): void {
    this.held -= held;
    this.spent += actual;
  }
}

/**
 * Whether asking again is fair: the call never got through. An answer the
 * task's own checks refused is an answer, and asking until a reason comes back
 * would make every model look better than it is.
 */
export const worthRetrying = (error: string | null): boolean => Boolean(error) && !/^(?:qualify_opportunity|explain_why_now):/.test(error!);

/** Waits out "too many requests", which is not billed. */
async function patiently<T>(call: () => Promise<T>): Promise<T> {
  for (let wait = 15; ; wait *= 2) {
    try {
      return await call();
    } catch (e) {
      if ((e as { status?: number }).status !== 429 || wait > 60) throw e;
      await new Promise((done) => setTimeout(done, wait * 1000));
    }
  }
}

/** `done` is the verdict an earlier try got before its reason failed; it is kept, not paid for again. */
async function judgeOne(evidence: Evidence, icp: IcpSummary, routes: { qualify: Route; whyNow: Route }, done: Qualification | null): Promise<Judged> {
  /* Counted by the recorder, because an answer that fails its checks is billed too. */
  let costCents = 0;
  const recorder: RunRecorder = {
    async started() {
      return "run";
    },
    async succeeded(_id, finish) {
      costCents += finish.costCents;
    },
    async failed(_id, _error, _ms, spent) {
      costCents += spent?.costCents ?? 0;
    },
  };
  let qualification = done;
  try {
    qualification ??= (
      await patiently(() =>
        runTask(
          qualifyOpportunity,
          { url: evidence.domain, icp, observed: evidence.observed, ...(evidence.pages.length ? { pages: evidence.pages } : {}) },
          { orgId: ORG, recorder, route: routes.qualify },
        ),
      )
    ).output;
    const { companyName, canonicalDomain, priority, evidence: found } = qualification;
    const w = await patiently(() =>
      runTask(explainWhyNow, { companyName, canonicalDomain, icp, priority, evidence: found }, { orgId: ORG, recorder, route: routes.whyNow }),
    );
    return { model: routes.qualify.model, costCents, qualification, whyNow: w.output, error: null };
  } catch (e) {
    return { model: routes.qualify.model, costCents, qualification, whyNow: null, error: e instanceof Error ? e.message.slice(0, 300) : String(e) };
  }
}

/**
 * The newest date a reason rests on, or null when it rests on nothing dated.
 *
 * A date written in the cited claim comes first: an article from this week about a licence granted in May is a May
 * event. Otherwise it is the date of the observation the claim came from. A
 * date still to come is a plan, so it never counts as the newest event.
 */
export function newestCitedDate(evidence: Evidence, judged: Judged): string | null {
  const latest = Date.parse(evidence.readAt) + DAY_MS;
  const past = (d: string | null | undefined): d is string => Boolean(d) && !Number.isNaN(Date.parse(d!)) && Date.parse(d!) <= latest;
  const dates: string[] = [];
  for (const claim of new Set(judged.whyNow?.basedOn ?? [])) {
    const e = (judged.qualification?.evidence ?? []).find((q) => q.claim.trim() === claim);
    const observed = evidence.observed
      .filter((o) => o.claim === claim || (o.sourceUrl && e?.sourceUrl && urlKey(o.sourceUrl) === urlKey(e.sourceUrl)))
      .map((o) => o.eventDate)
      .filter(past);
    const written = eventDateOf({ claim, kind: e?.kind ?? "fact", confidence: null, sourceUrl: null, excerpt: null });
    /* `dateInText` also reads "Nov 4, 2026", which the product's reader does not. */
    const full = dateInText(claim);
    const day = full ?? written?.date.toISOString().slice(0, 10);
    if (!past(day)) dates.push(...observed);
    /* "In December 2026" reads as the 1st; the observation knows the day. */
    else if (!full && !written!.precise && observed.some((d) => d.slice(0, 7) === day.slice(0, 7))) dates.push(...observed.filter((d) => d.slice(0, 7) === day.slice(0, 7)));
    else dates.push(day);
  }
  return dates.sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1) ?? null;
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
    const facts = (judged.qualification?.evidence ?? []).filter((e) => e.kind === "fact");
    const listed = facts.map((f, i) => `${i + 1}. ${f.claim} — ${f.sourceUrl ?? "no source"}`).join("\n");
    /* "No reason", said with a citation or a confidence it should have left out. The answer is still no. */
    if (judged.qualification && /^explain_why_now: no reason was found/.test(judged.error ?? "")) {
      return [evidence.domain, evidence.seller, label, judged.qualification.priority, "no", "No reason given (answer in the wrong form).", "", "", "no", String(facts.length), listed, "", "", ""];
    }
    if (!judged.qualification || !judged.whyNow) {
      /* The facts of an answer whose reason failed were still stated, so they are still judged. */
      return [evidence.domain, evidence.seller, label, "failed", "", judged.error ?? "", "", "", "", String(facts.length), listed, "", "", ""];
    }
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
      listed,
      "",
      "",
      "",
    ];
  });
}

async function judge(out: string, sellersFile: string, opusCount: number, maxDollars: number, parallel: number): Promise<void> {
  if (!process.env.ANTHROPIC_API_KEY?.trim()) throw new Error("ANTHROPIC_API_KEY is not set (environment or apps/web/.env.local).");
  /* The product's limit fits a one-minute function. Giving up on a slow answer
     here would only pay for it twice. */
  process.env.HUNTLOOP_AI_TIMEOUT_MS = "600000";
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

  const work = evidences.flatMap((evidence) =>
    ["haiku", "sonnet", ...(opusSet.has(evidence.domain) ? ["opus"] : [])].map((name) => {
      const target = path.join(resDir, `${fileOf(evidence.domain)}.${name}.json`);
      return { evidence, name, target, saved: existsSync(target) ? (JSON.parse(readFileSync(target, "utf8")) as Judged) : null };
    }),
  );
  const earlier = work.reduce((sum, w) => sum + (w.saved?.costCents ?? 0), 0);
  const budget = new Budget(maxDollars * 100, earlier);
  const todo = work.filter((w) => !w.saved || worthRetrying(w.saved.error));
  const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  console.log(`Judging ${evidences.length} companies (Opus on ${opusSet.size}): ${todo.length} answers to get, ${dollars(earlier)} spent before, limit $${maxDollars}.`);
  let skipped = 0;
  await pool(todo, parallel, async (w) => {
    const hold = HOLD_CENTS[w.name]!;
    if (!budget.hold(hold)) {
      skipped++;
      return;
    }
    const judged = await judgeOne(w.evidence, sellers[w.evidence.seller]!, ROUTES_UNDER_TEST[w.name]!, w.saved?.qualification ?? null);
    budget.settle(hold, judged.costCents);
    /* A second try keeps what the first one cost. */
    w.saved = { ...judged, costCents: judged.costCents + (w.saved?.costCents ?? 0) };
    writeFileSync(w.target, JSON.stringify(w.saved, null, 2));
    console.log(`  ${w.evidence.domain} ${w.name}: ${judged.error ? `failed (${judged.error.slice(0, 120)})` : judged.whyNow?.hasReason ? "reason" : "no reason"}  (${dollars(budget.spent)} in all)`);
  });

  const sheet: string[][] = [[...SHEET_HEADER]];
  const key: Record<string, Record<string, string>> = {};
  for (const evidence of evidences) {
    const answers = work.filter((w) => w.evidence === evidence && w.saved).map((w) => ({ name: w.name, judged: w.saved! }));
    if (!answers.length) continue;
    const labelled = blindOrder(answers, evidence.domain).map((a, i) => ({ ...a, label: String.fromCharCode(65 + i) }));
    key[evidence.domain] = Object.fromEntries(labelled.map((a) => [a.label, a.name]));
    sheet.push(...sheetRows(evidence, labelled));
  }
  /* Answers that give a reason come first: those are the ones that need a y or n. */
  const reasonAt = SHEET_HEADER.indexOf("has_reason");
  const [head, ...rows] = sheet;
  writeSheet(out, [head!, ...rows.filter((r) => r[reasonAt] === "yes"), ...rows.filter((r) => r[reasonAt] !== "yes")], key);
  const refused = work.filter((w) => w.saved?.error && !worthRetrying(w.saved.error)).length;
  const lost = work.filter((w) => worthRetrying(w.saved?.error ?? null)).length;
  if (refused) console.log(`${refused} answer(s) broke the task's own rules. They stand as they are.`);
  if (lost) console.log(`${lost} answer(s) never came back. Run the same command again to get them.`);
  if (skipped) console.log(`${skipped} answer(s) not started: they could have passed the $${maxDollars} limit. Raise --max-dollars to get them.`);
  console.log(`Spent this run: ${dollars(budget.spent - earlier)}. In all: ${dollars(budget.spent)}.`);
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
    await gather(file, out, Number(flag(args, "--parallel") ?? 10));
  } else if (command === "judge") {
    const sellers = flag(args, "--sellers");
    if (!sellers) throw new Error("Name the briefs: npm run reason-test -- judge --sellers sellers.json");
    await judge(out, sellers, Number(flag(args, "--opus") ?? 20), Number(flag(args, "--max-dollars") ?? 40), Number(flag(args, "--parallel") ?? 8));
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
