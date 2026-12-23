/**
 * `research_company` — fill in what a company *is*, so the qualifier has
 * something to judge against.
 *
 * Runs before scoring for a company that arrived with nothing but a domain: a
 * CSV import, or a scan that learned only that "Northwind Logistics" exists at
 * northwind.co. §12 splits a company's problems, gaps and triggers apart
 * rather than collapsing them into one bag, and this is what populates the
 * first two — the scanner populates triggers, because triggers are events and
 * events are what sources publish.
 *
 * ── Why this is a separate job from scoring ──────────────────────────────
 *
 * Cost and freshness have different shapes. A company's business model changes
 * rarely and is expensive to establish; its triggers change weekly and are
 * cheap. Folding them together would re-read the whole website on every scan
 * — or, worse, would make the freshness of the trigger depend on how recently
 * anyone looked at the About page.
 *
 * `last_researched_at` is therefore the gate: a company researched inside the
 * window is skipped, and the job says so rather than silently doing nothing.
 */
import { must, trySave } from "@huntloop/db/read";
import { FIELD_LABELS, leanRoutes, researchCompany, type ResearchFinding, type ResearchPage } from "@huntloop/ai";
import { readSite, type SiteRead } from "../web/site.ts";
import { databaseSiteCache } from "../web/site-cache.ts";
import { providerRenderer } from "../web/render.ts";
import { AiUnavailable, memoryForJob, runForOrg } from "../ai.ts";
import { enqueue } from "../queue.ts";
import { queuePersonReason } from "./refresh-person-reason.ts";
import { refusesExchange } from "../firewall.ts";
import type { JobContext, JobOutcome } from "../registry.ts";

export interface ResearchPayload {
  companyId: string;
  /** The profile this was found for, so the verdict is made against that one. */
  icpId?: string | null;
  /** Re-research even if it was done recently. Set by the Re-research button. */
  force?: boolean;
}

/**
 * How long a company's research stays current.
 *
 * Thirty days is a judgement about what this task establishes — what they
 * sell, who to, how they operate — not about how fast news moves. Anything
 * that moves faster than a month is a *trigger*, and triggers arrive through
 * sources, which run on their own interval.
 */
const FRESH_FOR_MS = 30 * 24 * 3600_000;

