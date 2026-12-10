/**
 * Evidence that names the person: the second half of "why this person".
 *
 * A title says someone could be the buyer. A claim on file that names them
 * ("Dana Ortiz signed the closure notice") says why it is them, this time.
 * This module finds that claim, and nothing else.
 *
 * ── What it will not do ──────────────────────────────────────────────────
 *
 *   · Say what the person did. It quotes the claim, which already says it,
 *     rather than turning "the name is in the text" into "was quoted in".
 *   · Change a claim's kind. An inference that names someone is cited as an
 *     inference, in words, every time.
 *   · Guess. No surname-only match, no nickname, no initial standing in for a
 *     first name. A missed mention costs a sentence; a wrong one tells a
 *     seller that a stranger said something.
 *
 * Pure, so the ranking job and the opportunity page run the same rule.
 */

/** One claim on file, as far as this rule reads it. */
export interface EvidenceClaim {
  claim: string;
  kind: "fact" | "inference" | "unknown";
  excerpt?: string | null;
  sourceUrl?: string | null;
  /** When the thing happened. */
  eventDate?: string | Date | null;
  /** 0020's band; `provider_attested` is what a provider says, not what anyone observed. */
  reliability?: string | null;
  /** 0020: another source disagrees with this claim. */
  contradicted?: boolean | null;
}

export interface PersonName {
  firstName: string | null;
  lastName: string | null;
}

export interface PersonEvidence<E extends EvidenceClaim = EvidenceClaim> {
  evidence: E;
  kind: "fact" | "inference";
  /** The claim names them, or only the source text quoted under it does. */
  where: "claim" | "excerpt";
}

/* ── Names ─────────────────────────────────────────────────────────────── */

