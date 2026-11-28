import { IDENTITY } from "../../../lib/legal";
import { securityTxt } from "../../../lib/machine-readable";
import { siteUrl } from "../../../lib/site-url";

/**
 * `/.well-known/security.txt` (RFC 9116, ML-8): where to report a
 * vulnerability. Not found until `IDENTITY.contactEmail` is supplied in
 * `lib/legal.ts`, because the file is invalid without a contact and an
 * invented one would be worse than none. Rendered per request so `Expires`
 * stays a fixed window ahead. Excluded from the request guard in `proxy.ts`.
 */
export const dynamic = "force-dynamic";

export function GET() {
  const text = securityTxt(IDENTITY.contactEmail, siteUrl().toString(), new Date());
  if (!text) return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  return new Response(text, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=86400" },
  });
}
