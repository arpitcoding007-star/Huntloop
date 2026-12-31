/**
 * `scan_source` — read one source, and turn what it published into evidence.
 *
 * This is the loop the product is named after, and it is five steps:
 *
 *   fetch     one HTTP request, bounded and SSRF-checked (`fetch.ts`)
 *   extract   markup or feed → documents (`extract.ts`)
 *   dedupe    §60, on both content and canonical URL
 *   signals   documents → §33's normalized `source_events`, via the model
 *   resolve   events → companies, triggers, and §52 evidence rows
 *
 * ── What happens when a step cannot run ──────────────────────────────────
 *
 * Each step degrades to the step before it rather than failing the scan. With
 * no `ANTHROPIC_API_KEY` the fetch and the dedupe still happen and the
 * documents are stored; the result says extraction was skipped and why. That
 * is the difference between a scan that did four fifths of its job and one
 * that reports success having produced nothing — and the source screen shows
 * the document count, so the difference is visible rather than asserted.
 *
 * ── Why nothing here creates an opportunity ──────────────────────────────
 *
 * §78 forbids a strong trigger lifting a poor-fit company, and this handler
 * has no ICP — it does not know what a good fit is. It produces companies,
 * triggers and evidence, and enqueues `score_opportunity`, which does. Letting
 * the scanner decide would put the qualification verdict in the one place with
 * the least context to make it.
 */
import { must, mustSave, optional, ReadFailed, SaveFailed, trySave } from "@huntloop/db/read";
import { anthropicBatchApi, batchingEnabled, extractSignals, submitBatch, type ExtractedSignal } from "@huntloop/ai";
import { AiUnavailable, assertAiAvailable, prepareForOrgBatch, runForOrg } from "../ai.ts";
import { canonicalize, urlHash, UnreadableContent } from "../extract.ts";
import { FetchRefused } from "../fetch.ts";
import { extractDocument, looksLikeJavaScriptShell, MAX_PDF_BYTES, politeFetch } from "../web/read.ts";
import { providerRenderer } from "../web/render.ts";
import { recordPageChange } from "../page-change.ts";
import { enqueue } from "../queue.ts";
import { queuePersonReason } from "./refresh-person-reason.ts";
import type { JobContext, JobOutcome } from "../registry.ts";

/**
 * How many new documents one scan will read with a model.
 *
 * A cap on spend per tick, not on ingestion: every new document is stored, and
 * the ones past the cap are picked up by the next scan because they are still
 * missing their events. A feed that publishes eighty items overnight therefore
 * costs eighty extractions spread over several ticks rather than eighty at
 * once — which is the shape that keeps a runaway source from emptying a
 * month's quota before anyone sees the bill.
 */
const MAX_EXTRACTIONS_PER_SCAN = 10;

/** Per batch (P1-5): half price and no function deadline, so more than a direct scan reads. */
const MAX_BATCH_EXTRACTIONS = 25;
/** The extractor reads at most this much of a document; the payload carries no more. */
const MAX_BATCH_TEXT = 24_000;
/** First look at the batch; most end within minutes. */
const FIRST_COLLECT_DELAY_MS = 5 * 60_000;

export interface SignalBatchDoc {
  customId: string;
  runId: string | null;
  held: number;
  docId: string;
  url: string;
  title: string | null;
  publishedAt: string | null;
  text: string;
}

