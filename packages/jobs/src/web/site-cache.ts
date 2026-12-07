/**
 * The 7-day `readSite` cache in the database (`site_reads`, migration 0095).
 *
 * Shared across workspaces and readable only by the engine; see the
 * migration's header for why. Until the migration is applied every call here
 * fails, and `readSite` treats a failed get as a miss and a failed put as
 * nothing, so the site is simply read each time.
 */
import { OrgScope } from "../scope.ts";
import type { SiteCache, SitePage } from "./site.ts";

export const databaseSiteCache: SiteCache = {
  async get(domain, maxAgeDays) {
    const since = new Date(Date.now() - maxAgeDays * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await OrgScope.global()
      .from("site_reads")
      .select("url, kind, title, markdown, content_hash, read_at")
      .eq("domain", domain)
      .gte("read_at", since)
      .limit(20);
    if (error || !data?.length) return null;
    const rows = data as { url: string; kind: SitePage["kind"]; title: string | null; markdown: string; content_hash: string; read_at: string }[];
    return {
      readAt: rows.reduce((min, r) => (r.read_at < min ? r.read_at : min), rows[0]!.read_at),
      pages: rows.map((r) => ({ url: r.url, kind: r.kind, title: r.title, markdown: r.markdown, contentHash: r.content_hash })),
    };
  },

  async put(read) {
    const { error } = await OrgScope.global().rpc("put_site_read", {
      p_domain: read.domain,
      p_read_at: read.readAt,
      p_pages: read.pages.map((p) => ({ url: p.url, kind: p.kind, title: p.title?.slice(0, 500) ?? null, markdown: p.markdown, contentHash: p.contentHash })),
    });
    if (error) throw new Error(`site_reads: ${error.message}`);
  },
};
