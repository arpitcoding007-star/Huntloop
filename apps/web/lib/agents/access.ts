import "server-only";
import { createAnonymousClient } from "@huntloop/db";
import { isDatabaseConfigured } from "../data/source";

/**
 * The assistant's side of migration 0106.
 *
 * An assistant has no Huntloop session, so these calls go out with the public
 * key and no cookies: the database sees nobody, and the code or token passed
 * as an argument is the only authority. Reading the request's cookies here
 * would let a signed-in browser answer for an assistant, or the reverse.
 */
async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T | null> {
  if (!isDatabaseConfigured()) return null;
  const { data, error } = await createAnonymousClient().rpc(fn, args);
  if (error) {
    // The message, never the arguments: they carry the token.
    console.error(`[agents] ${fn}: ${error.message}`);
    return null;
  }
  return data as T;
}

export type TokenResult =
  | { ok: true; access_token: string; refresh_token: string; expires_in: number; scope: string }
  | { ok: false; error: string };

export function exchangeCode(code: string, verifier: string, clientId: string, redirectUri: string) {
  return rpc<TokenResult>("agent_exchange_code", {
    p_code: code,
    p_verifier: verifier,
    p_client_id: clientId,
    p_redirect_uri: redirectUri,
  });
}

export function refreshTokens(refresh: string, clientId: string) {
  return rpc<TokenResult>("agent_refresh", { p_refresh: refresh, p_client_id: clientId });
}

/** False when the database could not be asked, so the caller can say "try again". */
export async function revokeToken(token: string): Promise<boolean> {
  if (!isDatabaseConfigured()) return false;
  const { error } = await createAnonymousClient().rpc("agent_revoke_token", { p_token: token });
  if (error) console.error(`[agents] agent_revoke_token: ${error.message}`);
  return !error;
}

export interface AgentSession {
  workspace: string;
  workspaceName: string;
  canWrite: boolean;
}

/** `null`: not a live token. `undefined`: the database could not be asked. */
export async function readSession(token: string): Promise<AgentSession | null | undefined> {
  if (!/^hla_[0-9a-f]{64}$/.test(token)) return null;
  const r = await rpc<{ ok: boolean; workspace: string; workspace_name: string; scopes: string[] }>("agent_session", { p_token: token });
  if (!r) return undefined;
  return r.ok ? { workspace: r.workspace, workspaceName: r.workspace_name, canWrite: r.scopes.includes("write") } : null;
}

export type CallResult =
  | { ok: true; workspace: string; data: Record<string, unknown> }
  | { ok: false; code: string; message: string };

export async function callTool(token: string, tool: string, args: Record<string, unknown>): Promise<CallResult> {
  const r = await rpc<CallResult>("agent_call", { p_token: token, p_tool: tool, p_args: args });
  return r ?? { ok: false, code: "failed", message: "Huntloop could not be reached. Try again in a minute." };
}
