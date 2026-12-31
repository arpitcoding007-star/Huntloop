/**
 * `fetch_company_signals` — ask a provider what a company is hiring for, and
 * write each posting in as evidence.
 *
 * ── Why this is not a field on `enrich_company` ──────────────────────────
 *
 * `enrich_company` fills static attributes — industry, headcount, funding —
 * that change on the order of months and are cached for 30 days. A hiring
 * signal is the opposite: several rows per company, each with its own date
 * and its own citation, refreshed every 48 hours because staleness here is
 * dangerous rather than merely wasteful (`packages/providers/src/cache.ts`).
 * Folding the two together would mean either enrich_company runs every two
 * days — repricing every static field to match the volatile one — or signals
 * inherit a 30-day cache and go stale silently. Separate jobs, separate
 * cadences, same evidence table.
 *
 * ── Why every posting becomes its own evidence row ────────────────────────
 *
 * §7 again: "Company is hiring" is a weaker, vaguer claim than "Company
 * posted a Senior AE role in Austin on September 1st", and the vaguer version
 * is also unfalsifiable — nobody can check it. One row per posting, each with
 * the provider's own URL as `source_url` where one exists, keeps every claim
 * checkable individually rather than collapsing five postings into one
 * sentence nobody can verify.
 */
import { must, optional, trySave } from "@huntloop/db/read";
import { ProviderRefused, searchCompanySignals } from "@huntloop/providers";
import { inChunks } from "../in-chunks.ts";
import { OrgScope } from "../scope.ts";
import { atsApiUrl, careersPages, findAtsBoards, parseAtsPostings, type AtsBoard } from "../ats.ts";
import { fetchPage } from "../fetch.ts";
import { refusesExchange } from "../firewall.ts";
import { enqueue } from "../queue.ts";
import type { JobContext, JobOutcome } from "../registry.ts";

export interface FetchCompanySignalsPayload {
  companyId: string;
}

/**
 * A check stamped before this read job boards only, so the company's posts were
 * never looked at and the next look covers the full first window.
 */
const POSTS_READ_FROM = "2027-01-02";

