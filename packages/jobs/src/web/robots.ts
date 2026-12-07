/**
 * robots.txt, read the way RFC 9309 says to (web-reading plan, phase 1).
 *
 * A site that asks crawlers to stay out of a path is asking us. Huntloop reads
 * company websites on a customer's behalf, so ignoring that request would put
 * the customer's name on a crawler that does not behave.
 *
 * ── The rules applied ────────────────────────────────────────────────────
 *
 *   · The group for `HuntloopBot` applies if there is one, else the `*` group,
 *     else nothing is disallowed. Several groups naming the same agent merge.
 *   · Within a group the longest matching pattern wins; on a tie, `Allow`
 *     wins. `*` matches any run of characters and a trailing `$` anchors the
 *     end. An empty `Disallow:` disallows nothing.
 *   · `Crawl-delay` is honoured, capped at 30 s so one line cannot stall a
 *     tick; the pacer never goes faster than one request per second anyway.
 *   · A 4xx for robots.txt means "no rules" and the site is read. A 5xx or
 *     an unreachable robots.txt means "try later": RFC 9309 §2.3.1.4 says to
 *     assume a full disallow, so the page is refused as retryable rather than
 *     read without knowing what the site asked.
 *
 * Parsed by hand for the same reason as the feeds: it is hostile input, and
 * the format is a few line types.
 */
import { FetchRefused, fetchPage, type FetchedPage, type FetchOptions } from "../fetch.ts";

/** Our product token. Matched case-insensitively against `User-agent` lines. */
export const ROBOTS_AGENT = "huntloopbot";

/** RFC 9309 asks crawlers to parse at least 500 KiB. */
const MAX_ROBOTS_BYTES = 512 * 1024;
const MAX_CRAWL_DELAY_S = 30;
const CACHE_MS = 24 * 60 * 60 * 1000;

interface Rule {
  allow: boolean;
  pattern: string;
}

export interface RobotsRules {
  rules: Rule[];
  /** Seconds, already capped. Null when the site set none. */
  crawlDelay: number | null;
  /** Sitemap URLs the file lists, whatever group they sit in. */
  sitemaps: string[];
}

export const NO_RULES: RobotsRules = { rules: [], crawlDelay: null, sitemaps: [] };

/** A page robots.txt asks us not to read, or one we cannot yet know about. */
export class RobotsRefused extends FetchRefused {
  constructor(message: string, retryable: boolean) {
    super(message, retryable);
    this.name = "RobotsRefused";
  }
}

export function parseRobots(text: string, agent = ROBOTS_AGENT): RobotsRules {
  type Group = { agents: string[]; rules: Rule[]; delay: number | null };
  const groups: Group[] = [];
  const sitemaps: string[] = [];
  let current: Group | null = null;
  let lastWasAgent = false;

  for (const rawLine of text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();

    if (field === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [], delay: null };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;

    if (field === "sitemap") {
      if (/^https?:\/\//i.test(value)) sitemaps.push(value);
      continue;
    }
    if (!current) continue; // rules before any User-agent line belong to no group

    if (field === "allow" || field === "disallow") {
      if (!value) continue; // an empty Disallow allows everything; an empty Allow says nothing
      current.rules.push({ allow: field === "allow", pattern: normalizePath(value) });
    } else if (field === "crawl-delay") {
      const seconds = Number(value);
      if (Number.isFinite(seconds) && seconds >= 0) current.delay = Math.min(seconds, MAX_CRAWL_DELAY_S);
    }
  }

  const named = groups.filter((g) => g.agents.some((a) => a !== "*" && agent.startsWith(a)));
  const chosen = named.length ? named : groups.filter((g) => g.agents.includes("*"));
  return {
    rules: chosen.flatMap((g) => g.rules),
    crawlDelay: chosen.reduce<number | null>((max, g) => (g.delay === null ? max : Math.max(max ?? 0, g.delay)), null),
    sitemaps: [...new Set(sitemaps)],
  };
}

/** Whether these rules let us read `pathAndQuery` (which must start with `/`). */
export function isAllowed(robots: RobotsRules, pathAndQuery: string): boolean {
  const target = normalizePath(pathAndQuery || "/");
  let best: Rule | null = null;
  for (const rule of robots.rules) {
    if (!matches(rule.pattern, target)) continue;
    if (
      !best ||
      rule.pattern.length > best.pattern.length ||
      (rule.pattern.length === best.pattern.length && rule.allow && !best.allow)
    ) {
      best = rule;
    }
  }
  return best ? best.allow : true;
}

function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith("$");
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const parts = body.split("*");
  if (!path.startsWith(parts[0]!)) return false;
  let at = parts[0]!.length;
  for (let i = 1; i < parts.length; i++) {
    const part = parts[i]!;
    if (i === parts.length - 1 && anchored) {
      return path.length - part.length >= at && path.endsWith(part);
    }
    const found = path.indexOf(part, at);
    if (found < 0) return false;
    at = found + part.length;
  }
  return anchored ? at === path.length : true;
}

