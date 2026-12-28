import "server-only";
import {
  describeProducts,
  isAiConfigured,
  mapBusiness,
  MAX_PRODUCTS_PER_CALL,
  withAiDeadline,
  type DescribedProduct,
  type MappedBusiness,
} from "@huntloop/ai";
import {
  BUSINESS_VERSION,
  businessStage,
  emptyBusiness,
  isLeased,
  isOutdated,
  MAX_DETAIL_TRIES,
  pendingProducts,
  productsFromMap,
  readBusiness,
  READING_LEASE_MS,
  type Business,
  type BusinessStage,
} from "@huntloop/db/business";
import { canonicalizeDomain } from "@huntloop/db/identity";
import { providerRenderer, readBusinessPages, readBusinessSite } from "@huntloop/jobs";
import { businessRow, changeBusiness, type BusinessRow } from "../data/business";
import { canSpend, currentViewer } from "../data/membership";
import { projectIdForOrg } from "../data/projects";
import { resolveDataSource } from "../data/source";
import { budgetRefusal, withinAiBudget } from "./budget";
import { runForScreen } from "./intake";

/**
 * Understanding the customer's own business, one step per request.
 *
 * A step is one of two things: read the site and list what it sells, or read
 * a few products' own pages and describe them. The screen asks for the next
 * step until none is left, so a site with fifteen products never has to fit
 * in one function, and a reading that was cut off carries on from there.
 */

/** Products read in one step: a few calls side by side, each small enough to end in time. */
const PER_CALL = Math.min(2, MAX_PRODUCTS_PER_CALL);
const CALLS = 4;
const PAGES_PER_PRODUCT = 2;
const UNREACHABLE = "Huntloop could not finish reading your products just now.";
const REFUSED = "The model declined to read this website.";

export type StepResult =
  | { ok: true; stage: BusinessStage; busy: boolean }
  | { ok: false; error: string };

export async function readNextStep(orgSlug: string, options: { again?: boolean; deadline: number }): Promise<StepResult> {
  const viewer = await currentViewer(orgSlug);
  if (!viewer || viewer.kind !== "member" || !canSpend(viewer)) return { ok: false, error: "Your role is read-only, so it cannot read the website." };
  if (!isAiConfigured()) return { ok: false, error: "AI isn't switched on yet, so Huntloop can't read the products." };
  const { db } = await resolveDataSource();
  if (!db) return { ok: false, error: "This deployment has no database connected." };
  const { orgId } = viewer;
  /* Asked before anything is claimed, so a used-up month is not a failed reading. */
  const allowance = await withinAiBudget(db, orgId);
  if (!allowance.allowed) return budgetRefusal(allowance);
  const projectId = await projectIdForOrg(db, orgId);

  /* Two tabs open on Home ask at once: one reads, the other waits. */
  const now = new Date();
  let busy = false;
  const claim = await changeBusiness(db, orgId, projectId, (row) => {
    const before = row.business ?? emptyBusiness();
    const current = options.again && !isLeased(before, now) ? withFreshTries(before) : before;
    busy = isLeased(before, now);
    const stage = businessStage(current);
    if (busy || stage === "ready" || stage === "failed") return null;
    return {
      business: {
        ...current,
        leaseUntil: new Date(now.getTime() + READING_LEASE_MS).toISOString(),
        error: null,
        /* Counted when it starts, so a run the platform killed counts too. */
        tries: stage === "none" ? current.tries + 1 : current.tries,
      },
    };
  });
  if (!claim.ok) {
    if (claim.reason === "gone") return { ok: false, error: "Connect your website first." };
    if (claim.reason === "error") return { ok: false, error: `The reading could not be saved: ${claim.error}` };
    if (claim.reason === "busy" || busy) return { ok: true, stage: "none", busy: true };
    const row = await businessRow(db, orgId, projectId);
    return { ok: true, stage: businessStage(row?.business ?? null), busy: false };
  }

  const { row, business } = claim;
  /** Writes only onto the reading that was claimed: a newer one starts over. */
  const save = (change: (b: Business, row: BusinessRow) => { business: Business; columns?: Record<string, unknown> }) =>
    changeBusiness(db, orgId, projectId, (latest) =>
      latest.id !== row.id || latest.researchedAt !== row.researchedAt || !latest.business ? null : change(latest.business, latest),
    );

  try {
    const outcome = await withAiDeadline(options.deadline, () =>
      business.overview && !isOutdated(business) ? describeStep(orgSlug, orgId, row, business) : mapStep(orgSlug, orgId, row),
    );
    if (!outcome.ok) {
      await save((b) => ({ business: { ...b, leaseUntil: null, error: outcome.error, tries: outcome.counts ? b.tries : Math.max(0, b.tries - 1) } }));
      return { ok: false, error: outcome.error };
    }
    const saved = await save(outcome.apply);
    if (!saved.ok) {
      if (saved.reason === "error") return { ok: false, error: `The reading could not be saved: ${saved.error}` };
      return { ok: true, stage: "none", busy: true };
    }
    return { ok: true, stage: businessStage(saved.business), busy: false };
  } catch (error) {
    console.error(`readNextStep(${orgSlug}): ${error instanceof Error ? error.message : String(error)}`);
    await save((b) => ({ business: { ...b, leaseUntil: null, error: UNREACHABLE } }));
    return { ok: false, error: UNREACHABLE };
  }
}

