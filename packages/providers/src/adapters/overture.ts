/**
 * Overture Maps: businesses in a city, from open data. No key, no vendor, no
 * charge, on with `HUNTLOOP_OPEN_PLACES=on`.
 *
 * Overture publishes tens of millions of places a month (Meta, Microsoft,
 * Foursquare and others) as files anyone may read, under CDLA-Permissive-2.0
 * and Apache-2.0: commercial use and keeping a copy are both allowed, with the
 * source named (NOTICE). It is the opposite of a map vendor's API, whose terms
 * forbid a saved list.
 *
 * ── How a search reads a 750 MB file ─────────────────────────────────────
 *
 * It doesn't. The index says which file covers the box, the file's footer says
 * which blocks of it do, and only the columns compared are fetched for those:
 * about 600 KB a block. A page reads blocks until it has enough or its time is
 * up, and the cursor is the place it stopped, so the next page carries on.
 *
 * ── What it cannot do ────────────────────────────────────────────────────
 *
 * It needs a city: `accepts` says no to a country, a head count or a
 * technology, and the next provider is asked instead. It knows nothing about
 * size, funding or people. And only businesses with a website of their own
 * are returned, because a domain is what keeps one company one row; a shop
 * known only by its Facebook page is skipped.
 *
 * Phone numbers and email addresses in the data are not read. For a small
 * business they are often a person's own.
 */
import { asyncBufferFromUrl, parquetMetadataAsync, parquetReadObjects, type AsyncBuffer, type FileMetaData } from "hyparquet";
import { compressors } from "hyparquet-compressors";
import { canonicalizeDomain } from "@huntloop/db/identity";
import { GENERIC, says, stem, wordsOf } from "@huntloop/db/fit";
import { ProviderError, type CompanySearchQuery, type CompanySearchResult, type ProviderAdapter, type ProviderCompany, type RawCall } from "../contract.ts";
import { cityBox, countryName, type Box } from "../places.ts";

const NAME = "overture";
const INDEX = "https://stac.overturemaps.org/catalog.json";
/** Files come only from Overture's own bucket, whatever the index says. */
const FILE_HOST = "overturemaps-us-west-2.s3.us-west-2.amazonaws.com";
/** A page stops starting new blocks after this. One block takes about two seconds. */
const PAGE_MS = 7_000;
/** Overture's own confidence that the place exists. Below this, half are gone or wrong. */
const MIN_CONFIDENCE = 0.5;
const COLUMNS = ["id", "names", "basic_category", "taxonomy", "confidence", "websites", "addresses", "bbox", "operating_status"];

interface PlaceRow {
  id: string;
  names: { primary?: string | null } | null;
  basic_category: string | null;
  taxonomy: { primary?: string | null; hierarchy?: string[] | null } | null;
  confidence: number | null;
  websites: string[] | null;
  addresses: { locality?: string | null; country?: string | null }[] | null;
  bbox: { xmin: number; ymin: number };
  operating_status: string | null;
}

interface PlaceFile {
  url: string;
  bytes: number;
  bbox: [number, number, number, number];
}

async function json(url: string): Promise<Record<string, unknown>> {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new ProviderError(NAME, `Overture's index answered ${response.status}.`, { httpStatus: response.status, retryable: response.status >= 500 });
  return (await response.json()) as Record<string, unknown>;
}

/* Kept for the life of the process: a release changes once a month. */
let files: { at: number; release: string; list: PlaceFile[] } | null = null;
const footers = new Map<string, { file: AsyncBuffer; metadata: FileMetaData }>();
const INDEX_MS = 24 * 3600_000;

export function resetOvertureForTests(): void {
  files = null;
  footers.clear();
}

const links = (doc: Record<string, unknown>, rel: string) =>
  ((doc.links ?? []) as { rel: string; href: string }[]).filter((l) => l.rel === rel).map((l) => l.href);

async function placeFiles(): Promise<{ release: string; list: PlaceFile[] }> {
  if (files && Date.now() - files.at < INDEX_MS) return files;
  const catalog = await json(INDEX);
  const release = typeof catalog.latest === "string" ? catalog.latest : (links(catalog, "child").map((h) => /(\d{4}-\d\d-\d\d\.\d+)/.exec(h)?.[1] ?? "").sort().at(-1) ?? "");
  if (!/^\d{4}-\d\d-\d\d\.\d+$/.test(release)) throw new ProviderError(NAME, "Overture's index names no release.", { httpStatus: 200, retryable: false });
  const root = `https://stac.overturemaps.org/${release}/places/place/collection.json`;
  const items = links(await json(root), "item").map((href) => new URL(href, root)).filter((u) => u.host === "stac.overturemaps.org");
  const list: PlaceFile[] = [];
  for (const item of await Promise.all(items.map((u) => json(u.href)))) {
    const assets = Object.values((item.assets ?? {}) as Record<string, { href?: string; "file:size"?: number }>);
    const asset = assets.find((a) => {
      try {
        return new URL(a.href ?? "").host === FILE_HOST;
      } catch {
        return false;
      }
    });
    const bbox = item.bbox as PlaceFile["bbox"] | undefined;
    if (asset?.href && asset["file:size"] && bbox?.length === 4) list.push({ url: asset.href, bytes: asset["file:size"], bbox });
  }
  if (!list.length) throw new ProviderError(NAME, "Overture's index lists no place files this reader understands.", { httpStatus: 200, retryable: false });
  list.sort((a, b) => a.url.localeCompare(b.url));
  files = { at: Date.now(), release, list };
  return files;
}

