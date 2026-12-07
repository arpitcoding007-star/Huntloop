/**
 * `readSite`: a company's website, the pages that matter, read once a week
 * (web-reading plan, phase 3).
 *
 *   1. Read the homepage and collect its same-site links.
 *   2. Read the sitemap if robots.txt or the homepage names one, or
 *      `/sitemap.xml` otherwise (one level of sitemap index, 2,000 URLs at most).
 *   3. Score each candidate path against the kinds of page asked for.
 *   4. Read the best page of each kind: 8 pages by default, never more than
 *      15, same site only, every request through robots.txt and the pacer.
 *   5. Keep the result for 7 days (`site_reads`, migration 0095), so the
 *      same company is not read twice in a week whoever asks.
 *
 * Callers that need the raw markup (`profile_company`) ask for `html`, which
 * is never cached: those reads go to the site and refresh the cache.
 */
import { bareDomain } from "../gate.ts";
import { absolute } from "../extract.ts";
import { FetchRefused } from "../fetch.ts";
import { politeFetch, readPage, robotsRules, type ReadPage } from "./read.ts";
import type { Renderer } from "./render.ts";

export const SITE_KINDS = ["pricing", "about", "customers", "careers", "security", "integrations", "blog", "contact"] as const;
export type SiteKind = (typeof SITE_KINDS)[number];

export const DEFAULT_SITE_PAGES = 8;
export const MAX_SITE_PAGES = 15;
const MAX_SITEMAP_URLS = 2000;
const MAX_CHILD_SITEMAPS = 3;
export const SITE_CACHE_DAYS = 7;

/** Which paths answer which question. Matched against each path segment. */
const KIND_PATTERNS: Record<SiteKind, RegExp> = {
  pricing: /^(pricing|plans|price|prices|buy|purchase)$/,
  about: /^(about|about-us|company|who-we-are|our-story|team|leadership)$/,
  customers: /^(customers|customer-stories|case-studies|case-study|success-stories|testimonials|clients)$/,
  careers: /^(careers|jobs|join-us|work-with-us|hiring|join)$/,
  security: /^(security|trust|trust-center|compliance|privacy-security)$/,
  integrations: /^(integrations|apps|marketplace|partners|ecosystem|connectors)$/,
  blog: /^(blog|news|press|newsroom|insights|resources|updates|changelog)$/,
  contact: /^(contact|contact-us|demo|request-demo|book-a-demo|get-a-demo|get-started|talk-to-sales|sales)$/,
};
const LOCALE = /^[a-z]{2}(?:-[a-z]{2})?$/i;
const NOT_A_PAGE = /\.(?:png|jpe?g|gif|svg|webp|ico|css|js|json|xml|zip|mp4|mp3|woff2?|ttf)$/i;

export interface SitePage {
  url: string;
  kind: SiteKind | "home";
  title: string | null;
  markdown: string;
  contentHash: string;
  /** Present only on a fresh read that asked for it. */
  html?: string | null;
}

export interface SiteRead {
  domain: string;
  readAt: string;
  pages: SitePage[];
  /** Why a wanted kind has no page: not found, or refused. Not cached. */
  missing: { kind: SiteKind; reason: string }[];
  fromCache: boolean;
  /** The homepage is a JavaScript shell; most of the site likely needs a browser. */
  needsBrowser: boolean;
}

export interface SiteCache {
  get(domain: string, maxAgeDays: number): Promise<{ readAt: string; pages: SitePage[] } | null>;
  put(read: { domain: string; readAt: string; pages: SitePage[] }): Promise<void>;
}

export interface ReadSiteOptions {
  want?: readonly SiteKind[];
  maxPages?: number;
  /** Return each page's raw HTML. Bypasses the cache for reading (the cache holds no HTML), still refreshes it. */
  html?: boolean;
  cache?: SiteCache | null;
  /** Injected for tests; defaults to the polite reader. */
  reader?: (url: string) => Promise<ReadPage>;
  /**
   * Phase 4: render JavaScript pages through the `web.render` provider, at
   * most `MAX_RENDERED_PER_SITE` per read. Most of a company's site is
   * static; the cap keeps a fully client-rendered site to a known cost.
   */
  render?: Renderer | null;
}

export const MAX_RENDERED_PER_SITE = 3;

