/**
 * Application-layer encryption for every column that holds somebody else's
 * credentials: `mailboxes.oauth_token_enc`, `mailboxes.refresh_token_enc`,
 * and `hubspot_connections.access_token`.
 *
 * ── One key, and a name narrower than its use ────────────────────────────
 *
 * `MAILBOX_ENCRYPTION_KEY` was named when mailboxes were the only thing it
 * protected. The CRM integration stores the same *kind* of thing — a token
 * belonging to the customer, not to us, sitting in a row — so it uses the
 * same key rather than introducing a second one. Two keys would double what
 * a rotation has to touch and protect nothing the first does not.
 *
 * The variable keeps its name because renaming one that is already set on a
 * live deployment trades a real outage for a tidier word. This paragraph is
 * the alternative to that trade.
 *
 * ── Why encrypt at all, when the database is already private ─────────────
 *
 * Because these are not our secrets. A refresh token for a customer's Gmail
 * account grants read and send on their real mailbox, indefinitely, and it
 * survives every rotation of our own credentials. RLS protects it from other
 * tenants; encryption protects it from a backup file, a log line, a snapshot
 * shared with support, and a PostgREST misconfiguration — all of which are
 * ways rows leave a database without anyone breaching it.
 *
 * `0004` named the columns `_enc` precisely so that a plain token assigned to
 * one is obvious in review. This is the other half of that decision.
 *
 * ── The construction, and why each part is there ─────────────────────────
 *
 * AES-256-GCM, from `node:crypto`. No dependency, and authenticated: a
 * ciphertext that has been altered fails to decrypt rather than decrypting to
 * something else. That matters more than confidentiality here — a token is
 * about to be presented to Google, and a corrupted one should fail loudly on
 * our side rather than as a mysterious 401 on theirs.
 *
 * A random 12-byte IV per encryption, stored alongside. Reusing an IV under
 * GCM is not a weakness, it is a break: two messages under the same key and IV
 * leak their XOR and the authentication key. Deriving it from the row id would
 * be exactly that mistake, because a token gets re-encrypted on every refresh.
 *
 * A version prefix, so the format can change without a migration that has to
 * decrypt everything first.
 *
 * ── Rotating the key (OUT-003) ───────────────────────────────────────────
 *
 * Set the new key as MAILBOX_ENCRYPTION_KEY and the old one as
 * MAILBOX_ENCRYPTION_KEY_PREVIOUS. Everything new is sealed with the new key.
 * A value sealed with the old one still opens (GCM's tag says which key fits),
 * and the jobs that read a credential write it back under the new key
 * (`rotateSecret`). Once every mailbox has synced and every HubSpot
 * connection has run, remove the previous key.
 */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const VERSION = "v1";
const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;

export class EncryptionUnavailable extends Error {
  constructor() {
    super(
      "MAILBOX_ENCRYPTION_KEY is not set, so credentials belonging to a customer " +
        "(a mailbox token, a CRM token) cannot be stored. It must be 32 bytes, " +
        "hex-encoded: generate one with `openssl rand -hex 32`. Without it, " +
        "connecting is refused rather than storing a token in plain text.",
    );
    this.name = "EncryptionUnavailable";
  }
}

/**
 * Whether tokens can be stored at all.
 *
 * Checked before the OAuth flow starts rather than after the callback. A user
 * who has already authorised Google and *then* meets this error has granted
 * access to their mailbox for nothing, and has to go and revoke it.
 */
export function isEncryptionConfigured(): boolean {
  try {
    key();
    return true;
  } catch {
    return false;
  }
}

function key(): Buffer {
  return keyFrom(process.env.MAILBOX_ENCRYPTION_KEY);
}

/** The key being rotated away from, or null when none is set. */
function previousKey(): Buffer | null {
  const raw = process.env.MAILBOX_ENCRYPTION_KEY_PREVIOUS?.trim();
  return raw ? keyFrom(raw) : null;
}

function keyFrom(value: string | undefined): Buffer {
  const raw = value?.trim();
  if (!raw) throw new EncryptionUnavailable();

  const bytes = /^[0-9a-f]{64}$/i.test(raw)
    ? Buffer.from(raw, "hex")
    : Buffer.from(raw, "base64");

  // Length is checked rather than padded or hashed. A short key silently
  // stretched is a key that is not 256 bits while everything says it is.
  if (bytes.length !== 32) throw new EncryptionUnavailable();
  return bytes;
}

/** `v1.<iv>.<tag>.<ciphertext>`, all base64url. Safe in a text column. */
export function encryptSecret(plaintext: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [
    VERSION,
    iv.toString("base64url"),
    tag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
}

/**
 * The inverse. Throws on anything it cannot authenticate.
 *
 * Deliberately does not return null on failure. A caller that got null would
 * reach for a fallback — an empty string, a retry, a "reconnect" flow — and
 * the one thing that must not happen is a send that proceeds with a token
 * nobody could verify. Failing here surfaces as the mailbox needing to be
 * reconnected, which is the truthful outcome.
 */
export function decryptSecret(encoded: string): string {
  return open(encoded).plaintext;
}

/**
 * The value sealed again under the current key when it was sealed with the
 * previous one, else null (OUT-003). A caller that gets a string writes it back.
 */
export function rotateSecret(encoded: string | null | undefined): string | null {
  if (!encoded) return null;
  const opened = open(encoded);
  return opened.stale ? encryptSecret(opened.plaintext) : null;
}

function open(encoded: string): { plaintext: string; stale: boolean } {
  try {
    return { plaintext: openWith(encoded, key()), stale: false };
  } catch (e) {
    const previous = previousKey();
    if (!previous || e instanceof EncryptionUnavailable) throw e;
    return { plaintext: openWith(encoded, previous), stale: true };
  }
}

function openWith(encoded: string, secretKey: Buffer): string {
  const parts = encoded.split(".");
  if (parts.length !== 4 || parts[0] !== VERSION) {
    throw new Error(`Cannot read this secret: it is not ${VERSION} format.`);
  }

  const [, ivPart, tagPart, cipherPart] = parts as [string, string, string, string];
  const decipher = createDecipheriv(ALGORITHM, secretKey, Buffer.from(ivPart, "base64url"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64url"));

  return Buffer.concat([
    decipher.update(Buffer.from(cipherPart, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
