import { revokeToken } from "../../../../lib/agents/access";
import { boundedText, oauthError } from "../../../../lib/agents/http";

/**
 * RFC 7009: an assistant disconnecting itself. Answers 200 for a token it has
 * never seen, so the answer says nothing about which tokens exist.
 */
export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  const text = await boundedText(request);
  const token = text === null ? null : new URLSearchParams(text).get("token");
  if (!token) return oauthError("invalid_request", "Send the token to revoke.");
  if (/^hl[ar]_[0-9a-f]{64}$/.test(token) && !(await revokeToken(token))) {
    return oauthError("temporarily_unavailable", "Huntloop could not be reached. Try again in a minute.", 503);
  }
  return new Response(null, { status: 200, headers: { "cache-control": "no-store" } });
}
