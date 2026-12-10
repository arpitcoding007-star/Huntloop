import { makeClient } from "../../../../lib/agents/oauth";
import { boundedText, oauthError, oauthJson } from "../../../../lib/agents/http";

/**
 * Dynamic client registration (RFC 7591). Writes nothing: the id returned
 * carries the name and return addresses itself. See lib/agents/oauth.ts.
 */
export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  const text = await boundedText(request);
  let body: Record<string, unknown> | null = null;
  try {
    const parsed: unknown = JSON.parse(text ?? "");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) body = parsed as Record<string, unknown>;
  } catch {
    // Answered below.
  }
  if (!body) return oauthError("invalid_client_metadata", "Send a JSON object of 16 KB at most.");

  const client = makeClient(body.client_name, body.redirect_uris);
  if (!client) {
    return oauthError(
      "invalid_redirect_uri",
      "redirect_uris needs 1 to 10 addresses: https, http on this computer (localhost), or a known desktop app.",
    );
  }
  return oauthJson(
    {
      client_id: client.id,
      client_name: client.name,
      redirect_uris: client.redirectUris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      scope: "read write",
    },
    201,
  );
}
