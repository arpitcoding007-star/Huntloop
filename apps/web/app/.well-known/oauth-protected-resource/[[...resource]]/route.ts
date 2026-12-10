import { MCP_PATH, protectedResourceMetadata } from "../../../../lib/agents/oauth";

/**
 * RFC 9728: where an assistant that was answered 401 learns who signs people
 * in. Served at the root and at the resource's own path, which is where
 * clients look first. Public facts only.
 */
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ resource?: string[] }> }) {
  const { resource } = await params;
  if (resource && `/${resource.join("/")}` !== MCP_PATH) return new Response("Not found", { status: 404 });
  return Response.json(protectedResourceMetadata(), { headers: { "cache-control": "public, max-age=3600" } });
}
