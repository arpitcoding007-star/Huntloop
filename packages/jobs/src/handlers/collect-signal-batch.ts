/**
 * `collect_signal_batch` — the second half of a batched scan (plan P1-5).
 *
 * `scan_source` with HUNTLOOP_AI_BATCH=on submits a feed's new documents to
 * the Batch API (half price) and enqueues this. Each run asks whether the
 * batch has ended. While it has not, this re-queues itself with a longer wait;
 * once it has, every result goes through `extract_signals`' own parse and
 * `recordSignal`, exactly as a direct scan records them, and every run row is
 * settled at the batched price.
 *
 * A batch that never ends (the API expires them after 24 hours) settles its
 * runs as failed, so nothing is left "started" with spend held.
 */
import { trySave } from "@huntloop/db/read";
import { anthropicBatchApi, collectBatch, extractSignals } from "@huntloop/ai";
import { settleForOrgBatch } from "../ai.ts";
import { enqueue } from "../queue.ts";
import type { JobContext, JobOutcome } from "../registry.ts";
import { recordSignal, type SignalBatchDoc } from "./scan-source.ts";

/** Waits between looks: 5, 10, 20, 40 minutes, then hourly. */
function nextWait(polls: number): number {
  return Math.min(60, 5 * 2 ** Math.min(polls, 4)) * 60_000;
}
/** The API expires a batch at 24 hours; past this, stop asking. */
const GIVE_UP_AFTER_MS = 26 * 60 * 60_000;

export async function collectSignalBatch(ctx: JobContext): Promise<JobOutcome> {
  const { scope, payload } = ctx;
  const batchId = String(payload.batchId ?? "");
  const sourceId = String(payload.sourceId ?? "");
  const submittedAt = Number(payload.submittedAt ?? 0);
  const polls = Number(payload.polls ?? 0);
  const docs = (Array.isArray(payload.docs) ? payload.docs : []) as SignalBatchDoc[];
  if (!batchId || !sourceId || !docs.length) {
    return { ok: false, permanent: true, error: "collect_signal_batch: payload needs batchId, sourceId and docs." };
  }

  const results = await collectBatch(anthropicBatchApi(), batchId);
  if (!results) {
    if (Date.now() - submittedAt < GIVE_UP_AFTER_MS) {
      await enqueue({
        orgId: scope.orgId,
        name: "collect_signal_batch",
        payload: { ...payload, polls: polls + 1 },
        runAt: new Date(Date.now() + nextWait(polls + 1)),
        idempotencyKey: `batch:${batchId}:${polls + 1}`,
        maxAttempts: 3,
      });
      return { ok: true, result: { batch_id: batchId, status: "in_progress", polls: polls + 1 } };
    }
  }

  let events = 0;
  let companies = 0;
  let failed = 0;
  const touched = new Set<string>();
  for (const doc of docs) {
    const input = { url: doc.url, title: doc.title, publishedAt: doc.publishedAt, text: doc.text };
    try {
      const signals = await settleForOrgBatch(scope, extractSignals, input, doc, submittedAt, results?.get(doc.customId));
      for (const signal of signals) {
        const resolved = await recordSignal(ctx, sourceId, doc.docId, doc.url, signal);
        if (resolved.recorded) events++;
        if (resolved.companyCreated) companies++;
        if (resolved.companyId) touched.add(resolved.companyId);
      }
    } catch (e) {
      failed++;
      await trySave(
        scope.rpc("record_source_failure", { p_source: sourceId, p_error: e instanceof Error ? e.message : String(e) }),
        "why a source failed",
      );
    }
  }

  /* Same tidy-up a direct scan does once its documents have landed (EVD-02). */
  for (const companyId of touched) {
    await trySave(
      scope.rpc("merge_duplicate_evidence", { p_org: scope.orgId, p_subject_type: "company", p_subject: companyId }),
      "merging repeated evidence",
    );
  }

  return {
    ok: true,
    result: { batch_id: batchId, status: results ? "ended" : "abandoned", documents: docs.length, events, companies, failed },
  };
}
