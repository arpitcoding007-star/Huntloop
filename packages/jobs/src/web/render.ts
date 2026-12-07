/**
 * Rendering a JavaScript page through the `web.render` provider (web-reading
 * plan, phase 4).
 *
 * Used only after our own fetcher has read the page and found an app shell
 * (`looksLikeJavaScriptShell`). Never for feeds or job-board JSON, which are
 * already structured.
 *
 * Before a vendor is asked, the URL passes the same two checks every read does:
 * `assertFetchable` (the vendor fetches from its own network, so our address
 * guard protects nothing there, but the same URLs are refused either way) and
 * robots.txt. The vendor's own cache, budget, breaker and ledger sit behind
 * `renderPage` in `@huntloop/providers`.
 *
 * A render that is refused (no provider, budget used, breaker open) or fails
 * returns null with the reason; the caller keeps its unrendered page marked
 * `needsBrowser` and says so. Rendering is never a reason a scan fails.
 */
import { ProviderRefused, renderPage } from "@huntloop/providers";
import { hash, type Extraction } from "../extract.ts";
import { assertFetchable, type FetchedPage } from "../fetch.ts";
import { OrgScope } from "../scope.ts";
import { assertRobotsAllowed, looksLikeJavaScriptShell, type ReadPage } from "./read.ts";

export interface RenderResult {
  page: ReadPage | null;
  /** Why there is no page, in words for a person. Null when there is one. */
  reason: string | null;
  /** True when a provider was actually paid (not a cache hit, not refused). */
  billed: boolean;
}

/** Renders a URL. `fresh` skips every cache (page-change scans). */
export type Renderer = (url: string, options?: { fresh?: boolean }) => Promise<RenderResult>;

/**
 * Whose spend a render is. The provider ledger is written with the engine's
 * client (`OrgScope.global()`), taken only when a render is actually asked
 * for, as every provider call is.
 */
export interface RenderContext {
  orgId: string;
  entity?: { type: string; id: string } | null;
}

/** What the plan tells a user when a page needs a browser nobody can supply. */
export const NEEDS_BROWSER_MESSAGE =
  "This page is built in the browser. Huntloop can read it with page rendering, which uses credits.";

let override: Renderer | null = null;

/** For tests: answer render requests without a provider. */
export function setRendererForTests(renderer: Renderer | null): void {
  override = renderer;
}

export function providerRenderer(ctx: RenderContext): Renderer {
  if (override) return override;
  return async (url, options = {}) => {
    try {
      await assertFetchable(url);
      await assertRobotsAllowed(url);
    } catch (e) {
      return { page: null, reason: e instanceof Error ? e.message : String(e), billed: false };
    }

    let result;
    try {
      result = await renderPage(
        { db: OrgScope.global(), orgId: ctx.orgId, entity: ctx.entity ?? null },
        { url, fresh: options.fresh ?? false },
      );
    } catch (e) {
      if (e instanceof ProviderRefused) {
        return {
          page: null,
          reason: e.meta.refusal === "no_provider" ? NEEDS_BROWSER_MESSAGE : `Page rendering was not used: ${e.meta.error ?? e.meta.refusal}`,
          billed: false,
        };
      }
      return { page: null, reason: `Page rendering failed: ${e instanceof Error ? e.message : String(e)}`, billed: false };
    }

    const billed = result.meta.outcome !== "cache_hit";
    const rendered = result.data;
    if (rendered.status !== null && rendered.status >= 400) {
      return {
        page: null,
        reason: `The site answered ${rendered.status} when the page was rendered${rendered.status === 403 || rendered.status === 401 || rendered.status === 429 ? ", which means it refuses automated reading. Huntloop does not get around that." : "."}`,
        billed,
      };
    }
    const text = markdownToText(rendered.markdown);
    if (!text) return { page: null, reason: "The rendered page has no text in it.", billed };

    return {
      page: {
        url: rendered.url || url,
        title: rendered.title,
        markdown: rendered.markdown,
        text,
        publishedAt: null,
        contentHash: hash(`${rendered.title ?? ""}\n${text}`),
        via: "render",
        needsBrowser: false,
        truncated: false,
        html: null,
      },
      reason: null,
      billed,
    };
  };
}

/**
 * A page somebody pasted (Memory, Exchange): when it is a JavaScript shell,
 * render it once, because the user is waiting for it. Returns the extraction
 * to use, with the shell replaced by the rendered page when that worked, and
 * the reason when it did not.
 *
 * The provider ledger is written with the engine's client, as every provider
 * call is; the caller has already checked the user's membership and role.
 */
export async function renderPastedPage(
  orgId: string,
  page: FetchedPage,
  extraction: Extraction,
): Promise<{ extraction: Extraction; rendered: boolean; reason: string | null }> {
  const only = extraction.format === "html" && extraction.documents.length === 1 ? extraction.documents[0]! : null;
  if (!only || !looksLikeJavaScriptShell(page.body, only.text)) return { extraction, rendered: false, reason: null };
  const render = providerRenderer({ orgId, entity: null });
  const result = await render(page.url);
  if (!result.page) return { extraction, rendered: false, reason: result.reason };
  return {
    extraction: {
      ...extraction,
      documents: [{ ...only, url: result.page.url, title: result.page.title ?? only.title, text: result.page.text, contentHash: result.page.contentHash }],
    },
    rendered: true,
    reason: null,
  };
}

/**
 * Markdown to the plain text `extract()` would produce: no link targets, no
 * image references, no emphasis or heading marks. Used for hashes and
 * page-change sentences, so it must be stable for the same Markdown.
 */
export function markdownToText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, "")
    .replace(/^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?\s*$/gm, "")
    .replace(/\|/g, " ")
    .replace(/(\*\*|__|\*|_|`|~~)/g, "")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}
