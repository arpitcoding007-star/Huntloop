/* Shared with the client: no server-only imports here. */

/**
 * Two contacts at one company that may be one person (0107).
 *
 * `duplicate_people` only proposes. The reviewer needs what tells two people
 * apart (their addresses, title, profile) and what would move (the deals each
 * is the contact for), so both come with the pair.
 */
export interface DuplicateSide {
  id: string;
  name: string;
  title: string | null;
  linkedin: string | null;
  emails: { value: string; verified: boolean }[];
  phones: string[];
  source: string | null;
  /** Opportunities this row is the chosen contact for. */
  contactFor: number;
}

export interface DuplicatePair {
  id: string;
  matchedOn: string;
  company: { id: string; name: string };
  a: DuplicateSide;
  b: DuplicateSide;
  /** The row that knows more, offered first. Null when neither does. */
  fuller: "a" | "b" | null;
}

export interface PersonMerge {
  id: string;
  winnerId: string;
  winner: string;
  loser: string;
  company: string | null;
  mergedAt: string;
  /** False once the person kept has been removed or merged again: that has to be undone first. */
  canUndo: boolean;
}

export const PERSON_MATCH_REASONS: Record<string, string> = {
  linkedin: "Same LinkedIn profile",
  name: "Same name at the same company",
};

export function personName(first: unknown, last: unknown): string {
  return [first, last].map((v) => (typeof v === "string" ? v.trim() : "")).filter(Boolean).join(" ") || "Name not known";
}

/**
 * Which row to offer first. A verified address counts most, because it is the
 * hardest to get back; a tie offers neither, rather than implying a reason.
 */
export function fullerSide(a: DuplicateSide, b: DuplicateSide): "a" | "b" | null {
  const weight = (s: DuplicateSide) =>
    s.emails.filter((e) => e.verified).length * 4 +
    s.emails.length * 2 +
    s.phones.length +
    s.contactFor * 2 +
    (s.title ? 1 : 0) +
    (s.linkedin ? 1 : 0);
  const [x, y] = [weight(a), weight(b)];
  return x === y ? null : x > y ? "a" : "b";
}

/** A database refusal, without the function's name in front of it. */
export function mergeRefusal(message: string): string {
  const said = message.replace(/^[a-z_]+:\s*/, "");
  return said.charAt(0).toUpperCase() + said.slice(1) + (/[.!?]$/.test(said) ? "" : ".");
}
