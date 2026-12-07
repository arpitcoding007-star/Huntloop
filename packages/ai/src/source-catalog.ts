/**
 * Recommended sources, from a curated catalog instead of a model (plan P1-3).
 *
 * `recommend_sources` asked Opus to recall publications from memory. It could
 * not fetch, so every address it gave was recalled, not checked, and the task
 * itself warned that a wrong address "fails at scan time, looking like an
 * outage". A catalog fixes both problems: every feed below answered with a
 * feed when it was added (8 Dec 2026), and choosing among them is a matter of
 * matching the profile's own words, which needs no model.
 *
 * The task's rules carry over unchanged:
 *
 *   · Every recommendation cites the one ICP element it comes from, verbatim
 *     (`basis`), from segments, sizes, regions, triggers or the sells line.
 *     Never an exclusion.
 *   · Specific beats large. A niche feed matched by the profile's words ranks
 *     above the general startup press, which is offered only as a fallback.
 *   · At most twelve, so the list is reviewed rather than accepted wholesale.
 *
 * To add a feed: confirm it returns RSS or Atom, add it with the words that
 * should select it, and run `npm test` in packages/ai.
 */
import type { IcpSummary, SourceKind, SourceRecommendation } from "./tasks/recommend-sources.ts";
import { icpElements, MAX_RECOMMENDATIONS } from "./tasks/recommend-sources.ts";

export interface CatalogSource {
  name: string;
  kind: SourceKind;
  url: string | null;
  /** Words (or stems) in an ICP element that make this source relevant. */
  match: string[];
  /** What it surfaces, completed with the matched element where it reads well. */
  why: string;
  /**
   * Where in the profile its match counts. Industry press matches what the
   * buyer is (sells line, segments) and is the default; a hiring board matches
   * triggers; a regional press matches regions.
   */
  fields?: ("sells" | "segments" | "sizes" | "regions" | "triggers")[];
}

