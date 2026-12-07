/**
 * Reading one page politely, as every caller should (web-reading plan,
 * phases 1 and 2).
 *
 *   politeFetch      robots.txt, then the host's pace, then `fetchPage`.
 *                    A drop-in for `fetchPage` wherever a URL is read.
 *   extractDocument  `extract()`, plus PDFs.
 *   readPage         both, returning the plan's `ReadPage`: text for hashes,
 *                    Markdown for people and models.
 */
import { extract, hash, type Extraction, UnreadableContent } from "../extract.ts";
import { fetchPage, type FetchedPage, type FetchOptions } from "../fetch.ts";
import { htmlToMarkdown } from "./markdown.ts";
import { paced } from "./pace.ts";
import { pdfText, UnreadablePdf } from "./pdf.ts";
import type { Renderer } from "./render.ts";
import { assertRobotsAllow, robotsFor, type RobotsRules } from "./robots.ts";

/** PDFs are larger than pages: filings and decks run to several megabytes. */
export const MAX_PDF_BYTES = 10 * 1024 * 1024;

export interface ReadPage {
  /** After redirects. */
  url: string;
  title: string | null;
  /** Headings, lists and tables kept. A PDF's text, as is. */
  markdown: string;
  /** What `extract()` produces, for hashing and diffs. */
  text: string;
  publishedAt: string | null;
  contentHash: string;
  /** "render": read through the `web.render` provider (phase 4), so a ledger row exists. */
  via: "fetch" | "render";
  /** A JavaScript shell we could not read without a browser. */
  needsBrowser: boolean;
  truncated: boolean;
  /** The raw HTML, for callers that inspect markup (`profile_company`). Null for a PDF. */
  html: string | null;
}

type Fetcher = (url: string, options?: FetchOptions) => Promise<FetchedPage>;
let networkFetch: Fetcher = fetchPage;

/** For tests: answer requests without a network. Covers robots.txt too. */
export function setWebFetcherForTests(fetcher: Fetcher | null): void {
  networkFetch = fetcher ?? fetchPage;
}

export interface PoliteOptions extends FetchOptions {
  /** Skip robots.txt. Only for a URL the site itself handed us to fetch, such as its sitemap. */
  ignoreRobots?: boolean;
}

/**
 * `fetchPage`, after asking robots.txt and waiting for the host's turn.
 * Throws `RobotsRefused` (a `FetchRefused`) when the site says no.
 */
export async function politeFetch(raw: string, options: PoliteOptions = {}): Promise<FetchedPage> {
  const url = new URL(raw);
  const rules = options.ignoreRobots ? null : await assertRobotsAllow(raw, networkFetch);
  return paced(url.host, rules?.crawlDelay ?? null, () => networkFetch(raw, options));
}

/** Throws `RobotsRefused` unless robots.txt allows this URL, through the same fetcher as every read. */
export function assertRobotsAllowed(raw: string): Promise<RobotsRules> {
  return assertRobotsAllow(raw, networkFetch);
}

/** The site's robots.txt rules, through the same fetcher as every read. Null: unreachable. */
export function robotsRules(url: URL): Promise<RobotsRules | null> {
  return robotsFor(url, networkFetch);
}

function isPdf(page: { contentType: string; bytes?: Uint8Array; body: string }): boolean {
  if (/application\/pdf/i.test(page.contentType)) return true;
  const head = page.bytes ? String.fromCharCode(...page.bytes.subarray(0, 5)) : page.body.slice(0, 5);
  return head === "%PDF-";
}

/**
 * `extract()`, which also reads a PDF when the page is one and its bytes were
 * kept (`keepBytes`). Throws `UnreadableContent` for what it cannot read.
 */