async function open(file: PlaceFile): Promise<{ file: AsyncBuffer; metadata: FileMetaData }> {
  const known = footers.get(file.url);
  if (known) return known;
  const buffer = await asyncBufferFromUrl({ url: file.url, byteLength: file.bytes });
  /* The footer is about 1.6 MB; asking for it in one go saves a round trip. */
  const metadata = await parquetMetadataAsync(buffer, { initialFetchSize: 2 * 1024 * 1024 });
  const opened = { file: buffer, metadata };
  footers.set(file.url, opened);
  return opened;
}

/** The blocks of a file that touch the box, as row ranges. */
export function blocksIn(metadata: FileMetaData, box: Box): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  let at = 0;
  for (const group of metadata.row_groups) {
    const rows = Number(group.num_rows);
    const bound = (path: string, side: "min_value" | "max_value") => {
      const column = group.columns.find((c) => c.meta_data?.path_in_schema.join(".") === path);
      const value = column?.meta_data?.statistics?.[side];
      return typeof value === "number" ? value : null;
    };
    const [x0, x1, y0, y1] = [bound("bbox.xmin", "min_value"), bound("bbox.xmax", "max_value"), bound("bbox.ymin", "min_value"), bound("bbox.ymax", "max_value")];
    /* A block with no bounds might hold anything, so it is read. */
    const misses = (x0 !== null && x0 > box.east) || (x1 !== null && x1 < box.west) || (y0 !== null && y0 > box.north) || (y1 !== null && y1 < box.south);
    if (!misses) out.push({ start: at, end: at + rows });
    at += rows;
  }
  return out;
}

/**
 * A search word's family in the category: "dentists" is filed under "dental
 * clinic" and "general dentistry". Only for categories, which come from a fixed
 * list; a name has to say the word itself.
 */
export function inCategory(category: readonly string[], term: string): boolean {
  const wanted = wordsOf(term).filter((w) => !GENERIC.has(w)).map(stem).filter((w) => w.length >= 5);
  /* The shared start must also cover most of the searched word: "dentist"
     and "dental" share 4 of 7, but "auditorium" and "audio" share 4 of 10, and
     the second sent "auditorium seating" to music shops (18 Dec live run). */
  return (
    wanted.length > 0 &&
    wanted.every((w) =>
      category.some((c) => {
        const n = shared(w, c);
        return c.length >= 5 && n >= Math.max(4, Math.min(w.length, c.length) * 0.6) && n >= w.length * 0.55;
      }),
    )
  );
}

/** Words that make a term a kind of product rather than a trade: "accounting software" is not an accountant. */
const PRODUCT_HEADS = new Set(["software", "app", "apps", "saas", "platform", "platforms"]);
/** What a software maker's category or name says, as stems. */
const SOFTWARE_WORDS = new Set(["software", "computer", "technology", "information", "internet", "it", "app", "saas", "web", "develop", "development", "programm"]);

/**
 * A product term needs a software-shaped place. The product word is generic
 * (it is dropped before matching), so without this "accounting software"
 * matched every accountant in town (18 Dec live run).
 */
export function wantsSoftware(term: string): boolean {
  return wordsOf(term).some((w) => PRODUCT_HEADS.has(w));
}

function looksLikeSoftware(words: readonly string[]): boolean {
  return words.some((w) => SOFTWARE_WORDS.has(w) || SOFTWARE_WORDS.has(stem(w)));
}

function shared(a: string, b: string): number {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return i;
}

const readable = (category: string | null | undefined) => (category ? category.replace(/_/g, " ") : null);

