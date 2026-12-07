/**
 * Exa — `web.search` only: plain-language search for companies (audit pass
 * 24, file 08, "a complement, not a replacement").
 *
 * Apollo stays the record for firmographic filtering and for people. Exa
 * answers what a filter cannot express ("logistics software sold to cold
 * chain operators"), and only with candidates: a URL and a title. Nothing an
 * Exa result says about a company is stored as a claim. The company is
 * created, then `profile_company` and `research_company` read its own site
 * and cite it.
 *
 * ── What this adapter refuses to do ──────────────────────────────────────
 *
 *   · `findSimilar` and `/context`: deprecated by the vendor.
 *   · `category: "people"`: people come from the contact providers, with
 *     their own lawful basis, never from a web index.
 *   · contents, summaries, deep search: each is billed on top, and the page
 *     is read by Huntloop's own polite reader afterwards anyway.
 *
 * ── Cost ─────────────────────────────────────────────────────────────────
 *
 * One search, up to 25 results, `type: "auto"`: about $0.007 plus $0.001 per
 * result past ten (vendor pricing, Dec 2026). Counted as one credit against
 * the plan's `search` allowance (migration 0097).
 */
import {
  ProviderError,
  type Capability,
  type ProviderAdapter,
  type RawCall,
  type WebResult,
  type WebSearchQuery,
} from "../contract.ts";

const NAME = "exa";
const BASE = "https://api.exa.ai";
const TIMEOUT_MS = 20_000;
export const MAX_WEB_RESULTS = 25;

interface SearchResponse {
  requestId?: string;
  results?: Array<{ url?: unknown; title?: unknown; publishedDate?: unknown }>;
  error?: string;
}

export function exaAdapter(apiKey: string, fetchImpl?: typeof fetch): ProviderAdapter {
  const capabilities: Capability[] = ["web.search"];

  async function post(body: unknown): Promise<{ status: number; text: string }> {
    let response: Response;
    try {
      response = await (fetchImpl ?? globalThis.fetch)(`${BASE}/search`, {
        method: "POST",
        headers: { "x-api-key": apiKey, "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      throw new ProviderError(NAME, e instanceof Error ? e.message : String(e), { retryable: true });
    }
    return { status: response.status, text: await response.text().catch(() => "") };
  }

  function raise(status: number, text: string): never {
    if (status === 429) throw new ProviderError(NAME, "Exa rate limit reached.", { httpStatus: 429, rateLimited: true });
    if (status === 402) {
      throw new ProviderError(NAME, "Exa says this account is out of credits or over its spending budget (402).", { httpStatus: 402 });
    }
    if (status === 401) throw new ProviderError(NAME, "Exa rejected the API key (401).", { httpStatus: 401 });
    if (status === 403) throw new ProviderError(NAME, `Exa refused the request (403): ${errorOf(text)}`, { httpStatus: 403 });
    if (status >= 500) throw new ProviderError(NAME, `Exa returned ${status}.`, { httpStatus: status, retryable: true });
    throw new ProviderError(NAME, `Exa returned ${status}: ${errorOf(text)}`, { httpStatus: status });
  }

  return {
    name: NAME,
    capabilities,
    credits: { "web.search": 1 },

    async verifyCredentials() {
      /* Exa has no free "who am I" endpoint for a search key. A search with an
         empty query is refused before any search runs: 401 for a key Exa does
         not know, 400 (validation) for one it does. Nothing is billed for a
         refused request. `npm run live-check -- --spend` runs one real
         search to prove the rest. */
      try {
        const { status, text } = await post({ query: "" });
        if (status === 401) return { ok: false, detail: "Exa rejected the API key (401)." };
        if (status === 402) return { ok: false, detail: "Exa accepted the key, but the account is out of credits or over budget (402)." };
        if (status === 403) return { ok: false, detail: `Exa refused the key (403): ${errorOf(text)}` };
        if (status === 400 || status === 422 || (status >= 200 && status < 300)) return { ok: true, detail: "Exa accepted the API key." };
        return { ok: false, detail: `Exa answered ${status} to a key check: ${errorOf(text)}` };
      } catch (e) {
        return { ok: false, detail: e instanceof Error ? e.message : String(e) };
      }
    },

    async searchWeb(query: WebSearchQuery): Promise<RawCall<WebResult[]>> {
      const q = query.query.trim();
      if (!q) throw new ProviderError(NAME, "An empty web search was not sent.");
      const { status, text } = await post({
        query: q.slice(0, 1_000),
        type: "auto",
        numResults: Math.max(1, Math.min(query.limit, MAX_WEB_RESULTS)),
        ...(query.category ? { category: query.category } : {}),
        ...(query.excludeDomains.length ? { excludeDomains: query.excludeDomains.slice(0, 1_200) } : {}),
      });
      if (status < 200 || status >= 300) raise(status, text);

      let body: SearchResponse;
      try {
        body = JSON.parse(text) as SearchResponse;
      } catch {
        throw new ProviderError(NAME, `Exa returned ${status} and a body that is not JSON.`, { httpStatus: status });
      }
      if (!Array.isArray(body.results)) {
        throw new ProviderError(NAME, "Exa answered without a results list.", { httpStatus: status });
      }

      const results: WebResult[] = [];
      for (const r of body.results) {
        if (typeof r.url !== "string" || !/^https?:\/\//i.test(r.url)) continue;
        results.push({
          url: r.url.slice(0, 2_000),
          title: typeof r.title === "string" && r.title.trim() ? r.title.trim().slice(0, 300) : null,
          publishedAt: typeof r.publishedDate === "string" ? r.publishedDate : null,
        });
      }
      return { data: results, credits: 1, httpStatus: status };
    },
  };
}

function errorOf(text: string): string {
  try {
    const parsed = JSON.parse(text) as { error?: unknown };
    if (parsed.error) return String(parsed.error).slice(0, 200);
  } catch {
    /* not JSON */
  }
  return text.slice(0, 200) || "no detail";
}
