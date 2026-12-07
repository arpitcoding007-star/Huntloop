"use server";

import { IDENTITY } from "../../../lib/legal";
import { REMOVAL_FILE_PATH, REMOVAL_TXT_PREFIX, removalAvailable, removalDomain, removalToken, removeOwnDomain } from "@huntloop/jobs";

/**
 * KN-10: a company removes itself from Huntloop's shared company record.
 *
 * Two steps, both without an account. The first only computes the proof the
 * owner must publish (nothing is read or written). The second checks that
 * proof, by DNS or by a file on the site, and only then removes the domain.
 * Proof is required because anyone can type a competitor's domain.
 */

/* The privacy contact is an owner setting (lib/legal.ts); until it is set, the privacy page is where to ask. */
function byHand(): string {
  const contact = IDENTITY.privacyContactEmail;
  return `Removal is not available on this deployment. ${contact ? `Write to ${contact}` : "Ask through the privacy page"} and we will do it by hand.`;
}

export type ProofState =
  | { ok: true; domain: string; txtHost: string; txtValue: string; fileUrl: string; fileBody: string }
  | { ok: false; error: string };

export async function startRemoval(raw: string): Promise<ProofState> {
  if (!removalAvailable()) return { ok: false, error: byHand() };
  const domain = removalDomain(raw);
  if (!domain) return { ok: false, error: "That is not a domain. Type it like acme.com." };
  const token = removalToken(domain)!;
  return {
    ok: true,
    domain,
    txtHost: `_huntloop.${domain}`,
    txtValue: `${REMOVAL_TXT_PREFIX}${token}`,
    fileUrl: `https://${domain}${REMOVAL_FILE_PATH}`,
    fileBody: token,
  };
}

export type RemovalState = { ok: true; message: string } | { ok: false; error: string };

export async function finishRemoval(raw: string): Promise<RemovalState> {
  const result = await removeOwnDomain(raw);
  if (result.ok) {
    return {
      ok: true,
      message: `${result.domain} is removed from the shared company record and will not be read into it again. You can delete the ${result.via === "dns" ? "DNS record" : "file"} now.`,
    };
  }
  switch (result.reason) {
    case "invalid_domain":
      return { ok: false, error: "That is not a domain. Type it like acme.com." };
    case "not_proven":
      return { ok: false, error: "We could not find the record or the file yet. DNS changes can take a few minutes; try again shortly." };
    case "unavailable":
      return { ok: false, error: byHand() };
    default:
      return { ok: false, error: "Something went wrong on our side. Nothing was changed; try again in a moment." };
  }
}
