/**
 * KN-10: a company removes itself from the shared record, without an account.
 *
 * Anyone can type a domain, so removal needs proof of control first, the way a
 * certificate authority asks for it: a DNS TXT record, or a small file on the
 * site. The token is an HMAC of the domain under a server secret, so it needs
 * no table, cannot be guessed for someone else's domain, and is the same each
 * time the owner comes back.
 *
 * Proven, `kn_remove_domain` (0103) stores a sha256 tombstone (never the
 * domain), hides the entity, drops it from search, cancels open reads, and the
 * 0104 trigger retires its channels. Ingest and `kn_upsert_org` refuse the
 * domain from then on.
 *
 * This file is in `ingest/` because only this folder writes kn_* (audit
 * KN-WRITERS). Tenant workspaces keep their own records, and this does not
 * touch them.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { resolveTxt } from "node:dns/promises";
import { OrgScope } from "../scope.ts";
import { politeFetch } from "../web/read.ts";

const DOMAIN = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
export const REMOVAL_FILE_PATH = "/.well-known/huntloop-remove.txt";
export const REMOVAL_TXT_PREFIX = "huntloop-remove=";

function secret(): string | null {
  return process.env.HUNTLOOP_REMOVAL_SECRET?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null;
}

/** Whether removal can run here (a server secret exists to sign tokens with). */
export function removalAvailable(): boolean {
  return secret() !== null;
}

/** `https://WWW.Acme.com/x` → `acme.com`; null when it is not a domain. */
export function removalDomain(raw: string): string | null {
  let v = raw.trim().toLowerCase();
  v = v.replace(/^[a-z]+:\/\//, "").split(/[/?#:@\s]/)[0] ?? "";
  v = v.replace(/^www\./, "").replace(/\.$/, "");
  return DOMAIN.test(v) ? v : null;
}

/** The proof token for a domain: stable, unguessable without the secret. */
export function removalToken(domain: string, key: string | null = secret()): string | null {
  if (!key) return null;
  return createHmac("sha256", key).update(`kn-removal:v1:${domain}`).digest("hex").slice(0, 32);
}

function sameToken(found: string, expected: string): boolean {
  const a = Buffer.from(found.trim());
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

type TxtResolver = (host: string) => Promise<string[][]>;
let txtResolver: TxtResolver = resolveTxt;
/** For tests: answer DNS without a network. */
export function setTxtResolverForTests(resolver: TxtResolver | null): void {
  txtResolver = resolver ?? resolveTxt;
}

/** How control was shown, or null. DNS first (no fetch), then the file. */
export async function proveControl(domain: string, token: string): Promise<"dns" | "file" | null> {
  for (const host of [`_huntloop.${domain}`, domain]) {
    try {
      const records = await txtResolver(host);
      for (const parts of records) {
        const value = parts.join("");
        if (value.startsWith(REMOVAL_TXT_PREFIX) && sameToken(value.slice(REMOVAL_TXT_PREFIX.length), token)) return "dns";
      }
    } catch {
      /* no such record: try the next */
    }
  }
  try {
    /* The owner put this file there for us to read, as with an ACME challenge,
       so robots.txt is not asked: a site closed to crawlers can still prove control. */
    const page = await politeFetch(`https://${domain}${REMOVAL_FILE_PATH}`, { timeoutMs: 8_000, maxBytes: 4_096, ignoreRobots: true });
    if (page.status >= 200 && page.status < 300 && page.body.split(/\s+/).some((t) => t && sameToken(t, token))) return "file";
  } catch {
    /* unreachable: not proven */
  }
  return null;
}

export type RemovalResult =
  | { ok: true; domain: string; via: "dns" | "file"; hidden: number }
  | { ok: false; reason: "unavailable" | "invalid_domain" | "not_proven" | "failed" };

/** Check the proof and, when it holds, remove the domain from the shared record. */
export async function removeOwnDomain(raw: string): Promise<RemovalResult> {
  const domain = removalDomain(raw);
  if (!domain) return { ok: false, reason: "invalid_domain" };
  const token = removalToken(domain);
  if (!token) return { ok: false, reason: "unavailable" };
  const via = await proveControl(domain, token);
  if (!via) return { ok: false, reason: "not_proven" };
  const { data, error } = await OrgScope.global().rpc("kn_remove_domain", { p_domain: domain, p_reason: "owner_removal" });
  if (error) return { ok: false, reason: "failed" };
  return { ok: true, domain, via, hidden: Number(data ?? 0) };
}