function withFreshTries(b: Business): Business {
  return { ...b, tries: 0, products: b.products.map((p) => (p.details || p.edited ? p : { ...p, tries: 0 })) };
}

type Step =
  | { ok: true; apply: (b: Business, row: BusinessRow) => { business: Business; columns?: Record<string, unknown> } }
  /** `counts`: it was tried and failed, rather than refused before it started. */
  | { ok: false; error: string; counts: boolean };

const readOptions = (orgId: string) => ({ render: providerRenderer({ orgId, entity: null }) });

async function mapStep(orgSlug: string, orgId: string, row: BusinessRow): Promise<Step> {
  const domain = canonicalizeDomain(row.website);
  if (!domain) return { ok: false, error: "That website address can't be read.", counts: true };
  const site = await readBusinessSite(domain, readOptions(orgId));
  const run = await runForScreen(
    orgSlug,
    "map_business",
    mapBusiness,
    { companyName: row.companyName, url: row.website, pages: site.pages, links: site.links },
    REFUSED,
    false,
    UNREACHABLE,
  );
  if (!run.ok) return { ok: false, error: run.error, counts: run.kind !== "rate_limited" };
  if (!run.live) return { ok: false, error: UNREACHABLE, counts: false };
  return { ok: true, apply: (b, latest) => ({ business: withMap(b, run.output, new Date()), columns: plainColumns(latest, run.output) }) };
}

export function withMap(b: Business, map: MappedBusiness, now: Date): Business {
  return { ...b, version: BUSINESS_VERSION, overview: map.overview, products: productsFromMap(map.products, b), readAt: now.toISOString(), leaseUntil: null, error: null };
}

/**
 * The product's own sentence and reason to buy, in the plain version, where
 * they are still exactly what a reading wrote. Anything a person has touched
 * stays as they left it.
 */
export function plainColumns(row: Pick<BusinessRow, "description" | "valueProps" | "research">, map: MappedBusiness): Record<string, unknown> {
  const findings = Array.isArray(row.research.findings) ? (row.research.findings as Record<string, unknown>[]) : [];
  const first = (field: string) => {
    const f = findings.find((x) => x?.field === field && x.kind !== "unknown");
    return typeof f?.value === "string" ? f.value.trim() : "";
  };
  const before = readBusiness(row.research)?.overview;
  const columns: Record<string, unknown> = {};
  if (map.overview.sells && [first("sells"), before?.sells].includes(row.description ?? "")) columns.description = map.overview.sells;
  if (map.overview.problem && row.valueProps.length <= 1 && [first("problem"), before?.problem].includes(row.valueProps[0] ?? "")) columns.value_props = [map.overview.problem];
  return columns;
}