/** True when `host` is this site: the domain itself or one of its subdomains. */
export function sameSite(host: string | null, domain: string): boolean {
  if (!host) return false;
  return host === domain || host.endsWith(`.${domain}`) || domain.endsWith(`.${host}`);
}

export async function readSite(rawDomain: string, options: ReadSiteOptions = {}): Promise<SiteRead> {
  const domain = bareDomain(rawDomain.includes("://") ? rawDomain : `https://${rawDomain}`);
  if (!domain) throw new FetchRefused(`${rawDomain} is not a domain Huntloop can read.`, false);
  const want = options.want?.length ? [...new Set(options.want)] : [...SITE_KINDS];
  const maxPages = Math.max(1, Math.min(options.maxPages ?? DEFAULT_SITE_PAGES, MAX_SITE_PAGES));
  let renders = 0;
  const render: Renderer | null = options.render
    ? async (url, opts) => {
        if (renders >= MAX_RENDERED_PER_SITE) return { page: null, reason: `beyond the ${MAX_RENDERED_PER_SITE}-render cap for one site read`, billed: false };
        renders++;
        return options.render!(url, opts);
      }
    : null;
  const reader = options.reader ?? ((url: string) => readPage(url, { render }));

  if (options.cache && !options.html) {
    const hit = await options.cache.get(domain, SITE_CACHE_DAYS).catch(() => null);
    if (hit && hit.pages.some((p) => p.kind === "home")) {
      const kinds = new Set(hit.pages.map((p) => p.kind));
      return {
        domain,
        readAt: hit.readAt,
        pages: hit.pages.filter((p) => p.kind === "home" || want.includes(p.kind as SiteKind)),
        missing: want.filter((k) => !kinds.has(k)).map((kind) => ({ kind, reason: "not found on the site when it was last read" })),
        fromCache: true,
        needsBrowser: false,
      };
    }
  }

  /* 1. The homepage. It must stay on this site: a redirect elsewhere describes somewhere else. */
  const home = await reader(`https://${domain}/`);
  const homeHost = bareDomain(home.url);
  if (!sameSite(homeHost, domain)) {
    throw new FetchRefused(`${domain} redirects to ${homeHost ?? "an unreadable address"}, so its site was not read.`, false);
  }
  const pages: SitePage[] = [toSitePage(home, "home", options.html)];
  const missing: SiteRead["missing"] = [];

  /* 2. Candidates: the homepage's links, then the sitemap. */
  const candidates = new Set<string>(home.html ? linksOf(home.html, home.url, domain) : []);
  /* A rendered homepage's links are in its Markdown; the shell's markup has none. */
  if (home.via === "render") for (const url of markdownLinks(home.markdown, home.url, domain)) candidates.add(url);
  for (const url of await sitemapUrls(domain, home)) candidates.add(url);

  /* 3. The best candidate for each wanted kind. */
  const picks: { kind: SiteKind; url: string }[] = [];
  const taken = new Set<string>([normal(home.url)]);
  for (const kind of want) {
    const best = bestFor(kind, candidates, taken);
    if (best) {
      picks.push({ kind, url: best });
      taken.add(normal(best));
    } else {
      missing.push({ kind, reason: "no page of this kind is linked from the homepage or the sitemap" });
    }
  }

  /* 4. Read them, within the page budget. */
  for (const pick of picks) {
    if (pages.length >= maxPages) {
      missing.push({ kind: pick.kind, reason: `beyond the ${maxPages}-page budget for one read` });
      continue;
    }
    try {
      const page = await reader(pick.url);
      if (!sameSite(bareDomain(page.url), domain)) {
        missing.push({ kind: pick.kind, reason: `the page redirected off the site` });
        continue;
      }
      pages.push(toSitePage(page, pick.kind, options.html));
    } catch (e) {
      missing.push({ kind: pick.kind, reason: e instanceof Error ? e.message : String(e) });
    }
  }

  const read: SiteRead = { domain, readAt: new Date().toISOString(), pages, missing, fromCache: false, needsBrowser: home.needsBrowser };

  /* 5. Keep it, without the markup. A failed write is a cache miss next time, not a failed read. */
  if (options.cache) {
    await options.cache
      .put({ domain, readAt: read.readAt, pages: pages.map(({ html: _html, ...rest }) => rest) })
      .catch(() => undefined);
  }
  return read;
}