async function submitSignalBatch(
  ctx: JobContext,
  sourceId: string,
  docs: { id: string; url: string; title: string | null; publishedAt: string | null; text: string }[],
): Promise<{ batchId: string; documents: number } | null> {
  if (!docs.length) return null;
  await assertAiAvailable(ctx.scope);
  const items: SignalBatchDoc[] = [];
  const requests = [];
  for (const doc of docs) {
    const input = { url: doc.url, title: doc.title, publishedAt: doc.publishedAt, text: doc.text.slice(0, MAX_BATCH_TEXT) };
    const prepared = await prepareForOrgBatch(ctx.scope, extractSignals, input, `doc${doc.id.replace(/-/g, "")}`);
    items.push({ customId: prepared.customId, runId: prepared.runId, held: prepared.held, docId: doc.id, ...input });
    requests.push({ customId: prepared.customId, request: prepared.request });
  }
  const batchId = await submitBatch(anthropicBatchApi(), requests);
  await enqueue({
    orgId: ctx.scope.orgId,
    name: "collect_signal_batch",
    payload: { sourceId, batchId, submittedAt: Date.now(), docs: items },
    runAt: new Date(Date.now() + FIRST_COLLECT_DELAY_MS),
    idempotencyKey: `batch:${batchId}`,
    maxAttempts: 3,
  });
  return { batchId, documents: items.length };
}

export interface ScanPayload {
  sourceId: string;
}

