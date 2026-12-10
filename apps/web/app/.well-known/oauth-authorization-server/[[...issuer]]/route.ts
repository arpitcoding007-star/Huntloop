import { MCP_PATH, authorizationServerMetadata } from "../../../../lib/agents/oauth";

/**
 * RFC 8414: the sign-in addresses. Older clients look for it under the MCP
 * endpoint's path, so it is served there too. Public facts only.
 */
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ issuer?: string[] }> }) {
  const { issuer } = await params;
  if (issuer && `/${issuer.join("/")}` !== MCP_PATH) return new Response("Not found", { status: 404 });
  return Response.json(authorizationServerMetadata(), { headers: { "cache-control": "public, max-age=3600" } });
}
