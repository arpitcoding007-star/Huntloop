/**
 * Reading the customer's own website to find everything it sells.
 *
 * `readSite` looks for one page of each known kind (pricing, about, customers)
 * by its path. That answers questions about a prospect. It cannot list a
 * company's products, whose pages are called whatever the products are called:
 * `/aerkey`, `/wallet.html`, `vault.example.com`. So this follows the site's
 * own links instead, most likely product pages first, and leaves out the pages
 * that never describe one.
 *
 * Every request goes through robots.txt and the pacer like any other read.
 * Nothing is cached: the 7-day cache keeps fixed kinds of page only, and this
 * runs once per reading of one's own site.
 */
import { bareDomain } from "../gate.ts";
import { absolute, decodeEntities } from "../extract.ts";
import { readPage, type ReadPage } from "./read.ts";
import type { Renderer } from "./render.ts";
import { sameSite } from "./site.ts";

export interface BusinessPage {
  url: string;
  kind: string;
  title: string | null;
  markdown: string;
}

export interface BusinessLink {
  url: string;
  text: string;
}

export interface BusinessSite {
  pages: BusinessPage[];
  links: BusinessLink[];
}

export interface BusinessReadOptions {
  maxPages?: number;
  /** No new page is started after this long. */
  budgetMs?: number;
  render?: Renderer | null;
  /** Injected for tests. */
  reader?: (url: string) => Promise<ReadPage>;
}

const DEFAULT_PAGES = 12;
const DEFAULT_BUDGET_MS = 18_000;
const PARALLEL = 4;
const MAX_LINKS = 200;
/** Less than this is a menu, a redirect notice or an app shell. */
const MIN_TEXT = 200;
const MAX_RENDERS = 2;
/** A page that will answer does so well within this; a hung connection must not use up the reading. */
const PAGE_TIMEOUT_MS = 7_000;

const NOT_A_PAGE = /\.(?:png|jpe?g|gif|svg|webp|avif|ico|css|js|json|xml|txt|zip|gz|dmg|exe|msi|pkg|apk|mp4|mp3|webm|woff2?|ttf|pdf|docx?|xlsx?|pptx?|csv)$/i;
const LOCALE = /^[a-z]{2}(?:-[a-z]{2,4})?$/i;
/** Pages that describe an offer, whatever it is called. */
const OFFER = /^(products?|services?|solutions?|platform|features?|offerings?|modules?|tools?|apps?|plans?|pricing|prices?|shop|store|collections?|what-we-do|how-it-works|use-cases?|capabilities)$/;
/** Pages that never do. */
const NEVER =
  /^(blogs?|news|newsroom|press|media|articles?|insights|resources?|stories|careers?|jobs|team|people|leadership|investors?|legal|privacy.*|terms.*|cookies?.*|gdpr|imprint|impressum|disclaimer|log-?in|sign-?in|sign-?up|register|account|cart|checkout|search|tags?|category|author|feed|rss|sitemap|languages?|contact.*|support|help|faqs?|events?|webinars?|podcasts?|newsletter|subscribe|unsubscribe|status|changelog|thank-you|404)$/;
const LATER = /^(about.*|company|docs?|documentation|developers?|api|guides?|learn|academy|partners?|customers?|case-stud.*)$/;

const segmentsOf = (url: string): string[] =>
  new URL(url).pathname
    .toLowerCase()
    .split("/")
    .filter(Boolean)
    .map((s) => s.replace(/\.(?:html?|php|aspx?)$/, ""));

/**
 * How likely a page is to describe something for sale: lower is sooner, null
 * is never. A page named after an offer comes first, then the pages the site
 * links by a name of its own, which is where products usually are.
 */
export function offerScore(url: string): number | null {
  let segments: string[];
  let path: string;
  try {
    segments = segmentsOf(url);
    path = new URL(url).pathname;
  } catch {
    return null;
  }
  if (NOT_A_PAGE.test(path)) return null;
  /* Another language of the same page. */
  if (segments[0] && LOCALE.test(segments[0])) return null;
  if (segments.some((s) => NEVER.test(s))) return null;
  if (segments.some((s) => OFFER.test(s))) return segments.length > 3 ? 2 : 0;
  if (segments[0] && LATER.test(segments[0])) return 3;
  return segments.length <= 2 ? 1 : 2;
}

const keyOf = (url: string): string => {
  const u = new URL(url);
  const path = u.pathname.replace(/\/+$/, "").replace(/\/index\.html?$/i, "").replace(/\.html?$/i, "");
  return `${u.hostname.replace(/^www\./, "")}${path}`.toLowerCase();
};

const plain = (html: string) => decodeEntities(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 120);

/** Same-site links with their words, menus included: that is where a site lists what it sells. */
export function siteLinks(page: Pick<ReadPage, "html" | "markdown" | "url">, domain: string): BusinessLink[] {
  const found: { href: string; text: string }[] = [];
  if (page.html) {
    const html = page.html.replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, " ");
    for (const m of html.matchAll(/<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))[^>]*>([\s\S]*?)<\/a\s*>/gi)) {
      found.push({ href: m[1] ?? m[2] ?? m[3] ?? "", text: plain(m[4] ?? "") });
      if (found.length >= 1_000) break;
    }
  }
  /* A rendered page's links are in its Markdown; the shell's markup has none. */
  for (const m of page.markdown.matchAll(/\[([^\]]{0,200})\]\(\s*<?([^)\s>]+)/g)) {
    found.push({ href: m[2]!, text: plain(m[1]!) });
    if (found.length >= 2_000) break;
  }

  const out = new Map<string, BusinessLink>();
  for (const { href, text } of found) {
    const url = absolute(decodeEntities(href), page.url);
    if (!url) continue;
    const u = new URL(url);
    if (!sameSite(u.hostname.toLowerCase().replace(/^www\./, ""), domain)) continue;
    u.hash = "";
    u.search = "";
    const clean = u.toString();
    const key = keyOf(clean);
    const before = out.get(key);
    if (!before) out.set(key, { url: clean, text });
    else if (text.length > before.text.length) before.text = text;
  }
  return [...out.values()];
}

