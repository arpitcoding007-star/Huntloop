/**
 * Contacts search (UX-103). A query is split into words and every word must
 * match the first name, the last name or the title, so "Jane Smith" finds
 * Jane Smith and "Smith CTO" finds the CTO called Smith. One PostgREST `or`
 * filter per word; chained `or` filters are ANDed.
 *
 * Characters that would break the filter syntax (`,` `(` `)` `"` `\`) or act
 * as `ilike` wildcards (`%` `_` `*`) are dropped, so a word is matched as
 * written.
 */
const MAX_WORDS = 6;

export function searchWords(q: string | undefined): string[] {
  if (!q) return [];
  const words = q
    .replace(/[%_*,()"\\]/g, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);
  return [...new Set(words.map((w) => w.toLowerCase()))].slice(0, MAX_WORDS);
}

export function peopleSearchFilters(q: string | undefined): string[] {
  return searchWords(q).map((w) => `first_name.ilike.%${w}%,last_name.ilike.%${w}%,title.ilike.%${w}%`);
}
