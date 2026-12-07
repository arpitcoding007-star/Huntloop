/**
 * Whether a cited "fact" was actually read (AI-104).
 *
 * The fetch allow-list keeps the model on the company's own domain, but a
 * domain test cannot tell a page the model read from one it guessed at:
 * `https://acme.co/customers` with a plausible quote passes it whether or not
 * the page exists. The client now returns every page `web_fetch` gave back,
 * so a fact can be held to the same rule `extract_signals` applies to its
 * excerpts: the URL is a page that was read, and the quoted words are on it.
 *
 * A claim that fails is not thrown away. It may well be right; it is just not
 * observed, so it is kept as an inference at low confidence.
 */
import type { FetchedPage } from "./client.ts";

/** Shorter than this, a quote matches too much of any page to prove anything. */
export const MIN_EXCERPT_CHARS = 24;
/** Long quotes span block boundaries the page text may have joined differently. */
const MATCH_CHARS = 120;

/** Case, curly quotes, dashes and whitespace made comparable. */
export function normalizeForMatch(value: string): string {
  return value
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/** A URL reduced to what identifies the page: no fragment, no `www.`, no trailing slash. */
export function pageKey(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    url.hash = "";
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const path = url.pathname.replace(/\/+$/, "");
    return `${host}${path}${url.search}`;
  } catch {
    return null;
  }
}

export interface ReadTrail {
  /** Pages `web_fetch` returned during the run. */
  fetched: FetchedPage[];
  /**
   * Pages the caller supplied as already observed, by URL, with the text we
   * hold for each (an excerpt, usually). Null text: the URL is known, the
   * words are not, so only the URL can be checked.
   */
  supplied?: Map<string, string | null>;
}

export type GroundingVerdict = "grounded" | "unread_url" | "quote_not_found";

/**
 * Checks one fact. `excerpt` is the quote the model gave, if the task asks for
 * one. Without an excerpt only the URL is checked.
 */
export function groundFact(sourceUrl: string, excerpt: string | null, trail: ReadTrail): GroundingVerdict {
  const key = pageKey(sourceUrl);
  if (!key) return "unread_url";

  const texts: string[] = [];
  let read = false;
  for (const page of trail.fetched) {
    if (pageKey(page.url) !== key) continue;
    read = true;
    if (page.text) texts.push(page.text);
  }
  for (const [url, text] of trail.supplied ?? []) {
    if (pageKey(url) !== key) continue;
    read = true;
    if (text) texts.push(text);
  }
  if (!read) return "unread_url";
  if (excerpt === null) return "grounded";

  const needle = normalizeForMatch(excerpt).slice(0, MATCH_CHARS);
  if (needle.length < MIN_EXCERPT_CHARS) return "quote_not_found";
  /* A PDF comes back without text: the URL was read, the words cannot be
     checked, so the URL is what we hold it to. */
  if (!texts.length) return "grounded";
  return texts.some((t) => normalizeForMatch(t).includes(needle)) ? "grounded" : "quote_not_found";
}

/** Whether a URL is on one of these domains or a subdomain of one. */
export function onAllowedDomain(sourceUrl: string, allowed: string[]): boolean {
  let host: string;
  try {
    host = new URL(sourceUrl).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return false;
  }
  return allowed.some((d) => {
    const domain = d.toLowerCase().replace(/^www\./, "");
    return host === domain || host.endsWith(`.${domain}`);
  });
}
