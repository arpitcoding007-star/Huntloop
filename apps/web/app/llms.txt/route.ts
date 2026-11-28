import { llmsTxt } from "../../lib/machine-readable";
import { siteUrl } from "../../lib/site-url";
import { USE_CASES } from "../(marketing)/for/use-cases";
import { APPROACHES } from "../(marketing)/compare/approaches";

/**
 * `/llms.txt` (ML-18): the public site summarised for AI assistants, built
 * from the same lists that render the use-case and comparison pages, so it
 * cannot describe a page that does not exist. See `lib/machine-readable.ts`.
 *
 * Static like robots.ts and sitemap.ts, and excluded from the request guard
 * in `proxy.ts` the same way: a crawler has no session.
 */
export const dynamic = "force-static";

export function GET() {
  return new Response(llmsTxt(siteUrl().toString(), USE_CASES, APPROACHES), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
