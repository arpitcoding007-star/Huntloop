/**
 * Compare research both ways (web-reading plan, phase 3).
 *
 *   npm run compare-research -- acme.com globex.io …     the companies named
 *   npm run compare-research -- --file companies.txt      one domain per line
 *
 * For each company, `research_company` runs twice against the real model:
 *
 *   A. as production runs it today: the model fetches the site itself
 *      (`web_fetch`, up to 5 pages);
 *   B. site first: Huntloop reads the site (robots.txt, pacing, no rendering,
 *      no cache) and hands the model the pages, with 2 fetches as an escape
 *      hatch. This is what `HUNTLOOP_RESEARCH_READS_SITE=1` switches on.
 *
 * It prints, per company and in total, the cost, the time, and the
 * research-quality checks that matter: how many of the five answers are
 * grounded facts, inferences and unknowns, and whether the run failed. The
 * plan asks for 20 known companies before the flag is turned on.
 *
 * Costs money: two Opus research runs per company (roughly 10 to 40 cents
 * each). Needs ANTHROPIC_API_KEY, from the environment or apps/web/.env.local.
 * Writes nothing to any database.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { nullRecorder, researchCompany, runTask, type CompanyUnderstanding, type ResearchPage } from "@huntloop/ai";
import { readSite } from "../packages/jobs/src/web/site.ts";
import { RESEARCH_SITE_KINDS } from "../packages/jobs/src/handlers/research-company.ts";

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadEnvLocal(): void {
  try {
    const text = readFileSync(path.join(repoRoot, "apps", "web", ".env.local"), "utf8");
    for (const line of text.split(/\r?\n/)) {
      const match = /^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
      if (!match) continue;
      const value = match[2]!.replace(/^["']|["']$/g, "");
      if (value && process.env[match[1]!] === undefined) process.env[match[1]!] = value;
    }
  } catch {
    /* No file: the environment is the only source. */
  }
}
loadEnvLocal();

const args = process.argv.slice(2);
const fileAt = args.indexOf("--file");
const domains = (
  fileAt >= 0
    ? readFileSync(path.resolve(args[fileAt + 1] ?? ""), "utf8").split(/\r?\n/)
    : args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--file")
)
  .map((d) => d.trim())
  .filter((d) => d && !d.startsWith("#"));

if (!domains.length) {
  console.error("Name the companies: npm run compare-research -- acme.com globex.io, or --file companies.txt");
  process.exit(2);
}
if (!process.env.ANTHROPIC_API_KEY?.trim()) {
  console.error("ANTHROPIC_API_KEY is not set (environment or apps/web/.env.local).");
  process.exit(2);
}

interface Outcome {
  ok: boolean;
  error?: string;
  costCents: number;
  latencyMs: number;
  facts: number;
  inferences: number;
  unknowns: number;
  pages?: number;
}

function tally(output: CompanyUnderstanding): Pick<Outcome, "facts" | "inferences" | "unknowns"> {
  return {
    facts: output.findings.filter((f) => f.kind === "fact").length,
    inferences: output.findings.filter((f) => f.kind === "inference").length,
    unknowns: output.findings.filter((f) => f.kind === "unknown").length,
  };
}

async function run(domain: string, pages?: ResearchPage[]): Promise<Outcome> {
  const startedAt = Date.now();
  try {
    const result = await runTask(
      researchCompany,
      { url: domain, ...(pages?.length ? { pages } : {}) },
      { orgId: "00000000-0000-0000-0000-000000000000", recorder: nullRecorder },
    );
    return { ok: true, costCents: result.costCents, latencyMs: result.latencyMs, ...tally(result.output), pages: pages?.length };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message.slice(0, 160) : String(e),
      costCents: 0,
      latencyMs: Date.now() - startedAt,
      facts: 0,
      inferences: 0,
      unknowns: 0,
      pages: pages?.length,
    };
  }
}

const rows: { domain: string; a: Outcome; b: Outcome; siteNote: string }[] = [];
const fmt = (o: Outcome) =>
  o.ok
    ? `${(o.costCents / 100).toFixed(3).padStart(6)} $  ${(o.latencyMs / 1000).toFixed(0).padStart(3)} s  ${o.facts}F ${o.inferences}I ${o.unknowns}U`
    : `FAILED: ${o.error}`;

console.log(`\nResearch comparison: ${domains.length} compan${domains.length === 1 ? "y" : "ies"}, two runs each\n`);
for (const domain of domains) {
  let pages: ResearchPage[] = [];
  let siteNote = "";
  try {
    const site = await readSite(domain, { want: RESEARCH_SITE_KINDS, maxPages: 6 });
    pages = site.pages.filter((p) => p.markdown.trim()).map((p) => ({ url: p.url, kind: p.kind, title: p.title, markdown: p.markdown }));
    siteNote = `${pages.length} page(s)${site.needsBrowser ? ", homepage needs a browser" : ""}`;
  } catch (e) {
    siteNote = `site not read: ${e instanceof Error ? e.message.slice(0, 80) : String(e)}`;
  }
  const a = await run(domain);
  const b = pages.length ? await run(domain, pages) : { ...(await run(domain)), pages: 0 };
  rows.push({ domain, a, b, siteNote });
  console.log(`${domain}`);
  console.log(`  A model fetches   ${fmt(a)}`);
  console.log(`  B site first      ${fmt(b)}   (${siteNote})`);
}

const sum = (pick: (r: (typeof rows)[number]) => number) => rows.reduce((n, r) => n + pick(r), 0);
const okA = rows.filter((r) => r.a.ok).length;
const okB = rows.filter((r) => r.b.ok).length;
console.log("\nTotals                A model fetches     B site first");
console.log(`  succeeded           ${String(okA).padEnd(20)}${okB}`);
console.log(`  cost                $${(sum((r) => r.a.costCents) / 100).toFixed(2).padEnd(19)}$${(sum((r) => r.b.costCents) / 100).toFixed(2)}`);
console.log(`  time                ${(sum((r) => r.a.latencyMs) / 1000).toFixed(0).padEnd(18)}s  ${(sum((r) => r.b.latencyMs) / 1000).toFixed(0)} s`);
console.log(`  grounded facts      ${String(sum((r) => r.a.facts)).padEnd(20)}${sum((r) => r.b.facts)}`);
console.log(`  inferences          ${String(sum((r) => r.a.inferences)).padEnd(20)}${sum((r) => r.b.inferences)}`);
console.log(`  unknowns            ${String(sum((r) => r.a.unknowns)).padEnd(20)}${sum((r) => r.b.unknowns)}`);
console.log(
  "\nTurn on HUNTLOOP_RESEARCH_READS_SITE when B succeeds as often as A, costs less, and keeps at least as many grounded facts.\n",
);