export async function fetchCompanySignals(ctx: JobContext): Promise<JobOutcome> {
  const { scope, payload } = ctx;
  const companyId = String(payload.companyId ?? "");
  if (!companyId) {
    return { ok: false, permanent: true, error: "fetch_company_signals: no companyId in payload." };
  }

  const { data: company, error } = await scope
    .select("companies", "id, origin, canonical_domain, name, last_signal_checked_at")
    .eq("id", companyId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) return { ok: false, error: `fetch_company_signals: ${error.message}` };
  if (!company) return { ok: true, result: { skipped: "the company no longer exists" } };

  /* Exchange firewall (0066): refused before a vendor, a model or the company's own site is read. */
  const refused = refusesExchange("fetch_company_signals", company, "company");
  if (refused) return refused;

  /* What the company announced itself, since the last look. Its own job: see
     there. `since` is read here, before this run stamps the check. */
  if (company.canonical_domain) {
    const last = String(company.last_signal_checked_at ?? "");
    await enqueue({
      orgId: scope.orgId,
      name: "read_company_posts",
      payload: { companyId, since: last && last >= POSTS_READ_FROM ? last : null },
      idempotencyKey: `posts:${companyId}:${ctx.now.toISOString().slice(0, 10)}`,
    });
  }

  /* P2-5: the company's own job board first. Free, needs no provider key,
     and cites the board itself. Apollo below still runs when an id exists. */
  const board = await boardSignals(ctx, companyId, String(company.canonical_domain ?? ""), undefined, String(company.name ?? "") || null);
  const careersSuggested = board.careersPage
    ? await suggestCareersSource(
        ctx,
        { id: companyId, name: String(company.name ?? "") || null, domain: String(company.canonical_domain ?? "") },
        board.careersPage,
      )
    : false;

  /* The job-postings resource is scoped to a provider id, not a domain (see
     the adapter). No id, no call — and no credit spent finding that out. */
  const { data: external } = await must<any>(
    scope
      .select("external_ids", "provider, provider_id")
      .eq("entity_type", "company")
      .eq("entity_id", companyId)
      .eq("provider", "apollo")
      .limit(1),
    "the company’s provider id",
  );

  const providerId =
    Array.isArray(external) && external.length
      ? String((external[0] as { provider_id: string }).provider_id)
      : null;

  if (!providerId) {
    await trySave(scope.update("companies", { last_signal_checked_at: new Date().toISOString() }).eq("id", companyId), "when job posts were last checked");
    return {
      ok: true,
      result: board.found
        ? { found: board.found, boards: board.boards, apollo: "no provider id on file" }
        : {
            skipped: "no job board linked from the company site and no provider id on file",
            boards: board.boards,
            ...(careersSuggested ? { careers_page_suggested: board.careersPage } : {}),
          },
    };
  }

  let result;
  try {
    result = await searchCompanySignals(
      { db: OrgScope.global(), orgId: scope.orgId, entity: { type: "company", id: companyId } },
      {
        companyDomain: String(company.canonical_domain ?? "") || null,
        companyName: String(company.name ?? "") || null,
        companyProviderId: providerId,
        kinds: ["hiring"],
        cursor: null,
        limit: 25,
      },
    );
  } catch (e) {
    if (e instanceof ProviderRefused) {
      /* FLOW-104: stamped even when refused, or this company stays at the head
         of the cross-tenant queue and is re-enqueued every tick. */
      await trySave(scope.update("companies", { last_signal_checked_at: new Date().toISOString() }).eq("id", companyId), "when job posts were last checked");
      return { ok: true, result: { skipped: e.meta.refusal, detail: e.meta.error, board_found: board.found } };
    }
    return { ok: false, error: `fetch_company_signals: ${e instanceof Error ? e.message : String(e)}` };
  }

  await trySave(scope.update("companies", { last_signal_checked_at: new Date().toISOString() }).eq("id", companyId), "when job posts were last checked");

  const postings = result.data.items;
  if (!postings.length) {
    return { ok: true, result: { found: board.found, board_found: board.found, provider: result.meta.provider, credits: result.meta.credits } };
  }

  const observedAt = new Date().toISOString();
  const rows = postings.map((signal) => {
    const where = signal.location ? ` (${signal.location})` : "";
    const dept = signal.department ? `${signal.department} – ` : "";
    return {
      subject_type: "company",
      subject_id: companyId,
      claim: `Posted a job (${dept}${signal.title}${where}), according to ${result.meta.provider}.`,
      /* A posting with a real URL is a fact with somewhere to check it; one
         without degrades to inference rather than being written as a fact
         with no citation — the same rule `enrich_company` applies to a
         provider claim it cannot construct a record URL for. */
      kind: signal.url ? "fact" : "inference",
      confidence: "medium",
      reliability: "provider_attested",
      source_url: signal.url,
      /* TRUST-103: when we looked; the provider's date is the event. */
      observed_at: observedAt,
      event_date: signal.observedAt ?? null,
      /* Distinguishes one posting from the next under the same dedup target.
         Falls back to the bare field when neither a provider id nor a URL is
         available to key on — a real but rare limitation, worth naming
         rather than hiding: two such postings for the same company collapse
         into one evidence row. */
      field: signal.providerId ? `hiring_signal:${signal.providerId}` : "hiring_signal",
    };
  });

  const { error: evidenceError } = await scope.upsert("evidence", rows, {
    // evidence_live_source_key_uidx (0032); see TRUST-001.
    onConflict: "org_id,subject_type,subject_id,field,live_source_key",
    ignoreDuplicates: false,
  });
  if (evidenceError) {
    return { ok: false, error: `fetch_company_signals evidence: ${evidenceError.message}` };
  }

  await trySave(
    scope.rpc("flag_contradictions", {
      p_org: scope.orgId,
      p_subject_type: "company",
      p_subject: companyId,
    }),
    "which facts disagree",
  );

  return {
    ok: true,
    result: {
      found: postings.length + board.found,
      board_found: board.found,
      provider: result.meta.provider,
      credits: result.meta.credits,
      cached: result.meta.outcome === "cache_hit",
    },
  };
}

export type BoardFetcher = (url: string) => Promise<{ status: number; body: string }>;

let boardFetcher: BoardFetcher = (url) => fetchPage(url, { maxBytes: 2 * 1024 * 1024 });

/** For the test suite: job-board reads go here instead of the network. */
export function setBoardFetcherForTests(fetcher: BoardFetcher | null): void {
  boardFetcher = fetcher ?? ((url) => fetchPage(url, { maxBytes: 2 * 1024 * 1024 }));
}

/**
 * Postings from the job boards the company's own site links to, written as
 * `first_party` facts citing each posting. Every failure here is quiet — a
 * site with no careers page is normal — and never fails the job.
 */