export const SOURCE_CATALOG: CatalogSource[] = [
  // ── Crypto and digital assets
  { name: "Decrypt", kind: "news", url: "https://decrypt.co/feed", match: ["crypto", "blockchain", "web3", "wallet", "custody", "token", "defi", "exchange", "nft", "bitcoin", "ethereum", "stablecoin"], why: "Reports crypto launches, funding and product moves as they happen." },
  { name: "The Block", kind: "news", url: "https://www.theblock.co/rss.xml", match: ["crypto", "blockchain", "web3", "custody", "exchange", "defi", "stablecoin", "digital asset", "institutional"], why: "Covers exchanges, custody and institutional crypto deals." },
  // ── Electronics and hardware
  { name: "EE Times", kind: "news", url: "https://www.eetimes.com/feed/", match: ["semiconductor", "chip", "electronic", "hardware", "embedded", "fpga", "asic", "pcb", "component", "sensor", "edge"], why: "Covers chip, component and electronics design news across the supply chain." },
  { name: "Electronics Weekly", kind: "news", url: "https://www.electronicsweekly.com/feed/", match: ["electronic", "component", "semiconductor", "distribution", "sourcing", "manufactur", "pcb", "hardware"], why: "Reports component launches, distribution deals and manufacturing moves." },
  { name: "CNX Software", kind: "news", url: "https://www.cnx-software.com/feed/", match: ["embedded", "edge", "single-board", "module", "risc", "iot", "hardware", "compute", "sbc"], why: "Covers new embedded boards, modules and edge-compute hardware." },
  { name: "Hackaday", kind: "community", url: "https://hackaday.com/blog/feed/", match: ["hardware", "maker", "prototype", "electronic", "embedded", "robot", "drone"], why: "Surfaces hardware projects and small teams building physical products." },
  { name: "The Robot Report", kind: "news", url: "https://www.therobotreport.com/feed/", match: ["robot", "automation", "drone", "autonomous", "warehouse", "industrial"], why: "Reports robotics funding, pilots and production deployments." },
  { name: "DCD (DatacenterDynamics)", kind: "news", url: "https://www.datacenterdynamics.com/en/rss/", match: ["data center", "datacenter", "gpu", "compute", "cloud", "colocation", "infrastructure", "server"], why: "Covers data-centre builds, GPU capacity and infrastructure deals." },
  { name: "Manufacturing Dive", kind: "news", url: "https://www.manufacturingdive.com/feeds/news/", match: ["manufactur", "factory", "industrial", "production", "oem", "plant"], why: "Reports factory investments, OEM moves and production changes." },
  { name: "Supply Chain Dive", kind: "news", url: "https://www.supplychaindive.com/feeds/news/", match: ["supply chain", "sourcing", "procurement", "logistics", "distribution", "inventory", "warehouse"], why: "Covers sourcing, procurement and logistics changes at companies." },
  // ── Software and SaaS
  { name: "SaaStr", kind: "blog", url: "https://www.saastr.com/feed/", match: ["saas", "software", "b2b", "subscription", "arr", "go-to-market", "sales team"], why: "Writes about B2B software companies scaling sales and go-to-market." },
  { name: "Product Hunt", kind: "community", url: "https://www.producthunt.com/feed", match: ["saas", "software", "mobile app", "developer tool", "developer", "no-code"], why: "Lists new software products on the day they launch." },
  { name: "Hacker News launches", kind: "community", url: "https://hnrss.org/launches", match: ["developer", "devtool", "open source", "api", "infrastructure software"], why: "Lists Launch HN posts from new, mostly technical startups." },
  { name: "CIO Dive", kind: "news", url: "https://www.ciodive.com/feeds/news/", match: ["enterprise", "information technology", "cio", "digital transformation", "cloud", "migration", "erp"], why: "Covers enterprise IT decisions, migrations and vendor changes." },
  // ── Security and compliance
  { name: "SecurityWeek", kind: "news", url: "https://www.securityweek.com/feed/", match: ["security", "cyber", "breach", "soc 2", "soc2", "compliance", "iso 27001", "identity", "threat"], why: "Reports breaches, security funding and compliance news." },
  { name: "Help Net Security", kind: "news", url: "https://www.helpnetsecurity.com/feed/", match: ["security", "cyber", "compliance", "identity", "privacy", "soc 2", "soc2", "grc"], why: "Covers security products, compliance changes and incidents." },
  { name: "Cybersecurity Dive", kind: "news", url: "https://www.cybersecuritydive.com/feeds/news/", match: ["security", "cyber", "breach", "ransomware", "compliance", "ciso"], why: "Reports security incidents and the companies responding to them." },
  // ── Industry verticals
  { name: "PYMNTS", kind: "news", url: "https://www.pymnts.com/feed/", match: ["payment", "fintech", "banking", "lending", "checkout", "merchant", "card", "embedded finance"], why: "Covers payments and fintech launches, partnerships and funding." },
  { name: "MarTech", kind: "news", url: "https://martech.org/feed/", match: ["marketing", "martech", "crm", "email", "advertis", "agency", "growth"], why: "Covers marketing technology and the teams buying it." },
  { name: "AdExchanger", kind: "news", url: "https://www.adexchanger.com/feed/", match: ["advertis", "adtech", "media", "programmatic", "agency", "publisher"], why: "Reports ad-tech deals, agency moves and media buying changes." },
  { name: "Fierce Healthcare", kind: "news", url: "https://www.fiercehealthcare.com/rss/xml", match: ["health", "hospital", "clinic", "payer", "provider", "patient", "medical"], why: "Covers health systems, payers and their technology decisions." },
  { name: "MedTech Dive", kind: "news", url: "https://www.medtechdive.com/feeds/news/", match: ["medtech", "medical device", "diagnostic", "device", "fda"], why: "Reports medical-device approvals, launches and funding." },
  { name: "BioPharma Dive", kind: "news", url: "https://www.biopharmadive.com/feeds/news/", match: ["biotech", "pharma", "clinical", "drug", "life science"], why: "Covers biotech funding, trials and partnerships." },
  { name: "Retail Dive", kind: "news", url: "https://www.retaildive.com/feeds/news/", match: ["retail", "ecommerce", "e-commerce", "store", "dtc", "brand", "consumer"], why: "Reports retail and e-commerce expansions, launches and closures." },
  { name: "HR Dive", kind: "news", url: "https://www.hrdive.com/feeds/news/", match: ["human resources", "recruit", "talent", "payroll", "workforce", "hiring"], why: "Covers HR, recruiting and workforce changes at employers." },
  { name: "Legal Dive", kind: "news", url: "https://www.legaldive.com/feeds/news/", match: ["legal", "law firm", "counsel", "contract", "compliance"], why: "Covers in-house legal teams, regulation and legal technology." },
  { name: "Construction Dive", kind: "news", url: "https://www.constructiondive.com/feeds/news/", match: ["construction", "contractor", "building", "real estate", "infrastructure project"], why: "Reports construction projects, contractor moves and funding." },
  { name: "Utility Dive", kind: "news", url: "https://www.utilitydive.com/feeds/news/", match: ["utility", "energy", "solar", "grid", "battery", "renewable", "ev charging"], why: "Covers energy, grid and utility projects and procurement." },
  // ── Regions
  { name: "Inc42", kind: "news", url: "https://inc42.com/feed/", match: ["india", "indian", "bangalore", "bengaluru", "mumbai", "delhi", "south asia"], why: "Reports Indian startup funding, launches and hiring.", fields: ["regions", "segments"] },
  { name: "EU-Startups", kind: "news", url: "https://www.eu-startups.com/feed/", match: ["europe", "european", "eu", "germany", "france", "uk", "nordic", "spain", "netherlands"], why: "Reports European startup funding rounds and launches.", fields: ["regions", "segments"] },
  // ── General funding (fallback, and for funding triggers)
  { name: "Crunchbase News", kind: "funding", url: "https://news.crunchbase.com/feed/", match: ["funding", "raised", "round", "series", "seed", "investment", "venture", "vc-backed", "startup"], why: "Reports funding rounds as they are announced.", fields: ["triggers", "segments", "sizes"] },
  { name: "TechCrunch", kind: "news", url: "https://techcrunch.com/feed/", match: ["startup", "venture", "series a", "series b", "funding"], why: "Reports startup launches and larger funding rounds." },
];