export async function extractDocument(page: FetchedPage): Promise<Extraction> {
  if (!isPdf(page)) return extract(page);
  if (!page.bytes) throw new UnreadableContent(page.contentType || "application/pdf");
  if (page.truncated) {
    throw new UnreadablePdfContent(`This PDF is larger than ${MAX_PDF_BYTES / 1024 / 1024} MB, which is more than Huntloop reads.`);
  }
  let text: string;
  try {
    text = (await pdfText(page.bytes)).trim();
  } catch (e) {
    throw new UnreadablePdfContent(e instanceof UnreadablePdf ? e.message : "That PDF could not be read. It may be damaged.");
  }
  if (!text) throw new UnreadablePdfContent("That PDF has no text in it (it may be scanned images), so there is nothing to read.");
  const title = text.split("\n").map((l) => l.trim()).find((l) => l.length > 3)?.slice(0, 200) ?? null;
  return {
    documents: [{ url: page.url, canonicalUrl: page.url, title, publishedAt: null, text, contentHash: hash(`${title ?? ""}\n${text}`) }],
    discoveredFeeds: [],
    format: "pdf",
  };
}

/** A PDF that cannot be read, said in words a user can act on. Permanent, like `UnreadableContent`. */
export class UnreadablePdfContent extends UnreadableContent {
  constructor(message: string) {
    super("application/pdf");
    this.message = message;
  }
}

/**
 * A page that is a JavaScript application shell: almost no text, and the
 * markup of a client-rendered app. Handed to the render provider when one is
 * configured and allowed (`render.ts`); otherwise reported, never guessed at.
 */
export function looksLikeJavaScriptShell(html: string, text: string): boolean {
  if (text.replace(/\s+/g, " ").trim().length >= 200) return false;
  return (
    /<div[^>]+id=["'](?:root|app|__next|__nuxt|svelte|main-app)["'][^>]*>\s*<\/div>/i.test(html) ||
    /<noscript[^>]*>[^<]*(?:enable|requires?) javascript/i.test(html) ||
    (html.match(/<script\b/gi)?.length ?? 0) >= 3
  );
}

export interface ReadOptions {
  timeoutMs?: number;
  maxBytes?: number;
  /**
   * Phase 4: when the page turns out to be a JavaScript shell, ask this to
   * render it. Absent, or refused, the page comes back `needsBrowser`.
   */
  render?: Renderer | null;
}

/**
 * One page, read politely, as text and Markdown. A JavaScript shell is
 * rendered when `render` is given and allowed. Throws `FetchRefused` /
 * `UnreadableContent`.
 */
export async function readPage(raw: string, options: ReadOptions = {}): Promise<ReadPage> {
  const page = await fetchAndRead(raw, options);
  if (!page.needsBrowser || !options.render) return page;
  const rendered = await options.render(page.url);
  /* Keep the shell's markup: callers that look for tags (`profile_company`)
     find them in the scripts the shell loads, not in rendered Markdown. */
  return rendered.page ? { ...rendered.page, html: page.html } : page;
}

async function fetchAndRead(raw: string, options: ReadOptions): Promise<ReadPage> {
  const page = await politeFetch(raw, {
    timeoutMs: options.timeoutMs,
    maxBytes: options.maxBytes ?? 2 * 1024 * 1024,
    maxPdfBytes: MAX_PDF_BYTES,
    keepBytes: true,
    accept: "text/html, application/xhtml+xml, application/pdf;q=0.9, */*;q=0.5",
  });
  const extraction = await extractDocument(page);
  const doc = extraction.documents[0];
  if (!doc) throw new UnreadableContent(page.contentType);

  if (extraction.format === "pdf") {
    return { url: page.url, title: doc.title, markdown: doc.text, text: doc.text, publishedAt: null, contentHash: doc.contentHash, via: "fetch", needsBrowser: false, truncated: false, html: null };
  }
  const html = extraction.format === "html" ? page.body : null;
  return {
    url: page.url,
    title: doc.title,
    markdown: html ? htmlToMarkdown(html, page.url) : doc.text,
    text: doc.text,
    publishedAt: doc.publishedAt,
    contentHash: doc.contentHash,
    via: "fetch",
    needsBrowser: html ? looksLikeJavaScriptShell(html, doc.text) : false,
    truncated: page.truncated,
    html,
  };
}