/** A place as a company, or null when it is not one this search wants. */
export function placeCompany(row: PlaceRow, box: Box, terms: readonly string[]): ProviderCompany | null {
  if (row.bbox.xmin < box.west || row.bbox.xmin > box.east || row.bbox.ymin < box.south || row.bbox.ymin > box.north) return null;
  if ((row.confidence ?? 0) < MIN_CONFIDENCE || /closed/i.test(row.operating_status ?? "")) return null;
  const name = row.names?.primary?.trim();
  if (!name) return null;
  const kinds = [row.taxonomy?.primary, row.basic_category, ...(row.taxonomy?.hierarchy ?? [])].map(readable).filter((k): k is string => Boolean(k));
  const text = new Set(wordsOf(`${name} ${kinds.join(" ")}`).map(stem));
  const category = wordsOf(kinds.join(" ")).map(stem);
  const softwareish = looksLikeSoftware(wordsOf(`${name} ${kinds.join(" ")}`));
  if (!terms.some((t) => (says(text, t) || inCategory(category, t)) && (!wantsSoftware(t) || softwareish))) return null;
  const website = row.websites?.find((w) => canonicalizeDomain(w)) ?? null;
  const domain = canonicalizeDomain(website);
  if (!domain) return null;
  const address = row.addresses?.[0];
  return {
    providerId: row.id,
    name: name.slice(0, 200),
    domain,
    website,
    description: null,
    industry: readable(row.taxonomy?.primary) ?? readable(row.basic_category),
    employeeCount: null,
    revenueBand: null,
    country: countryName(address?.country ?? box.country),
    /* Its own town, which may be a suburb of the city asked for. */
    region: address?.locality?.trim() || box.city,
    city: null,
    foundedYear: null,
    linkedinUrl: null,
    technologies: [],
    funding: null,
    raw: null,
  };
}

const termsOf = (q: CompanySearchQuery) => [...new Set([...q.keywords, ...q.industries].map((t) => t.trim()).filter(Boolean))];
const boxesOf = (q: CompanySearchQuery) => q.locations.map(cityBox);

/** `release|place|file|row`: where the next page starts. */
function readCursor(cursor: string | null | undefined, release: string): { place: number; file: number; row: number } {
  const [r, place, file, row] = (cursor ?? "").split("|");
  const n = [place, file, row].map(Number);
  /* A new release has new files, so an old position means nothing in it: start again. */
  return r === release && n.every((v) => Number.isInteger(v) && v >= 0) ? { place: n[0]!, file: n[1]!, row: n[2]! } : { place: 0, file: 0, row: 0 };
}

export function overtureAdapter(now: () => number = Date.now): ProviderAdapter {
  return {
    name: NAME,
    capabilities: ["company.search"],
    credits: { "company.search": 0 },

    /** Only what open map data can answer: what a business is, in cities we can place. */
    accepts(q) {
      return (
        !q.name &&
        termsOf(q).length > 0 &&
        q.locations.length > 0 &&
        boxesOf(q).every(Boolean) &&
        q.employeeMin === null &&
        q.employeeMax === null &&
        q.revenueBands.length === 0 &&
        q.technologies.length === 0
      );
    },
    needs: "Open map data needs a city, like “Delhi, India”, and can't filter by size, revenue or technology.",

    async verifyCredentials() {
      try {
        const { release, list } = await placeFiles();
        return { ok: true, detail: `Overture release ${release}, ${list.length} files. No key is needed.` };
      } catch (e) {
        return { ok: false, detail: e instanceof Error ? e.message : String(e) };
      }
    },

    async searchCompanies(query: CompanySearchQuery): Promise<RawCall<CompanySearchResult>> {
      const started = now();
      const terms = termsOf(query);
      const boxes = boxesOf(query).filter((b): b is Box => b !== null);
      const skip = new Set(query.excludeDomains.map((d) => canonicalizeDomain(d)).filter(Boolean));
      const { release, list } = await placeFiles();
      const at = readCursor(query.cursor, release);
      const items: ProviderCompany[] = [];
      const seen = new Set<string>();
      const page = (next: { place: number; file: number; row: number } | null): RawCall<CompanySearchResult> => ({
        data: {
          items,
          /* Unknown until every block is read, so never claimed. */
          total: null,
          cursor: next ? [release, next.place, next.file, next.row].join("|") : null,
          partial: next !== null,
        },
        credits: 0,
        httpStatus: 200,
        partial: next !== null,
      });

      let blocksRead = 0;
      for (let place = at.place; place < boxes.length; place++) {
        const box = boxes[place]!;
        for (let f = place === at.place ? at.file : 0; f < list.length; f++) {
          const file = list[f]!;
          const [w, s, e, n] = file.bbox;
          if (w > box.east || e < box.west || s > box.north || n < box.south) continue;
          const { file: buffer, metadata } = await open(file);
          const from = place === at.place && f === at.file ? at.row : 0;
          for (const block of blocksIn(metadata, box)) {
            if (block.end <= from) continue;
            /* At least one block a page, or a slow line would never move on. */
            if (blocksRead > 0 && now() - started > PAGE_MS) return page({ place, file: f, row: Math.max(block.start, from) });
            const rows = (await parquetReadObjects({ file: buffer, metadata, compressors, columns: COLUMNS, rowStart: Math.max(block.start, from), rowEnd: block.end })) as unknown as PlaceRow[];
            blocksRead++;
            for (const [i, row] of rows.entries()) {
              const company = placeCompany(row, box, terms);
              if (!company || seen.has(company.domain!) || skip.has(company.domain!)) continue;
              seen.add(company.domain!);
              items.push(company);
              if (items.length >= query.limit) return page({ place, file: f, row: Math.max(block.start, from) + i + 1 });
            }
          }
        }
      }
      return page(null);
    },
  };
}
