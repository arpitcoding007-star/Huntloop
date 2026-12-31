#!/usr/bin/env node
/**
 * The mechanizable half of the Huntloop audit (see audit/README.md).
 *
 * The point of this file is that an audit which only exists as a document is
 * accurate on the day it is written and wrong a fortnight later. Anything a
 * script can check, a script should check — so that "12 nav links 404" is a
 * failing build step rather than a paragraph somebody has to remember to
 * re-read.
 *
 * Scope, deliberately: this covers the findings that are *decidable* from the
 * repository. Judgement calls — is the visual hierarchy right, is the ICP
 * model correct, is this the right roadmap — stay in audit/FINDINGS.md where
 * a human owns them. A script that pretended to score those would be the
 * §7 failure this codebase is otherwise careful about.
 *
 *   node scripts/audit.mjs           # report, exit 0 unless a gate fails
 *   node scripts/audit.mjs --json    # machine-readable, for CI annotations
 *   node scripts/audit.mjs --strict  # warnings become failures too
 *
 * Exit code is 1 when any check at severity `fail` trips.
 */
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { scan as scanUnreadErrors } from "./unread-errors.mjs";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const AS_JSON = args.has("--json");
const STRICT = args.has("--strict");

/* ── tiny helpers ───────────────────────────────────────────────────────── */

const read = (p) => {
  try {
    return readFileSync(join(ROOT, p), "utf8");
  } catch {
    return null;
  }
};
const has = (p) => existsSync(join(ROOT, p));

/** A split test suite: its entry file and the subject files beside it, as one text. */
const suite = (entry) => [entry, ...walk(entry.replace(/\.ts$/, ""))].map((p) => read(p) ?? "").join("\n");
const jobsSuite = () => suite("packages/jobs/scripts/verify-jobs.ts");

/** Every file under `dir`, recursively, skipping build and dependency output. */
function walk(dir, out = []) {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) return out;
  for (const entry of readdirSync(abs)) {
    if (entry === "node_modules" || entry === ".next" || entry === "dist") continue;
    const rel = `${dir}/${entry}`;
    if (statSync(join(ROOT, rel)).isDirectory()) walk(rel, out);
    else out.push(rel);
  }
  return out;
}

/**
 * Source with comments removed, for checks that grep for a code pattern.
 *
 * This codebase documents its decisions in prose, which means a file very
 * often *discusses* the exact string a check is looking for — SEC-CSP already
 * carries a note about this, and NAV-02 was written twice for the same reason:
 * the first version reported every comment explaining why a placeholder href
 * had been removed as a placeholder href.
 *
 * Line comments are only stripped when `//` starts the line. Stripping them
 * anywhere would eat the rest of any line containing `https://`, which is how
 * a comment-stripper quietly starts hiding real matches.
 */
const stripComments = (src) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

/**
 * The request-interception file, under whichever name it currently has.
 *
 * Next 16 deprecated `middleware.ts` in favour of `proxy.ts`. Two checks here
 * read that file, and both would have gone on "passing" against an empty
 * string after the rename — a check that reads nothing and reports success is
 * worse than no check, because it is credited in the summary. Throwing when
 * neither exists is the point: this file is load-bearing for the auth guard,
 * the crawler exclusions and the CSP nonce, so its absence is never routine.
 */
function proxySource() {
  const source = read("apps/web/proxy.ts") ?? read("apps/web/middleware.ts");
  if (source === null) {
    throw new Error(
      "Neither apps/web/proxy.ts nor apps/web/middleware.ts exists. " +
        "The auth guard, the crawler-route exclusions and the CSP nonce all " +
        "live there — this is not a check that should be skipped.",
    );
  }
  return source;
}

const results = [];
/**
 * @param phase  Which audit phase this belongs to (audit/README.md).
 * @param id     Stable identifier, so a finding can be referenced and waived.
 * @param ok     True when the check passes.
 * @param sev    "fail" gates the build; "warn" reports only.
 */
function check(phase, id, title, ok, sev, detail) {
  results.push({ phase, id, title, ok, severity: sev, detail: detail ?? null });
}

/* ── Phase 1 — Repository & infrastructure ──────────────────────────────── */

{
  const pkg = JSON.parse(read("package.json"));
  const engines = pkg.engines?.node ?? "";
  const readme = read("README.md") ?? "";
  const engineMajor = engines.match(/(\d+(?:\.\d+)?)/)?.[1];
  const readmeMajor = readme.match(/Requires Node (\d+(?:\.\d+)?)/)?.[1];

  check(
    1,
    "REPO-01",
    "README's Node floor matches package.json engines",
    Boolean(engineMajor && readmeMajor && engineMajor === readmeMajor),
    "warn",
    `engines=${engines || "unset"} README=${readmeMajor ?? "unstated"}`,
  );

  // The CI workflow is the only thing that runs the tenant-isolation suite on
  // every change. Its absence is not a style problem.
  const ci = read(".github/workflows/ci.yml") ?? "";
  for (const step of ["typecheck", "lint", "npm test", "build"]) {
    check(
      1,
      `REPO-CI-${step.replace(/\W+/g, "-")}`,
      `CI runs ${step}`,
      ci.includes(step),
      "fail",
    );
  }

  // PROD-001 (pass 24): production's schema may only move after CI has
  // passed on the same commit. A migrate workflow triggered by `push` runs
  // beside CI, and 0093 reached production before its CI finished.
  const migrate = read(".github/workflows/migrate.yml") ?? "";
  check(
    1,
    "REPO-MIGRATE-AFTER-CI",
    "The production migrate workflow runs only after CI succeeds",
    /workflow_run:\s*\n\s*workflows:\s*\[CI\]/.test(migrate) &&
      !/^\s{2}push:/m.test(migrate) &&
      migrate.includes("workflow_run.conclusion == 'success'") &&
      migrate.includes("workflow_run.head_sha"),
    "fail",
    "migrate.yml must trigger on workflow_run of CI, require success, and check out head_sha",
  );

  // Every env var the code reads should be discoverable without reading code.
  const envExample = read(".env.example") ?? "";
  const referenced = new Set();
  for (const f of [...walk("apps/web"), ...walk("packages")]) {
    if (!/\.(ts|tsx|mjs)$/.test(f)) continue;
    for (const m of (read(f) ?? "").matchAll(/process\.env\.([A-Z0-9_]+)/g)) {
      referenced.add(m[1]);
    }
  }
  // Set by the platform or the framework, not by an operator — listing these
  // in .env.example would imply they are ours to configure.
  const PROVIDED = new Set([
    "NODE_ENV",
    "CI",
    "NEXT_RUNTIME",
    "VERCEL_ENV",
    "NEXT_PUBLIC_VERCEL_ENV",
    "VERCEL_URL",
    "VERCEL_REGION",
    "VERCEL_PROJECT_PRODUCTION_URL",
  ]);
  const undocumented = [...referenced].filter(
    (v) => !PROVIDED.has(v) && !envExample.includes(v),
  );
  check(
    1,
    "REPO-02",
    "Every env var the code reads appears in .env.example",
    undocumented.length === 0,
    "warn",
    undocumented.join(", "),
  );
}

/* ── Phase 2/3 — Frontend & features: does the nav point at real pages? ─── */