const toPage = (page: ReadPage, kind: string): BusinessPage => ({ url: page.url, kind, title: page.title, markdown: page.markdown });

function readerFor(options: BusinessReadOptions): (url: string) => Promise<ReadPage> {
  if (options.reader) return options.reader;
  let renders = 0;
  const render: Renderer | null = options.render
    ? async (url, opts) => (renders++ < MAX_RENDERS ? options.render!(url, opts) : { page: null, reason: "enough pages were rendered for one reading", billed: false })
    : null;
  return (url) => readPage(url, { render, timeoutMs: PAGE_TIMEOUT_MS });
}

/** Runs `work` over `queue`, a few at a time, until it is empty or time is up. The queue may grow. */
async function drain(queue: string[], until: number, work: (url: string) => Promise<void>): Promise<void> {
  const worker = async () => {
    for (let url = queue.shift(); url !== undefined && Date.now() < until; url = queue.shift()) await work(url);
  };
  /* A page already being fetched gets a little longer, never the whole of a
     slow server's timeout: what was read by then is enough to go on with. */
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<void>((resolve) => (timer = setTimeout(resolve, Math.max(0, until - Date.now()) + 3_000)));
  await Promise.race([Promise.all(Array.from({ length: PARALLEL }, worker)), late]);
  clearTimeout(timer);
}

/**
 * The homepage and the pages most likely to describe what is for sale. An
 * empty result means the site could not be read. Never throws.
 */
export async function readBusinessSite(rawDomain: string, options: BusinessReadOptions = {}): Promise<BusinessSite> {
  const domain = bareDomain(rawDomain.includes("://") ? rawDomain : `https://${rawDomain}`);
  if (!domain) return { pages: [], links: [] };
  const until = Date.now() + (options.budgetMs ?? DEFAULT_BUDGET_MS);
  const maxPages = options.maxPages ?? DEFAULT_PAGES;
  const reader = readerFor(options);

  /* Everything else is found from the homepage, so one dropped connection is
     not allowed to cost the whole reading. */
  const home = await reader(`https://${domain}/`).catch(() => reader(`https://${domain}/`)).catch(() => null);
  if (!home) return { pages: [], links: [] };
  /* A redirect to another site describes another company. */
  if (!sameSite(bareDomain(home.url), domain)) return { pages: [], links: [] };

  const links = new Map<string, BusinessLink>();
  const seen = new Set([keyOf(home.url)]);
  const waiting: { url: string; score: number; at: number }[] = [];
  const queue: string[] = [];
  let taken = 1;

  const collect = (page: ReadPage, onlyOffers: boolean) => {
    for (const link of siteLinks(page, domain)) {
      const key = keyOf(link.url);
      const score = offerScore(link.url);
      if (score === null) continue;
      if (!links.has(key) && links.size < MAX_LINKS) links.set(key, link);
      /* From inside the site, only pages under an offer: anything else would crawl it. */
      if (seen.has(key) || (onlyOffers && score !== 0)) continue;
      seen.add(key);
      waiting.push({ url: link.url, score, at: waiting.length });
    }
    waiting.sort((a, b) => a.score - b.score || a.at - b.at);
    while (waiting.length && taken < maxPages) {
      queue.push(waiting.shift()!.url);
      taken++;
    }
  };

  const usable = (page: ReadPage) => page.markdown.trim().length >= MIN_TEXT;
  const read = new Map<string, BusinessPage>();
  collect(home, false);
  const order = [...queue];
  await drain(queue, until, async (url) => {
    try {
      const page = await reader(url);
      if (!sameSite(bareDomain(page.url), domain)) return;
      if (usable(page)) read.set(url, toPage(page, "page"));
      const before = queue.length;
      collect(page, true);
      order.push(...queue.slice(before));
    } catch {
      /* One page that cannot be read does not stop the reading. */
    }
  });

  return {
    pages: [...(usable(home) ? [toPage(home, "home")] : []), ...order.flatMap((url) => read.get(url) ?? [])],
    links: [...links.values()],
  };
}

/** A page and the address it was asked for by, which a redirect may have changed. */
export type RequestedPage = BusinessPage & { requested: string };

/** The named pages of one site, for describing products in full. Skips what cannot be read. */
export async function readBusinessPages(rawDomain: string, urls: readonly string[], options: BusinessReadOptions = {}): Promise<RequestedPage[]> {
  const domain = bareDomain(rawDomain.includes("://") ? rawDomain : `https://${rawDomain}`);
  if (!domain) return [];
  const reader = readerFor(options);
  const wanted = [...new Set(urls)].filter((url) => {
    try {
      return sameSite(new URL(url).hostname.toLowerCase().replace(/^www\./, ""), domain);
    } catch {
      return false;
    }
  });
  const read = new Map<string, RequestedPage>();
  await drain([...wanted], Date.now() + (options.budgetMs ?? DEFAULT_BUDGET_MS), async (url) => {
    try {
      const page = await reader(url);
      if (page.markdown.trim() && sameSite(bareDomain(page.url), domain)) read.set(url, { ...toPage(page, "page"), requested: url });
    } catch {
      /* The product keeps what is known. */
    }
  });
  return wanted.flatMap((url) => read.get(url) ?? []);
}
