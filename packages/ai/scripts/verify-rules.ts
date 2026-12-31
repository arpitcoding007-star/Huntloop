/**
 * The rule-based replacements for model tasks (plan P1-3), checked with no
 * API call. Runs in `npm test`.
 *
 *   node --experimental-strip-types packages/ai/scripts/verify-rules.ts
 */
import { categoryOf, directionOf, parseIntake, summaryOf } from "../src/intake-parse.ts";
import { recommendFromCatalog, SOURCE_CATALOG } from "../src/source-catalog.ts";
import { icpElements, MAX_RECOMMENDATIONS, SOURCE_KINDS } from "../src/tasks/recommend-sources.ts";
import { whyNowFromEvidence, eventDateOf, matchedTrigger, recentClaims, restsOnRecentClaim, type WhyNowRulesInput } from "../src/why-now-rules.ts";

let failures = 0;
let count = 0;
function check(label: string, ok: boolean, detail?: unknown) {
  count++;
  if (!ok) {
    failures++;
    console.log(`  ✗ ${label}${detail === undefined ? "" : `\n      ${JSON.stringify(detail)}`}`);
  }
}
const section = (name: string) => console.log(`\n${name}`);

const NOW = new Date("2026-12-08T12:00:00Z");
const icp = {
  sells: "White-label hardware wallets",
  segments: ["Crypto exchanges"],
  sizes: ["50-500"],
  regions: ["Europe"],
  triggers: ["Launching a self-custody programme", "Hiring a hardware product manager"],
  exclusions: ["Wallet makers with their own factory"],
};
const base = (evidence: WhyNowRulesInput["evidence"], priority: WhyNowRulesInput["priority"] = "hot"): WhyNowRulesInput => ({
  companyName: "Kestrel",
  canonicalDomain: "kestrel.example",
  icp,
  priority,
  evidence,
});
const fact = (claim: string, eventDate: string | null = null) => ({ claim, kind: "fact" as const, confidence: "high" as const, sourceUrl: "https://kestrel.example/news", excerpt: null, eventDate });
const RELATIVE = /\b(ago|last week|recently|just|yesterday|today's)\b/i;

section("why now: dating a claim");
check("a stored event date wins", eventDateOf(fact("Launched a thing in January 2020", "2026-11-30T00:00:00Z"))?.label === "30 November 2026");
check("an ISO date in the claim", eventDateOf(fact("Announced on 2026-11-02 a self-custody beta"))?.label === "2 November 2026");
check("a day and month in the claim", eventDateOf(fact("On 14 March 2026 it opened a Berlin office"))?.label === "14 March 2026");
check("a US-style date in the claim", eventDateOf(fact("Announced March 14, 2026"))?.precise === true);
check("a month only is dated to its first day", eventDateOf(fact("Closed a Series A in March 2026"))?.date.toISOString().startsWith("2026-03-01") === true);
check("a short month in the claim", eventDateOf(fact("Bought a rival, in a post dated Nov 4, 2026"))?.label === "4 November 2026");
check("short months the other way round, with a full stop", eventDateOf(fact("Opened in Lisbon on 9 Sept. 2026"))?.label === "9 September 2026");
check("no date, no dating", eventDateOf(fact("Builds trading software")) === null);
check("an impossible ISO date is ignored", eventDateOf(fact("Ref 2026-13-45 internal")) === null);

section("why now: matching a tracked trigger");
check("names a tracked trigger", matchedTrigger("The exchange is launching a self-custody programme for retail users", icp.triggers) === "Launching a self-custody programme");
check("matches word stems", matchedTrigger("Posted a role: hardware product management lead", icp.triggers) === "Hiring a hardware product manager");
check("one shared word is not a match", matchedTrigger("Opened a programme for interns", icp.triggers) === null);

{
  /* Shared words, different events. */
  const chain = ["Launching a stablecoin or tokenised asset", "Expanding to another blockchain", "Won a licence or regulatory approval", "Raised a funding round", "Hiring for blockchain infrastructure, custody, settlement or compliance", "New bank or payments partnership"];
  check("a custody deal is not a stablecoin launch", matchedTrigger("The sub-custody announcement covers stablecoin reserves and tokenised assets, dated December 7, 2026", chain) === null);
  check("a stablecoin launch is one", matchedTrigger("Launched a euro stablecoin for business payments", chain) === "Launching a stablecoin or tokenised asset");
  check("a trigger that is only a kind needs no shared word", matchedTrigger("Closed a $42M strategic round, raising its total to $60M", chain) === "Raised a funding round");
  check("a licence granted", matchedTrigger("Was granted a BitLicense in New York", chain) === "Won a licence or regulatory approval");
  check("a compliance hire is hiring, not an approval", matchedTrigger("Posted a job for a Compliance Manager in Singapore", chain) === "Hiring for blockchain infrastructure, custody, settlement or compliance");
  check("a compliance officer is not a licence", matchedTrigger("Dana Lee joined as Chief Compliance Officer", chain) === null);
  check("nor is keeping up with regulators", matchedTrigger("Is accelerating its migration to align with clients, peers and regulators", chain) === null);
  check("a name with 'asset' in it is not a tokenised asset", matchedTrigger("Introduced the Asset Transfer Hub for moving funds between chains", chain) === null);
  check("a payments partnership", matchedTrigger("Partnered with Globex on stablecoin payments in Europe", chain) === "New bank or payments partnership");
}

section("why now: what may be asked of a model");
{
  const recent = fact("Replaced its custody provider", "2026-12-01T00:00:00Z");
  const old = fact("Replaced its bank", "2026-05-01T00:00:00Z");
  const undated = fact("Builds trading software");
  const plan = fact("Will change custody provider", "2027-06-01T00:00:00Z");
  const unknown = { ...recent, claim: "Whether it changed bank", kind: "unknown" as const };
  check("only established claims dated inside the window", JSON.stringify(recentClaims([old, undated, plan, unknown, recent], NOW).map((e) => e.claim)) === JSON.stringify([recent.claim]));
  const says = (basedOn: string[]) => ({ hasReason: true, reason: "r", urgency: "this_month" as const, confidence: "medium" as const, basedOn });
  check("a reason citing a recent claim stands", restsOnRecentClaim(says([undated.claim, recent.claim]), [old, undated, recent], NOW));
  check("one resting on fit and old news does not", !restsOnRecentClaim(says([undated.claim, old.claim]), [old, undated, recent], NOW));
}

section("why now: the answers");
{
  const r = whyNowFromEvidence(base([fact("Raised a $20M round, announced December 1, 2026", "2026-12-01T00:00:00Z")]), NOW);
  check("a claim that gives its date is not dated twice", !r.reason.includes("("), r.reason);
  const said = whyNowFromEvidence(base([fact("Is finalising its plan to move to post-quantum signing", "2026-12-01T00:00:00Z")]), NOW);
  check("a fact filed with its event date is a change, whatever its words", said.hasReason, said);
  check("a job posting nobody tracks is not", !whyNowFromEvidence(base([fact("Posted a job (Office Manager) on its own lever job board.", "2026-12-01T00:00:00Z")]), NOW).hasReason);
  check("an event outside the tracked triggers is not oversold", r.reason.includes("not one of the buying triggers you track"), r.reason);
}
{
  const r = whyNowFromEvidence(base([fact("Announced a self-custody programme launching in Q1", "2026-12-03T00:00:00Z")]), NOW);
  check("a fresh tracked trigger is a reason", r.hasReason, r);
  check("dated within ten days: this week", r.urgency === "this_week", r);
  check("a precise fact naming a trigger: high confidence", r.confidence === "high", r);
  check("cites the claim verbatim", r.basedOn[0] === "Announced a self-custody programme launching in Q1", r);
  check("names the date, not a relative time", r.reason.includes("3 December 2026") && !RELATIVE.test(r.reason), r.reason);
}
{
  const r = whyNowFromEvidence(base([fact("Raised a $20M Series B in October 2026")]), NOW);
  check("a generic change a month or two old is a reason", r.hasReason && r.urgency === "this_quarter", r);
  check("an untracked change dated to the month only: low confidence", r.confidence === "low", r);
}
{
  const r = whyNowFromEvidence(base([fact("Said it was exploring hardware wallets in March 2024")]), NOW);
  check("a stale change is no reason", !r.hasReason && r.urgency === null && r.basedOn.length === 0, r);
  check("and says when it was", r.reason.includes("March 2024"), r.reason);
}
{
  const r = whyNowFromEvidence(base([fact("Serves 2 million retail traders across Europe")]), NOW);
  check("a standing fact is no reason", !r.hasReason, r);
  check("and says what to watch for, from the tracked triggers", r.reason.includes("Launching a self-custody programme"), r.reason);
}
{
  const r = whyNowFromEvidence(base([fact("Launched a self-custody programme", "2026-12-01T00:00:00Z")], "ignore"), NOW);
  check("an IGNORE verdict has no timing", !r.hasReason, r);
}
{
  const r = whyNowFromEvidence(base([{ claim: "Whether a self-custody launch is planned in December 2026", kind: "unknown", confidence: null, sourceUrl: null, excerpt: null }]), NOW);
  check("unknowns establish nothing", !r.hasReason && /Nothing has been established/.test(r.reason), r);
}
{
  const r = whyNowFromEvidence(base([fact("Will launch a self-custody programme", "2027-06-01T00:00:00Z")]), NOW);
  check("a future date is a plan, not a change", !r.hasReason, r);
}
{
  const r = whyNowFromEvidence(
    base([
      { claim: "Probably hiring a hardware product manager, posted 2026-11-20", kind: "inference", confidence: "low", sourceUrl: null, excerpt: null },
      fact("Raised a seed round on 2026-11-25"),
      fact("Launching a self-custody programme, announced 2026-10-01"),
    ]),
    NOW,
  );
  check("a tracked-trigger fact leads over a newer generic change and an inference", r.basedOn[0] === "Launching a self-custody programme, announced 2026-10-01", r);
  check("supporting changes are cited too, at most three", r.basedOn.length === 3, r);
  check("an inference alone would be low confidence; the lead fact sets it", r.confidence === "high", r);
}
{
  const input = base([fact("Raised a seed round on 2026-11-25")]);
  const a = whyNowFromEvidence(input, NOW);
  const b = whyNowFromEvidence(input, NOW);
  check("the same evidence always gives the same answer", JSON.stringify(a) === JSON.stringify(b));
}

section("sources: the curated catalog");
{
  const wallets = {
    sells: "White-label hardware wallets for crypto exchanges",
    segments: ["Crypto exchanges launching self-custody", "Fintech apps adding digital asset custody"],
    sizes: ["50-500 employees"],
    regions: ["India", "Europe"],
    triggers: ["Hiring a hardware product manager", "Announced a self-custody programme"],
    exclusions: ["Wallet makers with their own factory"],
  };
  const recs = recommendFromCatalog(wallets);
  const names = recs.map((r) => r.name);
  const allowed = new Set(icpElements(wallets));
  check("a crypto profile gets the crypto press", names.includes("Decrypt") && names.includes("The Block"), names);
  check("an Indian region gets the Indian startup press", names.includes("Inc42"), names);
  check("a hiring trigger gets the job boards", recs.some((r) => r.kind === "jobs"), names);
  check("every basis is copied from the profile, never an exclusion", recs.every((r) => allowed.has(r.basis) && !wallets.exclusions.includes(r.basis)), recs.map((r) => r.basis));
  check(`at most ${MAX_RECOMMENDATIONS}`, recs.length <= MAX_RECOMMENDATIONS && recs.length > 0, recs.length);
  check("no source twice", new Set(names).size === names.length, names);
  check("every address is https, with its domain", recs.every((r) => (r.url === null ? r.canonicalDomain === null : r.url.startsWith("https://") && Boolean(r.canonicalDomain))), recs);
  check("the same profile, the same list", JSON.stringify(recs) === JSON.stringify(recommendFromCatalog(wallets)));
  check("specific feeds rank above the general startup press", !names.includes("TechCrunch"), names);
}
{
  const saas = { sells: "SOC 2 compliance automation", segments: ["B2B SaaS startups selling to enterprise"], sizes: ["20-200"], regions: ["United States"], triggers: ["First enterprise customer asking for SOC 2"], exclusions: [] };
  const names = recommendFromCatalog(saas).map((r) => r.name);
  check("a SOC 2 profile gets the security press and SaaS sources", names.includes("SecurityWeek") && names.includes("SaaStr"), names);
}
{
  const odd = { sells: "Bespoke violin restoration", segments: ["Orchestras"], sizes: [], regions: [], triggers: ["New music director appointed"], exclusions: [] };
  const recs = recommendFromCatalog(odd);
  check("a profile the catalog does not know still gets cited per-company categories", recs.length > 0 && recs.every((r) => r.url === null && icpElements(odd).includes(r.basis)), recs);
}
check("an empty profile gets nothing", recommendFromCatalog({ sells: "", segments: [], sizes: [], regions: [], triggers: [], exclusions: [] }).length === 0);
check("every catalog kind is one the database accepts", SOURCE_CATALOG.every((c) => (SOURCE_KINDS as readonly string[]).includes(c.kind)));
check("catalog names are unique", new Set(SOURCE_CATALOG.map((c) => c.name)).size === SOURCE_CATALOG.length);

section("intake: reading a request");
{
  const cats = [
    { id: "c1", path: "Electronics > Components > GPUs" },
    { id: "c2", path: "Electronics > Hardware wallets" },
    { id: "c3", path: "Software > CRM" },
    { id: "c4", path: "Software > Security > SOC 2 audits" },
    { id: "c5", path: "Services > Logistics" },
  ];
  check("buying GPUs", JSON.stringify(parseIntake({ text: "We need 40 GPUs for an inference cluster, delivery in Pune", categories: cats })) === JSON.stringify({ direction: "buy", categoryId: "c1", confidence: "high", summary: "We need 40 GPUs for an inference cluster, delivery in Pune" }), parseIntake({ text: "We need 40 GPUs for an inference cluster, delivery in Pune", categories: cats }));
  check("selling: wants customers", directionOf("Looking for customers for our hardware wallets").direction === "sell");
  check("selling: we make", directionOf("We manufacture PCB assemblies and want buyers in Europe").direction === "sell");
  check("partnering", directionOf("Looking for a channel partner in the Middle East").direction === "partner");
  check("distributor for our product is selling", directionOf("Need distributors for our product in Kenya").direction === "sell");
  check("no verb: buy, not sure", JSON.stringify(directionOf("hardware wallets 500 units")) === JSON.stringify({ direction: "buy", sure: false }));
  check("plural folds to the category", categoryOf("hardware wallet for our exchange", cats).id === "c2");
  check("a SOC 2 audit", categoryOf("We need a SOC 2 audit before our first enterprise deal", cats).id === "c4");
  check("nothing fits: null, not a guess", categoryOf("Catering for a 200-person offsite", cats).id === null);
  check("a tie is null", categoryOf("electronics", cats).id === null);
  check("never an id that was not sent", [parseIntake({ text: "CRM software", categories: cats }).categoryId].every((id) => id === null || cats.some((c) => c.id === id)));
  check("summary is the person's words", summaryOf("  need   GPUs  ") === "need GPUs");
  const long = "We are looking for a supplier of industrial grade edge compute modules ".repeat(4);
  check("summary at most 160 characters, cut at a word", summaryOf(long).length <= 160 && summaryOf(long).endsWith("…") && !/s…$/.test(summaryOf(long)), summaryOf(long));
  check("an empty category list gives no category", parseIntake({ text: "need GPUs", categories: [] }).categoryId === null);
}

if (failures) {
  console.log(`\nFAIL: ${failures} of ${count} checks`);
  process.exit(1);
}
console.log(`\nPASS: ${count} rule checks`);