export async function scanSource(ctx: JobContext): Promise<JobOutcome> {
  const { scope, payload } = ctx;
  const sourceId = String(payload.sourceId ?? "");
  if (!sourceId) return { ok: false, permanent: true, error: "scan_source: no sourceId in payload." };

  const { data: source, error } = await scope.select("sources", "id, name, kind, url, is_enabled, config")
    .eq("id", sourceId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) return { ok: false, error: `scan_source: ${error.message}` };
  if (!source) {
    // Deleted between enqueue and claim. Not a failure — the work is moot.
    return { ok: true, result: { skipped: "the source no longer exists" } };
  }
  if (!source.is_enabled) {
    return { ok: true, result: { skipped: "the source is paused" } };
  }
  if (!source.url) {
    /* A source with no address cannot be scanned and will not acquire one by
       being retried. Marked on the row rather than only in the job, because
       the person who can fix it is looking at the sources screen. */
    await trySave(
      scope.rpc("record_source_failure", {
        p_source: sourceId,
        p_error: "This source has no URL, so there is nothing to read.",
      }),
      "why a source failed",
    );
    return { ok: false, permanent: true, error: "scan_source: the source has no URL." };
  }

  /* ── fetch ─────────────────────────────────────────────────────────── */

  let page;
  try {
    /* Phase 1 of the web-reading plan: robots.txt is asked first and the
       host is paced. A path the site disallows is a permanent refusal with a
       message the user can act on. PDFs are kept as bytes, up to 10 MB. */
    page = await politeFetch(String(source.url), {
      etag: (source.config as Record<string, unknown> | null)?.etag as string | undefined,
      keepBytes: true,
      maxPdfBytes: MAX_PDF_BYTES,
    });
  } catch (e) {
    const refusal = e instanceof FetchRefused ? e : null;
    const message = e instanceof Error ? e.message : String(e);
    await trySave(scope.rpc("record_source_failure", { p_source: sourceId, p_error: message }), "why a source failed");
    // A refusal that cannot succeed on retry — a bad scheme, a private
    // address, a 404 — is permanent here *and* still scheduled on the source
    // row, so the user can fix the URL and the next tick picks it up.
    return { ok: false, permanent: refusal ? !refusal.retryable : false, error: message };
  }

  if (page.status === 304) {
    // Nothing changed since last time. A success, and a cheap one — the whole
    // reason the etag is sent.
    await trySave(scope.rpc("record_source_success", { p_source: sourceId }), "that a source was read");
    return { ok: true, result: { unchanged: true, documents: 0, events: 0 } };
  }

  let extraction;
  try {
    extraction = await extractDocument(page);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await trySave(scope.rpc("record_source_failure", { p_source: sourceId, p_error: message }), "why a source failed");
    return { ok: false, permanent: e instanceof UnreadableContent, error: message };
  }

  /* ── render, when the page is a JavaScript shell (phase 4) ─────────────
     Pricing and careers pages are the main reason page sources exist, and
     many are built in the browser. Rendered fresh on each scan (a diff
     against a cached copy is a diff against nothing), unless the user
     switched rendering off for this source. Never a reason the scan fails:
     an unrendered shell is stored as before and the source says why. */
  let renderPatch: Record<string, unknown> | null = null;
  const only = extraction.format === "html" && extraction.documents.length === 1 ? extraction.documents[0]! : null;
  if (only && looksLikeJavaScriptShell(page.body, only.text)) {
    const sourceConfig = (source.config as Record<string, unknown> | null) ?? {};
    if (sourceConfig.render === false) {
      renderPatch = { needs_browser: true, render_note: "Page rendering is off for this source." };
    } else {
      const render = providerRenderer({ orgId: scope.orgId, entity: { type: "source", id: sourceId } });
      const rendered = await render(page.url, { fresh: true });
      if (rendered.page) {
        extraction = {
          ...extraction,
          documents: [{
            ...only,
            url: rendered.page.url,
            title: rendered.page.title ?? only.title,
            text: rendered.page.text,
            contentHash: rendered.page.contentHash,
          }],
        };
        renderPatch = { needs_browser: false, rendered: true, render_note: null, rendered_at: ctx.now.toISOString() };
      } else {
        renderPatch = { needs_browser: true, rendered: false, render_note: rendered.reason };
      }
    }
  } else if (only && (source.config as Record<string, unknown> | null)?.needs_browser) {
    /* The page is readable again without a browser. */
    renderPatch = { needs_browser: false, rendered: false, render_note: null };
  }

  /* ── store, deduplicated ───────────────────────────────────────────── */

  const fresh: { id: string; url: string; title: string | null; publishedAt: string | null; text: string }[] = [];
  let duplicates = 0;

  for (const doc of extraction.documents) {
    const canonical = canonicalize(doc.canonicalUrl ?? doc.url);
    const row = {
      source_id: sourceId,
      url: doc.url,
      canonical_url: canonical,
      title: doc.title,
      published_at: doc.publishedAt,
      content_hash: doc.contentHash,
      url_hash: urlHash(canonical),
    };

    /* Insert and let the two unique indexes from `0002` and `0008` arbitrate,
       rather than selecting first. A read-then-write would be a race against
       every other scan reaching the same syndicated article, and §60 is a
       claim about the data, not about the order jobs happen to run in. */
    const { data: inserted, error: insertError } = await scope
      .insert("source_documents", row)
      .select("id")
      .maybeSingle();

    if (insertError) {
      if (insertError.code === "23505") {
        duplicates++;
        continue;
      }
      return { ok: false, error: `scan_source: storing a document failed: ${insertError.message}` };
    }
    if (!inserted) continue;

    fresh.push({
      id: String(inserted.id),
      url: doc.url,
      title: doc.title,
      publishedAt: doc.publishedAt,
      text: doc.text,
    });
  }

  /* ── extract signals ───────────────────────────────────────────────── */

  let events = 0;
  let companies = 0;
  let skippedExtraction: string | null = null;
  /** Companies this scan wrote evidence about, for the dedupe pass below. */
  const touched = new Set<string>();

  /* P1-5: with HUNTLOOP_AI_BATCH=on the documents are read through the
     Batch API at half price, and `collect_signal_batch` records what they
     said once the batch ends. The scan itself finishes without them. */
  let batched: { batchId: string; documents: number } | null = null;
  if (batchingEnabled()) {
    try {
      batched = await submitSignalBatch(ctx, sourceId, fresh.filter((d) => d.text.trim().length >= 200).slice(0, MAX_BATCH_EXTRACTIONS));
    } catch (e) {
      if (e instanceof AiUnavailable) skippedExtraction = e.message;
      else {
        /* A batch that cannot be submitted falls back to reading now. */
        console.warn(`scan_source: batch submission failed, reading directly: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }

  for (const doc of batched || skippedExtraction ? [] : fresh.slice(0, MAX_EXTRACTIONS_PER_SCAN)) {
    /* An empty document is a fetch that succeeded and produced nothing to read
       — a JS-rendered page, or a feed item with a title and no body. Sending
       it to the model would bill for the certainty that there is nothing
       there. */
    if (doc.text.trim().length < 200) continue;

    let signals: ExtractedSignal[];
    try {
      const run = await runForOrg(scope, extractSignals, {
        url: doc.url,
        title: doc.title,
        publishedAt: doc.publishedAt,
        text: doc.text,
      });
      signals = run.output;
    } catch (e) {
      if (e instanceof AiUnavailable) {
        // Stop asking. Every remaining document would fail the same way, and
        // the reason is a deployment fact rather than a per-document one.
        skippedExtraction = e.message;
        break;
      }
      /* One document the model could not read does not fail the scan. It is
         recorded against the source so a systematically unreadable feed shows
         up as degraded rather than as silence. */
      await trySave(
        scope.rpc("record_source_failure", {
          p_source: sourceId,
          p_error: e instanceof Error ? e.message : String(e),
        }),
        "why a source failed",
      );
      continue;
    }

    for (const signal of signals) {
      let resolved;
      try {
        resolved = await recordSignal(ctx, sourceId, doc.id, doc.url, signal);
      } catch (e) {
        /* The page is read and paid for, and a later scan skips it as seen. So
           one signal is given up and the source says so, not all of them. */
        if (!(e instanceof ReadFailed || e instanceof SaveFailed)) throw e;
        await trySave(scope.rpc("record_source_failure", { p_source: sourceId, p_error: e.message }), "why a source failed");
        continue;
      }
      if (resolved.recorded) events++;
      if (resolved.companyCreated) companies++;
      if (resolved.companyId) touched.add(resolved.companyId);
    }
  }

  /* ── close out ─────────────────────────────────────────────────────── */

  /* `EVD-02`. One feed frequently carries the same story twice — a summary
     item and the full article, or a syndicated copy — and three feeds carry
     it three times. Merged once per company at the end of the scan rather
     than once per row, because the answer is only right when the whole batch
     has landed, which is the same reason `flag_contradictions` is a separate
     call.

     Failing here does not fail the scan: the evidence is already written and
     correct, and duplicates are a presentation problem. Retrying a completed
     scan to tidy them would re-fetch the source. */
  let merged = 0;
  for (const companyId of touched) {
    const { data, error: mergeError } = await scope.rpc("merge_duplicate_evidence", {
      p_org: scope.orgId,
      p_subject_type: "company",
      p_subject: companyId,
    });
    if (!mergeError) merged += Number(data ?? 0);
  }

  await trySave(scope.rpc("record_source_success", { p_source: sourceId }), "that a source was read");

  const storedConfig = (source.config as Record<string, unknown> | null) ?? {};
  let config = renderPatch ? { ...storedConfig, ...renderPatch } : storedConfig;
  let pageChanged = false;

  /* ML-12. A source that is one page is compared with its last reading:
     its URL is unique, so a changed page lands above as a duplicate and
     would otherwise never be heard of again. See `page-change.ts`. */
  if (extraction.format === "html" && extraction.documents.length === 1) {
    const doc = extraction.documents[0]!;
    /* A page read a new way (rendered after being a shell, or the reverse)
       reads differently without having changed. Start a new baseline rather
       than report the difference in method as a change on the page. */
    const via = renderPatch?.rendered === true ? "render" : "fetch";
    const baseline = (storedConfig.page_via ?? "fetch") === via ? config : { ...config, page_print: undefined };
    const page = await recordPageChange(scope, { sourceId, config: baseline, url: doc.url, text: doc.text, now: ctx.now });
    config = { ...page.config, page_via: via };
    pageChanged = page.recorded;
  }

  if (extraction.discoveredFeeds.length > 0 && extraction.format === "html") {
    /* Recorded, not adopted. Switching the source to a feed we found would
       change what the user's source list says it is, without them asking —
       and the sources screen offers "use this feed instead" from this field. */
    config = { ...config, discovered_feeds: extraction.discoveredFeeds.slice(0, 5) };
  }

  if (config !== storedConfig) {
    await trySave(scope.update("sources", { config }).eq("id", sourceId), "a source’s settings");
  }

  return {
    ok: true,
    result: {
      format: extraction.format,
      documents: fresh.length,
      duplicates,
      events,
      companies,
      merged_evidence: merged,
      ...(pageChanged ? { page_changed: true } : {}),
      ...(renderPatch ? { rendered: renderPatch.rendered === true, needs_browser: renderPatch.needs_browser === true } : {}),
      ...(skippedExtraction ? { extraction_skipped: skippedExtraction } : {}),
      ...(batched ? { batch_id: batched.batchId, batched_documents: batched.documents } : {}),
    },
  };
}

/**
 * One extracted signal → the rows §33 and §52 require.
 *
 * Four writes, in this order, because each depends on the one before it:
 *
 *   companies        the §59 entity, resolved on canonical_domain
 *   source_events    the normalized event the engine reads
 *   evidence         the §52 claim, with its excerpt and provenance
 *   company_triggers the "why now" input, linked to that evidence
 *
 * A signal with no domain gets the first three and not the fourth: without a
 * resolution key there is no company row to hang a trigger on, and matching on
 * name would merge two companies called Northwind.
 */
interface CompanyKey {
  id: unknown;
  deleted_at: string | null;
  merged_into_id: string | null;
}

const MAX_MERGE_HOPS = 5;

/** The live company a domain's row stands for, or null (PANEL-211). */
async function liveCompanyId(ctx: JobContext, row: CompanyKey): Promise<string | null> {
  let current: CompanyKey | null = row;
  for (let hop = 0; current && hop < MAX_MERGE_HOPS; hop++) {
    if (current.merged_into_id) {
      const next: { data: unknown } = await must<any>(
        ctx.scope.select("companies", "id, deleted_at, merged_into_id")
          .eq("id", current.merged_into_id)
          .maybeSingle(),
        "the company this was merged into",
      );
      current = (next.data as CompanyKey | null) ?? null;
      continue;
    }
    return current.deleted_at ? null : String(current.id);
  }
  return null;
}

export async function recordSignal(
  ctx: JobContext,
  sourceId: string,
  documentId: string,
  documentUrl: string,
  signal: ExtractedSignal,
): Promise<{ recorded: boolean; companyCreated: boolean; companyId: string | null }> {
  const { scope } = ctx;
  let companyId: string | null = null;
  let companyCreated = false;

  if (signal.companyDomain) {
    /* PANEL-211: the domain's row may be removed or merged away — the key
       `(org_id, canonical_domain)` is not partial, so it keeps the domain
       either way. A merged row hands the signal to its live survivor. A
       removed one gets nothing: the person removed that company, and a news
       article is no reason to bring it back or file evidence nobody sees. */
    const { data: existing } = await optional<any>(
      scope.select("companies", "id, deleted_at, merged_into_id")
        .eq("canonical_domain", signal.companyDomain)
        .maybeSingle(),
      "whether this company is already known",
    );

    if (existing) {
      companyId = await liveCompanyId(ctx, existing as CompanyKey);
    } else {
      const { data: created, error } = await scope
        .insert("companies", {
          canonical_domain: signal.companyDomain,
          name: signal.companyName ?? signal.companyDomain,
          website: `https://${signal.companyDomain}`,
          discovered_via: "scan",
        })
        .select("id")
        .maybeSingle();

      /* 23505 means a concurrent scan created it between the select and the
         insert. Re-reading is the correct resolution, and it is why this is
         not written as an upsert: an upsert would overwrite a researched
         company's name with whatever a news article happened to call it. */
      if (error?.code === "23505") {
        const { data: raced } = await must<any>(
          scope.select("companies", "id, deleted_at, merged_into_id")
            .eq("canonical_domain", signal.companyDomain)
            .maybeSingle(),
          "the company this names",
        );
        companyId = raced ? await liveCompanyId(ctx, raced as CompanyKey) : null;
      } else if (created) {
        companyId = String(created.id);
        companyCreated = true;
      }
    }
  }

  const { error: eventError } = await scope.insert("source_events", {
    source_document_id: documentId,
    company_id: companyId,
    event_type: signal.eventType,
    event_date: signal.eventDate,
    description: signal.description,
    confidence: signal.confidence,
    kind: signal.kind,
    url: documentUrl,
  });
  if (eventError) return { recorded: false, companyCreated, companyId };

  if (!companyId) return { recorded: true, companyCreated, companyId: null };

  /* §52. The excerpt is the whole value of the row — it is what lets a person
     answer "why do you think this?" without re-reading the page, and
     `extract_signals` refuses to return one that is not in the document. */
  const { data: evidence } = await optional<any>(
    scope
      .insert("evidence", {
        subject_type: "company",
        subject_id: companyId,
        claim: signal.description,
        kind: signal.kind,
        confidence: signal.confidence,
        source_id: sourceId,
        // Required by `evidence_fact_needs_source` when kind is 'fact', and
        // correct for an inference too: the page is where the reasoning started.
        source_url: documentUrl,
        excerpt: signal.excerpt,
        event_date: signal.eventDate,
      })
      .select("id")
      .maybeSingle(),
    "saving a signal’s evidence",
  );

  /* Only event types that are genuinely *timed* become triggers. A trigger
     with no date cannot be aged, and §81's whole point is that old evidence
     stops counting as current — a trigger that is always fresh is worse than
     no trigger, because it scores.

     TRUST-003: and only what the source states. An inferred event is kept as
     the evidence it is, but it does not become a dated "why now" that the
     score and the recommended action treat as observed. */
  if (makesTrigger(signal)) {
    await mustSave(
      scope.insert("company_triggers", {
        company_id: companyId,
        trigger_type: signal.eventType,
        event_date: signal.eventDate,
        strength: TRIGGER_STRENGTH[signal.confidence],
        evidence_id: evidence ? String(evidence.id) : null,
      }),
      "the news about a company",
    );
  }

  /* The scan does not qualify. It hands the company to the step that has the
     ICP, keyed so that ten articles about one company in one tick produce one
     scoring job rather than ten. */
  await enqueue({
    orgId: scope.orgId,
    name: "score_opportunity",
    payload: { companyId },
    idempotencyKey: `score:${companyId}`,
  });

  /* New evidence about a company is the only moment a competitor mention can
     appear, so this is where the resolver is asked. Same idempotency shape,
     and deliberately a separate job rather than an inline call: the scan's
     work is already recorded, and a competitor list that fails to load must
     not turn a successful scan into a retried one. */
  await enqueue({
    orgId: scope.orgId,
    name: "resolve_competitor_mentions",
    payload: { companyId },
    idempotencyKey: `competitors:${companyId}`,
  });
  await queuePersonReason(scope.orgId, companyId);

  return { recorded: true, companyCreated, companyId };
}

