/**
 * What a company has published on its own site lately: announcements, news and
 * blog posts, each with the date the post gives.
 *
 * `readSite` keeps one page per kind, so it sees the front page of a blog but
 * not the posts on it, nor when they were published. Every request here goes
 * through robots.txt and the host's pace, like every other read.
 *
 * Used by `read_company_posts`, and by the 100-company test
 * (`scripts/reason-test.ts`), so the test measures what the product does.
 */
import { bareDomain } from "../gate.ts";
import { extractDocument, politeFetch, readPage } from "./read.ts";
import { markdownToText } from "./render.ts";
import { linksOf, sameSite } from "./site.ts";

export interface CompanyPost {
  url: string;
  title: string;
  /** The date the post gives for itself. A post with none is left out. */
  publishedAt: string;
  /** The opening of the post, as plain text: a quotation is checked against it, and Markdown marks would break the match. */
  text: string;
}

export interface RecentPosts {
  posts: CompanyPost[];
  opened: number;
  undated: number;
}

const POST_SECTION = /^(?:blog|news|press|newsroom|insights|resources?|updates|announcements?|articles?|posts?|newsposts?|press-releases?|media|stories)$/i;
const NOT_A_POST = /^(?:author|authors|category|categories|tag|tags|topic|topics|page|feed|search|archive)$/i;
const MAX_OPENED = 16;
export const MAX_POSTS = 8;
/** The opening of a post carries its news, and what is sent to a model is capped. */
const MAX_POST_CHARS = 2_500;
const MAX_LISTINGS = 5;
const DAY_MS = 86_400_000;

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

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** The first full date written in a text, as YYYY-MM-DD. Month-only and day/month-ambiguous dates don't count. */
export function dateInText(text: string): string | null {
  const month = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
  const found: { at: number; y: number; m: number; d: number }[] = [];
  const iso = /\b(20\d{2})-(\d{2})-(\d{2})\b/.exec(text);
  if (iso) found.push({ at: iso.index, y: +iso[1]!, m: +iso[2]!, d: +iso[3]! });
  const md = new RegExp(`\\b${month}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d{2})\\b`, "i").exec(text);
  if (md) found.push({ at: md.index, y: +md[3]!, m: MONTHS.indexOf(md[1]!.toLowerCase()) + 1, d: +md[2]! });
  const dm = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${month},?\\s+(20\\d{2})\\b`, "i").exec(text);
  if (dm) found.push({ at: dm.index, y: +dm[3]!, m: MONTHS.indexOf(dm[2]!.toLowerCase()) + 1, d: +dm[1]! });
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

/** Inside the window: not before `since`, and not after `now` beyond a day of time-zone slack. */
function inWindow(date: string | null, since: Date, now: Date): date is string {
  const t = Date.parse(date ?? "");
  return !Number.isNaN(t) && t >= since.getTime() && t <= now.getTime() + DAY_MS;
}

/** Posts a sitemap says changed in the window, newest first. Only a hint of what to open: the post gives its own date. */
export function sitemapPosts(xml: string, since: Date, now: Date): string[] {
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/gi)]
    .map((m) => ({
      url: /<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)/i.exec(m[1]!)?.[1]?.replace(/&amp;/g, "&") ?? "",
      changed: /<lastmod>\s*([^<\s]+)/i.exec(m[1]!)?.[1] ?? "",
    }))
    .filter((e) => isPostUrl(e.url) && inWindow(e.changed, since, now))
    .sort((a, b) => Date.parse(b.changed) - Date.parse(a.changed))
    .map((e) => e.url);
}

/** One address however it is written: scheme, www, query and closing slash don't make a new page. */
export const urlKey = (url: string) =>
  url.trim().toLowerCase().replace(/^https?:\/\/(?:www\.)?/, "").replace(/[?#].*$/, "").replace(/\/+$/, "");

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

export interface RecentPostsOptions {
  /** Posts published before this are left out. */
  since: Date;
  now: Date;
  /** Pages to start from. Default: the homepage, which links the rest. */
  startAt?: string[];
  /** Addresses already on file, as `urlKey` writes them. They are not opened again. */
  known?: ReadonlySet<string>;
  /** Stop opening pages after this long, and return what was read. */
  budgetMs?: number;
}

/** The newest posts in the window, newest first. A page that cannot be read is skipped; nothing here throws. */
export async function readRecentPosts(rawDomain: string, options: RecentPostsOptions): Promise<RecentPosts> {
  const { since, now, known } = options;
  const domain = bareDomain(rawDomain.includes("://") ? rawDomain : `https://${rawDomain}`);
  if (!domain) return { posts: [], opened: 0, undated: 0 };
  const stopAt = Date.now() + (options.budgetMs ?? Number.POSITIVE_INFINITY);
  const inTime = () => Date.now() < stopAt;
  const own = (url: string) => sameSite(bareDomain(url), domain);

  /* 1. The pages that list posts, and what they link to. A listing's posts go
        ahead of the homepage's, which are often old favourites. */
  const queue = options.startAt?.length ? [...options.startAt] : [`https://${domain}/`];
  const read = new Set<string>();
  const fromListings: string[][] = [];
  const fromOthers: string[][] = [];
  const feeds = new Set<string>();
  for (let i = 0; i < queue.length && read.size < MAX_LISTINGS && inTime(); i++) {
    const url = queue[i]!;
    if (read.has(urlKey(url))) continue;
    read.add(urlKey(url));
    try {
      const page = await politeFetch(url, { maxBytes: 2 * 1024 * 1024 });
      if (!own(page.url)) continue;
      for (const feed of (await extractDocument(page)).discoveredFeeds) if (own(feed) && !/comments/i.test(feed)) feeds.add(feed);
      const links = linksOf(page.body, page.url, domain);
      (isPostListing(page.url) ? fromListings : fromOthers).push(links.filter(isPostUrl));
      queue.push(...links.filter(isPostListing));
    } catch {
      continue;
    }
  }

  /* 2. What a feed dates inside the window. */
  const fed: string[] = [];
  for (const feed of [...feeds].slice(0, 2)) {
    if (!inTime()) break;
    try {
      const { documents } = await extractDocument(await politeFetch(feed, { maxBytes: 2 * 1024 * 1024 }));
      for (const d of documents) if (inWindow(d.publishedAt, since, now) && own(d.url)) fed.push(d.url);
    } catch {
      continue;
    }
  }

  /* 3. Open them. Each post's own date decides. */
  const mapped = inTime() ? await sitemapHints(domain, since, now) : [];
  const open = takeTurns([fed, ...fromListings, ...fromOthers, mapped].map((l) => l.filter((u) => !known?.has(urlKey(u)))), MAX_OPENED);
  const posts: CompanyPost[] = [];
  let opened = 0;
  let undated = 0;
  for (const url of open) {
    if (!inTime()) break;
    opened++;
    try {
      const page = await readPage(url);
      const publishedAt = publishedDate(page);
      if (!publishedAt) undated++;
      const title = page.title?.trim();
      const text = markdownToText(page.markdown).slice(0, MAX_POST_CHARS);
      if (!inWindow(publishedAt, since, now) || !title || !text || !own(page.url)) continue;
      if (known?.has(urlKey(page.url)) || posts.some((p) => urlKey(p.url) === urlKey(page.url) || p.title === title)) continue;
      posts.push({ url: page.url, title, publishedAt, text });
    } catch {
      continue;
    }
  }
  posts.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  return { posts: posts.slice(0, MAX_POSTS), opened, undated };
}

/** Recently changed posts from the sitemap, one level of index deep. */
async function sitemapHints(domain: string, since: Date, now: Date): Promise<string[]> {
  const read = async (url: string) => {
    try {
      return (await politeFetch(url, { maxBytes: 5 * 1024 * 1024, accept: "application/xml, text/xml, */*;q=0.5" })).body;
    } catch {
      return "";
    }
  };
  const root = await read(`https://${domain}/sitemap.xml`);
  if (!/<sitemapindex[\s>]/i.test(root.slice(0, 2_000))) return sitemapPosts(root, since, now);
  const children = [...root.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)/gi)]
    .map((m) => m[1]!.replace(/&amp;/g, "&"))
    .filter((u) => sameSite(bareDomain(u), domain) && /post|news|blog|press|announce|article|resource/i.test(u));
  const out: string[] = [];
  for (const child of children.slice(0, 3)) out.push(...sitemapPosts(await read(child), since, now));
  return out.filter((u) => sameSite(bareDomain(u), domain));
}
