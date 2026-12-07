/**
 * Firecrawl — `web.render` only: a public page built in the browser, as
 * Markdown (web-reading plan, phase 4; corrections in audit pass 24, file 08).
 *
 * ── What this adapter refuses to do ──────────────────────────────────────
 *
 * Get past a site that refuses us. Firecrawl's default proxy mode (`auto`)
 * retries a page through "enhanced" proxies when the site answers 401, 403 or
 * 429, at no extra cost and without saying so in the request. Huntloop
 * identifies itself, respects robots.txt and relies on legitimate interests;
 * quietly defeating a site's own blocking undercuts all three. So:
 *
 *   · every request pins `proxy: "basic"`;
 *   · a response that reports any other proxy was used is thrown away, not
 *     returned, whatever it contains;
 *   · the site's own status is reported as is, so a 403 stays a 403 and the
 *     caller says "this site refuses automated reading".
 *
 * Never `/extract` (removed by the vendor on 10 Dec 2026), never `/agent`,
 * `/crawl` or JSON mode: `readSite` and Claude already do those jobs, and each
 * costs several times a plain scrape.
 *
 * ── Cost ─────────────────────────────────────────────────────────────────
 *
 * One credit per page. The vendor charges for its own cache hits too, so the
 * 24-hour `provider_cache` in front of this is what actually saves money.
 * `maxAge` is still set: 0 for a page-change scan (a diff against a cached
 * copy is a diff against nothing), a day otherwise (faster, same price).
 *
 * The adapter stays generic on purpose: any renderer that turns a URL into
 * Markdown and reports the site's status (Spider, Jina) fits the same shape.
 */
import {
  ProviderError,
  type Capability,
  type ProviderAdapter,
  type RawCall,
  type RenderedPage,
  type RenderPageQuery,
} from "../contract.ts";

const NAME = "firecrawl";
const BASE = "https://api.firecrawl.dev/v2";
const CREDITS = { render: 1 } as const;
/** The vendor's own browser timeout. Below `call.ts`'s budget for one attempt plus slack. */
const RENDER_TIMEOUT_MS = 30_000;
/** Markdown past this is not a page anybody reads; it is cut, not refused. */
export const MAX_RENDERED_CHARS = 400_000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

interface ScrapeResponse {
  success?: boolean;
  error?: string;
  data?: {
    markdown?: string;
    metadata?: {
      title?: string | string[];
      sourceURL?: string;
      url?: string;
      statusCode?: number;
      proxyUsed?: string;
      error?: string;
      creditsUsed?: number;
    };
  };
}

export function firecrawlAdapter(apiKey: string, fetchImpl?: typeof fetch): ProviderAdapter {
  const capabilities: Capability[] = ["web.render"];

  async function request<T>(method: "GET" | "POST", path: string, body: unknown, timeoutMs: number): Promise<{ body: T; status: number }> {
    let response: Response;
    try {
      response = await (fetchImpl ?? globalThis.fetch)(`${BASE}${path}`, {
        method,
        headers: {
          authorization: `Bearer ${apiKey}`,
          ...(body === undefined ? {} : { "content-type": "application/json" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      throw new ProviderError(NAME, e instanceof Error ? e.message : String(e), { retryable: true });
    }

    if (response.status === 429) {
      throw new ProviderError(NAME, "Firecrawl rate limit reached.", { httpStatus: 429, rateLimited: true });
    }
    if (response.status === 402) {
      /* Out of credits on the vendor's side. Not retryable: the next attempt
         is refused the same way until somebody tops up or the month turns. */
      throw new ProviderError(NAME, "Firecrawl says this account has no credits left (402).", { httpStatus: 402 });
    }
    if (response.status === 401 || response.status === 403) {
      throw new ProviderError(NAME, `Firecrawl rejected the API key (${response.status}).`, { httpStatus: response.status });
    }
    if (response.status === 408 || response.status >= 500) {
      throw new ProviderError(NAME, `Firecrawl returned ${response.status}.`, { httpStatus: response.status, retryable: true });
    }

    const text = await response.text().catch(() => "");
    let parsed: T;
    try {
      parsed = JSON.parse(text) as T;
    } catch {
      throw new ProviderError(NAME, `Firecrawl returned ${response.status} and a body that is not JSON.`, { httpStatus: response.status });
    }
    if (!response.ok) {
      const detail = (parsed as { error?: unknown }).error;
      throw new ProviderError(NAME, `Firecrawl returned ${response.status}: ${String(detail ?? text).slice(0, 200)}`, { httpStatus: response.status });
    }
    return { body: parsed, status: response.status };
  }

  return {
    name: NAME,
    capabilities,
    credits: { "web.render": CREDITS.render },

    async verifyCredentials() {
      try {
        /* The credit-usage endpoint: authenticated, free, and it answers the
           second question an admin has (how much is left). */
        const { body } = await request<{ success?: boolean; data?: { remainingCredits?: number } }>(
          "GET",
          "/team/credit-usage",
          undefined,
          15_000,
        );
        if (body.success === false) return { ok: false, detail: "Firecrawl rejected the API key." };
        const remaining = body.data?.remainingCredits;
        return {
          ok: true,
          detail: typeof remaining === "number"
            ? `Firecrawl accepted the API key. ${remaining} credits remain this period.`
            : "Firecrawl accepted the API key.",
        };
      } catch (e) {
        return { ok: false, detail: e instanceof Error ? e.message : String(e) };
      }
    },

    async renderPage(query: RenderPageQuery): Promise<RawCall<RenderedPage>> {
      const { body, status: httpStatus } = await request<ScrapeResponse>(
        "POST",
        "/scrape",
        {
          url: query.url,
          formats: ["markdown"],
          onlyMainContent: true,
          /* See the header: never past a site's refusal. */
          proxy: "basic",
          maxAge: query.fresh ? 0 : ONE_DAY_MS,
          blockAds: true,
          removeBase64Images: true,
          timeout: RENDER_TIMEOUT_MS,
        },
        RENDER_TIMEOUT_MS + 10_000,
      );

      if (body.success === false || !body.data) {
        throw new ProviderError(NAME, `Firecrawl could not render the page: ${String(body.error ?? "no data").slice(0, 200)}`, { httpStatus });
      }

      const metadata = body.data.metadata ?? {};
      if (metadata.proxyUsed && metadata.proxyUsed !== "basic") {
        /* Fetched through an enhanced proxy despite the pin. The content was
           obtained in a way Huntloop does not use, so it is discarded. */
        throw new ProviderError(
          NAME,
          `Firecrawl fetched this page through a "${metadata.proxyUsed}" proxy, which Huntloop does not use, so the result was discarded.`,
          { httpStatus },
        );
      }

      const title = Array.isArray(metadata.title) ? metadata.title[0] ?? null : metadata.title ?? null;
      const markdown = (body.data.markdown ?? "").slice(0, MAX_RENDERED_CHARS);

      return {
        data: {
          url: metadata.url ?? metadata.sourceURL ?? query.url,
          title: title ? title.slice(0, 300) : null,
          markdown,
          status: typeof metadata.statusCode === "number" ? metadata.statusCode : null,
        },
        credits: typeof metadata.creditsUsed === "number" && metadata.creditsUsed >= 0 ? metadata.creditsUsed : CREDITS.render,
        httpStatus,
      };
    },
  };
}
