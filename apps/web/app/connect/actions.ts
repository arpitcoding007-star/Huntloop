"use server";

import { z } from "zod";
import { answerUrl, readAuthorizeRequest, redirectTarget } from "../../lib/agents/oauth";
import { fail, mutate, ok, type ActionResult } from "../../lib/data/org";
import { parseForm } from "../../lib/validation";

/**
 * "Connect" on the consent page. Everything is checked again from the address
 * the assistant opened: what the browser posts is a request, not a decision.
 * The database checks the person, the workspace and its switch, and returns a
 * code that works once, for five minutes, for the program holding the PKCE
 * verifier. A viewer may connect an assistant; it can only read.
 */
const schema = z.object({
  params: z.record(z.string(), z.string().max(4000)),
  workspace: z.string().min(1).max(60),
  allowWrites: z.boolean(),
});

export async function approveAssistantAction(input: unknown): Promise<ActionResult<{ url: string }>> {
  const parsed = parseForm(schema, input);
  if (!parsed.ok) return fail(parsed.error);
  const { params, workspace, allowWrites } = parsed.value;
  const read = readAuthorizeRequest(params);
  if (!read.ok) return fail(read.error);
  const request = read.request;

  return mutate(
    workspace,
    "approveAssistant",
    async ({ db, orgId }) => {
      const { data, error } = await db.rpc("agent_approve", {
        p_org: orgId,
        p_client_id: request.client.id,
        p_client_name: request.client.name,
        p_redirect_uri: request.redirectUri,
        p_redirect_host: redirectTarget(request.redirectUri)!.label,
        p_scopes: allowWrites && request.scopes.includes("write") ? ["read", "write"] : ["read"],
        p_code_challenge: request.codeChallenge,
      });
      // agent_approve raises whole sentences meant for this page.
      if (error || typeof data !== "string") return fail(error?.message ?? "That did not work. Try again.");
      return ok({ url: answerUrl(request, { code: data }) });
    },
    { minRole: "viewer" },
  );
}
