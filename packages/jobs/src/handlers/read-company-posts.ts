/**
 * `read_company_posts` — what a company has announced on its own site.
 *
 * Huntloop heard of an announcement only when a source the workspace watches
 * reported it. Most are published on the company's own news page and nowhere
 * a small customer thinks to watch, so a company could say in public that it
 * was replacing the very thing the customer sells and "why now" would answer
 * that nothing had changed. In the 100-company test the best reasons were all
 * on the companies' own pages.
 *
 * ── How ──────────────────────────────────────────────────────────────────
 *
 * Asked for by `fetch_company_signals`, on its 48-hour cadence and only for
 * companies with a live opportunity. A job of its own, because reading a site
 * politely and then asking a model does not fit beside the job boards in one
 * function's time.
 *
 * The posts published since the last look go to `extract_signals` in one call,
 * the same task a watched feed goes through: it reports what happened, returns
 * nothing for a how-to article, and quotes the page. A new article about an
 * old event keeps the event's date.
 *
 * With no model available the posts themselves are kept, as what they are:
 * the company published this, on this day, at this address.
 */
import { must, mustSave, trySave } from "@huntloop/db/read";
import { extractSignals, type ExtractedSignal } from "@huntloop/ai";
import { AiUnavailable, runForOrg } from "../ai.ts";
import { hash } from "../extract.ts";
import { refusesExchange } from "../firewall.ts";
import { enqueue } from "../queue.ts";
import type { JobContext, JobOutcome } from "../registry.ts";
import { MAX_POSTS, readRecentPosts, urlKey, type CompanyPost, type RecentPosts, type RecentPostsOptions } from "../web/posts.ts";
import { boardBelongsTo } from "./fetch-company-signals.ts";
import { queuePersonReason } from "./refresh-person-reason.ts";
import { makesTrigger, TRIGGER_STRENGTH } from "./scan-source.ts";

/** How far back the first look goes. */
export const FIRST_LOOK_DAYS = 30;
/** Leaves the model its share of a one-minute function. */
const READ_BUDGET_MS = 20_000;
const DAY_MS = 86_400_000;
const FIELD = "own_post:";

type PostReader = (domain: string, options: RecentPostsOptions) => Promise<RecentPosts>;
let reader: PostReader = readRecentPosts;

/** For the test suite: answer site reads without the network. */
export function setPostReaderForTests(fake: PostReader | null): void {
  reader = fake ?? readRecentPosts;
}

export async function readCompanyPosts(ctx: JobContext): Promise<JobOutcome> {
  const { scope, payload, now } = ctx;
  const companyId = String(payload.companyId ?? "");
  if (!companyId) return { ok: false, permanent: true, error: "read_company_posts: no companyId in payload." };

  const { data: company, error } = await scope
    .select("companies", "id, origin, canonical_domain, name")
    .eq("id", companyId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) return { ok: false, error: `read_company_posts: ${error.message}` };
  if (!company) return { ok: true, result: { skipped: "the company no longer exists" } };

  /* Exchange firewall (0066): refused before a model or the company's own site is read. */
  const refused = refusesExchange("read_company_posts", company, "company");
  if (refused) return refused;

  const domain = String(company.canonical_domain ?? "");
  if (!domain) return { ok: true, result: { skipped: "no website on file" } };
  const name = String(company.name ?? "") || domain;

  /* Read before anything is paid for: unread, the same news would be bought and stored twice.
     Retired rows count, so what a person removed stays removed. */
  const { data: onFile } = await must<any>(
    scope.select("evidence", "source_url").eq("subject_type", "company").eq("subject_id", companyId).like("field", `${FIELD}%`).limit(500),
    "the announcements already on file",
  );
  const known = new Set(((onFile ?? []) as { source_url: string | null }[]).map((e) => urlKey(e.source_url ?? "")));

  const { posts, opened } = await reader(domain, { since: sinceOf(payload.since, now), now, known, budgetMs: READ_BUDGET_MS });
  if (!posts.length) return { ok: true, result: { opened, posts: 0 } };

  let signals: OwnSignal[];
  let unread: string | null = null;
  try {
    const run = await runForOrg(scope, extractSignals, postsDocument(domain, name, posts));
    signals = ownSignals(run.output, posts, { domain, name });
  } catch (e) {
    /* A failed call is tried again with the job. On the last try, and when
       there is no model at all, the posts are kept as they are. */
    const lastTry = ctx.job.attempts >= ctx.job.max_attempts;
    if (!(e instanceof AiUnavailable) && !lastTry) return { ok: false, error: `read_company_posts: ${e instanceof Error ? e.message : String(e)}` };
    unread = e instanceof Error ? e.message : String(e);
    signals = posts.map(publishedOnly);
  }
  if (!signals.length) return { ok: true, result: { opened, posts: posts.length, events: 0 } };

  const observedAt = new Date().toISOString();
  const seen = new Map<string, number>();
  let triggers = 0;
  for (const { signal, post } of signals) {
    const key = hash(urlKey(post.url)).slice(0, 16);
    const nth = seen.get(key) ?? 0;
    seen.set(key, nth + 1);
    const { data: evidence, error: evidenceError } = await scope
      .upsert(
        "evidence",
        {
          subject_type: "company",
          subject_id: companyId,
          claim: signal.description,
          kind: signal.kind,
          confidence: signal.confidence,
          reliability: signal.kind === "fact" ? "first_party" : "inferred",
          source_url: post.url,
          excerpt: signal.excerpt,
          observed_at: observedAt,
          event_date: signal.eventDate,
          field: `${FIELD}${key}:${nth}`,
        },
        // evidence_live_source_key_uidx (0032).
        { onConflict: "org_id,subject_type,subject_id,field,live_source_key", ignoreDuplicates: false },
      )
      .select("id")
      .maybeSingle();
    if (evidenceError) return { ok: false, error: `read_company_posts evidence: ${evidenceError.message}` };
    if (unread) continue;

    await trySave(
      scope.insert("source_events", {
        source_document_id: null,
        company_id: companyId,
        event_type: signal.eventType,
        event_date: signal.eventDate,
        description: signal.description,
        confidence: signal.confidence,
        kind: signal.kind,
        url: post.url,
      }),
      "an event a company announced",
    );
    if (makesTrigger(signal)) {
      await mustSave(
        scope.insert("company_triggers", {
          company_id: companyId,
          trigger_type: signal.eventType,
          event_date: signal.eventDate,
          strength: TRIGGER_STRENGTH[signal.confidence],
          evidence_id: evidence ? String((evidence as { id: unknown }).id) : null,
        }),
        "the news about a company",
      );
      triggers++;
    }
  }

  /* A watched source may have reported the same news. */
  await trySave(scope.rpc("merge_duplicate_evidence", { p_org: scope.orgId, p_subject_type: "company", p_subject: companyId }), "merging repeated news");

  /* New facts make the verdict, the competitor list and "why this person" out
     of date, exactly as news from a watched source does. */
  await enqueue({ orgId: scope.orgId, name: "score_opportunity", payload: { companyId }, idempotencyKey: `score:${companyId}` });
  await enqueue({ orgId: scope.orgId, name: "resolve_competitor_mentions", payload: { companyId }, idempotencyKey: `competitors:${companyId}` });
  await queuePersonReason(scope.orgId, companyId);

  return { ok: true, result: { opened, posts: posts.length, events: unread ? 0 : signals.length, triggers, ...(unread ? { extraction_skipped: unread } : {}) } };
}

