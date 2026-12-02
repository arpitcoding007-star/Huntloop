import "server-only";
import { requireOrgId } from "./org";
import { load, type Loaded } from "./source";

/**
 * Connected mailboxes with the domain check the `check_mailbox_domain` job
 * already writes daily (MX, SPF, DMARC, DKIM, on `mailboxes.domain_*`). The
 * redesign gives that result a page: Settings → Mailboxes & domains
 * (screen 56). Nothing new is computed here; the job is the only writer.
 */
export type DomainStatus = "pass" | "warn" | "fail" | null;

export interface DomainReport {
  domain: string;
  status: DomainStatus;
  mx: boolean;
  spf: boolean;
  dmarc: boolean;
  dkim: string | null;
  problems: string[];
}

export interface MailboxDomainRow {
  id: string;
  email: string;
  provider: string;
  status: string;
  dailyLimit: number;
  sentToday: number;
  domainStatus: DomainStatus;
  report: DomainReport | null;
  checkedAt: string | null;
}

function asReport(v: unknown): DomainReport | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  if (typeof r.domain !== "string") return null;
  const status = r.status === "pass" || r.status === "warn" || r.status === "fail" ? r.status : null;
  return {
    domain: r.domain,
    status,
    mx: r.mx === true,
    spf: r.spf === true,
    dmarc: r.dmarc === true,
    dkim: typeof r.dkim === "string" ? r.dkim : null,
    problems: Array.isArray(r.problems) ? r.problems.filter((p): p is string => typeof p === "string") : [],
  };
}

export async function listMailboxDomains(orgSlug: string): Promise<Loaded<MailboxDomainRow[]>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "listMailboxDomains");
      const { data, error } = await db
        .from("mailboxes")
        .select("id, email, provider, status, daily_limit, sent_today, domain_status, domain_report, domain_checked_at")
        .eq("org_id", orgId)
        .is("deleted_at", null)
        .order("created_at", { ascending: true })
        .limit(100);
      if (error) throw new Error(`listMailboxDomains: ${error.message}`);
      return (data ?? []).map((row) => {
        const r = row as unknown as Record<string, unknown>;
        const status = r.domain_status;
        return {
          id: String(r.id),
          email: String(r.email),
          provider: String(r.provider ?? ""),
          status: String(r.status ?? ""),
          dailyLimit: Number(r.daily_limit ?? 0),
          sentToday: Number(r.sent_today ?? 0),
          domainStatus: status === "pass" || status === "warn" || status === "fail" ? status : null,
          report: asReport(r.domain_report),
          checkedAt: typeof r.domain_checked_at === "string" ? r.domain_checked_at : null,
        };
      });
    },
    () => [],
  );
}
