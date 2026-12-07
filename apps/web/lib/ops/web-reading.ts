/**
 * Reading the web, for the ops screen (web-reading plan, phase 5).
 *
 * From one read of the org's enabled sources: which pages need a browser and
 * were not rendered (and why), how many are being rendered, and which a
 * site's robots.txt closes. Render calls and cache hits come from the
 * provider ledger (`provider_health`, capability `web.render`).
 */
export interface WebReadingSnapshot {
  needsBrowser: { id: string; name: string; note: string | null }[];
  rendered: number;
  robotsRefused: { id: string; name: string; error: string }[];
}

export function summariseWebReading(
  rows: { id: unknown; name: unknown; config: unknown; last_error: unknown }[],
): WebReadingSnapshot {
  const out: WebReadingSnapshot = { needsBrowser: [], rendered: 0, robotsRefused: [] };
  for (const row of rows) {
    const config = (row.config ?? {}) as Record<string, unknown>;
    const name = String(row.name ?? "");
    if (config.rendered === true) out.rendered++;
    if (config.needs_browser === true) {
      out.needsBrowser.push({ id: String(row.id), name, note: typeof config.render_note === "string" ? config.render_note : null });
    }
    const error = typeof row.last_error === "string" ? row.last_error : "";
    if (/robots\.txt/i.test(error)) out.robotsRefused.push({ id: String(row.id), name, error });
  }
  return out;
}