export async function researchCompanyJob(ctx: JobContext): Promise<JobOutcome> {
  const { scope, payload, now } = ctx;
  const companyId = String(payload.companyId ?? "");
  if (!companyId) {
    return { ok: false, permanent: true, error: "research_company: no companyId in payload." };
  }

  const { data: company, error } = await scope.select("companies", "id, origin, name, canonical_domain, website, last_researched_at, description, business_model")
    .eq("id", companyId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) return { ok: false, error: `research_company: ${error.message}` };
  if (!company) return { ok: true, result: { skipped: "the company no longer exists" } };

  /* Exchange firewall (0066): refused before a vendor, a model or the company's own site is read. */
  const refused = refusesExchange("research_company", company, "company");
  if (refused) return refused;

  if (!payload.force && company.last_researched_at) {
    const age = now.getTime() - new Date(String(company.last_researched_at)).getTime();
    if (age < FRESH_FOR_MS) {
      return {
        ok: true,
        result: {
          skipped: `researched ${Math.round(age / 86_400_000)} days ago; still current`,
        },
      };
    }
  }

  /* Web-reading plan, phase 3: with the flag on, Huntloop reads the site
     itself (robots.txt, pacing, the 7-day cache) and hands the model the
     pages; the model's own fetching drops to two pages. Off by default until
     the 20-company comparison (`npm run compare-research`) says it is as
     good. A site that cannot be read falls back to the model fetching. */
  const sitePages = researchReadsSite() ? await researchPagesFor(scope.orgId, companyId, String(company.canonical_domain ?? "")) : null;

  /* Read before the model is paid for: unread afterwards, the same problems
     were stored twice, or the research bought twice. */
  const { data: known } = await must<any>(
    scope
      .select("company_problems", "problem")
      .eq("company_id", companyId)
      .is("deleted_at", null)
      .limit(200),
    "the problems already on file",
  );

  let understanding;
  try {
    const run = await runForOrg(
      scope,
      researchCompany,
      {
        url: String(company.website || `https://${company.canonical_domain}`),
        ...(sitePages?.length ? { pages: sitePages } : {}),
      },
      await memoryForJob(scope, { task: "research_company", accountId: companyId }),
    );
    understanding = run.output;
  } catch (e) {
    if (e instanceof AiUnavailable) return { ok: true, result: { skipped: e.message } };
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }

  const findings = new Map<string, ResearchFinding>(
    understanding.findings.map((f) => [f.field, f]),
  );

  /* Only what was actually established. A field the research could not
     determine is left alone rather than written as null — overwriting a value
     a person typed with an absence a model produced is the §7 failure running
     in the most annoying possible direction.

     Two of `research_company`'s five fields map to a column; the other three
     — buyers, problem, trigger — are claims rather than attributes, and they
     land in `evidence` and `company_problems` below. Forcing them into
     columns would flatten a claim with a confidence and a source into a
     string with neither. */
  const update: Record<string, unknown> = { last_researched_at: new Date().toISOString() };
  /* AI-002: only into an empty column. This overwrote `description` on every
     run — including text a person typed or a provider supplied — and the page
     renders that column as "What they do" with no source, so a model's
     reading silently replaced a sourced one. The finding itself is still
     recorded as evidence below, with its kind and source. */
  const set = (column: string, field: string) => {
    const finding = findings.get(field);
    const current = (company as Record<string, unknown>)[column];
    const empty = current === null || current === undefined || String(current).trim() === "";
    if (empty && finding && finding.kind !== "unknown" && finding.value.trim()) {
      update[column] = finding.value.trim();
    }
  };

  /* AI-109: "What they do" is rendered as the company's own description, so
     only a fact read on the company's own site fills it. An inference stays
     in the evidence list below, labelled as one. */
  const sells = findings.get("sells");
  if (sells?.kind === "fact" && onCompanySite(sells.sourceUrl, String(company.canonical_domain))) {
    set("description", "sells");
  }
  set("business_model", "business_model");

  // The company's own name, when the site gave a better one than the domain we
  // guessed from. Never overwrites a name a person typed — see the check.
  if (
    understanding.companyName &&
    understanding.companyName !== understanding.canonicalDomain &&
    String(company.name) === String(company.canonical_domain)
  ) {
    update.name = understanding.companyName;
  }

  const { error: updateError } = await scope.update("companies", update)
    .eq("id", companyId);
  if (updateError) return { ok: false, error: `research_company: ${updateError.message}` };

  /* Every finding becomes evidence, unknowns included — the §7 triple is the
     product's central claim, and a research run that recorded only what it
     found would leave the unknowns as an absence indistinguishable from never
     having looked. */
  const evidenceRows = understanding.findings
    .filter((f) => f.value.trim())
    .map((f) => ({
      subject_type: "company",
      subject_id: companyId,
      /* Prefixed with the field's human label rather than its key, because
         this string is rendered directly in the evidence list — "What they
         sell: …", not "sells: …". `FIELD_LABELS` is the same map the analyze
         screen renders from, so the two cannot drift. */
      claim: `${FIELD_LABELS[f.field] ?? f.label}: ${f.value.trim()}`,
      /* AI-002: a "fact" must cite a page on the company's own site — what
         research reads. Any other source makes it the model's claim, not an
         observation, and it is stored as the inference it is. */
      kind: f.kind === "fact" && !onCompanySite(f.sourceUrl, String(company.canonical_domain))
        ? "inference"
        : f.kind,
      confidence: f.confidence,
      source_url: f.sourceUrl,
      excerpt: null,
    }));

  let recorded: Array<{ id: string; claim: string }> = [];
  if (evidenceRows.length) {
    const { data: inserted, error: evidenceError } = await scope.insert("evidence", evidenceRows).select("id, claim");
    // AI-003: reported, not ignored — findings with no evidence have no source.
    if (evidenceError) return { ok: false, error: `research_company evidence: ${evidenceError.message}` };
    recorded = ((inserted ?? []) as Array<{ id: unknown; claim: unknown }>).map((e) => ({ id: String(e.id), claim: String(e.claim) }));
  }

  /* §12's problems list. It comes out of research rather than out of scanning
     because a problem is a property of the company rather than an event in the
     world — and the qualifier reads problems, gaps and triggers separately so
     that "strong trigger, unclear problem" stays a representable state.

     A `trigger` finding is deliberately NOT turned into a `company_triggers`
     row here. The site has no date on it, and a trigger that cannot be aged is
     a trigger that is permanently fresh — which scores, and which §81 exists
     to prevent. It is recorded as evidence, where it is true and inert. */
  const problems = problemRows(
    understanding.findings,
    recorded,
    ((known ?? []) as Array<{ problem: unknown }>).map((k) => String(k.problem)),
  );
  if (problems.length) {
    await trySave(
      scope.insert(
        "company_problems",
        problems.map((p) => ({
          company_id: companyId,
          problem: p.problem,
          evidence_id: p.evidenceId,
          // No invented severity. §51's warning about unversioned weights
          // applies here too: a number nobody computed reads as a measurement.
          severity: null,
        })),
      ),
      "the problems research found",
    );
  }

  /* PANEL-217: research is new evidence too, and may name a competitor. */
  await enqueue({
    orgId: scope.orgId,
    name: "resolve_competitor_mentions",
    payload: { companyId },
    idempotencyKey: `competitors:${companyId}`,
  });

  await queuePersonReason(scope.orgId, companyId);

  // Research changes what the qualifier would conclude, so the verdict is
  // stale the moment this lands.
  await enqueue({
    orgId: scope.orgId,
    name: "score_opportunity",
    payload: { companyId, ...(payload.icpId ? { icpId: String(payload.icpId) } : {}) },
    idempotencyKey: `score:${companyId}`,
  });

  return {
    ok: true,
    result: {
      fields: [...findings.keys()],
      evidence: evidenceRows.length,
      problems: problems.length,
      ...(sitePages ? { site_pages: sitePages.length } : {}),
    },
  };
}