/** The last look, a day or two earlier for posts dated to the day, and never further back than the first look goes. */
export function sinceOf(last: unknown, now: Date): Date {
  const first = now.getTime() - FIRST_LOOK_DAYS * DAY_MS;
  const at = typeof last === "string" ? Date.parse(last) : Number.NaN;
  return new Date(Number.isNaN(at) ? first : Math.max(first, at - 2 * DAY_MS));
}

const day = (iso: string) => iso.slice(0, 10);

/** The posts as one document, so a company costs one call however much it wrote. */
export function postsDocument(domain: string, name: string, posts: CompanyPost[]) {
  return {
    url: `https://${domain}/`,
    title: `Posts ${name} published on its own site (${domain})`,
    publishedAt: null,
    text: posts
      .slice(0, MAX_POSTS)
      .map((p) => `## ${p.title}\nPublished ${day(p.publishedAt)} by ${name}\n\n${p.text}`)
      .join("\n\n---\n\n"),
  };
}

export interface OwnSignal {
  signal: ExtractedSignal;
  post: CompanyPost;
}

const plain = (s: string) => s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();

/**
 * The events that are this company's, each with the post that says so.
 *
 * An event is placed by its quotation, so the citation is the page the words
 * are on. One about somebody else, with this company nowhere in it, is dropped:
 * a company's blog also reports on its market.
 */
export function ownSignals(signals: ExtractedSignal[], posts: CompanyPost[], company: { domain: string; name: string }): OwnSignal[] {
  const label = plain(company.domain.split(".")[0] ?? "");
  const names = [label, plain(company.name)].filter((n) => n.length >= 2);
  const out: OwnSignal[] = [];
  for (const signal of signals) {
    const about =
      signal.companyDomain === company.domain ||
      (signal.companyName !== null && boardBelongsTo(signal.companyName, company.domain, company.name)) ||
      names.some((n) => ` ${plain(signal.description).replace(/[^a-z0-9.]+/g, " ")} `.includes(` ${n} `));
    if (!about) continue;
    const quote = plain(signal.excerpt).slice(0, 120);
    const post = posts.find((p) => plain(`${p.title} ${p.text}`).includes(quote));
    if (!post) continue;
    /* An announcement with no date of its own happened when it was announced.
       A date still to come is the plan's, and the news is the announcement. */
    const dated = signal.eventDate && Date.parse(signal.eventDate) <= Date.parse(post.publishedAt) + DAY_MS ? signal.eventDate : null;
    out.push({ signal: { ...signal, eventDate: dated ?? (signal.kind === "fact" ? post.publishedAt : null) }, post });
  }
  return out;
}

/** Without a model: that it was published is all that is known, and it is a fact. */
function publishedOnly(post: CompanyPost): OwnSignal {
  return {
    post,
    signal: {
      eventType: "other",
      description: `Published “${post.title}” on its own site.`,
      companyName: null,
      companyDomain: null,
      eventDate: post.publishedAt,
      kind: "fact",
      confidence: "medium",
      excerpt: post.title,
    },
  };
}
