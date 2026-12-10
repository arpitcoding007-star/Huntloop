import { siteUrl } from "../site-url";

/**
 * How an outside assistant identifies itself and where it may be sent back to
 * (migration 0106 holds the codes, tokens and every rule after that).
 *
 * Registration stores nothing. An assistant's `client_id` is its own name and
 * return addresses, encoded: anybody may register under any name, so a stored
 * row would prove no more than the text does, and an open endpoint that writes
 * rows is a table anybody can fill. What protects the person is the consent
 * page, which shows the address the answer goes to, and PKCE, which makes the
 * code useless to anyone but the program that started the sign-in.
 */

export const MCP_PATH = "/api/mcp";
export const CONNECT_PATH = "/connect";
export const AGENT_SCOPES = ["read", "write"] as const;
export type AgentScope = (typeof AGENT_SCOPES)[number];

const PREFIX = "hl1.";
const MAX_CLIENT_ID = 2400;

/**
 * Desktop apps that receive the answer through their own address scheme. A
 * closed list: any other scheme (`javascript:`, `data:`, an unknown handler)
 * is something this page must never send a browser to.
 */
const APP_SCHEMES = new Set(["claude:", "cursor:", "vscode:", "vscode-insiders:", "windsurf:", "zed:"]);
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

export interface AgentClient {
  id: string;
  name: string;
  redirectUris: string[];
}

export function origin(): string {
  return siteUrl().origin;
}
export function resourceUrl(): string {
  return origin() + MCP_PATH;
}

/** Null when an answer must not be sent there; otherwise what to show the person. */
export function redirectTarget(value: string): { url: URL; label: string } | null {
  if (value.length > 500 || /[\s\\]/.test(value)) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.username || url.password || url.hash) return null;
  if (url.protocol === "https:") return { url, label: url.host };
  if (url.protocol === "http:" && LOOPBACK.has(url.hostname)) return { url, label: "a program on this computer" };
  if (APP_SCHEMES.has(url.protocol)) return { url, label: `the ${url.protocol.slice(0, -1)} app on this computer` };
  return null;
}

function cleanName(value: unknown): string {
  const text = typeof value === "string" ? value : "";
  // Control and bidirectional characters could make one name read as another.
  return text.replace(/[\p{Cc}\p{Cf}]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80).trim() || "Unnamed assistant";
}

export function makeClient(name: unknown, redirectUris: unknown): AgentClient | null {
  if (!Array.isArray(redirectUris) || redirectUris.length === 0 || redirectUris.length > 10) return null;
  if (!redirectUris.every((u): u is string => typeof u === "string" && redirectTarget(u) !== null)) return null;
  const clean = cleanName(name);
  const id = PREFIX + Buffer.from(JSON.stringify([clean, redirectUris]), "utf8").toString("base64url");
  return id.length <= MAX_CLIENT_ID ? { id, name: clean, redirectUris } : null;
}

export function readClient(id: string | null | undefined): AgentClient | null {
  if (!id || id.length > MAX_CLIENT_ID || !id.startsWith(PREFIX)) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(id.slice(PREFIX.length), "base64url").toString("utf8"));
    if (!Array.isArray(parsed) || parsed.length !== 2) return null;
    const client = makeClient(parsed[0], parsed[1]);
    // Re-encoding must give the same text, so one client has one id.
    return client && client.id === id ? client : null;
  } catch {
    return null;
  }
}

/** Exact, except the port of a program on this computer, which it picks at run time (RFC 8252 §7.3). */
export function allowsRedirect(client: AgentClient, value: string): boolean {
  if (client.redirectUris.includes(value)) return true;
  const asked = redirectTarget(value)?.url;
  if (!asked || asked.protocol !== "http:") return false;
  return client.redirectUris.some((u) => {
    const known = new URL(u);
    return known.protocol === "http:" && known.hostname === asked.hostname && known.pathname === asked.pathname && known.search === asked.search;
  });
}

export interface AuthorizeRequest {
  client: AgentClient;
  redirectUri: string;
  /** The host, or which app on this computer: what the person is shown. */
  returnsTo: string;
  scopes: AgentScope[];
  codeChallenge: string;
  state: string | null;
}

export type AuthorizeParams = Record<string, string | string[] | undefined>;

/**
 * The request on the consent page's address. Any fault is shown on our page
 * and nothing is sent anywhere: until the client and its return address are
 * both known good, the address is only something the link's author wrote.
 */
export function readAuthorizeRequest(params: AuthorizeParams): { ok: true; request: AuthorizeRequest } | { ok: false; error: string } {
  const one = (key: string) => {
    const v = params[key];
    return typeof v === "string" ? v : null;
  };
  const bad = (error: string) => ({ ok: false as const, error });

  const client = readClient(one("client_id"));
  if (!client) return bad("The assistant did not identify itself in a way Huntloop recognises. Remove the connection in the assistant and add it again.");
  const redirectUri = one("redirect_uri");
  const target = redirectUri ? redirectTarget(redirectUri) : null;
  if (!redirectUri || !target || !allowsRedirect(client, redirectUri)) {
    return bad("The address this would send you back to is not one the assistant registered, so nothing was sent.");
  }
  if (one("response_type") !== "code") return bad("The assistant asked for a kind of sign-in Huntloop does not offer.");
  const codeChallenge = one("code_challenge");
  if (one("code_challenge_method") !== "S256" || !codeChallenge || !/^[A-Za-z0-9_-]{43}$/.test(codeChallenge)) {
    return bad("The assistant did not protect this sign-in (PKCE with S256), so it was refused.");
  }
  if (params.resource !== undefined && !sameResource(one("resource") ?? "")) return bad("The assistant asked for access to a different service.");
  const state = one("state");
  if (state && state.length > 2000) return bad("The assistant sent more than this page accepts.");

  const asked = (one("scope") ?? "").split(/\s+/).filter(Boolean);
  // Asked for nothing in particular: offer both, and the person decides.
  const scopes: AgentScope[] = asked.length === 0 || asked.includes("write") ? ["read", "write"] : ["read"];
  return { ok: true, request: { client, redirectUri, returnsTo: target.label, scopes, codeChallenge, state } };
}

export function sameResource(value: string): boolean {
  const trimmed = value.replace(/\/+$/, "");
  return trimmed === resourceUrl() || trimmed === origin();
}

/** The address the browser goes to with the answer. */
export function answerUrl(request: Pick<AuthorizeRequest, "redirectUri" | "state">, answer: { code: string } | { error: string }): string {
  const url = new URL(request.redirectUri);
  for (const [k, v] of Object.entries(answer)) url.searchParams.set(k, v);
  if (request.state !== null) url.searchParams.set("state", request.state);
  url.searchParams.set("iss", origin()); // RFC 9207
  return url.toString();
}

export function protectedResourceMetadata() {
  return {
    resource: resourceUrl(),
    authorization_servers: [origin()],
    scopes_supported: [...AGENT_SCOPES],
    bearer_methods_supported: ["header"],
    resource_name: "Huntloop",
  };
}

export function authorizationServerMetadata() {
  const base = origin();
  return {
    issuer: base,
    authorization_endpoint: base + CONNECT_PATH,
    token_endpoint: `${base}/api/oauth/token`,
    registration_endpoint: `${base}/api/oauth/register`,
    revocation_endpoint: `${base}/api/oauth/revoke`,
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    revocation_endpoint_auth_methods_supported: ["none"],
    scopes_supported: [...AGENT_SCOPES],
    authorization_response_iss_parameter_supported: true,
  };
}