{
  /*
   * The nav is the route registry's sections (lib/navigation/registry.ts),
   * imported rather than grepped: Node strips its types, and it is plain
   * data with no imports, which is what keeps this possible. NAV-01 used to
   * regex the object literals in OrgShell.tsx.
   */
  const registry = await import(
    pathToFileURL(join(ROOT, "apps/web/lib/navigation/registry.ts")).href
  );

  // Every in-app page under /[org], as the registry spells paths.
  const orgPages = new Set(
    walk("apps/web/app/(app)/[org]")
      .filter((f) => f.endsWith("/page.tsx"))
      .map((f) => f.replace("apps/web/app/(app)/[org]", "").replace(/\/page\.tsx$/, "") || "/"),
  );

  const navIds = registry.navRouteIds();
  const entries = registry.ROUTES.filter((r) => navIds.has(r.id)).map((r) => ({
    path: r.path,
    unbuilt: r.unbuilt === true,
  }));

  const linkedButMissing = entries
    .filter((e) => !e.unbuilt && !orgPages.has(e.path))
    .map((e) => e.path);

  check(
    3,
    "NAV-01",
    "No nav item links to a route that does not exist",
    linkedButMissing.length === 0,
    "fail",
    linkedButMissing.length
      ? `Linked but 404: ${linkedButMissing.join(", ")}`
      : `${entries.filter((e) => e.unbuilt).length} of ${entries.length} marked unbuilt`,
  );

  /*
   * Every page is in the registry.
   *
   * The registry is only the one source of truth if nothing goes around it.
   * A page added without an entry has no nav row, no place in the palette
   * and (next) no location trail or title: it would work, and be
   * unreachable except by typing its address. Entries for pages that do not
   * exist yet fail too, unless the nav marks them `unbuilt`.
   */
  const registered = new Set(registry.ROUTES.map((r) => r.path));
  const unregistered = [...orgPages].filter((path) => !registered.has(path)).sort();
  const phantom = registry.ROUTES.filter((r) => !r.unbuilt && !orgPages.has(r.path)).map((r) => r.path);
  check(
    3,
    "NAV-04",
    "Every in-app page has exactly one entry in the route registry",
    unregistered.length === 0 && phantom.length === 0,
    "fail",
    [
      unregistered.length ? `No registry entry: ${unregistered.join(", ")}` : null,
      phantom.length ? `Registry entry with no page: ${phantom.join(", ")}` : null,
    ]
      .filter(Boolean)
      .join("; ") || `${orgPages.size} pages, ${registry.ROUTES.length} entries`,
  );

  /*
   * A page's heading is its registry label (B-3).
   *
   * The trail, the tab title and the nav row all print the label; the page
   * prints its `h1`. Two pages had already drifted ("What we've learned" was
   * headed "Learn"). For each page without parameters, the literal `h1` text
   * in its folder (the page or a component beside it) must equal the label.
   * Settings pages take their heading from SettingsHeading's table, checked
   * the same way. A page whose `h1` is computed is skipped, not failed.
   */
  const decode = (t) =>
    t.replace(/&rsquo;/g, "’").replace(/&amp;/g, "&").replace(/&apos;|&#39;/g, "'").replace(/\s+/g, " ").trim();
  const settingsDir = "apps/web/app/(app)/[org]/settings";
  const settingsTitles = new Map(
    [...(read(`${settingsDir}/SettingsHeading.tsx`) ?? "").matchAll(/"(\/[a-z-]*|)":\s*\{\s*title:\s*"([^"]+)"/g)].map(
      (m) => [`/settings${m[1]}`, m[2]],
    ),
  );
  const ORG_DIR = "apps/web/app/(app)/[org]";
  const misnamed = [];
  for (const r of registry.ROUTES) {
    if (r.path.includes("[") || r.unbuilt) continue;
    if (settingsTitles.has(r.path)) {
      if (settingsTitles.get(r.path) !== r.label) misnamed.push(`${r.path}: "${settingsTitles.get(r.path)}" ≠ "${r.label}"`);
      continue;
    }
    const dir = `${ORG_DIR}${r.path}`;
    let names = [];
    try {
      for (const f of readdirSync(join(ROOT, dir))) {
        if (!f.endsWith(".tsx") || f.endsWith(".test.tsx")) continue;
        const src = stripComments(read(`${dir}/${f}`) ?? "");
        names.push(...[...src.matchAll(/<h1\b[^>]*>([^<{]+)<\/h1>/g)].map((m) => decode(m[1])));
        /* PageHeader (nav step 3) renders the h1 from its title. */
        names.push(...[...src.matchAll(/<PageHeader\s+title=(?:"([^"]+)"|\{<>([^<{]+)<\/>\})/g)].map((m) => decode(m[1] ?? m[2])));
      }
    } catch {
      continue;
    }
    names = names.filter(Boolean);
    if (names.length && !names.includes(r.label)) misnamed.push(`${r.path}: "${names[0]}" ≠ "${r.label}"`);
  }
  check(
    3,
    "NAV-05",
    "Every page's heading is the name the nav, the trail and the tab use",
    misnamed.length === 0,
    "fail",
    misnamed.length ? misnamed.join("; ") : null,
  );

  /*
   * Dead hrefs — `href="#"` and `href=""`.
   *
   * NAV-01 above only inspects the sidebar, and PERF-01 below only matches
   * hrefs beginning with `/`. Between them sat eight StatCards on the
   * Command Center and eight more in the gallery, each rendering as a link
   * that announced as a link, displayed "Click to view →", and moved focus
   * nowhere when activated.
   *
   * `eslint-plugin-jsx-a11y` misses them too, and the reason is worth
   * recording: `anchor-is-valid` inspects literal `<a>` elements, and these
   * were `<StatCard href="#">` — a prop on a component that renders an anchor
   * three files away. A lint rule cannot see through that; a grep for the
   * string can.
   *
   * `#main`-style fragments are fine and are not matched — the skip link is
   * one, and it points at a real element.
   */
  const deadHrefs = [];
  for (const f of walk("apps/web/app")) {
    if (!f.endsWith(".tsx")) continue;
    const src = stripComments(read(f) ?? "");
    const hits = [...src.matchAll(/href=(?:"#"|""|\{""\}|\{`#`\}|\{`{2}\})/g)].length;
    if (hits) deadHrefs.push(`${relative(".", f).split(sep).join("/")}(${hits})`);
  }
  check(
    3,
    "NAV-02",
    "No component is handed a placeholder href",
    deadHrefs.length === 0,
    "fail",
    deadHrefs.length ? `Placeholder hrefs: ${deadHrefs.join(" ")}` : null,
  );

  /*
   * Buttons that do nothing when pressed.
   *
   * NAV-02 above is the same defect, and it could never have caught these:
   * it greps for placeholder hrefs, and a <Button> has no href to inspect.
   * That blind spot left twenty-one controls across six screens rendering as
   * live primary and secondary actions with full focus rings and no behaviour
   * at all — Export, New hunt, Draft outreach, Assign, Scan now, Add a source,
   * Add to campaign, four Refreshes, and every button in the rail headed
   * "Needs you" (audit UX-01).
   *
   * A button is answerable if it does exactly one of:
   *   onClick   it acts
   *   type=     it submits or resets a form
   *   href      it navigates
   *   pending   it says why it cannot act yet, and refuses the click
   *
   * `disabled` alone is deliberately NOT sufficient. A greyed-out control with
   * no reason is the question this check exists to stop shipping, and it also
   * leaves the tab order — so the users who most need the explanation are the
   * ones who cannot reach it. Use `pending`.
   *
   * Scoped to apps/web/app, so packages/ui may still define a Button whose
   * handler its caller supplies. The kitchen sink is exempt: it is the
   * component gallery, and its buttons exist to be looked at.
   */
  const inertButtons = [];
  for (const f of walk("apps/web/app")) {
    if (!f.endsWith(".tsx")) continue;
    const rel = relative(".", f).split(sep).join("/");
    if (rel.includes("/kitchen-sink/")) continue;
    const src = stripComments(read(f) ?? "");
    // Each `<Button …>` up to the closing `>` of its opening tag. `[^>]` would
    // stop at the first `>` inside an arrow function in a prop, so this walks
    // attributes instead and tolerates `=>` within them.
    let inert = 0;
    for (const m of src.matchAll(/<Button\b((?:[^>]|=>)*?)\/?>/g)) {
      const attrs = m[1] ?? "";
      if (/\b(onClick|type|href|pending)[=\s]/.test(attrs)) continue;
      inert++;
    }
    if (inert) inertButtons.push(`${rel}(${inert})`);
  }
  check(
    3,
    "NAV-03",
    "Every button either acts, navigates, submits, or says why it cannot",
    inertButtons.length === 0,
    "fail",
    inertButtons.length
      ? `Buttons with no behaviour: ${inertButtons.join(" ")}`
      : null,
  );

  // Route-level safety nets. `notFound()` is called deliberately by the org
  // layout as a security decision, so the 404 page is not optional cosmetics.
  for (const [file, id] of [
    ["apps/web/app/not-found.tsx", "UX-404"],
    ["apps/web/app/error.tsx", "UX-ERR"],
    ["apps/web/app/global-error.tsx", "UX-GERR"],
  ]) {
    check(2, id, `${file} exists`, has(file), "fail");
  }

  // Client-side navigation. Raw <a> for an internal route discards the App
  // Router and reloads the document.
  let rawInternal = 0;
  const offenders = [];
  for (const f of walk("apps/web/app")) {
    if (!f.endsWith(".tsx")) continue;
    const src = read(f) ?? "";
    /* A `download` link is a file, not a page: `next/link` would attempt a
       client-side navigation to a route handler, so a raw <a> is right. */
    const hits = [...src.matchAll(/<a\s[^>]*>/g)].filter(
      (m) => /href=[{"]`?\/(?!\/)/.test(m[0]) && !/\sdownload[\s>=]/.test(m[0]),
    ).length;
    if (hits) {
      rawInternal += hits;
      offenders.push(`${relative(".", f).split(sep).join("/")}(${hits})`);
    }
  }
  check(
    6,
    "PERF-01",
    "Internal links use next/link rather than raw <a>",
    rawInternal === 0,
    "warn",
    rawInternal ? `${rawInternal} raw internal links: ${offenders.join(" ")}` : null,
  );
}

/* ── Phase 4 — Backend architecture ─────────────────────────────────────── */

{
  /*
   * The provider seam, enforced rather than described.
   *
   * `packages/providers/src/adapters/apollo.ts` opens by claiming this check
   * exists: "PRV-CHK in scripts/audit.mjs fails the build if the string
   * 'apollo' appears in an import path or a type name anywhere outside
   * packages/providers/src/adapters/". It did not exist. The discipline was
   * being followed by hand, which is the state every other check here was
   * written to replace — and a comment asserting a guarantee nothing enforces
   * is worse than no comment, because a reviewer trusts it.
   *
   * ── What this checks, precisely ──────────────────────────────────────────
   *
   * Import specifiers and type names only, exactly as the comment claims —
   * NOT every occurrence of a vendor's name. That distinction is the whole
   * reason this is implementable: vendor names legitimately appear as *data*
   * all over this repository. `enrich_company` maps 'apollo' to a record URL
   * and argues at length why that is coupling-free; `resolve_competitor_
   * mentions` lists "apollo", "clay" and "hunter" as ambiguous company names
   * a scanner must not over-match; the migration suite writes 'apollo' into
   * provider_calls a hundred times. A string check would flag all of it and
   * be switched off within a week.
   *
   * ── The three exempt paths ───────────────────────────────────────────────
   *
   *   adapters/    the vendor files themselves;
   *   registry.ts  the single seam the adapter header names — "deleting this
   *                file should break the build in exactly one place";
   *   scripts/     the provider test suite, whose job is to import an adapter
   *                directly and check the mapping it produces.
   *
   * ── Why @huntloop/crm is deliberately NOT covered ────────────────────────
   *
   * Its own `contract.ts` argues that it is one HubSpot module rather than a
   * registry, because there is exactly one CRM destination and abstracting
   * over one implementation is the premature abstraction this codebase avoids
   * elsewhere. Extending a vendor-hiding rule to a package that deliberately
   * does not hide its vendor would be enforcing the opposite of the recorded
   * decision. When a second CRM is real, that package grows a registry and
   * this check grows a second clause; not before.
   */
  const VENDORS = ["apollo", "hunter", "zerobounce", "firecrawl", "exa"];
  const EXEMPT = [
    "packages/providers/src/adapters/",
    "packages/providers/src/registry.ts",
    "packages/providers/scripts/",
  ];

  const leaks = [];
  for (const dir of ["packages", "apps/web"]) {
    for (const file of walk(dir)) {
      if (!/\.(ts|tsx)$/.test(file)) continue;
      if (EXEMPT.some((prefix) => file.startsWith(prefix))) continue;

      const src = stripComments(read(file) ?? "");
      for (const vendor of VENDORS) {
        /* An import or re-export whose specifier names the vendor. */
        /* Whole words only: "exa" is a vendor, "example-understanding" is not. */
        const imported = new RegExp(
          `(?:^|\\n)\\s*(?:import|export)[^;\\n]*from\\s*["'][^"']*\\b${vendor}\\b[^"']*["']`,
          "i",
        ).test(src);
        /* A declared or annotated type carrying the vendor's name —
           `interface ApolloPerson`, `type ApolloOrg`, `: ApolloThing`. The
           name must end where PascalCase starts the next word, so `ExaResult`
           counts and `Example` does not. */
        const typed = [
          ...src.matchAll(new RegExp(`(?:interface|type|class)\\s+(${vendor})(\\w*)|:\\s*(${vendor})(\\w*)\\s*[|&,;)>]`, "gi")),
        ].some((m) => !/^[a-z]/.test(m[2] ?? m[4] ?? ""));

        if (imported || typed) leaks.push(`${file} (${vendor})`);
      }
    }
  }

  check(
    4,
    "PRV-CHK",
    "No vendor is named in an import path or a type outside its adapter",
    leaks.length === 0,
    "fail",
    leaks.length ? leaks.join(", ") : null,
  );
}

/* ── Phase 4 — Paid calls go through the provider seam (pass 15, PROV-003) ── */

{
  // A raw fetch to a vendor outside packages/providers skips the cache, the
  // budget, the circuit breaker and the ledger the spend screens read.
  const VENDOR_HOSTS = /api\.apollo\.io|api\.hunter\.io|api\.zerobounce\.(?:net|in)/;
  const offenders = [...walk("apps"), ...walk("packages")]
    .filter((f) => /\.(ts|tsx|mjs)$/.test(f))
    .filter((f) => !f.startsWith("packages/providers/"))
    .filter((f) => !/\/scripts\/|\.test\.tsx?$/.test(f))
    .filter((f) => VENDOR_HOSTS.test(read(f) ?? ""));
  check(
    4,
    "PROV-003",
    "No vendor API is called outside packages/providers",
    offenders.length === 0,
    "fail",
    offenders.join(", "),
  );
}

/* ── Phase 4 — Readiness tracks the newest migration (pass 16, PROD-201) ─── */

{
  // Production refuses to serve on a partial schema, judged by one marker.
  // When that marker names an older migration than the repo has, a database
  // missing the newest one reads "complete" and the code that needs it fails
  // quietly. Pass 16 found it three migrations behind.
  const files = walk("packages/db/migrations")
    .map((f) => f.split("/").pop())
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort();
  const newest = files.at(-1) ?? "";
  const number = newest.slice(0, 4);
  const marker = `migration_${number}_applied`;
  const schema = read("apps/web/lib/schema.ts") ?? "";
  const doctor = read("packages/db/scripts/doctor.ts") ?? "";
  const declared = schema.match(/LATEST_MIGRATION\s*=\s*"(\d{4})"/)?.[1] ?? null;
  const problems = [];
  if (declared !== number) problems.push(`lib/schema.ts LATEST_MIGRATION=${declared ?? "unset"}, newest is ${number}`);
  if (!(read(`packages/db/migrations/${newest}`) ?? "").includes(marker)) problems.push(`${newest} defines no ${marker}()`);
  if (!doctor.includes(newest)) problems.push(`db:doctor has no row for ${newest}`);
  check(
    4,
    "SCHEMA-01",
    "The readiness probe and db:doctor name the newest migration",
    problems.length === 0,
    "fail",
    problems.join("; ") || null,
  );
}

/* ── Phase 4 — `as any` only goes down (pass 15, DEBT-003) ──────────────── */

{
  // Triaged in pass 15: nearly every cast is an untyped PostgREST row, the
  // rest a client surface shared by the tenant and admin clients — each with
  // its reason beside it. Removing them needs generated database types; until
  // then the count is a ceiling. Lower it when a cast goes; never raise it.
  const AS_ANY_CEILING = 104;
  const source = [...walk("apps/web/app"), ...walk("apps/web/lib"), ...walk("packages")]
    .filter((f) => /\.(ts|tsx)$/.test(f))
    .filter((f) => /^(apps\/web\/(app|lib)|packages\/[^/]+\/src)\//.test(f))
    .filter((f) => !/\.test\.tsx?$/.test(f));
  const count = source.reduce((n, f) => n + ((read(f) ?? "").match(/\bas any\b/g)?.length ?? 0), 0);
  check(
    4,
    "DEBT-003",
    `\`as any\` casts stay at or under ${AS_ANY_CEILING}`,
    count <= AS_ANY_CEILING,
    "fail",
    `${count} found`,
  );
}

/* ── Phase 5 — Security ─────────────────────────────────────────────────── */

{
  const nextConfig = read("apps/web/next.config.ts") ?? "";
  for (const header of [
    "Strict-Transport-Security",
    "X-Content-Type-Options",
    "X-Frame-Options",
    "Referrer-Policy",
    "Permissions-Policy",
  ]) {
    check(5, `SEC-H-${header}`, `${header} is set`, nextConfig.includes(header), "fail");
  }

  /*
   * The real policy is built per request in lib/csp.ts, because it carries a
   * nonce — so this reads that module rather than next.config.ts, which now
   * only carries the static `frame-ancestors` line.
   *
   * Comments are stripped first, and that is not incidental here: csp.ts
   * discusses `'unsafe-inline'` at length in prose explaining why script-src
   * does *not* have it. A check reading the raw file would find the word and
   * fail on the explanation — the same trap NAV-02 fell into, and the reason
   * `stripComments` exists.
   */
  const csp = stripComments(read("apps/web/lib/csp.ts") ?? "");
  const middleware = stripComments(proxySource());

  const hasScriptSrc = /"script-src"/.test(csp);
  const hasNonce = /nonce-\$\{nonce\}/.test(csp) && /createNonce/.test(middleware);
  // The two directives that make a script-src worth having. Without
  // object-src a plugin is still a code-execution path, and without base-uri
  // an injected <base> re-points every relative script URL on the page.
  const hasHardening = /"object-src"/.test(csp) && /"base-uri"/.test(csp);
  // `'unsafe-inline'` inside script-src would make the nonce decorative.
  const scriptSrcBlock = csp.match(/"script-src":\s*\[([^\]]*)\]/s)?.[1] ?? "";
  const nonceIsMeaningful = !/unsafe-inline/.test(scriptSrcBlock);

  check(
    5,
    "SEC-CSP",
    "A nonce-based script-src Content-Security-Policy is in place",
    hasScriptSrc && hasNonce && hasHardening && nonceIsMeaningful,
    "fail",
    hasScriptSrc && hasNonce && hasHardening && nonceIsMeaningful
      ? null
      : [
          !hasScriptSrc && "no script-src directive",
          !hasNonce && "no per-request nonce threaded through middleware",
          !hasHardening && "missing object-src or base-uri",
          !nonceIsMeaningful && "script-src allows 'unsafe-inline', which voids the nonce",
        ]
          .filter(Boolean)
          .join("; "),
  );

  // Report-only is the correct *default*, so this reports rather than gates.
  // It exists to stop the policy sitting in observation mode forever, which is
  // the usual fate of a CSP that ships report-only.
  const enforced = /CSP_ENFORCE === "true"/.test(csp);
  check(
    5,
    "SEC-CSP-MODE",
    "The CSP has a documented path from report-only to enforcing",
    enforced && /csp-report/.test(csp),
    "warn",
    "Set CSP_ENFORCE=true once the report stream is quiet — see SETUP.md.",
  );

  // The one Critical risk in plan D2. `packages/db/scripts/check-admin-imports`
  // is the authority; this is a cheap second look that runs in the same pass.
  //
  // Import statements only. Several files legitimately *mention* admin.ts in a
  // comment saying why they don't use it, and flagging those would train
  // whoever reads this output to ignore the one check that must never be noise.
  const ADMIN_IMPORT =
    /(?:^|\n)\s*(?:import[^;\n]*from\s*|export[^;\n]*from\s*)["'][^"']*(?:@huntloop\/db\/admin|db\/src\/admin)[^"']*["']|require\(["'][^"']*db\/(?:src\/)?admin/;
  const adminImports = walk("apps/web").filter(
    (f) => /\.(ts|tsx)$/.test(f) && ADMIN_IMPORT.test(read(f) ?? ""),
  );
  check(
    5,
    "SEC-ADMIN",
    "apps/ never imports the service-role client",
    adminImports.length === 0,
    "fail",
    adminImports.join(", "),
  );

  /*
   * Server Actions are public POST endpoints. Any wrapper that can reach a
   * paid model must resolve the caller's org first and refuse when it cannot —
   * RLS protects rows, and the Anthropic bill is not a row.
   */
  /* `agent` was missing until the quota check went in, which meant SEC-SPEND
     and SEC-RATELIMIT had never looked at it — a gate passes loudly and says
     nothing about the file it was not pointed at. Derived from the directory
     now, so the next wrapper is covered by existing. */
  const spendPaths = readdirSync(new URL("../apps/web/lib/ai", import.meta.url))
    .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"))
    .map((f) => f.replace(/\.ts$/, ""));
  const unguarded = spendPaths.filter((name) => {
    const src = read(`apps/web/lib/ai/${name}.ts`) ?? "";
    if (!src.includes("runTask")) return false;
    return !(src.includes("resolveRecorder") && /if\s*\(!resolved\.ok\)/.test(src));
  });
  check(
    5,
    "SEC-SPEND",
    "Every model-calling wrapper refuses an unresolvable org",
    unguarded.length === 0,
    "fail",
    unguarded.length ? `Unguarded: ${unguarded.join(", ")}` : null,
  );

  /*
   * The other half of SEC-SPEND. That one stops a non-member spending the
   * budget; this one bounds how fast a member can. Both are `fail`, because a
   * wrapper silently losing its limiter looks exactly like one that never had
   * it — and the symptom is a bill, which arrives a month late.
   */
  const unlimited = spendPaths.filter((name) => {
    const src = read(`apps/web/lib/ai/${name}.ts`) ?? "";
    if (!src.includes("runTask")) return false;
    return !(src.includes("consumeRateLimit") && /if\s*\(!budget\.allowed\)/.test(src));
  });
  check(
    5,
    "SEC-RATELIMIT",
    "Every model-calling wrapper consumes a rate-limit budget",
    unlimited.length === 0,
    "fail",
    unlimited.length ? `Unlimited: ${unlimited.join(", ")}` : null,
  );

  /**
   * ANL-04. The rate limit bounds how *fast*; this bounds how *much*.
   *
   * They are different questions and the app enforced only the first, so
   * somebody clicking Analyze once a minute stayed inside every limit for a
   * month and spent without bound. Worse, nothing on this path incremented
   * `usage_counters`, so the usage screen reported a figure that excluded
   * every run started from the UI — the bill and the meter disagreed, and the
   * meter was the one on screen.
   *
   * `fail`, like its rate-limit sibling, and for the same reason: a wrapper
   * that quietly loses its ceiling looks exactly like one that never had it,
   * and the symptom arrives a month later as an invoice.
   */
  const uncapped = spendPaths.filter((name) => {
    const src = read(`apps/web/lib/ai/${name}.ts`) ?? "";
    if (!src.includes("runTask")) return false;
    return !(src.includes("withinAiBudget") && src.includes("countAiRun"));
  });
  check(
    5,
    "SEC-QUOTA",
    "Every model-calling wrapper checks the monthly quota and counts the run",
    uncapped.length === 0,
    "fail",
    uncapped.length ? `Uncapped: ${uncapped.join(", ")}` : null,
  );

  // The counters must be unwritable by the party they constrain.
  const rateLimitSql = read("packages/db/migrations/0005_rate_limits.sql") ?? "";
  check(
    5,
    "SEC-RATELIMIT-RLS",
    "rate_limits grants read only — no tenant write policy",
    rateLimitSql.includes("for select using") &&
      !/create policy[^;]*for (all|insert|update)[^;]*on (public\.)?rate_limits/i.test(
        rateLimitSql,
      ),
    "fail",
  );

  /*
   * Not "is zod installed" — that only proves someone ran npm install. Every
   * "use server" module is a public POST endpoint, so the check is that each
   * one actually parses what it is handed.
   *
   * Matching on the call rather than on the import, because an unused import
   * satisfies a grep and validates nothing.
   *
   * `parseForm` joined the list when the module forms arrived. It is the
   * same guarantee as `parseInput` — both call `safeParse` and neither
   * returns a value the caller can use without checking `ok` — and it differs
   * only in reporting *which field* failed, which a nine-field form needs and
   * a single scalar does not. Leaving it out would have made every form
   * action look unvalidated, and the usual response to a check that fails on
   * correct code is to stop believing the check.
   */
  const actionFiles = walk("apps/web/app").filter(
    (f) => /\.ts$/.test(f) && /^["']use server["']/.test((read(f) ?? "").trimStart()),
  );
  const unvalidated = actionFiles.filter(
    (f) => !/parseInput\(|parseForm\(|safeParse\(/.test(read(f) ?? ""),
  );
  check(
    5,
    "SEC-VAL",
    "Every Server Action validates its inputs at runtime",
    actionFiles.length > 0 && unvalidated.length === 0,
    "fail",
    actionFiles.length === 0
      ? "No action modules found — the detector is probably wrong."
      : `Unvalidated: ${unvalidated.join(", ")}`,
  );

  /*
   * TEST-105: the file-level check above passes a whole module when one
   * function in it validates. Each exported action must itself reach a
   * membership guard: directly (`mutate`, `currentViewer`, `auth.getUser`),
   * through a function in the same file that does, or through one of the
   * helpers below, each of which is checked here to contain a guard. An
   * action that is public on purpose (sign-in, unsubscribe, a visitor's
   * research) says why in a `// public-action:` comment above it.
   */
  const DIRECT_GUARD = /\bmutate\s*[<(]|\bcurrentViewer\s*\(|\bauth\.getUser\s*\(/;
  const HELPER_GUARD = /\bmutate\s*[<(]|\bcurrentViewer\s*\(|\bauth\.getUser\s*\(|\bresolveRecorder\s*\(|\brequireOrgId\s*\(|\bload\s*[<(]/;
  const GUARDED_HELPERS = [
    // AI wrappers: resolveRecorder refuses a caller who is not a member.
    "qualify", "whyNow", "summarizeBattlecard", "explain", "draft", "recommend", "research",
    // Loaders: load() with requireOrgId, which resolves the org through the viewer's membership.
    "requireOrgId", "getThreadMessages", "getCompetitor", "getPerformance",
    // Writers built on mutate() or the signed-in user.
    "approveJoinRequest", "declineJoinRequest", "saveGoalsStep", "saveIcpStep", "saveSourcesStep",
    "completeOnboarding", "saveYouStep", "saveObjectivesStep", "saveCompanyStep", "setOnboardingStep",
    "listMemberships",
  ];
  const libSources = walk("apps/web/lib").filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));
  const helperProblems = GUARDED_HELPERS.filter((name) => {
    const def = new RegExp(`export\\s+(async\\s+)?function\\s+${name}\\s*[<(]`);
    for (const f of libSources) {
      const src = read(f) ?? "";
      const m = def.exec(src);
      if (!m) continue;
      const rest = src.slice(m.index + 1);
      const next = rest.search(/\nexport\s/);
      return !HELPER_GUARD.test(next < 0 ? rest : rest.slice(0, next));
    }
    return true; // not found: the list names something that no longer exists
  });
  const unguardedActions = [];
  for (const f of actionFiles) {
    const src = (read(f) ?? "").replace(/\r\n/g, "\n");
    const marks = [...src.matchAll(/^(export\s+)?(async\s+)?function\s+(\w+)|^(export\s+)?const\s+(\w+)\s*=/gm)].map(
      (m) => ({ at: m.index, exported: Boolean(m[1] || m[4]), name: m[3] || m[5] }),
    );
    const bodies = new Map(
      marks.map((m, k) => [m.name, { ...m, body: src.slice(m.at, k + 1 < marks.length ? marks[k + 1].at : src.length) }]),
    );
    const calls = (body, name) => new RegExp(`\\b${name}\\s*[<(]`).test(body);
    const guarded = (name, seen = new Set()) => {
      const b = bodies.get(name);
      if (!b || seen.has(name)) return false;
      seen.add(name);
      if (DIRECT_GUARD.test(b.body) || GUARDED_HELPERS.some((h) => calls(b.body, h))) return true;
      return [...bodies.keys()].some((other) => other !== name && calls(b.body, other) && guarded(other, seen));
    };
    for (const b of bodies.values()) {
      if (!b.exported) continue;
      const above = src.slice(0, b.at).split("\n").slice(-12).join("\n");
      if (/\/\/\s*public-action:\s*\S/.test(above)) continue;
      if (!guarded(b.name)) unguardedActions.push(`${f}:${b.name}`);
    }
  }
  check(
    5,
    "SEC-ACTION-GUARD",
    "Every exported Server Action reaches a membership guard, or says why it is public",
    helperProblems.length === 0 && unguardedActions.length === 0,
    "fail",
    [
      helperProblems.length ? `Listed helpers with no guard, or not found: ${helperProblems.join(", ")}` : "",
      unguardedActions.length ? `Unguarded: ${unguardedActions.join(", ")}` : "",
    ].filter(Boolean).join(" · ") || null,
  );
}

/* ── Phase 8 — SEO ──────────────────────────────────────────────────────── */

{
  for (const [file, id] of [
    ["apps/web/app/robots.ts", "SEO-ROBOTS"],
    ["apps/web/app/sitemap.ts", "SEO-SITEMAP"],
  ]) {
    check(8, id, `${file} exists`, has(file), "fail");
  }

  const layout = read("apps/web/app/layout.tsx") ?? "";
  check(8, "SEO-BASE", "metadataBase is set", layout.includes("metadataBase"), "fail");
  check(8, "SEO-OG", "Open Graph tags are set", layout.includes("openGraph"), "warn");

  /* ML-17, ML-18, ML-8: the site described for machines, in its own words
     (lib/machine-readable.ts). Fails if the home page loses its JSON-LD, or
     either text file loses its route or falls behind the session guard. */
  /* The route renders HomeV2, which carries the JSON-LD. */
  const home = ["apps/web/app/(marketing)/page.tsx", "apps/web/app/(marketing)/_home-v2/HomeV2.tsx"].map((p) => read(p) ?? "").join("\n");
  const guard = proxySource();
  const machineMissing = [
    home.includes('type="application/ld+json"') ? null : "home page JSON-LD",
    /* ML-32: the help questions reach the JSON-LD from the list that renders them. */
    home.includes("homeStructuredData(siteUrl().toString(), helpItems(") ? null : "home page FAQPage from helpItems",
    has("apps/web/app/llms.txt/route.ts") && guard.includes("llms\\\\.txt") ? null : "llms.txt route or its guard exclusion",
    has("apps/web/app/.well-known/security.txt/route.ts") && guard.includes("\\\\.well-known/security\\\\.txt")
      ? null
      : "security.txt route or its guard exclusion",
  ].filter(Boolean);
  check(8, "SEO-MACHINE", "JSON-LD, llms.txt and security.txt are in place and outside the guard", machineMissing.length === 0, "fail", machineMissing.join(", ") || null);

  // A crawler route behind the auth guard is a policy nothing can read.
  const mw = proxySource();
  check(
    8,
    "SEO-MW",
    "robots.txt and sitemap.xml are excluded from the auth matcher",
    /robots\\?\.txt/.test(mw) && /sitemap\\?\.xml/.test(mw),
    "fail",
  );

  /*
   * Every URL the sitemap submits must be crawlable by the robots policy.
   *
   * These two files are written independently and read by the same crawler,
   * which is how they came to disagree: `robots.ts` disallowed any path with
   * a second segment to cover tenant routes, and that also matched all eight
   * marketing pages
   * `sitemap.ts` submits — so the site asked to be indexed and refused to be
   * crawled at the same time, in a way neither file could show on its own.
   *
   * Matching is the robots.txt rule: longest matching path wins, allow wins a
   * tie. Only the prefixes are compared, which is all this needs — the
   * question is whether a *group* of pages is reachable, not whether one
   * generated slug is.
   */
  {
    const robots = read("apps/web/app/robots.ts") ?? "";
    const sitemapSrc = read("apps/web/app/sitemap.ts") ?? "";
    const list = (name) =>
      (robots.match(new RegExp(`${name}:\\s*\\[([^\\]]*)\\]`, "s"))?.[1] ?? "")
        .match(/"([^"]+)"/g)
        ?.map((s) => s.slice(1, -1)) ?? [];

    const allow = list("allow");
    const disallow = list("disallow");
    /* The prefixes sitemap.ts builds URLs under, as literals in its source. */
    const submitted = [...sitemapSrc.matchAll(/url\(`?\/([a-z-]+)\//g)].map((m) => `/${m[1]}/`);

    const matches = (rule, path) =>
      new RegExp(`^${rule.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}`).test(path);
    const score = (rules, path) =>
      Math.max(0, ...rules.filter((r) => matches(r, path)).map((r) => r.length));

    const blocked = [...new Set(submitted)].filter(
      (p) => score(disallow, p) > score(allow, p),
    );

    check(
      8,
      "SEO-AGREE",
      "Every prefix the sitemap submits is crawlable by robots.txt",
      blocked.length === 0,
      "fail",
      blocked.length
        ? `sitemap.xml submits ${blocked.join(", ")} and robots.txt disallows it.`
        : null,
    );
  }

  /*
   * The legal pages, and the rule that keeps a draft from becoming published.
   *
   * `lib/legal.ts` holds the facts only the business can supply — entity
   * name, registered address, jurisdiction, lawful basis — as explicit nulls
   * rather than plausible strings. Until they are filled in, three things
   * have to stay true together, and they are in three different files:
   *
   *   · each page sets `robots: noindex`
   *   · robots.txt disallows all three paths
   *   · the marketing footer does not link them
   *
   * Any one of those drifting publishes a document whose first paragraph
   * says it is not in force. LEGAL-01 is a warning that counts what is still
   * missing; LEGAL-02 is a hard failure if the pages are exposed while it is.
   */
  {
    const legal = read("apps/web/lib/legal.ts") ?? "";
    const pages = ["privacy", "terms", "acceptable-use"];

    /* Counted against `REQUIRED` rather than against every PENDING entry, so
       this number is the same one the page's own banner shows. Two fields
       are deliberately optional — `registrationNumber`, because not every
       jurisdiction issues one, and `euRepresentative`, because "none
       needed" is a legitimate final answer — and counting them here would
       make the audit and the page disagree about the same question. */
    const required = (legal.match(/const REQUIRED[^=]*=\s*\[([\s\S]*?)\];/)?.[1] ?? "")
      .match(/"(\w+)"/g)
      ?.map((s) => s.slice(1, -1)) ?? [];
    const pendingAll = [...legal.matchAll(/^\s{2}(\w+):\s*PENDING,/gm)].map((m) => m[1]);

    /* A named top-level block of lib/legal.ts, up to the bracket that closes
       it at the start of a line. */
    const block = (name) =>
      legal.replace(/\r\n/g, "\n").match(new RegExp(`export const ${name}\\b[^=]*=\\s*[[{]([\\s\\S]*?)\\n[\\]}];`))?.[1] ?? "";
    /* Every DECISIONS field is required (December 2026; lib/legal.ts says why). */
    const decisionKeys = [...block("DECISIONS").matchAll(/^\s{2}(\w+):/gm)].map((m) => m[1]);
    const missing = pendingAll.filter((f) => required.includes(f) || decisionKeys.includes(f));

    /* The whole legal set, from the one list robots, the footer and the proxy
       also read: the three original pages and everything under /legal. */
    const legalPaths = [...block("LEGAL_PAGES").matchAll(/path:\s*"(\/[^"]+)"/g)].map((m) => m[1]);
    const pageFile = (path) => `apps/web/app/(marketing)${path}/page.tsx`;
    const noindexGate = /robots:\s*legalIsComplete\(\)\s*\?\s*undefined\s*:\s*\{\s*index:\s*false/;

    check(
      8,
      "LEGAL-01",
      "Every fact the legal pages need has been supplied",
      missing.length === 0,
      "warn",
      missing.length
        ? `${missing.length} required fact(s) still PENDING in lib/legal.ts: ` +
          `${missing.join(", ")}. The pages exist and stay unpublished — noindex, ` +
          `disallowed and unlinked — until these are filled in.`
        : null,
    );

    const present = pages.filter((p) => has(`apps/web/app/(marketing)/${p}/page.tsx`));
    check(
      8,
      "LEGAL-03",
      "The privacy, terms and acceptable-use pages exist",
      present.length === pages.length,
      "fail",
      present.length === pages.length
        ? null
        : `Missing: ${pages.filter((p) => !present.includes(p)).join(", ")}.`,
    );

    if (missing.length) {
      const robots = read("apps/web/app/robots.ts") ?? "";
      // The site footer, shared by every public page since December 2026.
      const landing = read("apps/web/app/(marketing)/_site/SiteChrome.tsx") ?? "";

      /* Each guard is checked by the thing that actually gates it, not by a
         proxy: the pages gate on `legalIsComplete()` in their `robots`
         metadata, robots.ts gates the same way, and the footer wraps the
         links in the same call. */
      const gated = [...legalPaths, "/legal"].every((p) => noindexGate.test(read(pageFile(p)) ?? ""));
      const robotsGated = /legalIsComplete\(\)/.test(robots) && /LEGAL_PAGES/.test(robots);
      const footerGated = /legalIsComplete\(\)\s*&&/.test(landing);

      check(
        8,
        "LEGAL-02",
        "Incomplete legal pages are noindex, disallowed and unlinked",
        gated && robotsGated && footerGated,
        "fail",
        gated && robotsGated && footerGated
          ? null
          : "A legal page with PENDING facts is reachable: " +
            [
              gated ? null : "a page is missing its noindex gate",
              robotsGated ? null : "robots.ts does not gate them",
              footerGated ? null : "the footer links them unconditionally",
            ]
              .filter(Boolean)
              .join("; ") +
            ".",
      );
    }

    /*
     * LEGAL-PAGES: every entry in LEGAL_PAGES is a real page carrying the
     * noindex gate, and the request guard lets signed-out readers reach it.
     * A page that exists but is left off the list is the other failure: it
     * would be unlinked forever and escape LEGAL-02.
     */
    {
      const proxy = proxySource();
      const missingPage = legalPaths.filter((p) => !has(pageFile(p)));
      const ungated = legalPaths.filter((p) => has(pageFile(p)) && !noindexGate.test(read(pageFile(p)) ?? ""));
      const unlisted = walk("apps/web/app/(marketing)/legal")
        .filter((f) => f.endsWith("/page.tsx"))
        .map((f) => f.replace("apps/web/app/(marketing)", "").replace(/\/page\.tsx$/, ""))
        .filter((p) => p !== "/legal" && !legalPaths.includes(p));
      const guarded = ["/privacy", "/terms", "/acceptable-use", "/legal"].filter((p) => !proxy.includes(`"${p}"`));
      const problems = [
        missingPage.length ? `no page for ${missingPage.join(", ")}` : null,
        ungated.length ? `no noindex gate on ${ungated.join(", ")}` : null,
        unlisted.length ? `not in LEGAL_PAGES: ${unlisted.join(", ")}` : null,
        guarded.length ? `proxy.ts does not let signed-out readers reach ${guarded.join(", ")}` : null,
      ].filter(Boolean);
      check(8, "LEGAL-PAGES", "Every legal page is listed, gated and publicly reachable", problems.length === 0, "fail", problems.join("; ") || null);
    }

    /*
     * LEGAL-PROC: the sub-processor list matches the code.
     *
     * Added in December 2026, when Resend and Cloudflare Turnstile were found
     * receiving personal data with no row in PROCESSORS. Three ways a row can
     * be missing or stale, each checked against the code:
     *   · a row whose evidence file no longer exists;
     *   · a provider adapter or CRM integration no row cites;
     *   · an API host in the source that maps to no row and is not a public
     *     data source. An unknown `api.*` host is how a new vendor arrives.
     */
    {
      const processors = block("PROCESSORS");
      const evidence = [...processors.matchAll(/evidence:\s*"([^"]+)"/g)].map((m) => m[1]);
      const names = [...processors.matchAll(/name:\s*"([^"]+)"/g)].map((m) => m[1]).join(" | ");
      const stale = evidence.filter((e) => !has(e));
      const integrations = [
        ...walk("packages/providers/src/adapters"),
        ...walk("packages/crm/src").filter((f) => /hubspot|salesforce|pipedrive|attio/i.test(f)),
      ].filter((f) => f.endsWith(".ts") && !/\.test\.ts$/.test(f));
      /* Downloads public files and sends nothing about anybody, so nobody is
         processing personal data for us: the PUBLIC_SOURCES case, as an adapter. */
      const PUBLIC_ADAPTERS = ["packages/providers/src/adapters/overture.ts"];
      const uncited = integrations.filter((f) => !PUBLIC_ADAPTERS.includes(f) && !evidence.some((e) => f === e || f.startsWith(`${e}/`)));

      /* Host → the PROCESSORS name it belongs to. PUBLIC_SOURCES are pages
         and APIs Huntloop reads as public data (job boards); they receive no
         personal data from us. */
      const HOSTS = {
        "api.apollo.io": "Apollo", "app.apollo.io": "Apollo",
        "api.hunter.io": "Hunter", "api.zerobounce.net": "ZeroBounce", "api.firecrawl.dev": "Firecrawl", "api.exa.ai": "Exa",
        "api.hubapi.com": "HubSpot", "app.hubspot.com": "HubSpot",
        "api.resend.com": "Resend", "api.inngest.com": "Inngest",
        "api.anthropic.com": "Anthropic", "challenges.cloudflare.com": "Cloudflare",
        "eu.i.posthog.com": "PostHog", "us.i.posthog.com": "PostHog",
        "gmail.googleapis.com": "Google", "graph.microsoft.com": "Microsoft",
      };
      const PUBLIC_SOURCES = ["api.ashbyhq.com", "api.lever.co", "boards-api.greenhouse.io", "api.workable.com"];
      const sources = [
        ...walk("packages").filter((f) => f.includes("/src/")),
        ...walk("apps/web/lib"),
        ...walk("apps/web/app"),
      ].filter((f) => /\.(ts|tsx|mjs)$/.test(f) && !/\.test\.tsx?$|\/fixtures?\/|\/scripts\//.test(f));
      const hosts = new Set();
      for (const f of sources) {
        for (const m of stripComments(read(f) ?? "").matchAll(/https:\/\/((?:api|app)\.[a-z0-9.-]+|challenges\.cloudflare\.com|[a-z]{2}\.i\.posthog\.com)/g)) hosts.add(m[1]);
      }
      /* Huntloop's own hosts and reserved example domains are not vendors. */
      const own = (h) => /huntloop|\.(example|test|local|invalid)$/.test(h);
      const undisclosed = [...hosts].filter(
        (h) => !own(h) && !PUBLIC_SOURCES.includes(h) && !(HOSTS[h] && names.includes(HOSTS[h])),
      );

      const problems = [
        stale.length ? `evidence path missing: ${stale.join(", ")}` : null,
        uncited.length ? `integration with no PROCESSORS row: ${uncited.join(", ")}` : null,
        undisclosed.length ? `outbound host not disclosed (add a PROCESSORS row, or PUBLIC_SOURCES if it receives no personal data): ${undisclosed.join(", ")}` : null,
      ].filter(Boolean);
      check(8, "LEGAL-PROC", "The sub-processor list matches the integrations in the code", problems.length === 0, "fail", problems.join("; ") || null);
    }

    /*
     * LEGAL-COOKIES: every file that writes a cookie is named in a COOKIES
     * row's evidence. Added when the list said four cookies and the code set
     * seven. A new cookie in an existing file passes this check, so the
     * trigger list in docs/legal/compliance-loop.md still applies.
     */
    {
      const cookies = block("COOKIES");
      const cited = [...cookies.matchAll(/"((?:apps|packages)\/[^"]+)"/g)].map((m) => m[1]);
      const writers = [...walk("apps/web"), ...walk("packages").filter((f) => f.includes("/src/"))]
        .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$|\/e2e/.test(f))
        .filter((f) => /cookies\(\)\)\.set\(|store\.set\(|document\.cookie\s*=|\.cookies\.set\(|cookieStore\.set|setAll\s*[:(]/.test(stripComments(read(f) ?? "")));
      const unlisted = writers.filter((f) => !cited.includes(f));
      check(
        8,
        "LEGAL-COOKIES",
        "Every file that writes a cookie is disclosed in lib/legal.ts COOKIES",
        unlisted.length === 0,
        "fail",
        unlisted.length ? `Writes a cookie but no COOKIES row cites it: ${unlisted.join(", ")}. Add the cookie (or the file to its row's evidence) and say why it is strictly necessary.` : null,
      );
    }

    /* LEGAL-FRESH: the compliance register has been reviewed within 90 days.
       The register is confidential (it lists open legal gaps), so since the
       2026-12-17 exposure audit it lives in internal/, which is not in the
       public repository. A checkout without it (CI) cannot judge, and says so. */
    {
      const path = "internal/legal/compliance-register.md";
      const register = read(path);
      const reviewed = register?.match(/Last reviewed:\*\*\s*(\d{4}-\d{2}-\d{2})/)?.[1];
      const age = reviewed ? (Date.now() - Date.parse(`${reviewed}T00:00:00Z`)) / 86_400_000 : Infinity;
      check(
        8,
        "LEGAL-FRESH",
        "The compliance register was reviewed in the last 90 days",
        register === null || age <= 90,
        "warn",
        register === null
          ? `${path} is not in this checkout (internal, kept off the public repository); run audit:site on the owner's machine to check it.`
          : reviewed
            ? `Last reviewed ${reviewed}, ${Math.floor(age)} days ago. Run /compliance-audit (internal/legal/compliance-loop.md).`
            : `${path} has no 'Last reviewed' date.`,
      );
    }
  }

  check(
    8,
    "SEO-ICON",
    "A favicon / app icon exists",
    has("apps/web/app/icon.svg") ||
      has("apps/web/app/icon.png") ||
      has("apps/web/app/favicon.ico"),
    "warn",
    "No icon route; browsers request /favicon.ico and get the app's 404.",
  );
}

/* ── Phase 9 — Testing ──────────────────────────────────────────────────── */

{
  for (const ws of ["apps/web", "packages/ui", "packages/ai", "packages/db"]) {
    const pkg = JSON.parse(read(`${ws}/package.json`) ?? "{}");
    check(
      9,
      `TEST-${ws.split("/")[1]}`,
      `${ws} has a test script`,
      Boolean(pkg.scripts?.test),
      "warn",
    );
  }

  const hasE2E =
    has("playwright.config.ts") || has("cypress.config.ts") || has("e2e");
  check(9, "TEST-E2E", "An end-to-end suite exists", hasE2E, "warn", "No browser-level test covers sign-in or onboarding.");
}

/* ── Phase 1 — What's new is a view of CHANGELOG.md (DOC-CHANGELOG) ── */

{
  const { renderChangelogModule } = await import("./changelog-data.mjs");
  const have = (read("apps/web/lib/changelog.generated.ts") ?? "").replace(/\r\n/g, "\n");
  check(
    1,
    "DOC-CHANGELOG",
    "The What's new page's data matches CHANGELOG.md",
    have === renderChangelogModule(),
    "fail",
    "Regenerate it: node scripts/changelog-data.mjs",
  );
}

/* ── Phase 1 — Releases follow semantic versioning (DOC-RELEASE) ── */

{
  /*
   * scripts/release.mjs turns [Unreleased] into a version on every
   * deployment; it can only classify the headings in release-lib.mjs, and
   * the site shows package.json's version as the current one. This fails
   * before a push that would make the release job refuse or lie.
   */
  const { changelogProblems } = await import("./release-lib.mjs");
  const problems = changelogProblems(read("CHANGELOG.md") ?? "", JSON.parse(read("package.json") ?? "{}").version);
  const webVersion = JSON.parse(read("apps/web/package.json") ?? "{}").version;
  const rootVersion = JSON.parse(read("package.json") ?? "{}").version;
  if (webVersion !== rootVersion) problems.push(`apps/web/package.json says ${webVersion}, package.json ${rootVersion}`);
  check(
    1,
    "DOC-RELEASE",
    "CHANGELOG.md can be released: known headings, dated MAJOR.MINOR.PATCH versions, newest first, matching package.json",
    problems.length === 0,
    "fail",
    problems.join("; "),
  );
}

/* ── Phase 1 — The feature reference is a view of the catalogue (DOC-FEATURES) ── */

{
  /*
   * docs/product/features.md was hand-written in September and drifted from
   * the code while brochure/catalogue.mjs, which the PDFs and pass 22 read,
   * stayed current. The page is now generated from the catalogue; this fails
   * when someone edits one without the other.
   */
  const { renderFeatures } = await import("./features-doc.mjs");
  const have = (read("docs/product/features.md") ?? "").replace(/\r\n/g, "\n");
  check(
    1,
    "DOC-FEATURES",
    "docs/product/features.md matches brochure/catalogue.mjs",
    have === renderFeatures(),
    "fail",
    "Regenerate it: node scripts/features-doc.mjs",
  );
}

/* ── Phase 3 — Fixture-backed screens ───────────────────────────────────── */

{
  const fixtureScreens = walk("apps/web/app")
    .filter((f) => f.endsWith("page.tsx"))
    .filter((f) => /lib\/fixtures|not implemented/.test(read(f) ?? ""));
  check(
    3,
    "FEAT-FIXTURE",
    "No screen is still backed by fixtures",
    fixtureScreens.length === 0,
    "warn",
    fixtureScreens.map((f) => f.replace("apps/web/app", "")).join(", "),
  );

  /*
   * FEAT-DEMO — the check that FEAT-FIXTURE could not make.
   *
   * FEAT-FIXTURE greps for an import of `lib/fixtures`. The Command Center
   * never had one: its numbers were `value={12}` written inline, so it passed
   * that check while rendering invented pipeline figures. That was tolerable
   * only while `DataSourceBanner` was on every page saying "demo data" —
   * which it stops doing the moment a database is connected, exactly when the
   * surrounding screens start showing real rows and the invented ones become
   * indistinguishable from them.
   *
   * So: a screen under /[org] must either read through `lib/data` — where
   * every loader carries its own `DataSource` — or render `DemoFigures`,
   * which has no quiet state. Failing rather than warning, because §7 aimed
   * at ourselves is the product's central claim and this is the one check
   * standing behind it.
   */
  const unmarked = walk("apps/web/app/(app)")
    .filter((f) => f.endsWith("page.tsx"))
    .filter((f) => {
      const src = read(f) ?? "";
      /* A page that only redirects renders nothing to label. */
      const redirectOnly = /permanentRedirect\(|\bredirect\(/.test(src) && !/return \(/.test(src);
      /* A page that only frames another file of its own route is read there. */
      const shared = [...src.matchAll(/from "(\.\.?\/[A-Z][\w/]*)"/g)].map((m) => read(join(dirname(f), `${m[1]}.tsx`)) ?? "");
      return !redirectOnly && ![src, ...shared].some((s) => /lib\/data\//.test(s) || /DemoFigures/.test(s));
    });
  check(
    3,
    "FEAT-DEMO",
    "Every /[org] screen either reads lib/data or says its figures are demo",
    unmarked.length === 0,
    "fail",
    unmarked.map((f) => f.replace("apps/web/app", "")).join(", "),
  );
}

/* ── Phase 6 — Data access: select strings name real columns (C1) ──────── */

{
  /*
   * PANEL-102 selected `contact_fit_scores.explanation` and PANEL-115
   * `messages.approved_at`. Neither column exists, PostgREST answered 42703,
   * the loader swallowed the error, and a live feature was silently empty
   * while the demo fixtures made it look fine. `check:types` checks
   * `types.ts`, not the strings passed to `.select()`.
   *
   * This reads every literal `.from("t").select("…")` (and the jobs scope's
   * `.select("t", "…")`) in app and package source, and resolves each column
   * — including inside an embedded `rel(…)` whose name is a known table —
   * against the generated schema reference, which is built from the
   * migrations themselves. Non-literal selects are skipped, not guessed.
   */
  const reference = read("docs/spec/generated/schema-reference.md") ?? "";
  const columns = new Map();
  let current = null;
  for (const line of reference.split(/\r?\n/)) {
    const heading = /^## ([a-z_][a-z0-9_]*)\s*$/.exec(line);
    if (heading) {
      current = heading[1];
      columns.set(current, new Set());
      continue;
    }
    if (/^## /.test(line)) current = null;
    const col = current && /^\| `([a-z_][a-z0-9_]*)` \|/.exec(line);
    if (col) columns.get(current).add(col[1]);
  }
  // Sections that are not relations (functions, enums) end up empty; drop them.
  for (const [t, set] of columns) if (set.size === 0) columns.delete(t);

  /** Split on top-level commas, keeping `rel(a, b)` together. */
  const splitTop = (s) => {
    const out = [];
    let depth = 0;
    let buf = "";
    for (const ch of s) {
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === "," && depth === 0) {
        out.push(buf);
        buf = "";
      } else buf += ch;
    }
    out.push(buf);
    return out.map((x) => x.trim()).filter(Boolean);
  };

  const unknown = [];
  const verify = (table, list, where) => {
    const known = columns.get(table);
    if (!known) return; // auth.*, views not in the reference, RPCs
    for (const token of splitTop(list)) {
      const embed = /^(?:[a-z_][a-z0-9_]*:)?([a-z_][a-z0-9_]*)(?:![a-z0-9_]+)*\s*\(([\s\S]*)\)$/i.exec(token);
      if (embed) {
        const [, rel, inner] = embed;
        if (rel === "count" && inner.trim() === "") continue;
        if (columns.has(rel)) verify(rel, inner, where);
        continue;
      }
      if (token === "*" || token === "count") continue;
      const name = token
        .replace(/^[a-z_][a-z0-9_]*:/i, "") // alias:
        .replace(/::[a-z_ ]+$/i, "") // ::cast
        .replace(/->>?.*$/, "") // json path
        .trim();
      if (!/^[a-z_][a-z0-9_]*$/.test(name)) continue;
      if (!known.has(name)) unknown.push(`${where}: ${table}.${name}`);
    }
  };

  /** A string expression made only of literals joined by `+`, or null. */
  const literal = (expr) => {
    const parts = expr.trim().split(/\s*\+\s*/);
    let out = "";
    for (const p of parts) {
      const m = /^"([^"\\]*)"$|^'([^'\\]*)'$|^`([^`$\\]*)`$/.exec(p.trim());
      if (!m) return null;
      out += m[1] ?? m[2] ?? m[3];
    }
    return out;
  };

  const files = [
    ...walk("apps/web/lib"),
    ...walk("apps/web/app"),
    ...readdirSync(join(ROOT, "packages")).flatMap((p) => walk(`packages/${p}/src`)),
  ].filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f));

  let scanned = 0;
  for (const f of files) {
    const src = read(f) ?? "";
    const fromSelect = /\.from\(\s*["'`]([a-z_][a-z0-9_]*)["'`]\s*\)\s*\.select\(\s*((?:["'`][^"'`]*["'`]\s*\+?\s*)+)[,)]/g;
    const scopeSelect = /\.select\(\s*["']([a-z_][a-z0-9_]*)["']\s*,\s*((?:["'`][^"'`]*["'`]\s*\+?\s*)+)[,)]/g;
    for (const re of [fromSelect, scopeSelect]) {
      for (const m of src.matchAll(re)) {
        const list = literal(m[2]);
        if (list === null) continue;
        scanned++;
        const line = src.slice(0, m.index).split("\n").length;
        verify(m[1], list, `${f}:${line}`);
      }
    }
  }

  /* C11 (pass 22, V-05). The same for filters: `.eq("source_id", …)` on a
     table without that column fails at runtime as surely as a bad select.
     Only calls chained onto the query are read, so a callback's filters on
     another table are not. */
  const unknownFilters = [];
  let filters = 0;
  const FILTER = /^\.(eq|neq|gt|gte|lt|lte|in|is|like|ilike|contains|not|order)\s*\(\s*["']([^"']+)["']/;
  for (const f of files) {
    const src = stripComments(read(f) ?? "");
    const heads = [
      ...src.matchAll(/\.from\(\s*["']([a-z_][a-z0-9_]*)["']\s*\)/g),
      ...src.matchAll(/\bscope\s*\.(?:select|update)\(\s*["']([a-z_][a-z0-9_]*)["']/g),
    ];
    for (const m of heads) {
      const known = columns.get(m[1]);
      if (!known) continue;
      let i = m.index + (m[0].startsWith(".from") ? m[0].length : m[0].indexOf("("));
      for (;;) {
        while (/\s/.test(src[i] ?? "")) i++;
        if (src[i] === ".") {
          const hit = FILTER.exec(src.slice(i, i + 160));
          if (hit) {
            filters++;
            /* A dotted path filters an embed: `companies.company_triggers.deleted_at`
               names a column of the last table on the path (PERF-103). An
               alias that is not a table (`inbound_total`) is not checked. */
            const path = hit[2].replace(/->>?.*$/, "").split(".");
            const head = path[0];
            const inner = path.length > 1 ? path[path.length - 1] : undefined;
            const embed = path.length > 1 ? path[path.length - 2] : undefined;
            const ok = inner ? !columns.has(embed) || columns.get(embed).has(inner) : known.has(head) || hit[1] === "order";
            if (!ok) unknownFilters.push(`${f}:${src.slice(0, i).split("\n").length}: ${m[1]}.${hit[2]}`);
          }
          i++;
          while (/[\w$]/.test(src[i] ?? "")) i++;
          while (/\s/.test(src[i] ?? "")) i++;
        }
        if (src[i] !== "(") break;
        let depth = 0, quote = "";
        for (; i < src.length; i++) {
          const c = src[i];
          if (quote) { if (c === "\\") i++; else if (c === quote) quote = ""; continue; }
          if (c === '"' || c === "'" || c === "`") quote = c;
          else if (c === "(") depth++;
          else if (c === ")" && --depth === 0) { i++; break; }
        }
      }
    }
  }
  check(
    6,
    "DATA-C11",
    "Every chained filter names a column that exists in the migrated schema",
    unknownFilters.length === 0,
    "fail",
    unknownFilters.length ? unknownFilters.slice(0, 12).join("; ") : `${filters} filters checked`,
  );

  /* DB-003 (pass 24). 0089, 0090 and 0091 shipped with no database test, and
     DB-001, SEC-001 and SEC-002 went to production through that gap. From
     0088 on, every migration is named in some database test file. */
  {
    const migrations = readdirSync(join(ROOT, "packages/db/migrations"))
      .map((f) => /^(\d{4})_.+\.sql$/.exec(f)?.[1])
      .filter((n) => n && Number(n) >= 88);
    const tests = walk("packages/db/scripts").filter((f) => /\.ts$/.test(f)).map((f) => read(f) ?? "").join("\n");
    const untested = migrations.filter((n) => !tests.includes(n));
    check(
      6,
      "DB-TESTED",
      "Every migration from 0088 on has a database test",
      untested.length === 0,
      "fail",
      untested.length ? `add a block under packages/db/scripts/verify-migrations/ for ${untested.join(", ")}` : `${migrations.length} migrations covered`,
    );
  }

  /* MAP-001 (pass 24): the data-model table named writers that wrote nothing
     there. Every job named as a writer must exist, and its handler must
     mention one of the row's tables. */
  {
    const model = read("docs/architecture/data-model.md") ?? "";
    const registry = read("packages/jobs/src/registry.ts") ?? "";
    const handlerFile = new Map();
    for (const m of registry.matchAll(/^\s+([a-z_]+): ([A-Za-z]+),$/gm)) {
      const imp = registry.match(new RegExp(`import \\{[^}]*\\b${m[2]}\\b[^}]*\\} from "\\./(handlers/[^"]+)"`));
      if (imp) handlerFile.set(m[1], `packages/jobs/src/${imp[1]}`);
    }
    const wrong = [];
    for (const line of model.split(/\r?\n/)) {
      const cells = line.split("|").map((c) => c.trim());
      if (cells.length < 6 || !cells[1]?.startsWith("**")) continue;
      const tables = [...cells[2].matchAll(/`([a-z_]+)`/g)].map((m) => m[1]);
      for (const job of [...cells[3].matchAll(/`([a-z_]+)`/g)].map((m) => m[1])) {
        /* SQL functions (handle_new_user) and AI calls (draft_icp) are named too; only jobs are checked. */
        const file = handlerFile.get(job);
        if (!file) continue;
        const src = read(file) ?? "";
        if (!tables.some((t) => src.includes(`"${t}"`))) wrong.push(`${job} never names ${tables.join("/")}`);
      }
    }
    check(6, "DOC-WRITERS", "Every job the data-model doc names as a writer exists and touches that table", wrong.length === 0, "fail", wrong.join("; "));
  }

  /* PROD-006 (pass 24): the status page said 0.5.0 while production ran
     0.7.9. A warning, because a release bumps the version before the page. */
  {
    const status = read("docs/status/README.md") ?? "";
    const version = JSON.parse(read("apps/web/package.json") ?? "{}").version;
    const stated = status.match(/runs `main` \(version ([0-9.]+)/)?.[1];
    check(6, "DOC-STATUS", "The status page's production version is the current one", stated === version, "warn", `status page ${stated ?? "none"}, package ${version}`);
  }

  /* C12 (pass 22, V-01, V-02). Both rows of a stored turn need the same keys:
     an array insert sends null for the ones a row lacks. */
  const turns = files.filter((f) => {
    const src = stripComments(read(f) ?? "");
    return /"conversation_messages"\)\s*\.insert\(/.test(src) && !/conversationTurns\(/.test(src);
  });
  check(6, "AI-TURNS", "Every stored conversation turn is built by conversationTurns()", turns.length === 0, "fail", turns.join("; "));

  check(
    6,
    "DATA-C1",
    "Every literal .select() names columns that exist in the migrated schema",
    unknown.length === 0,
    "fail",
    unknown.length
      ? `${unknown.length} unknown: ${unknown.slice(0, 12).join("; ")}${unknown.length > 12 ? " …" : ""}`
      : `${scanned} selects checked against ${columns.size} relations`,
  );
}

/* ── Phase 6 — Pass 20's other checks (C2–C10) ─────────────────────────── */

{
  const loaders = walk("apps/web/lib/data").filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));

  /* C2. A read whose error nobody looks at renders a failure as "nothing".
     A ratchet: the count may fall, never rise. auth.getUser() is not a read. */
  const C2_CEILING = 32;
  const ignored = loaders.flatMap((f) =>
    [...stripComments(read(f) ?? "").matchAll(/const \{ data(?:: \w+)? \} = await db\s*(\.\w+)/g)]
      .filter((m) => m[1] !== ".auth")
      .map(() => f),
  );
  check(6, "DATA-C2", "No loader gains a read whose error is never checked", ignored.length <= C2_CEILING, "fail",
    `${ignored.length} unchecked reads, ceiling ${C2_CEILING}`);

  /* C3. A worked example must never be saved as if the model had answered. */
  const unsourced = walk("apps/web/app")
    .filter((f) => /actions\.ts$/.test(f))
    .filter((f) => {
      const src = stripComments(read(f) ?? "");
      return /from "[./]*lib\/ai\//.test(src) && /\.(insert|update|upsert)\(/.test(src) && !/\.source\b|\bsource\b.*live|\.live\b/.test(src);
    });
  check(6, "DATA-C3", "Every action that saves AI output asks whether it was live", unsourced.length === 0, "fail", unsourced.join("; "));

  /* C4. The kind comes from the data. These are legends, not claims; the home
     page's proof card is a worked example of an invented company. */
  const LEGENDS = new Set([
    "apps/web/app/(app)/[org]/analyze/Analyzer.tsx",
    "apps/web/app/(marketing)/_home-v2/Proof.tsx",
    "apps/web/app/(app)/[org]/dashboard/page.tsx",
    "apps/web/app/(app)/[org]/opportunities/[id]/AgentPanel.tsx",
    "apps/web/app/kitchen-sink/page.tsx",
  ]);
  const literal = walk("apps/web/app").filter((f) => f.endsWith(".tsx") && !LEGENDS.has(f) && /<ClaimBadge kind="fact"/.test(read(f) ?? ""));
  check(6, "TRUST-C4", "No screen hard-codes a claim as a fact", literal.length === 0, "fail", literal.join("; "));

  /*
   * MEM-01 (0089). What an AI feature may remember is decided once, by
   * `resolveAiContext`, which applies the workspace limit and the person's
   * choice. A feature that reads `memories` itself would skip both, and a
   * person who turned memory off would still be remembered. Only the files
   * that manage memory (store it, list it for its owner, show what a run
   * was given) may name the table.
   */
  {
    const MANAGERS = new Set([
      "packages/db/src/preferences.ts",
      "apps/web/lib/data/memory.ts",
      "apps/web/lib/data/personal-learning.ts",
      "apps/web/lib/data/questions.ts",
      "apps/web/lib/data/written-with.ts",
      "apps/web/app/(app)/[org]/memory/actions.ts",
      "apps/web/app/(app)/[org]/learn/actions.ts",
      "apps/web/app/(app)/[org]/questions-actions.ts",
      "apps/web/app/(app)/[org]/settings/you/actions.ts",
      // A project's export hands its owner every note it holds, as data.
      "apps/web/app/(app)/[org]/settings/projects/[id]/export/route.ts",
    ]);
    const direct = [...walk("apps/web/app"), ...walk("apps/web/lib"), ...walk("packages")]
      .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.|\/scripts\//.test(f) && !MANAGERS.has(f))
      .filter((f) => /\.from\(\s*["'`]memories["'`]\s*\)/.test(stripComments(read(f) ?? "")));
    check(6, "MEM-01", "Only memory management reads the memories table; AI features go through resolveAiContext", direct.length === 0, "fail", direct.join("; "));
  }

  /* Plan P2-6 (0103). The shared Knowledge Network is written only by the
     ingest code in packages/jobs/src/ingest/, and only through its service
     functions; screens may call kn_search and nothing else. A kn_* write from
     anywhere else could copy a tenant's data into the shared record.
     kn_is_tombstoned is a read (0105: enrichment drops an address a person
     asked never to surface), so it is allowed too. */
  {
    const writers = [...walk("apps/web/app"), ...walk("apps/web/lib"), ...walk("packages")]
      .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.|\/scripts\/|^packages\/jobs\/src\/ingest\//.test(f))
      .filter((f) => {
        const src = stripComments(read(f) ?? "");
        return /\.from\(\s*["'`]kn_[a-z_]+["'`]\s*\)/.test(src) || /\.rpc\(\s*["'`]kn_(?!(?:search|is_tombstoned)["'`])[a-z_]+["'`]/.test(src);
      });
    check(6, "KN-WRITERS", "Only packages/jobs/src/ingest writes the shared Knowledge Network; screens only search it", writers.length === 0, "fail", writers.join("; "));
  }

  /* C5. A table a screen reads must have a writer somewhere. */
  const tablesRead = new Set(loaders.flatMap((f) => [...stripComments(read(f) ?? "").matchAll(/\.from\("(\w+)"\)/g)].map((m) => m[1])));
  const code = [...walk("apps/web/app"), ...walk("apps/web/lib"), ...walk("packages/jobs/src"), ...walk("packages/ai/src"), ...walk("packages/providers/src"), ...walk("packages/crm/src")]
    .filter((f) => /\.tsx?$/.test(f) && !f.includes(".test."))
    .map((f) => stripComments(read(f) ?? ""))
    .join("\n");
  const sql = walk("packages/db/migrations").map((f) => read(f) ?? "").join("\n");
  const unwritten = [...tablesRead].filter((t) => {
    const written =
      new RegExp(`from\\("${t}"\\)\\s*\\.(insert|update|upsert|delete)`).test(code) ||
      new RegExp(`\\.(insert|update|upsert|delete)\\(\\s*"${t}"`).test(code) ||
      new RegExp(`(insert into|update|delete from)\\s+(public\\.)?${t}\\b`, "i").test(sql) ||
      new RegExp(`create (or replace )?view (public\\.)?${t}\\b`, "i").test(sql);
    return !written;
  });
  check(6, "DATA-C5", "Every table a screen reads is written by something", unwritten.length === 0, "fail", unwritten.join(", "));

  /* C6. An unbounded list is cut at PostgREST's cap without saying so. */
  const C6_CEILING = 47;
  const unbounded = loaders.flatMap((f) =>
    [...stripComments(read(f) ?? "").matchAll(/\.from\("\w+"\)\s*\.select\([\s\S]*?(?=;|\n\s{6,}db\b|\]\))/g)]
      .filter((m) => !/\.limit\(|\.range\(|head: true|\.single\(|\.maybeSingle\(/.test(m[0]))
      .map(() => f),
  );
  check(6, "PERF-C6", "No loader gains an unbounded list", unbounded.length <= C6_CEILING, "warn",
    `${unbounded.length} unbounded, ceiling ${C6_CEILING}`);

  /* C11. A read that keeps `data` and drops `error` turns "the database did
     not answer" into "there is nothing". In the engine that sent a safety
     check the wrong way (pass 27); on a screen it says empty when it means
     unknown. The count may fall, not rise. */
  const { reads: dropped, writes: unchecked } = scanUnreadErrors(ROOT);
  check(6, "REL-C11", "No page, action or job takes a failed read for an empty one", dropped.length === 0, "fail",
    `${dropped.join("; ")}. Wrap it in \`must\` or \`optional\` (packages/db/src/read.ts), or read \`error\`.`);
  check(6, "REL-C12", "Every save says or logs when it did not happen", unchecked.length === 0, "fail",
    `${unchecked.join("; ")}. Wrap it in \`mustSave\` or \`trySave\` (packages/db/src/read.ts), or read \`error\`.`);

  /* C7. An admin-only action is worth a line in the activity log. */
  const unaudited = walk("apps/web/app")
    .filter((f) => /actions\.ts$/.test(f))
    .filter((f) => {
      const src = stripComments(read(f) ?? "");
      const admin = (src.match(/minRole: "admin"/g) ?? []).length;
      const recorded = (src.match(/recordAudit\(/g) ?? []).length;
      /* erase_contact writes its own entry in SQL (0017). */
      const inSql = (src.match(/erase_contact_for_org|"erase_contact/g) ?? []).length;
      return admin > 0 && recorded + inSql < admin;
    });
  check(6, "SEC-C7", "Every admin-only action is recorded in the activity log", unaudited.length === 0, "fail", unaudited.join("; "));

  /* C8. */
  const documented = new Set([...(read(".env.example") ?? "").matchAll(/^#?\s*([A-Z][A-Z0-9_]+)=/gm)].map((m) => m[1]));
  /* Set by the platform, or an old name still accepted for an existing deployment. */
  const PLATFORM = new Set(["NODE_ENV", "CI", "VERCEL_ENV", "VERCEL_REGION", "VERCEL_PROJECT_PRODUCTION_URL", "NEXT_PUBLIC_VERCEL_ENV", "NEXT_RUNTIME", "SUPABASE_SERVICE_ROLE_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY"]);
  const used = new Set(
    [...walk("apps/web"), ...walk("packages")]
      .filter((f) => /\.(ts|tsx|mjs)$/.test(f) && !f.includes("/scripts/") && !f.includes(".test."))
      .flatMap((f) => [...stripComments(read(f) ?? "").matchAll(/process\.env\.([A-Z][A-Z0-9_]+)/g)].map((m) => m[1])),
  );
  const undocumented = [...used].filter((n) => !documented.has(n) && !PLATFORM.has(n));
  check(6, "ENV-C8", "Every environment variable the code reads is in .env.example", undocumented.length === 0, "fail", undocumented.join(", "));

  /* PROD-011: the Edge runtime is deprecated; Node is the default. */
  const edgePinned = walk("apps/web/app")
    .filter((f) => /\.(ts|tsx)$/.test(f))
    .filter((f) => /export\s+const\s+runtime\s*=\s*["']edge["']/.test(stripComments(read(f) ?? "")));
  check(6, "PROD-011", "No route or image pins the deprecated Edge runtime", edgePinned.length === 0, "fail", edgePinned.join(", "));

  /* C9, C10 are tests; these fail when somebody deletes them. */
  const jobsTests = jobsSuite();
  check(6, "TEST-C9", "Enrol, then start: released, and a full quota waits instead of stranding mail",
    /PANEL-302/.test(jobsTests) && /PANEL-301/.test(read("apps/web/lib/data/outreach-release.test.ts") ?? ""), "fail", "the PANEL-301/302 scenarios are gone");
  check(6, "TEST-C10", "A retired profile's searches are never claimed again",
    /claim_due_discovery_queries/.test(suite("packages/db/scripts/verify-migrations.ts")), "fail", "no claim_due_discovery_queries assertion in the migrations suite");
}

/* ── Phase 5 — The Exchange firewall stays wired (FW-01) ───────────────── */

{
  /*
   * Exchange spec §6: declared data is never enriched, sequenced or synced as
   * a lead. Migration 0059 refuses the writes; these handlers refuse earlier,
   * before a provider is paid. This fails the build when one of them stops
   * calling the guard, or when a handler that pays a provider for *people*
   * is added without it.
   */
  const guard = /\brefusesExchange\s*\(/;
  const required = [
    "packages/jobs/src/handlers/enrich-person.ts",
    "packages/jobs/src/handlers/rank-contacts.ts",
    "packages/jobs/src/handlers/advance-enrollments.ts",
    "packages/jobs/src/handlers/sync-hubspot.ts",
    /* 0066: the company behind an Exchange opportunity. */
    "packages/jobs/src/handlers/enrich-company.ts",
    "packages/jobs/src/handlers/research-company.ts",
    "packages/jobs/src/handlers/fetch-company-signals.ts",
    "packages/jobs/src/handlers/profile-company.ts",
  ];
  const handlers = walk("packages/jobs/src/handlers").filter((f) => f.endsWith(".ts"));
  const paysForPeople = handlers.filter((f) => {
    const src = read(f) ?? "";
    return /@huntloop\/providers/.test(src) && /["']people["']/.test(src);
  });
  const missing = [...new Set([...required, ...paysForPeople])].filter((f) => !guard.test(read(f) ?? ""));
  /* The sweepers must filter too: an unfiltered batch fills with companies
     the handlers then refuse. One filter per company query they run. */
  const sweepers = [
    ["packages/jobs/src/handlers/schedule-followups.ts", 2],
    /* Which companies a model reads, for the searches and the sweeper alike. */
    ["packages/jobs/src/shortlist.ts", 1],
    ["packages/jobs/src/handlers/schedule-signal-fetches.ts", 1],
  ];
  const unfiltered = sweepers
    .filter(([f, n]) => ((read(f) ?? "").match(/\.neq\("(?:companies\.)?origin", EXCHANGE_ORIGIN\)/g) ?? []).length < n)
    .map(([f]) => f);
  /* The last check before an email leaves. Not `refusesExchange`: it answers
     "withdrawn", so the message says why it was not sent. */
  const sendGuarded = /isExchangeOrigin\(opportunity\) \|\| isExchangeOrigin\(company\)/.test(
    read("packages/jobs/src/handlers/send-message.ts") ?? "",
  );
  const migration =
    has("packages/db/migrations/0059_exchange_firewall.sql") &&
    /job_executions_firewall/.test(read("packages/db/migrations/0066_exchange_audit_fixes.sql") ?? "");
  const tested = /firewall \(0059\)/.test(jobsSuite());

  check(
    5,
    "FW-01",
    "Every job that could enrich, rank, sequence, research or sync refuses Exchange rows",
    missing.length === 0 && unfiltered.length === 0 && sendGuarded && migration && tested,
    "fail",
    [
      missing.length ? `no refusesExchange(): ${missing.join(", ")}` : `${new Set([...required, ...paysForPeople]).size} guarded handlers`,
      unfiltered.length ? `sweeper does not filter Exchange companies: ${unfiltered.join(", ")}` : null,
      sendGuarded ? null : "send_message does not withdraw sequence mail to Exchange companies",
      migration ? null : "0059 or 0066 firewall migration missing",
      tested ? null : "the jobs suite has no firewall block",
    ]
      .filter(Boolean)
      .join("; "),
  );
}

/* ── Phase 2 — The design system holds (docs/architecture/design-system.md) ──
 *
 * The values a page may choose are tokens: a type step, a motion duration, a
 * layer, a radius, the page gutters. Each check below is a hard-coded value
 * that the November 2026 design-system pass removed from every in-app file —
 * 887 font sizes, 72 durations, 23 radii, 8 z-indexes, 45 page wrappers — and
 * that a new file would otherwise bring straight back. The public site's
 * pages came onto the same tokens on 30 Nov 2026 (`text-title`,
 * `text-title-sm` for its section headings); its landing hero keeps its own
 * display scale in `_home-v2/tour.css` (`.hx h1`). The component gallery is out of scope.
 */
{
  const files = [...walk("apps/web/app"), ...walk("packages/ui/src")].filter(
    (f) =>
      /\.tsx?$/.test(f) &&
      !f.includes("kitchen-sink") &&
      !/\.test\.tsx?$/.test(f),
  );
  const offenders = (re) => {
    const out = [];
    for (const f of files) {
      const n = [...stripComments(read(f) ?? "").matchAll(re)].length;
      if (n) out.push(`${f.replace(/^apps\/web\/app\/|^packages\/ui\/src\//, "")}(${n})`);
    }
    return out;
  };
  const rule = (id, title, re, fix) => {
    const hits = offenders(re);
    check(2, id, title, hits.length === 0, "fail", hits.length ? `${fix} — ${hits.join(", ")}` : null);
  };
  rule(
    "DS-01",
    "Font sizes come from the type scale",
    /\btext-\[\d+(?:\.\d+)?px\]/g,
    "use text-micro/caption/ui/body/lead/subhead/section/heading/metric",
  );
  rule(
    "DS-02",
    "Durations come from the motion tokens (they follow reduced motion)",
    /\bduration-\[\d+ms\]/g,
    "use duration-(--hl-duration-fast|base|slow)",
  );
  rule(
    "DS-03",
    "Stacking uses the layer tokens",
    /(?<![\w-])z-(?:\d+|\[\d+\])(?![\w-])/g,
    "use z-(--hl-z-raised|sticky|scrim|drawer|skip|popover|toast)",
  );
  rule(
    "DS-04",
    "Radii come from the radius scale",
    /\brounded-\[\d+px\]/g,
    "use rounded-xs/sm/tile/md/callout/lg/xl/full",
  );
  rule(
    "DS-05",
    "Pages use the shared page gutters",
    /px-6 py-8 lg:px-8/g,
    "use the hl-page utility",
  );
  rule(
    "DS-06",
    "Spacing by role comes from the role tokens, not hand-written breakpoint pairs",
    /(?<![\w:-])(?:px-4 sm:px-5|p-4 sm:p-5|mt-5 sm:mt-6|mt-6 sm:mt-8|space-y-4 sm:space-y-6|space-y-5 sm:space-y-6|gap-4 sm:gap-6)(?![\w-])/g,
    "use p-card/px-card, mt-section, space-y-section/stack, gap-stack",
  );

  /* DS-07. A colour utility names a token that exists. Tailwind v4 emits
     nothing for an unknown colour, so `border-border` (Learn),
     `border-line-soft` (Ops) and `text-fg-on-brand` (onboarding) all
     rendered in the inherited text colour, with no error anywhere: a
     hairline drawn in body ink, a tick drawn dark on the dark amber. Found
     by the December 2026 visual audit; this keeps the next one out. */
  {
    const theme = read("packages/ui/src/theme.css") ?? "";
    const known = new Set([
      ...[...theme.matchAll(/--color-([a-z0-9-]+):/g)].map((m) => m[1]),
      "transparent", "current", "inherit", "white", "black",
    ]);
    const NOT_COLOUR =
      /^(?:border-[trblxyse](?:-\d+)?$|text-(?:xs|sm|base|lg|\d?xl|left|right|center|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip|micro|caption|ui|body|lead|subhead|section|heading|metric|metric-sm|title|title-sm)|border(?:-[trblxyse])?-(?:none|solid|dashed|dotted|double|hidden|collapse|separate|spacing)|ring-inset|outline-(?:none|offset|dashed|dotted|hidden|double|solid)|divide-(?:x|y|solid|dashed|dotted|none)|bg-(?:none|fixed|local|scroll|clip|origin|repeat|no-repeat|cover|contain|auto|center|top|bottom|left|right|gradient|linear|radial|conic|blend)|fill-none|stroke-none|decoration-(?:solid|wavy|dotted|dashed|double|from|auto|clone|slice)|accent-auto)/;
    const RE =
      /(?<=["'`\s:])((?:bg|text|border(?:-[trblxyse])?|ring(?:-offset)?|divide|outline|fill|stroke|placeholder|decoration|accent|caret)-([a-z][a-z0-9-]*?))(?:\/\d+)?(?=["'`\s])/g;
    const hits = [];
    for (const f of files) {
      const bad = new Set();
      for (const m of stripComments(read(f) ?? "").matchAll(RE)) {
        if (NOT_COLOUR.test(m[1]) || known.has(m[2])) continue;
        bad.add(m[1]);
      }
      if (bad.size) hits.push(`${f.replace(/^apps\/web\/app\/|^packages\/ui\/src\//, "")}: ${[...bad].join(" ")}`);
    }
    check(
      2,
      "DS-07",
      "Colour utilities name a token that exists",
      hits.length === 0,
      "fail",
      hits.length ? `an unknown colour renders in the text colour — ${hits.join(", ")}` : null,
    );
  }

  rule(
    "DS-08",
    "Colour comes from the theme, not Tailwind's default palette",
    /(?<![\w-])(?:[a-z-]+:)*(?:bg|text|border|ring|fill|stroke|divide|outline|from|via|to)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}(?![\w-])/g,
    "use the semantic tokens (bg-surface, text-fg-muted, bg-brand, text-danger-text…)",
  );
  /* DS-09 (UX-101). No divider lines between list rows: rows are set apart
     by spacing, a tone change or a raised card. A table's header rule stays;
     a rule under each body row (a keyed <tr>, or one that drops its rule on
     the last row) does not. */
  rule(
    "DS-09",
    "List and table rows have no divider lines",
    /(?<![\w-])(?:[\w@-]+:)*divide-y(?![\w-])|last:border-(?:b-)?0(?![\w-])|<tr key=[^>]*\bborder-b\b/g,
    "separate rows with spacing, a tone change or a raised card",
  );
}

/* ── Report ─────────────────────────────────────────────────────────────── */

const failed = results.filter((r) => !r.ok && r.severity === "fail");
const warned = results.filter((r) => !r.ok && r.severity === "warn");

if (AS_JSON) {
  console.log(JSON.stringify({ results, failed: failed.length, warned: warned.length }, null, 2));
} else {
  const byPhase = new Map();
  for (const r of results) {
    if (!byPhase.has(r.phase)) byPhase.set(r.phase, []);
    byPhase.get(r.phase).push(r);
  }
  for (const phase of [...byPhase.keys()].sort((a, b) => a - b)) {
    console.log(`\n── Phase ${phase} ${"─".repeat(56)}`);
    for (const r of byPhase.get(phase)) {
      const mark = r.ok ? " ok " : r.severity === "fail" ? "FAIL" : "warn";
      console.log(`  [${mark}] ${r.id.padEnd(22)} ${r.title}`);
      if (!r.ok && r.detail) console.log(`         ${r.detail}`);
    }
  }
  console.log(
    `\n${results.length} checks · ${failed.length} failing · ${warned.length} warning\n`,
  );
}

process.exit(failed.length > 0 || (STRICT && warned.length > 0) ? 1 : 0);
