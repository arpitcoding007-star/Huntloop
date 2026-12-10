import { exchangeCode, refreshTokens, type TokenResult } from "../../../../lib/agents/access";
import { boundedText, oauthError, oauthJson } from "../../../../lib/agents/http";
import { readClient, sameResource } from "../../../../lib/agents/oauth";

/**
 * The token endpoint (OAuth 2.1). A code with its PKCE verifier, or a refresh
 * token, becomes a new pair. Every check that matters is in
 * `agent_exchange_code` and `agent_refresh`; this reads the form and speaks
 * the protocol.
 */
export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  if (!/^application\/x-www-form-urlencoded\b/i.test(request.headers.get("content-type") ?? "")) {
    return oauthError("invalid_request", "Send application/x-www-form-urlencoded.");
  }
  const text = await boundedText(request);
  if (text === null) return oauthError("invalid_request", "The request is too large.", 413);
  const form = new URLSearchParams(text);
  const get = (key: string) => form.get(key) ?? "";

  if (!readClient(get("client_id"))) return oauthError("invalid_client", "Unknown client_id. Register again.", 401);
  const resource = form.get("resource");
  if (resource !== null && !sameResource(resource)) return oauthError("invalid_target", "This server issues tokens for Huntloop only.");

  let result: TokenResult | null;
  switch (get("grant_type")) {
    case "authorization_code":
      result = await exchangeCode(get("code"), get("code_verifier"), get("client_id"), get("redirect_uri"));
      break;
    case "refresh_token":
      result = await refreshTokens(get("refresh_token"), get("client_id"));
      break;
    default:
      return oauthError("unsupported_grant_type", "Use authorization_code or refresh_token.");
  }
  if (!result) return oauthError("temporarily_unavailable", "Huntloop could not be reached. Try again in a minute.", 503);
  if (!result.ok) return oauthError("invalid_grant", "That code or token is not valid any more. Connect again.");
  return oauthJson({
    access_token: result.access_token,
    token_type: "Bearer",
    expires_in: result.expires_in,
    refresh_token: result.refresh_token,
    scope: result.scope,
  });
}
