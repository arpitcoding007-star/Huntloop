import type { NextRequest } from "next/server";
import { callTool, readSession } from "../../../lib/agents/access";
import { handleMcp } from "../../../lib/agents/mcp";
import { MCP_PATH, origin } from "../../../lib/agents/oauth";

/**
 * The MCP endpoint: where a connected assistant reads and drafts.
 *
 * The bearer token is the only authority. Cookies are never read, so a page
 * in somebody's browser cannot use their Huntloop session through here, and
 * there is nothing for a forged cross-site request to borrow. Every rule
 * about what the token may do is in the database (migration 0106).
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" };

/** The version of the tools, not of the app: clients cache what they learn about a server by it. */
const TOOLS_VERSION = "1.0.0";

function unauthorized(hadToken: boolean): Response {
  const parts = [`resource_metadata="${origin()}/.well-known/oauth-protected-resource${MCP_PATH}"`, `scope="read write"`];
  if (hadToken) parts.unshift(`error="invalid_token"`, `error_description="This connection has ended. Sign in to Huntloop again."`);
  return Response.json(
    { error: hadToken ? "invalid_token" : "unauthorized" },
    { status: 401, headers: { ...NO_STORE, "www-authenticate": `Bearer ${parts.join(", ")}` } },
  );
}

function bearer(request: NextRequest): string | null {
  return /^Bearer ([A-Za-z0-9._~+/-]{1,200}=*)$/i.exec(request.headers.get("authorization") ?? "")?.[1] ?? null;
}

export async function POST(request: NextRequest): Promise<Response> {
  const token = bearer(request);
  if (!token) return unauthorized(false);
  const session = await readSession(token);
  if (session === null) return unauthorized(true);
  if (session === undefined) {
    return Response.json({ error: "temporarily_unavailable" }, { status: 503, headers: { ...NO_STORE, "retry-after": "60" } });
  }
  const response = await handleMcp(request, session, TOOLS_VERSION, (tool, args) => callTool(token, tool, args));
  response.headers.set("cache-control", "no-store");
  return response;
}

/** No stream to open and no session to end. A client with no token is told to sign in first. */
function notOffered(request: NextRequest): Response {
  if (!bearer(request)) return unauthorized(false);
  return new Response(null, { status: 405, headers: { ...NO_STORE, allow: "POST" } });
}
export { notOffered as GET, notOffered as DELETE };