async function describeStep(orgSlug: string, orgId: string, row: BusinessRow, business: Business): Promise<Step> {
  const domain = canonicalizeDomain(row.website) ?? "";
  const batch = pendingProducts(business).slice(0, PER_CALL * CALLS);
  const pagesOf = (p: { pages: string[] }) => (p.pages.length ? p.pages.slice(0, PAGES_PER_PRODUCT) : [`https://${domain}/`]);
  /* A site is read at its own pace, about a page a second, so time can run out:
     each product's main page goes before anybody's second one. */
  const queue = Array.from({ length: PAGES_PER_PRODUCT }, (_, i) => batch.flatMap((p) => pagesOf(p)[i] ?? [])).flat();
  const pages = await readBusinessPages(domain, queue, { ...readOptions(orgId), budgetMs: 16_000 });
  const groups = describeGroups(batch, (p) => pagesOf(p).some((url) => pages.some((page) => page.requested === url)), PER_CALL);
  const runs = await Promise.all(
    groups.map((group) => {
      const wanted = new Set(group.flatMap(pagesOf));
      return runForScreen(
        orgSlug,
        "describe_products",
        describeProducts,
        {
          companyName: row.companyName,
          url: row.website,
          summary: business.overview?.summary ?? "",
          others: business.products.filter((p) => !group.includes(p)).map((p) => `${p.name}: ${p.oneLine || p.category}`),
          products: group.map((p) => ({ name: p.name, oneLine: p.oneLine, pages: pagesOf(p) })),
          pages: pages.filter((p) => wanted.has(p.requested)),
        },
        REFUSED,
        false,
        UNREACHABLE,
      );
    }),
  );

  const described = runs.flatMap((r) => (r.ok && r.live ? r.output : []));
  /* Refused by a limit before it ran: not the product's fault, so not a try. */
  const untried = new Set(groups.flatMap((g, i) => (!runs[i]!.ok && (runs[i] as { kind?: string }).kind === "rate_limited" ? g.map((p) => p.id) : [])));
  const tried = new Set(batch.map((p) => p.id).filter((id) => !untried.has(id)));
  const refused = runs.find((r) => !r.ok);
  if (!described.length && refused && !refused.ok) {
    return tried.size
      ? { ok: true, apply: (b) => ({ business: { ...withDescribed(b, [], tried), error: refused.error } }) }
      : { ok: false, error: refused.error, counts: false };
  }
  return { ok: true, apply: (b) => ({ business: withDescribed(b, described, tried) }) };
}

/**
 * Who is described together in this step. A product none of whose pages came
 * is left for the next try: written up from the summary alone it would look
 * finished and say little. On its last try it goes in a group of its own,
 * with no pages, and then the model reads them itself.
 */
export function describeGroups<T extends { tries: number }>(batch: readonly T[], wasRead: (p: T) => boolean, size: number): T[][] {
  const split = (list: T[]) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
  return [...split(batch.filter(wasRead)), ...split(batch.filter((p) => !wasRead(p) && p.tries + 1 >= MAX_DETAIL_TRIES))];
}

/** A product somebody corrected while it was being read keeps their words. */
export function withDescribed(b: Business, described: readonly DescribedProduct[], tried: ReadonlySet<string>): Business {
  const byName = new Map(described.map((d) => [d.name, d]));
  return {
    ...b,
    leaseUntil: null,
    error: null,
    products: b.products.map((p) => {
      if (p.edited || !tried.has(p.id)) return p;
      const d = byName.get(p.name);
      return { ...p, tries: p.tries + 1, ...(d ? { oneLine: d.oneLine, details: d.details, outdated: false } : {}) };
    }),
  };
}