/**
 * Which events are "why now" material.
 *
 * Deliberately not all of them. A public complaint is real evidence about a
 * company and is not a reason to contact them this week; a technology adoption
 * is a fit signal rather than a timing one. §13 is about urgency, and widening
 * this set is how every company ends up with a trigger and the ranking stops
 * meaning anything.
 */
const TRIGGER_TYPES = new Set<string>([
  "funding",
  "hiring",
  "product_launch",
  "leadership_change",
  "expansion",
  "partnership",
  "acquisition",
  "regulatory",
  "layoffs",
]);

/**
 * Trigger strength from the extractor's confidence.
 *
 * A deliberately coarse mapping of three values onto three, not a formula. §51
 * records the combination rule as NOT DEFINED and warns against inventing one
 * and presenting it as the model's arithmetic — so this is stated as what it
 * is: how sure the extractor was that the event happened at all.
 */
export const TRIGGER_STRENGTH: Record<string, number> = { high: 80, medium: 55, low: 30 };

/** A signal becomes a trigger only when it is a stated fact, dated, and of a timed type (TRUST-003). */
export function makesTrigger(signal: Pick<ExtractedSignal, "kind" | "eventDate" | "eventType">): boolean {
  return signal.kind === "fact" && Boolean(signal.eventDate) && TRIGGER_TYPES.has(signal.eventType);
}