/**
 * Percent-encoding made comparable: unreserved characters decoded, everything
 * else upper-cased, so `/caf%c3%a9` and `/café` are the same path.
 */
function normalizePath(value: string): string {
  let out = "";
  try {
    out = encodeURI(decodeURI(value));
  } catch {
    out = value;
  }
  return out.replace(/%[0-9a-f]{2}/gi, (m) => m.toUpperCase());
}

/* ── Fetching and caching ──────────────────────────────────────────────── */

type Fetcher = (url: string, options?: FetchOptions) => Promise<FetchedPage>;

interface CacheEntry {
  expires: number;
  /** Null when robots.txt was unreachable: refuse, retryably, until it expires. */
  rules: RobotsRules | null;
}

/* Per process. A worker reads a site at most a handful of times per tick,
   and a cold cache costs one small request, so a table is not worth it yet. */
const cache = new Map<string, CacheEntry>();
const UNREACHABLE_RETRY_MS = 10 * 60 * 1000;

export function clearRobotsCache(): void {
  cache.clear();
}

/** The rules for this URL's origin, fetched at most once a day. Null: unreachable. */
export async function robotsFor(url: URL, fetcher: Fetcher = fetchPage): Promise<RobotsRules | null> {
  const origin = url.origin;
  const hit = cache.get(origin);
  if (hit && hit.expires > Date.now()) return hit.rules;

  let rules: RobotsRules | null;
  try {
    const page = await fetcher(`${origin}/robots.txt`, {
      maxBytes: MAX_ROBOTS_BYTES,
      timeoutMs: 10_000,
      accept: "text/plain, */*;q=0.5",
    });
    rules = /html/i.test(page.contentType) && /<html/i.test(page.body.slice(0, 1000)) ? NO_RULES : parseRobots(page.body);
  } catch (e) {
    const refusal = e instanceof FetchRefused ? e : null;
    const status = refusal?.status ?? null;
    if (status !== null && status >= 400 && status < 500 && status !== 429) rules = NO_RULES;
    else if (refusal && !refusal.retryable) throw refusal; // a private address, a bad scheme
    else rules = null;
  }
  cache.set(origin, { rules, expires: Date.now() + (rules ? CACHE_MS : UNREACHABLE_RETRY_MS) });
  return rules;
}

/** Throws `RobotsRefused` unless robots.txt lets us read this URL. Returns the rules. */
export async function assertRobotsAllow(raw: string, fetcher: Fetcher = fetchPage): Promise<RobotsRules> {
  const url = new URL(raw);
  const rules = await robotsFor(url, fetcher);
  if (!rules) {
    throw new RobotsRefused(
      `${url.host} did not answer for its robots.txt, so Huntloop is not reading it yet. It will try again later.`,
      true,
    );
  }
  if (!isAllowed(rules, `${url.pathname}${url.search}`)) {
    throw new RobotsRefused(
      `${url.host} asks crawlers not to read ${url.pathname} (its robots.txt), so Huntloop does not. ` +
        `Point this at a page or feed the site allows.`,
      false,
    );
  }
  return rules;
}