function toSitePage(page: ReadPage, kind: SitePage["kind"], withHtml: boolean | undefined): SitePage {
  return {
    url: page.url,
    kind,
    title: page.title,
    markdown: page.markdown,
    contentHash: page.contentHash,
    ...(withHtml ? { html: page.html } : {}),
  };
}

function normal(url: string): string {
  try {
    const u = new URL(url);
    return `${u.host.replace(/^www\./, "")}${u.pathname.replace(/\/+$/, "") || "/"}`;
  } catch {
    return url;
  }
}

/** Same-site http(s) links in a page, without fragments, assets or query strings. */
export function linksOf(html: string, base: string, domain: string): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(/<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) {
    const url = absolute(m[1] ?? m[2] ?? m[3], base);
    if (!url) continue;
    const u = new URL(url);
    if (!sameSite(u.hostname.replace(/^www\./, ""), domain) || NOT_A_PAGE.test(u.pathname)) continue;
    u.search = "";
    out.add(u.toString());
    if (out.size >= 500) break;
  }
  return [...out];
}

/** Same-site links in Markdown (`[text](url)`), filtered like `linksOf`. */
export function markdownLinks(markdown: string, base: string, domain: string): string[] {
  const html = [...markdown.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)].map((m) => `<a href="${m[1]!.replace(/"/g, "%22")}">`).join("");
  return linksOf(html, base, domain);
}

/** Lower is better; null when the path is not this kind. */
export function scorePath(kind: SiteKind, url: string): number | null {
  let segments: string[];
  try {
    segments = new URL(url).pathname.toLowerCase().split("/").filter(Boolean);
  } catch {
    return null;
  }
  if (segments[0] && LOCALE.test(segments[0]) && segments.length > 1) segments = segments.slice(1);
  const at = segments.findIndex((s) => KIND_PATTERNS[kind].test(s));
  if (at < 0) return null;
  /* The section's own page beats a page inside it: /pricing over /pricing/enterprise,
     /customers over /customers/acme. Deeper and later matches score worse. */
  return at * 10 + (segments.length - at - 1) * 3 + segments.join("/").length / 100;
}

function bestFor(kind: SiteKind, candidates: Set<string>, taken: Set<string>): string | null {
  let best: { url: string; score: number } | null = null;
  for (const url of candidates) {
    if (taken.has(normal(url))) continue;
    const score = scorePath(kind, url);
    if (score !== null && (!best || score < best.score)) best = { url, score };
  }
  return best?.url ?? null;
}

/** The site's sitemap URLs, one level of index deep, capped. Never throws. */
async function sitemapUrls(domain: string, home: ReadPage): Promise<string[]> {
  const listed = new Set<string>();
  try {
    const rules = await robotsRules(new URL(`https://${domain}/`));
    for (const s of rules?.sitemaps ?? []) listed.add(s);
  } catch {
    /* robots.txt already allowed the homepage; a second look failing changes nothing */
  }
  for (const m of (home.html ?? "").matchAll(/<link\b[^>]*rel=["']sitemap["'][^>]*href=["']([^"']+)["']/gi)) {
    const url = absolute(m[1], home.url);
    if (url) listed.add(url);
  }
  if (!listed.size) listed.add(`https://${domain}/sitemap.xml`);

  const urls: string[] = [];
  const queue = [...listed].filter((u) => sameSite(bareDomain(u), domain)).slice(0, MAX_CHILD_SITEMAPS);
  let children = 0;
  for (let i = 0; i < queue.length && urls.length < MAX_SITEMAP_URLS; i++) {
    let body: string;
    try {
      body = (await politeFetch(queue[i]!, { maxBytes: 5 * 1024 * 1024, accept: "application/xml, text/xml, */*;q=0.5" })).body;
    } catch {
      continue;
    }
    const isIndex = /<sitemapindex[\s>]/i.test(body.slice(0, 2000));
    for (const m of body.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)/gi)) {
      const loc = m[1]!.replace(/&amp;/g, "&");
      if (!sameSite(bareDomain(loc), domain)) continue;
      if (isIndex) {
        /* One level only: children of the first index read, never their children. */
        if (i < listed.size && children < MAX_CHILD_SITEMAPS) {
          queue.push(loc);
          children++;
        }
      } else if (!NOT_A_PAGE.test(loc)) {
        urls.push(loc);
        if (urls.length >= MAX_SITEMAP_URLS) break;
      }
    }
  }
  return urls;
}

