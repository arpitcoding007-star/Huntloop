/**
 * Open map data: which searches it takes, how a place becomes a company, and
 * what is left out. No network; the reader itself was checked against a live
 * release (docs/operations/low-cost.md).
 *
 *   node --experimental-strip-types packages/providers/scripts/verify-overture.ts
 */
import type { FileMetaData } from "hyparquet";
import { blocksIn, inCategory, overtureAdapter, placeCompany, resetOvertureForTests } from "../src/adapters/overture.ts";
import type { CompanySearchQuery } from "../src/contract.ts";
import { ProviderRefused, resetRegistryForTests, searchCompanies } from "../src/index.ts";
import { cityBox } from "../src/places.ts";

let checks = 0;
let failures = 0;
function expect(label: string, ok: boolean, detail?: unknown) {
  checks++;
  if (!ok) {
    failures++;
    console.log(`  ✗ ${label}${detail === undefined ? "" : `\n      ${JSON.stringify(detail)}`}`);
  } else console.log(`  ✓ ${label}`);
}
const query = (q: Partial<CompanySearchQuery>): CompanySearchQuery => ({
  keywords: ["Dentists"], industries: [], locations: ["Austin, Texas"], employeeMin: null, employeeMax: null, revenueBands: [], technologies: [], excludeDomains: [], cursor: null, limit: 25, ...q,
});

console.log("\nplaces: a name to a box");
expect("a city in the country named", cityBox("Delhi, India")?.country === "IN" && cityBox("Delhi, India")?.city === "Delhi");
expect("the best-known city of a name", cityBox("Austin, Texas")?.country === "US" && cityBox("San Francisco")?.country === "US");
expect("the other of that name, when the country says so", cityBox("San Francisco, Argentina")?.country === "AR");
expect("names people still use, and accents", cityBox("Bangalore")?.city === "Bengaluru" && cityBox("New York")?.country === "US" && cityBox("São Paulo, Brazil")?.country === "BR");
expect("a country or a continent is not a city", [cityBox("Germany"), cityBox("Europe"), cityBox("India"), cityBox("Global")].every((b) => b === null));
expect("nor is a name it does not know", cityBox("Nowhereville, France") === null);

console.log("\noverture: what it takes");
const adapter = overtureAdapter();
expect("a kind of business in a city", adapter.accepts!(query({})));
expect("not a country", !adapter.accepts!(query({ locations: ["Germany"] })));
expect("not a list where one place is not a city: the search would be half done", !adapter.accepts!(query({ locations: ["Austin, Texas", "Germany"] })));
expect("not a size, a technology, or no subject at all", [query({ employeeMin: 10 }), query({ technologies: ["Shopify"] }), query({ keywords: [] })].every((q) => !adapter.accepts!(q)));
expect("and it costs no credit", adapter.credits?.["company.search"] === 0);

console.log("\noverture: a place as a company");
const box = cityBox("Austin, Texas")!;
const row = (o: object = {}) =>
  ({
    id: "p1", names: { primary: "Oak Hill Family" }, basic_category: "dental_clinic", taxonomy: { primary: "general_dentistry", hierarchy: ["health_care", "dental_clinic"] },
    confidence: 0.9, websites: ["https://www.oakhill.example/contact"], addresses: [{ locality: "Bee Cave", country: "US" }], bbox: { xmin: -97.8, ymin: 30.25 }, operating_status: "open", ...o,
  }) as never;
