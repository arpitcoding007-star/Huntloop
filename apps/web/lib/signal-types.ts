/**
 * Signal types as a person reads them, for the dashboard's "Signals by type".
 */

/** `funding_round` → "Funding round": a signal type as a person reads it. */
export function signalTypeLabel(type: string): string {
  const words = type.replace(/[_-]+/g, " ").trim().toLowerCase();
  return words ? words[0]!.toUpperCase() + words.slice(1) : "Unknown";
}

/**
 * The demo's fixtures carry an event ("Raised $12M Series A"), not a type.
 * Grouped by type here, so the demo chart shows types like the real one
 * (design/mobile/AUDIT.md A10: it was charting event titles, one bar each).
 */
export function signalTypeOf(event: string): string {
  const e = event.toLowerCase();
  if (/raised|series [a-z]|seed|funding|investment/.test(e)) return "Funding";
  if (/hiring|hire|role|engineer|recruit/.test(e)) return "Hiring";
  if (/regulat|approval|compliance|licen[cs]e/.test(e)) return "Regulatory";
  if (/office|expan|countr|launch|market/.test(e)) return "Expansion";
  if (/ceo|cfo|cto|appointed|joins as|leadership/.test(e)) return "Leadership";
  return "Other";
}