/** Categories with no single address: the scanner reaches them through each company, so they carry no URL. */
const CATEGORIES: CatalogSource[] = [
  { name: "Company careers pages and job boards (Greenhouse, Lever, Ashby)", kind: "jobs", url: null, match: ["hiring", "hire", "recruit", "headcount", "engineer", "role", "team", "manager", "head of", "vice president"], why: "Hiring is public before almost anything else; Huntloop reads these boards for each company it tracks.", fields: ["triggers"] },
  { name: "Company newsrooms and blogs", kind: "blog", url: null, match: ["launch", "announc", "release", "partnership", "expan", "open", "programme", "program"], why: "Companies announce launches and expansions on their own sites first.", fields: ["triggers"] },
  { name: "LinkedIn company posts", kind: "social", url: null, match: ["hiring", "launch", "expan", "partnership", "milestone", "office"], why: "Leaders post hires, launches and milestones here before the press picks them up.", fields: ["triggers"] },
];

type Field = "sells" | "segments" | "sizes" | "regions" | "triggers";
const DEFAULT_FIELDS: CatalogSource["fields"] = ["sells", "segments"];
const norm = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;

function hits(source: CatalogSource, element: string): number {
  const text = norm(element);
  return source.match.filter((m) => text.includes(` ${m.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()}`)).length;
}

function canonical(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/**
 * The recommendations for a profile, best first. Deterministic: the same
 * profile always gives the same list.
 */
export function recommendFromCatalog(icp: IcpSummary): SourceRecommendation[] {
  const elements = new Set(icpElements(icp));
  if (!elements.size) return [];
  const byField: Record<Field, string[]> = {
    sells: icp.sells.trim() ? [icp.sells.trim()] : [],
    segments: icp.segments.map((s) => s.trim()).filter(Boolean),
    sizes: icp.sizes.map((s) => s.trim()).filter(Boolean),
    regions: icp.regions.map((s) => s.trim()).filter(Boolean),
    triggers: icp.triggers.map((s) => s.trim()).filter(Boolean),
  };
  const excluded = icp.exclusions.map((e) => norm(e));

  const scored: { source: CatalogSource; basis: string; score: number; order: number }[] = [];
  [...SOURCE_CATALOG, ...CATEGORIES].forEach((source, order) => {
    let best: { basis: string; score: number } | null = null;
    for (const field of source.fields ?? DEFAULT_FIELDS!) {
      // Segments, triggers and regions describe the buyer precisely; the sells line less so.
      const weight = field === "sells" || field === "sizes" ? 1 : 3;
      for (const element of byField[field]) {
        if (!elements.has(element)) continue;
        // Two matching words say as much as five: a long keyword list must not outrank a precise one.
        const h = Math.min(2, hits(source, element));
        if (h && (!best || h * weight > best.score)) best = { basis: element, score: h * weight };
      }
    }
    if (!best) return;
    // A source whose words mostly describe an excluded group is not recommended.
    if (excluded.some((e) => source.match.filter((m) => e.includes(` ${m.toLowerCase()}`)).length >= 2)) return;
    scored.push({ source, ...best, order });
  });

  scored.sort((a, b) => b.score - a.score || a.order - b.order);

  // The general press only when nothing more specific was found for the profile.
  const general = new Set(["TechCrunch", "Crunchbase News", "Product Hunt"]);
  const specific = scored.filter((s) => !general.has(s.source.name));
  const ranked = specific.length >= 3 ? [...specific, ...scored.filter((s) => general.has(s.source.name) && s.source.kind === "funding")] : scored;

  // Every region and trigger the user wrote gets its best source before the rest fill by score,
  // so a second region or a trigger is never crowded out by one rich segment.
  const reserved: typeof ranked = [];
  for (const element of [...byField.regions, ...byField.triggers]) {
    const top = ranked.find((s) => s.basis === element);
    if (top && !reserved.includes(top)) reserved.push(top);
  }
  const picked = [...reserved, ...ranked.filter((s) => !reserved.includes(s))]
    .slice(0, MAX_RECOMMENDATIONS)
    .sort((a, b) => b.score - a.score || a.order - b.order);

  // A profile too unusual for the catalog still gets the per-company categories, cited to its first trigger or segment.
  if (!picked.length) {
    const basis = byField.triggers[0] ?? byField.segments[0] ?? [...elements][0]!;
    return CATEGORIES.slice(0, 2).map((c) => ({ name: c.name, kind: c.kind, url: null, canonicalDomain: null, why: c.why, basis }));
  }

  return picked.map(({ source, basis }) => ({
    name: source.name,
    kind: source.kind,
    url: source.url,
    canonicalDomain: canonical(source.url),
    why: source.why,
    basis,
  }));
}