const WORD = /[\p{L}\p{M}\p{N}]+(?:['’‑-][\p{L}\p{M}\p{N}]+)*/gu;

/**
 * Capitalised words that may stand directly beside a name without being part
 * of it. Any other capitalised neighbour means the text may be naming someone
 * else ("Maria Lopez Garcia" is not Maria Lopez), so the match is refused.
 */
const BESIDE_A_NAME = new Set(
  (
    "a an and as at by for from in of on or our said says the their to when while why with " +
    "appoints appointed hires hired names named promotes promoted welcomes welcomed adds elects " +
    "joins joined leads led signs signed speaks spoke speaking talks told tells writes wrote explains " +
    "announces announced discusses presents is was will has " +
    "ceo cto cfo coo cmo cio ciso cpo cro chro svp evp vp president chair chairman chairwoman chairperson " +
    "founder cofounder co-founder owner partner principal officer director manager head lead chief " +
    "mr mrs ms mx dr prof professor sir engineer engineering operations sales marketing finance product " +
    "technology security data people legal"
  ).split(" "),
);

function plain(word: string): string {
  return word.normalize("NFKD").replace(/\p{M}/gu, "").replace(/[‘’]/g, "'").replace(/‑/g, "-").toLowerCase();
}

interface Name {
  first: string[];
  last: string[];
  /** Middle initials, when the record carries them. */
  initials: string[];
}

/** A usable full name, or null when either half is missing, an initial or masked. */
function fullName(person: PersonName): Name | null {
  const firstRaw = person.firstName?.trim() ?? "";
  const lastRaw = person.lastName?.trim() ?? "";
  /* Apollo masks names it has not sold yet ("Or***z"). */
  if (/[*@]/.test(firstRaw + lastRaw)) return null;
  const firstWords = (firstRaw.match(WORD) ?? []).map(plain);
  const last = (lastRaw.match(WORD) ?? []).map(plain);
  const first = firstWords.filter((w) => w.length > 1);
  if (!first.length || firstWords[0]!.length < 2 || !last.length || last.some((w) => w.length < 2)) return null;
  return { first, last, initials: firstWords.filter((w) => w.length === 1) };
}

/** Where `text` gives this person's full name, or null. */
function findName(text: string, name: Name): { start: number; end: number } | null {
  const words = [...text.matchAll(WORD)].map((m) => ({ raw: m[0], plain: plain(m[0]), start: m.index, end: m.index + m[0].length }));
  const gap = (i: number) => text.slice(words[i]!.end, words[i + 1]!.start);
  /* Lower case is a word, not a name: "mark page two" is not Mark Page. */
  const capital = (i: number) => !/^\p{Ll}/u.test(words[i]!.raw);
  const bare = (w: string) => w.replace(/'s$/, "");

  for (let start = 0; start < words.length; start++) {
    let at = start;
    let matched = true;
    for (const want of name.first) {
      if (words[at]?.plain !== want || (at > start && !/^\s+$/.test(gap(at - 1)))) {
        matched = false;
        break;
      }
      at++;
    }
    if (!matched || !capital(start) || at >= words.length || !/^\s+$/.test(gap(at - 1))) continue;

    /* One middle initial may stand between, and must not contradict ours. */
    if (words[at]!.plain.length === 1 && at + 1 < words.length && /^\.?\s+$/.test(gap(at))) {
      if (name.initials.length && !name.initials.includes(words[at]!.plain)) continue;
      at++;
    }

    for (const [i, want] of name.last.entries()) {
      const final = i === name.last.length - 1;
      const word = words[at];
      if (!word || (final ? bare(word.plain) : word.plain) !== want || (i > 0 && !/^\s+$/.test(gap(at - 1)))) {
        matched = false;
        break;
      }
      at++;
    }
    const end = at - 1;
    if (!matched || !capital(end)) continue;

    const possessive = words[end]!.plain !== bare(words[end]!.plain);
    const partOfLonger = (i: number, between: string, space: RegExp) =>
      space.test(between) && /^\p{Lu}/u.test(words[i]!.raw) && !BESIDE_A_NAME.has(bare(words[i]!.plain));
    if (start > 0) {
      const before = words[start - 1]!;
      const theirs = before.plain !== bare(before.plain); // "Acme's Dana Ortiz"
      const space = before.raw.length === 1 ? /^\.?\s+$/ : /^\s+$/; // "J. Dana Ortiz"
      if (!theirs && partOfLonger(start - 1, gap(start - 1), space)) continue;
    }
    if (end + 1 < words.length && !possessive && partOfLonger(end + 1, gap(end), /^\s+$/)) continue;

    return { start: words[start]!.start, end: words[end]!.end - (possessive ? 2 : 0) };
  }
  return null;
}

const key = (n: Name) => `${n.first.join(" ")}|${n.last.join(" ")}`;

/* ── Choosing ──────────────────────────────────────────────────────────── */

function time(value: string | Date | null | undefined): number {
  const t = value ? new Date(value).getTime() : NaN;
  return Number.isNaN(t) ? -Infinity : t;
}

/**
 * The strongest claim on file that names this person, or null.
 *
 * A fact before an inference, a claim that names them before one whose quoted
 * source does, then the newest. `everyone` is every person on file at the
 * company: when two share the same full name the text cannot say which one it
 * means, so neither is cited.
 *
 * An `unknown` is never cited (it asserts nothing), nor is a claim another
 * source contradicts.
 */
export function evidenceNaming<E extends EvidenceClaim>(
  person: PersonName,
  evidence: readonly E[],
  everyone: readonly PersonName[] = [],
): PersonEvidence<E> | null {
  const name = fullName(person);
  if (!name) return null;
  const namesakes = everyone.filter((p) => {
    const other = p === person ? null : fullName(p);
    return other !== null && key(other) === key(name);
  });
  if (namesakes.length) return null;

  const found: PersonEvidence<E>[] = [];
  for (const row of evidence) {
    if (row.kind === "unknown" || row.contradicted) continue;
    const where = findName(row.claim, name) ? "claim" : row.excerpt && findName(row.excerpt, name) ? "excerpt" : null;
    if (where) found.push({ evidence: row, kind: row.kind, where });
  }
  found.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "fact" ? -1 : 1;
    if (a.where !== b.where) return a.where === "claim" ? -1 : 1;
    const ta = time(a.evidence.eventDate);
    const tb = time(b.evidence.eventDate);
    if (ta !== tb) return tb > ta ? 1 : -1;
    return a.evidence.claim < b.evidence.claim ? -1 : a.evidence.claim > b.evidence.claim ? 1 : 0;
  });
  return found[0] ?? null;
}

/* ── Saying it ─────────────────────────────────────────────────────────── */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const CLAIM_MAX = 240;

/**
 * The sentence stored with the opportunity, with the claim's kind, source and
 * date. Their full name is written as "[this person]": the reason is always
 * read beside the contact, and an erasure request should not have one more
 * copy of a name to find.
 */
export function explainPersonEvidence(person: PersonName, named: PersonEvidence): string {
  const { evidence, kind, where } = named;

  let claim = evidence.claim.replace(/\s+/g, " ").trim();
  const name = fullName(person);
  const at = name && findName(claim, name);
  if (at) claim = `${claim.slice(0, at.start)}[this person]${claim.slice(at.end)}`;
  if (claim.length > CLAIM_MAX) claim = `${claim.slice(0, CLAIM_MAX).replace(/\s+\S*$/, "")}…`;

  let host = "";
  try {
    host = evidence.sourceUrl ? new URL(evidence.sourceUrl).host.replace(/^www\./, "") : "";
  } catch {
    /* Not a URL: no source is named rather than a broken one. */
  }
  const day = time(evidence.eventDate);
  const date = Number.isFinite(day) ? new Date(day) : null;
  const details = [
    host || "no source link on file",
    evidence.reliability === "provider_attested" ? "provider-reported" : "",
    date ? `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}` : "",
  ].filter(Boolean);

  const what = kind === "fact" ? "a fact on file" : "an inference on file, not a confirmed fact";
  return `Named in ${where === "excerpt" ? "the source text behind " : ""}${what} (${details.join(", ")}): “${claim}”`;
}