export async function boardSignals(
  ctx: JobContext,
  companyId: string,
  domain: string,
  fetcher: BoardFetcher = boardFetcher,
  companyName: string | null = null,
): Promise<{ found: number; boards: string[]; careersPage: string | null }> {
  if (!domain) return { found: 0, boards: [], careersPage: null };
  let boards: AtsBoard[] = [];
  /* A careers page that answered but links to none of the four boards: the
     web-reading plan suggests it as a source the user can watch. Never the
     homepage, which is not a careers page. */
  let careersPage: string | null = null;
  for (const page of careersPages(domain)) {
    try {
      const res = await fetcher(page);
      if (res.status < 400) {
        boards = findAtsBoards(res.body);
        if (!boards.length && !careersPage && new URL(page).pathname !== "/" && res.body.trim()) careersPage = page;
      }
    } catch {
      continue;
    }
    if (boards.length) break;
  }
  if (!boards.length) return { found: 0, boards: [], careersPage };

  /* `observed_at` is when we looked; the posting's own date is `event_date`. */
  const observedAt = new Date().toISOString();
  const rows: Record<string, unknown>[] = [];
  const live = new Map<string, Set<string>>();
  for (const board of boards.slice(0, 2)) {
    let parsed: unknown;
    try {
      const res = await fetcher(atsApiUrl(board));
      if (res.status >= 400) continue;
      parsed = JSON.parse(res.body);
    } catch {
      continue;
    }
    /* TRUST-102: a board is the company's own only when its slug looks like
       the company. Anything else linked from the site — a partner, a
       portfolio company — is recorded as an inference about a link. */
    const own = boardBelongsTo(board.slug, domain, companyName);
    const fields = new Set<string>();
    live.set(board.kind, fields);
    for (const p of parseAtsPostings(board.kind, parsed).slice(0, 50)) {
      if (!postingOnBoardHost(board.kind, p.url)) continue;
      const where = p.location ? ` (${p.location})` : "";
      const dept = p.department ? `${p.department} – ` : "";
      const field = `hiring_signal:${board.kind}:${p.id}`;
      fields.add(field);
      rows.push({
        subject_type: "company",
        subject_id: companyId,
        claim: own
          ? `Posted a job (${dept}${p.title}${where}) on its own ${board.kind} job board.`
          : `Its website links to a ${board.kind} job board ("${board.slug}") listing ${dept}${p.title}${where}.`,
        kind: own ? "fact" : "inference",
        confidence: own ? "high" : "low",
        reliability: own ? "first_party" : "inferred",
        source_url: p.url,
        observed_at: observedAt,
        event_date: p.postedAt,
        field,
      });
    }
  }
  if (rows.length) {
    const { error } = await ctx.scope.upsert("evidence", rows, {
      onConflict: "org_id,subject_type,subject_id,field,live_source_key",
      ignoreDuplicates: false,
    });
    if (error) return { found: 0, boards: boards.map((b) => `${b.kind}:${b.slug}`), careersPage: null };
  }

  /* TRUST-103: a posting the board no longer lists is a filled or withdrawn
     role, not a live hiring signal. Retired for each board read this run. */
  for (const [kind, fields] of live) {
    const { data: existing } = await optional<any>(
      ctx.scope
        .select("evidence", "id, field")
        .eq("subject_type", "company")
        .eq("subject_id", companyId)
        .like("field", `hiring_signal:${kind}:%`)
        .is("deleted_at", null),
      "which job postings were on file",
    );
    const stale = (Array.isArray(existing) ? existing : [])
      .filter((e) => !fields.has(String((e as { field: string }).field)))
      .map((e) => String((e as { id: string }).id));
    if (stale.length) {
      await trySave(inChunks(stale, (c) => ctx.scope.update("evidence", { deleted_at: observedAt }).in("id", c)), "retiring job posts no longer listed");
    }
  }

  return { found: rows.length, boards: boards.map((b) => `${b.kind}:${b.slug}`), careersPage: null };
}

/**
 * Suggest a careers page as a source (web-reading plan, phase 3): a pending
 * recommendation (`is_enabled = false`, `recommended_by = 'system'`), the
 * same state "Suggest sources" writes, so nothing is read from it until the
 * user accepts. Never twice for one address, removed rows included: a
 * suggestion the user removed stays removed. The project is filled by the
 * table's trigger (0090), as every insert without one is.
 */
export async function suggestCareersSource(
  ctx: JobContext,
  company: { id: string; name: string | null; domain: string },
  url: string,
): Promise<boolean> {
  const { data: existing, error } = await ctx.scope.select("sources", "id").eq("url", url).limit(1);
  if (error || (Array.isArray(existing) && existing.length)) return false;
  const { error: insertError } = await ctx.scope.insert("sources", {
    name: `${company.name || company.domain} careers page`.slice(0, 200),
    kind: "jobs",
    url,
    is_enabled: false,
    recommended_by: "system",
    config: { suggested_from: "careers_page", company_id: company.id },
  });
  return !insertError;
}

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Whether a board slug plausibly names this company: its domain label or its name. */
export function boardBelongsTo(slug: string, domain: string, companyName: string | null = null): boolean {
  const s = squash(slug);
  if (s.length < 3) return false;
  const candidates = [domain.split(".")[0] ?? "", companyName ?? ""].map(squash).filter((c) => c.length >= 3);
  return candidates.some((c) => s === c || s.startsWith(c) || c.startsWith(s));
}

const BOARD_HOSTS: Record<string, RegExp> = {
  greenhouse: /(^|\.)greenhouse\.io$/i,
  lever: /(^|\.)lever\.co$/i,
  ashby: /(^|\.)ashbyhq\.com$/i,
  workable: /(^|\.)workable\.com$/i,
};

/** A posting's citation must be on the board's own host, not wherever the JSON says. */
function postingOnBoardHost(kind: string, url: string): boolean {
  try {
    return BOARD_HOSTS[kind]?.test(new URL(url).hostname) ?? false;
  } catch {
    return false;
  }
}