/** `HUNTLOOP_RESEARCH_READS_SITE=1`: research is given the site's pages (phase 3). */
export function researchReadsSite(): boolean {
  const flag = process.env.HUNTLOOP_RESEARCH_READS_SITE?.trim() ?? "";
  /* Lean routes read with a model that has no web tool, so they need this on. */
  return /^(1|true|on|yes)$/i.test(flag) || (flag === "" && leanRoutes());
}

/** The kinds of page research's five questions are answered from. */
export const RESEARCH_SITE_KINDS = ["about", "pricing", "customers", "integrations", "security"] as const;

let siteReaderOverride: ((domain: string) => Promise<SiteRead>) | null = null;

/** For tests: answer site reads without the network. */
export function setResearchSiteReaderForTests(reader: ((domain: string) => Promise<SiteRead>) | null): void {
  siteReaderOverride = reader;
}

/**
 * The company's site as research input, or null when it could not be read
 * (the run then fetches for itself, as before). Never throws.
 */
export async function researchPagesFor(
  orgId: string,
  companyId: string | null,
  domain: string,
  entityType: "company" | "competitor" = "company",
  /* False for public research: no workspace to bill a rendered page to, so
     pages built in the browser are left to the model's own fetch. */
  options: { render?: boolean } = {},
): Promise<ResearchPage[] | null> {
  if (!domain) return null;
  try {
    const site = siteReaderOverride
      ? await siteReaderOverride(domain)
      : await readSite(domain, {
          want: RESEARCH_SITE_KINDS,
          maxPages: 6,
          cache: databaseSiteCache,
          ...(options.render === false ? {} : { render: providerRenderer({ orgId, entity: companyId ? { type: entityType, id: companyId } : null }) }),
        });
    const pages = site.pages
      .filter((p) => p.markdown.trim())
      .map((p) => ({ url: p.url, kind: p.kind, title: p.title, markdown: p.markdown }));
    return pages.length ? pages : null;
  } catch {
    return null;
  }
}

/** Whether `url` is a page on `domain` or one of its subdomains. */
export function onCompanySite(url: string | null | undefined, domain: string): boolean {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    const root = domain.toLowerCase().replace(/^www\./, "");
    return host === root || host.endsWith(`.${root}`);
  } catch {
    return false;
  }
}

/**
 * ML-50. The problems a research run adds: each established `problem` finding
 * not already on the company, with the evidence row that records it.
 *
 * Every re-research (the button, or the monthly refresh) used to insert them
 * all again, so the company page listed the same problem once per run. And
 * none carried `evidence_id`, so a problem showed with no source although
 * its evidence row sat right beside it. Matched on the claim text research
 * writes, and compared ignoring case, spacing and a closing full stop.
 */
export function problemRows(
  findings: ResearchFinding[],
  evidence: Array<{ id: string; claim: string }>,
  existing: string[],
): Array<{ problem: string; evidenceId: string | null }> {
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ").replace(/\.$/, "");
  const seen = new Set(existing.map(norm));
  const rows: Array<{ problem: string; evidenceId: string | null }> = [];
  for (const f of findings) {
    const problem = f.value.trim();
    if (f.field !== "problem" || f.kind === "unknown" || !problem || seen.has(norm(problem))) continue;
    seen.add(norm(problem));
    const claim = `${FIELD_LABELS[f.field] ?? f.label}: ${problem}`;
    rows.push({ problem, evidenceId: evidence.find((e) => e.claim === claim)?.id ?? null });
  }
  return rows;
}