const made = placeCompany(row(), box, ["Dentists"]);
expect("keeps its own town and site", made?.domain === "oakhill.example" && made.region === "Bee Cave" && made.country === "United States" && made.industry === "general dentistry", made);
expect("claims no size, description or people", made?.employeeCount === null && made.description === null && made.raw === null);
expect("a page on a social site is not a website of its own", placeCompany(row({ websites: ["https://www.facebook.com/oakhill"] }), box, ["Dentists"]) === null);
expect("closed, doubtful or outside the city is left out", [row({ operating_status: "permanently_closed" }), row({ confidence: 0.2 }), row({ bbox: { xmin: -80, ymin: 30.25 } })].every((r) => placeCompany(r, box, ["Dentists"]) === null));
expect("a different trade is left out", placeCompany(row(), box, ["Restaurants"]) === null);
expect("a word's family counts in the category", inCategory(["dental", "clinic"], "Dentists") && !inCategory(["restaurant"], "Rest homes") && !inCategory(["store"], "Store"));
/* 18 Dec 2026 live run: two kinds of false match, both seen in real data. */
const music = row({ names: { primary: "Kordz Musical" }, basic_category: "musical_instrument_store", taxonomy: { primary: "musical_instrument_store", hierarchy: ["retail", "audio_visual_equipment_store", "musical_instrument_store"] } });
expect("a word sharing only its first letters is not family: auditorium seating is not a music shop", placeCompany(music, box, ["auditorium seating", "cinema seating"]) === null && !inCategory(["audio", "visual"], "auditorium"));
const hall = row({ names: { primary: "Epicentre" }, basic_category: "auditorium", taxonomy: { primary: "auditorium", hierarchy: ["arts_and_entertainment", "auditorium"] } });
expect("while an auditorium is still found by its own word", placeCompany(hall, box, ["auditorium seating"]) !== null);
const accountants = row({ names: { primary: "Mehta & Co Chartered Accountants" }, basic_category: "accountant", taxonomy: { primary: "accountant", hierarchy: ["professional_services", "accountant"] } });
expect("accounting software is not an accountant", placeCompany(accountants, box, ["accounting software"]) === null);
expect("but an accountant is still an accountant", placeCompany(accountants, box, ["accountants"]) !== null);
const maker = row({ names: { primary: "Ledgerly Accounting Software" }, basic_category: "software_development", taxonomy: { primary: "software_development", hierarchy: ["professional_services", "information_technology_company", "software_development"] } });
expect("and a software maker that says accounting is found", placeCompany(maker, box, ["accounting software"]) !== null);
expect("a dentist search still finds a dental clinic", placeCompany(row(), box, ["Dentists"]) !== null);

console.log("\noverture: which blocks of a file are read");
const group = (w: number | null, e: number, s: number, n: number) => ({
  num_rows: 100n,
  columns: ([["bbox.xmin", { min_value: w }], ["bbox.xmax", { max_value: e }], ["bbox.ymin", { min_value: s }], ["bbox.ymax", { max_value: n }]] as const).map(([path, statistics]) => ({
    meta_data: { path_in_schema: path.split("."), statistics: w === null ? undefined : statistics },
  })),
});
const blocks = blocksIn({ row_groups: [group(-100, -99, 30, 31), group(-98, -97, 30, 31), group(null, 0, 0, 0)] } as unknown as FileMetaData, box);
expect("only those that touch the box, and any with no bounds", JSON.stringify(blocks) === JSON.stringify([{ start: 100, end: 200 }, { start: 200, end: 300 }]), blocks);

console.log("\nrouting: free first, then the next, never a silent nothing");
{
  const saved = { open: process.env.HUNTLOOP_OPEN_PLACES, apollo: process.env.APOLLO_API_KEY };
  const realFetch = globalThis.fetch;
  const hosts: string[] = [];
  const table = new Proxy({}, { get: (_t, key) => (key === "then" ? (done: (v: unknown) => unknown) => Promise.resolve({ data: null, error: null }).then(done) : () => table) }) as never;
  const db = { from: () => table, rpc: async () => ({ data: [{ allowed: true, used: 0, limit: null }], error: null }) } as never;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    hosts.push(new URL(String(input)).host);
    return new Response(JSON.stringify({ organizations: [], pagination: { total_entries: 0, total_pages: 0 } }), { status: 200 });
  }) as typeof fetch;

  process.env.HUNTLOOP_OPEN_PLACES = "on";
  delete process.env.APOLLO_API_KEY;
  resetRegistryForTests();
  try {
    await searchCompanies({ db, orgId: "o" }, query({ locations: ["Germany"] }));
    expect("with nothing that can answer, it is refused", false);
  } catch (e) {
    expect("with nothing that can answer, it is refused, and says what is needed", e instanceof ProviderRefused && e.meta.refusal === "capability_unsupported" && /needs a city/.test(e.message), String(e));
  }
  expect("without a request", hosts.length === 0, hosts);

  process.env.APOLLO_API_KEY = "k";
  resetRegistryForTests();
  const other = await searchCompanies({ db, orgId: "o" }, query({ locations: ["Germany"] }));
  expect("a search it cannot take goes to the next provider", other.meta.provider === "apollo" && hosts.every((h) => h === "api.apollo.io"), hosts);

  hosts.length = 0;
  resetOvertureForTests();
  await searchCompanies({ db, orgId: "o" }, query({})).catch(() => undefined);
  expect("one it can take is asked of open data first", hosts[0] === "stac.overturemaps.org", hosts);

  globalThis.fetch = realFetch;
  for (const [k, v] of [["HUNTLOOP_OPEN_PLACES", saved.open], ["APOLLO_API_KEY", saved.apollo]] as const) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  resetRegistryForTests();
}

console.log(`\n${failures === 0 ? "PASS" : "FAIL"} — ${checks - failures}/${checks} checks passed\n`);
process.exit(failures === 0 ? 0 : 1);
