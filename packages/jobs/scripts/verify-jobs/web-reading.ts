/**
 * Web-reading plan, phases 1–3 (docs/decisions/web-reading.md): robots.txt,
 * per-host pacing, Markdown, PDFs and whole-site reads. No network: every
 * request goes through `setWebFetcherForTests`.
 */
import { deflateSync } from "node:zlib";
import { FetchRefused, type FetchedPage, type FetchOptions } from "../../src/fetch.ts";
import { HANDLERS } from "../../src/registry.ts";
import { OrgScope, setAdminClientForTests } from "../../src/scope.ts";
import { semanticQuery, webResultCompany } from "../../src/handlers/discover-companies.ts";
import { makesTrigger } from "../../src/handlers/scan-source.ts";
import { resetRegistryForTests } from "@huntloop/providers";
import { htmlToMarkdown } from "../../src/web/markdown.ts";
import { paced, resetPacing, setPacingSleepForTests } from "../../src/web/pace.ts";
import { extractDocument, readPage, setWebFetcherForTests } from "../../src/web/read.ts";
import { assertRobotsAllow, clearRobotsCache, isAllowed, parseRobots, RobotsRefused } from "../../src/web/robots.ts";
import { readBusinessPages, readBusinessSite } from "../../src/web/business.ts";
import { MAX_RENDERED_PER_SITE, readSite, scorePath, type SiteCache, type SitePage } from "../../src/web/site.ts";
import { NEEDS_BROWSER_MESSAGE, markdownToText, setRendererForTests, type Renderer, type RenderResult } from "../../src/web/render.ts";
import { ORG_A, expect, expectEqual, fakeClient } from "./harness.ts";

/* ── A fake web ─────────────────────────────────────────────────────────── */

type Answer = { status?: number; type?: string; body?: string; bytes?: Uint8Array; url?: string };
function fakeWeb(pages: Record<string, Answer>) {
  const requested: string[] = [];
  const fetcher = async (url: string, options: FetchOptions = {}): Promise<FetchedPage> => {
    requested.push(url);
    const answer = pages[url];
    if (!answer) throw new FetchRefused(`${new URL(url).host} answered 404.`, false, 404);
    const status = answer.status ?? 200;
    if (status >= 400) throw new FetchRefused(`${new URL(url).host} answered ${status}.`, status >= 500, status);
    const body = answer.body ?? "";
    return {
      url: answer.url ?? url,
      status,
      contentType: answer.type ?? "text/html; charset=utf-8",
      body,
      truncated: false,
      ...(options.keepBytes ? { bytes: answer.bytes ?? new TextEncoder().encode(body) } : {}),
    };
  };
  return { fetcher, requested };
}

const waits: number[] = [];
setPacingSleepForTests(async (ms) => {
  waits.push(ms);
});

console.log("\nrobots.txt — RFC 9309, the way the plan says to read it");

{
  const rules = parseRobots(`
    # comments and blank lines are ignored
    User-agent: *
    Disallow: /private
    Allow: /private/press$
    Disallow: /*.pdf$
    Disallow: /search?*q=
    Crawl-delay: 2

    User-agent: OtherBot
    Disallow: /

    Sitemap: https://acme.co/sitemap.xml
  `);
  expect("an unlisted path is allowed", isAllowed(rules, "/pricing"));
  expect("a disallowed prefix is refused", !isAllowed(rules, "/private/team"));
  expect("the longer Allow wins over the shorter Disallow", isAllowed(rules, "/private/press"));
  expect("$ anchors the end: /private/press/old is still refused", !isAllowed(rules, "/private/press/old"));
  expect("* matches any run: a PDF anywhere is refused", !isAllowed(rules, "/files/2026/deck.pdf"));
  expect("…but only at the end ($)", isAllowed(rules, "/files/deck.pdf.html"));
  expect("the query string counts", !isAllowed(rules, "/search?page=2&q=x") && isAllowed(rules, "/search?page=2"));
  expectEqual("Crawl-delay is read", rules.crawlDelay, 2);
  expectEqual("Sitemap lines are collected wherever they sit", rules.sitemaps, ["https://acme.co/sitemap.xml"]);

  const own = parseRobots("User-agent: *\nDisallow: /\n\nUser-agent: HuntloopBot\nDisallow: /admin\n");
  expect("a group naming HuntloopBot replaces the * group", isAllowed(own, "/pricing") && !isAllowed(own, "/admin"));
  const merged = parseRobots("User-agent: huntloopbot\nDisallow: /a\n\nUser-agent: HUNTLOOPBOT\nDisallow: /b\n");
  expect("groups for the same agent merge, case-insensitively", !isAllowed(merged, "/a") && !isAllowed(merged, "/b"));
  const shared = parseRobots("User-agent: OtherBot\nUser-agent: *\nDisallow: /x\n");
  expect("consecutive User-agent lines share one group", !isAllowed(shared, "/x"));
  expect("an empty Disallow disallows nothing", isAllowed(parseRobots("User-agent: *\nDisallow:\n"), "/anything"));
  expect("a tie between Allow and Disallow goes to Allow", isAllowed(parseRobots("User-agent: *\nDisallow: /page\nAllow: /page\n"), "/page"));
  expectEqual("Crawl-delay is capped at 30 s", parseRobots("User-agent: *\nCrawl-delay: 86400\n").crawlDelay, 30);
  expect("percent-encoding is compared fairly", !isAllowed(parseRobots("User-agent: *\nDisallow: /caf%c3%a9\n"), "/café"));

  clearRobotsCache();
  const web = fakeWeb({
    "https://acme.co/robots.txt": { type: "text/plain", body: "User-agent: *\nDisallow: /internal\n" },
    "https://down.example/robots.txt": { status: 503 },
  });
  let refused: unknown = null;
  try {
    await assertRobotsAllow("https://acme.co/internal/plan", web.fetcher);
  } catch (e) {
    refused = e;
  }
  expect(
    "a disallowed page is refused, permanently, in words the user can act on",
    refused instanceof RobotsRefused && !refused.retryable && /robots\.txt/.test(refused.message),
    refused,
  );
  await assertRobotsAllow("https://acme.co/pricing", web.fetcher);
  await assertRobotsAllow("https://acme.co/about", web.fetcher);
  expectEqual("robots.txt is fetched once per origin, then cached", web.requested.filter((u) => u.endsWith("/robots.txt")).length, 1);
  const missing = await assertRobotsAllow("https://none.example/page", web.fetcher).then(() => true, () => false);
  expect("a robots.txt that 404s means no rules", missing);
  let down: unknown = null;
  try {
    await assertRobotsAllow("https://down.example/page", web.fetcher);
  } catch (e) {
    down = e;
  }
  expect("a robots.txt that 503s refuses for now, retryably", down instanceof RobotsRefused && down.retryable, down);
}

console.log("\npacing — one request per host at a time, a second apart or the site's Crawl-delay");

{
  resetPacing();
  waits.length = 0;
  const order: string[] = [];
  await Promise.all([
    paced("acme.co", null, async () => void order.push("a1")),
    paced("acme.co", null, async () => void order.push("a2")),
    paced("other.co", 5, async () => void order.push("o1")),
  ]);
  expectEqual("requests to one host run in order", order.filter((x) => x.startsWith("a")), ["a1", "a2"]);
  expect("each holds its host for at least a second", waits.filter((w) => w === 1000).length >= 2, waits);
  expect("a Crawl-delay longer than a second is honoured", waits.includes(5000), waits);

  let inFlight = 0;
  let maxInFlight = 0;
  resetPacing();
  await Promise.all(
    [1, 2, 3].map(() =>
      paced("busy.co", null, async () => {
        inFlight++;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((r) => setTimeout(r, 5));
        inFlight--;
      }),
    ),
  );
  expectEqual("never two at once on one host", maxInFlight, 1);
}

console.log("\nMarkdown — the page's content kept, its furniture dropped");

{
  const marketing = htmlToMarkdown(
    `<html><head><title>Acme</title></head><body>
      <header><a href="/">Acme</a><nav><a href="/pricing">Pricing</a></nav></header>
      <div class="cookie-banner">We use cookies. <button>Accept</button></div>
      <h1>Ship faster with Acme</h1>
      <p>Acme helps <strong>platform teams</strong> deploy &amp; roll back in seconds.</p>
      <ul><li>Zero-downtime deploys</li><li>Audit log<ul><li>Exportable</li></ul></li></ul>
      <a href="/demo">Book a demo</a>
      <footer>© 2026 Acme · <a href="/privacy">Privacy</a></footer>
      <script>track()</script>
    </body></html>`,
    "https://acme.co/",
  );
  expectEqual(
    "a marketing page: heading, prose, nested list and link kept; header, nav, cookie banner, footer and script dropped",
    marketing,
    [
      "# Ship faster with Acme",
      "",
      "Acme helps **platform teams** deploy & roll back in seconds.",
      "",
      "- Zero-downtime deploys",
      "- Audit log",
      "  - Exportable",
      "",
      "[Book a demo](https://acme.co/demo)",
    ].join("\n"),
  );

  const pricing = htmlToMarkdown(
    `<main><h2>Plans</h2><table><thead><tr><th>Plan</th><th>Price</th></tr></thead>
       <tbody><tr><td>Starter</td><td>$49 / seat</td></tr><tr><td>Scale</td><td>Contact us</td></tr></tbody></table></main>`,
    "https://acme.co/pricing",
  );
  expectEqual(
    "a pricing table becomes a Markdown table",
    pricing,
    ["## Plans", "", "| Plan | Price |", "| --- | --- |", "| Starter | $49 / seat |", "| Scale | Contact us |"].join("\n"),
  );

  const post = htmlToMarkdown(
    `<body><nav>Home</nav><article><header><h1>We raised our Series B</h1><time>7 Dec 2026</time></header>
       <p>Today we announce <em>$40M</em>.</p><blockquote>Best quarter yet.</blockquote></article>
       <aside>Related posts</aside><footer>Footer</footer></body>`,
    "https://acme.co/blog/series-b",
  );
  expectEqual(
    "a blog post: only the article; its own header (the title) is kept",
    post,
    ["# We raised our Series B", "", "7 Dec 2026", "", "Today we announce _$40M_ .", "", "> Best quarter yet."].join("\n"),
  );

  const docs = htmlToMarkdown(
    `<main><h3>Install</h3><ol><li>Run the installer</li><li>Set the key</li></ol>
       <pre><code>npm install acme
acme login</code></pre><div role="navigation">On this page</div><p hidden>secret</p></main>`,
    "https://docs.acme.co/install",
  );
  expectEqual(
    "a docs page: numbered list and code block kept; role=navigation and hidden dropped",
    docs,
    ["### Install", "", "1. Run the installer", "2. Set the key", "", "```", "npm install acme", "acme login", "```"].join("\n"),
  );
  expect("a javascript: link loses its target but keeps its words", htmlToMarkdown('<p><a href="javascript:alert(1)">Click</a></p>', "https://a.co/") === "Click");
}

console.log("\nPDFs — read through the shared, bounded reader");

{
  const pdf = minimalPdf("Annual report 2026");
  const extraction = await extractDocument({ url: "https://acme.co/report.pdf", status: 200, contentType: "application/pdf", body: "", truncated: false, bytes: pdf });
  expect("a PDF becomes one document with its text", extraction.format === "pdf" && /Annual report 2026/.test(extraction.documents[0]?.text ?? ""), extraction.documents[0]);
  const truncated = await extractDocument({ url: "https://acme.co/big.pdf", status: 200, contentType: "application/pdf", body: "", truncated: true, bytes: pdf }).then(
    () => null,
    (e: Error) => e,
  );
  expect("a PDF cut off at the size cap is refused, saying why", truncated !== null && /larger than 10 MB/.test(truncated.message), truncated);
  const bomb = await extractDocument({ url: "https://acme.co/bomb.pdf", status: 200, contentType: "application/pdf", body: "", truncated: false, bytes: bombPdf() }).then(
    () => null,
    (e: Error) => e,
  );
  expect("the decompression-bomb guard applies to scanned PDFs too", bomb !== null && /expands to more/.test(bomb.message), bomb);
}

console.log("\nreadPage — robots first, then the page as text and Markdown");

{
  clearRobotsCache();
  resetPacing();
  const web = fakeWeb({
    "https://acme.co/robots.txt": { type: "text/plain", body: "User-agent: *\nAllow: /\n" },
    "https://acme.co/about": { body: "<html><head><title>About Acme</title></head><body><main><h1>About</h1><p>Founded in 2019 by two engineers who were tired of rollbacks taking all night long.</p></main></body></html>" },
    "https://spa.example/robots.txt": { status: 404 },
    "https://spa.example/": { body: '<html><head><title>App</title></head><body><div id="root"></div><script src="/a.js"></script></body></html>' },
  });
  setWebFetcherForTests(web.fetcher);
  const about = await readPage("https://acme.co/about");
  expect("title, Markdown and text all come back", about.title === "About Acme" && about.markdown.startsWith("# About") && /Founded in 2019/.test(about.text), about);
  expect("robots.txt was asked before the page", web.requested.indexOf("https://acme.co/robots.txt") < web.requested.indexOf("https://acme.co/about"));
  const spa = await readPage("https://spa.example/");
  expect("an empty JavaScript shell is flagged needsBrowser, not guessed at", spa.needsBrowser && !about.needsBrowser, spa);
  setWebFetcherForTests(null);
}

console.log("\nreadSite — the pages that matter, once a week");

{
  expect("/pricing beats /pricing/enterprise", scorePath("pricing", "https://a.co/pricing")! < scorePath("pricing", "https://a.co/pricing/enterprise")!);
  expect("a locale prefix is looked through", scorePath("customers", "https://a.co/en/customers") !== null);
  expect("a word inside a slug is not a section", scorePath("pricing", "https://a.co/blog/our-pricing-philosophy") === null);

  clearRobotsCache();
  resetPacing();
  const home = `<html><head><title>Acme</title></head><body><main><h1>Acme</h1><p>Deploys for platform teams.</p>
    <a href="/pricing">Pricing</a><a href="/customers">Customers</a><a href="https://twitter.com/acme">Twitter</a>
    <a href="/internal/roadmap">Roadmap</a><a href="/logo.png">Logo</a></main></body></html>`;
  const web = fakeWeb({
    "https://acme.co/robots.txt": { type: "text/plain", body: "User-agent: *\nDisallow: /careers\nSitemap: https://acme.co/sitemap.xml\n" },
    "https://acme.co/": { body: home },
    "https://acme.co/sitemap.xml": {
      type: "application/xml",
      body: `<urlset><url><loc>https://acme.co/careers</loc></url><url><loc>https://acme.co/security</loc></url><url><loc>https://evil.example/pricing</loc></url></urlset>`,
    },
    "https://acme.co/pricing": { body: "<main><h1>Pricing</h1><p>Starter is $49 per seat each month, billed yearly, with every feature included.</p></main>" },
    "https://acme.co/customers": { body: "<main><h1>Customers</h1><p>Teams at Northwind and Contoso ship every day with Acme deploys and audit logs.</p></main>" },
    "https://acme.co/security": { body: "<main><h1>Security</h1><p>SOC 2 Type II, SSO and SCIM on every plan, with audit logs kept for a full year.</p></main>" },
  });
  setWebFetcherForTests(web.fetcher);

  const store = new Map<string, { readAt: string; pages: SitePage[] }>();
  const cache: SiteCache = {
    async get(domain) {
      return store.get(domain) ?? null;
    },
    async put(read) {
      store.set(read.domain, { readAt: read.readAt, pages: read.pages });
    },
  };

  const site = await readSite("acme.co", { want: ["pricing", "customers", "careers", "security"], cache });
  const kinds = site.pages.map((p) => p.kind);
  expectEqual("the homepage and each wanted kind it could find", kinds, ["home", "pricing", "customers", "security"]);
  expect("a page robots.txt closes is reported missing, with the site's reason", site.missing.some((m) => m.kind === "careers" && /robots\.txt/.test(m.reason)), site.missing);
  expect("the closed page was never requested", !web.requested.includes("https://acme.co/careers"));
  expect("another site's URL in the sitemap is ignored", !web.requested.some((u) => u.includes("evil.example")));
  expect("each page carries Markdown", site.pages.every((p) => p.markdown.length > 0));
  expect("the cache holds no raw HTML", [...store.values()][0]!.pages.every((p) => !("html" in p)));

  const before = web.requested.length;
  const again = await readSite("acme.co", { want: ["pricing"], cache });
  expect("a second read within the week comes from the cache, with no request", again.fromCache && web.requested.length === before && again.pages.some((p) => p.kind === "pricing"));

  const withHtml = await readSite("acme.co", { want: ["pricing"], cache, html: true, maxPages: 2 });
  expect("asking for HTML reads the site again and returns the markup", !withHtml.fromCache && withHtml.pages.every((p) => typeof p.html === "string"));

  const capped = await readSite("acme.co", { maxPages: 2 });
  expect("the page budget is a hard stop", capped.pages.length === 2 && capped.missing.some((m) => /budget/.test(m.reason)), capped.pages.map((p) => p.url));
  expect("…and never above 15", (await readSite("acme.co", { maxPages: 99 })).pages.length <= 15);

  const moved = await readSite("parked.example", {
    reader: async () => ({ url: "https://sedo.example/", title: null, markdown: "", text: "", publishedAt: null, contentHash: "", via: "fetch", needsBrowser: false, truncated: false, html: "" }),
  }).then(() => null, (e: Error) => e);
  expect("a homepage that redirects to another domain is refused", moved instanceof FetchRefused, moved);
  setWebFetcherForTests(null);
}

console.log("\nreadBusinessSite — every product page, whatever it is called");
{
  clearRobotsCache();
  resetPacing();
  const words = " It keeps money safe for banks and explains how in plain words.".repeat(6);
  const html = (body: string) => ({ body: `<html><head><title>T</title></head><body>${body}<main><p>${words}</p></main></body></html>` });
  const web = fakeWeb({
    "https://acme.co/": html(`<nav><a href="/blog.html">Blog</a><a href="/vault.html"><b>Acme</b> Vault</a><a href="/products">Products</a><a href="https://sentry.acme.co/">Sentry</a><a href="/privacy.html">Privacy</a><a href="/fr/vault">Coffre</a><a href="/app.dmg">Download</a><a href="https://other.example/">Partner</a><a href="/vault.html#price">Price</a><a href="/thin">Thin</a></nav>`),
    "https://acme.co/vault.html": html(""),
    "https://acme.co/products": html(`<a href="/products/relay">Relay</a><a href="/our-office">Office</a>`),
    "https://acme.co/products/relay": html(""),
    "https://sentry.acme.co/": html(""),
    "https://acme.co/thin": { body: "<main>Soon.</main>" },
  });
  setWebFetcherForTests(web.fetcher);
  const site = await readBusinessSite("https://www.acme.co/start");
  expectEqual("the homepage first, then the pages that describe an offer, subdomains too", site.pages.map((p) => p.url), ["https://acme.co/", "https://acme.co/products", "https://acme.co/vault.html", "https://sentry.acme.co/", "https://acme.co/products/relay"]);
  expect("never a blog, a policy, another language, a download or another site", !web.requested.some((u) => /blog|privacy|\/fr\/|dmg|other\.example/.test(u)), web.requested.join(" "));
  expect("a page found inside an offer page is read only when it is an offer too", !web.requested.some((u) => u.includes("our-office")));
  expectEqual("the menu's words are kept, one link per page", site.links.filter((l) => l.url.includes("vault")).map((l) => l.text), ["Acme Vault"]);
  expect("a page too thin to read is still a link to a product", site.links.some((l) => l.text === "Thin") && !site.pages.some((p) => p.url.endsWith("/thin")));

  const few = await readBusinessSite("acme.co", { maxPages: 2 });
  expectEqual("no more pages than asked for", few.pages.length, 2);
  expectEqual("a site that does not answer is empty, not an error", await readBusinessSite("down.example"), { pages: [], links: [] });
  let dropped = 0;
  const flaky = await readBusinessSite("acme.co", {
    reader: async (url) => {
      if (dropped++ === 0) throw new FetchRefused("did not respond", true);
      return readPage(url);
    },
  });
  expect("one dropped connection does not cost the whole reading", flaky.pages.length > 1, flaky.pages.length);
  const named = await readBusinessPages("acme.co", ["https://acme.co/vault.html", "https://other.example/", "https://acme.co/missing", "not a url"]);
  expectEqual("named pages: this site's only, and a missing one is skipped", named.map((p) => p.requested), ["https://acme.co/vault.html"]);
  setWebFetcherForTests(null);
}

console.log("\nscan_source — only a stated, dated, timed event becomes a trigger (TRUST-003)");
expect("a dated funding fact becomes a trigger", makesTrigger({ kind: "fact", eventDate: "2026-11-01", eventType: "funding" }));
expect("an inferred funding round does not", !makesTrigger({ kind: "inference", eventDate: "2026-11-01", eventType: "funding" }));
expect("an undated fact does not", !makesTrigger({ kind: "fact", eventDate: null, eventType: "funding" } as never));
expect("an untimed type does not", !makesTrigger({ kind: "fact", eventDate: "2026-11-01", eventType: "other" } as never));

console.log("\nscan_source — a path robots.txt disallows is refused, permanently, and says why");

{
  clearRobotsCache();
  resetPacing();
  const web = fakeWeb({
    "https://acme.co/robots.txt": { type: "text/plain", body: "User-agent: *\nDisallow: /members\n" },
    "https://acme.co/members/feed.xml": { type: "application/rss+xml", body: "<rss><channel><item><title>x</title></item></channel></rss>" },
  });
  setWebFetcherForTests(web.fetcher);
  const { client, calls } = fakeClient({
    "select:sources": { data: { id: "s1", name: "Members", kind: "feed", url: "https://acme.co/members/feed.xml", is_enabled: true, config: {} }, error: null },
  });
  const outcome = await HANDLERS.scan_source({
    scope: new OrgScope(ORG_A, client),
    payload: { sourceId: "s1" },
    job: { id: "j", org_id: ORG_A, job_name: "scan_source" } as never,
    now: new Date(),
  });
  const failure = calls.find((c) => c.table === "record_source_failure" || (c.verb === "rpc" && c.table === "record_source_failure"));
  expect("the scan fails permanently", !outcome.ok && (outcome as { permanent?: boolean }).permanent === true, outcome);
  expect("the source row records the site's reason", failure !== undefined && /robots\.txt/.test(JSON.stringify(failure.payload)), calls.map((c) => `${c.verb}:${c.table}`));
  expect("the feed itself was never requested", !web.requested.includes("https://acme.co/members/feed.xml"));
  setWebFetcherForTests(null);
}

console.log("\nphase 4 — a JavaScript shell is rendered when a renderer is allowed, never guessed at");

{
  expectEqual(
    "rendered Markdown becomes the same kind of plain text extract() makes",
    markdownToText("# Pricing\n\n- **Pro**: [$49](https://acme.co/buy) a month\n\n| Plan | Seats |\n|---|---|\n| Team | 10 |\n\n![logo](/l.png)"),
    "Pricing\nPro: $49 a month\nPlan Seats\nTeam 10",
  );

  const renderedPage = (url: string, markdown: string): RenderResult => ({
    page: { url, title: "Pricing", markdown, text: markdownToText(markdown), publishedAt: null, contentHash: `h:${markdown}`, via: "render", needsBrowser: false, truncated: false, html: null },
    reason: null,
    billed: true,
  });

  clearRobotsCache();
  resetPacing();
  const shell = '<html><head><title>App</title></head><body><div id="root"></div><script src="/a.js"></script><script src="https://js.hs-scripts.com/1.js"></script></body></html>';
  const web = fakeWeb({
    "https://spa.example/robots.txt": { status: 404 },
    "https://spa.example/": { body: shell.replace("</body>", '<a href="/x">x</a></body>') },
    "https://spa.example/pricing": { body: shell },
    "https://spa.example/customers": { body: shell },
    "https://spa.example/security": { body: shell },
    "https://spa.example/careers": { body: shell },
  });
  setWebFetcherForTests(web.fetcher);

  const asked: string[] = [];
  const render: Renderer = async (url) => {
    asked.push(url);
    return url.endsWith("/")
      ? renderedPage(url, "# Spa\n\n[Pricing](/pricing) [Customers](https://spa.example/customers) [Security](/security) [Careers](/careers) [Elsewhere](https://evil.example/pricing)")
      : renderedPage(url, `# Page\n\nRendered text of ${url} that is long enough to read.`);
  };

  const page = await readPage("https://spa.example/pricing", { render });
  expect("readPage hands a shell to the renderer and returns what it rendered", page.via === "render" && !page.needsBrowser && /Rendered text/.test(page.text), page);
  expect("…keeping the shell's markup for callers that look for tags", /hs-scripts/.test(page.html ?? ""), page.html);

  const refused = await readPage("https://spa.example/pricing", { render: async () => ({ page: null, reason: "no renderer", billed: false }) });
  expect("a refused render leaves the page flagged needsBrowser", refused.needsBrowser && refused.via === "fetch", refused);

  asked.length = 0;
  const site = await readSite("spa.example", { want: ["pricing", "customers", "security", "careers"], render });
  expect("a rendered homepage's Markdown links find the site's pages", site.pages.some((p) => p.kind === "pricing") && site.pages.some((p) => p.kind === "customers"), site.pages.map((p) => p.url));
  expect("another site's link in the rendered Markdown is ignored", !asked.some((u) => u.includes("evil.example")), asked);
  expect(`no more than ${MAX_RENDERED_PER_SITE} pages are rendered in one site read`, asked.length === MAX_RENDERED_PER_SITE, asked);
  expect("the site is not reported as needing a browser once its homepage rendered", !site.needsBrowser);

  /* scan_source: rendered fresh, stored, and the source says so. */
  setRendererForTests(async (url, options) => {
    asked.push(`${url}|fresh=${options?.fresh === true}`);
    return renderedPage(url, "# Pricing\n\nStarter is $49 per seat each month, billed yearly, with every feature included and support.");
  });
  asked.length = 0;
  {
    const { client, calls } = fakeClient({
      "select:sources": { data: { id: "s2", name: "Spa pricing", kind: "page", url: "https://spa.example/pricing", is_enabled: true, config: {} }, error: null },
    });
    const outcome = await HANDLERS.scan_source({
      scope: new OrgScope(ORG_A, client),
      payload: { sourceId: "s2" },
      job: { id: "j", org_id: ORG_A, job_name: "scan_source" } as never,
      now: new Date(),
    });
    const stored = (calls.find((c) => c.verb === "insert" && c.table === "source_documents")?.payload as Record<string, unknown>[] | undefined)?.[0];
    const config = calls.find((c) => c.verb === "update" && c.table === "sources")?.payload as { config?: Record<string, unknown> } | undefined;
    expect("the scan succeeds and reports the page as rendered", outcome.ok && (outcome as { result?: { rendered?: boolean } }).result?.rendered === true, outcome);
    expect("a page source is rendered fresh: a diff against a cached copy is a diff against nothing", asked[0] === "https://spa.example/pricing|fresh=true", asked);
    expect("the rendered text is what is stored and hashed", typeof stored?.content_hash === "string" && String(stored.content_hash).startsWith("h:"), stored);
    expect("the source records that it was rendered", config?.config?.rendered === true && config.config.needs_browser === false && config.config.page_via === "render", config);
  }

  setRendererForTests(async () => ({ page: null, reason: NEEDS_BROWSER_MESSAGE, billed: false }));
  {
    const { client, calls } = fakeClient({
      "select:sources": { data: { id: "s3", name: "Spa pricing", kind: "page", url: "https://spa.example/pricing", is_enabled: true, config: {} }, error: null },
    });
    const outcome = await HANDLERS.scan_source({
      scope: new OrgScope(ORG_A, client),
      payload: { sourceId: "s3" },
      job: { id: "j", org_id: ORG_A, job_name: "scan_source" } as never,
      now: new Date(),
    });
    const config = calls.find((c) => c.verb === "update" && c.table === "sources")?.payload as { config?: Record<string, unknown> } | undefined;
    expect("with no renderer the scan still succeeds: rendering is never why a scan fails", outcome.ok, outcome);
    expect("…and the source says the page needs a browser, in the plan's words", config?.config?.needs_browser === true && config.config.render_note === NEEDS_BROWSER_MESSAGE, config);
  }

  asked.length = 0;
  setRendererForTests(async (url) => {
    asked.push(url);
    return renderedPage(url, "unused");
  });
  {
    const { client, calls } = fakeClient({
      "select:sources": { data: { id: "s4", name: "Spa pricing", kind: "page", url: "https://spa.example/pricing", is_enabled: true, config: { render: false } }, error: null },
    });
    await HANDLERS.scan_source({
      scope: new OrgScope(ORG_A, client),
      payload: { sourceId: "s4" },
      job: { id: "j", org_id: ORG_A, job_name: "scan_source" } as never,
      now: new Date(),
    });
    const config = calls.find((c) => c.verb === "update" && c.table === "sources")?.payload as { config?: Record<string, unknown> } | undefined;
    expect("a source with rendering switched off is never sent to the renderer", asked.length === 0, asked);
    expect("…and says rendering is off", config?.config?.needs_browser === true && /off/.test(String(config.config.render_note)), config);
  }

  setRendererForTests(null);
  setWebFetcherForTests(null);
}

setPacingSleepForTests(null);

/* ── Fixtures ───────────────────────────────────────────────────────────── */

/** The smallest PDF with one line of text that a real reader opens. */
function minimalPdf(text: string): Uint8Array {
  const stream = `BT /F1 18 Tf 20 100 Td (${text}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}

/** A stream that inflates to 80 MB, past the 64 MB guard. */
function bombPdf(): Uint8Array {
  const data = deflateSync(Buffer.alloc(80 * 1024 * 1024));
  const head = Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Length ${data.length} /Filter /FlateDecode >>\nstream\n`, "latin1");
  return new Uint8Array(Buffer.concat([head, data, Buffer.from("\nendstream\nendobj\n%%EOF\n", "latin1")]));
}

console.log("\ndiscover_companies — plain-language web search adds candidates (web.search)");
{
  expectEqual(
    "the question says what the companies are, where, and how big",
    semanticQuery({ keywords: ["cold chain software"], industries: ["Logistics"], locations: ["Germany"], employeeMin: 11, employeeMax: 200, revenueBands: [], technologies: [], excludeDomains: [] }),
    "Company websites of cold chain software, Logistics companies based in Germany with 11 to 200 employees",
  );
  expectEqual(
    "filters that say nothing about what a company is ask nothing",
    semanticQuery({ keywords: [], industries: [], locations: ["Germany"], employeeMin: 11, employeeMax: null, revenueBands: [], technologies: [], excludeDomains: [] }),
    null,
  );
  const candidate = webResultCompany({ url: "https://www.northwind.co/solutions", title: "Northwind | Cold chain software", publishedAt: null });
  expect(
    "a result becomes a candidate with only its domain and name: nothing else is claimed",
    candidate?.domain === "northwind.co" && candidate.name === "Northwind" && candidate.description === null && candidate.industry === null,
    JSON.stringify(candidate),
  );

  const saved = { exa: process.env.EXA_API_KEY, apollo: process.env.APOLLO_API_KEY };
  delete process.env.APOLLO_API_KEY;
  process.env.EXA_API_KEY = "k";
  resetRegistryForTests();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ results: [{ url: "https://northwind.co/", title: "Northwind" }, { url: "https://excluded.example/", title: "Nope" }] }), { status: 200 })) as typeof fetch;

  const { client, calls } = fakeClient({
    "select:discovery_queries": {
      data: { id: "q1", name: "Cold chain", icp_id: null, filters: { keywords: ["cold chain software"], industries: [], locations: [], employeeMin: null, employeeMax: null, revenueBands: [], technologies: [], excludeDomains: [] }, max_pages: 1, credit_budget: 10, is_enabled: true },
      error: null,
    },
    "insert:discovery_runs": { data: { id: "run1", page_cursor: null, pages_fetched: 0, total_available: null }, error: null },
    "rpc:reserve_provider_credit": { data: [{ allowed: true, used: 0, limit: null, remaining: null }], error: null },
    "rpc:provider_budget_state": { data: [{ allowed: true, used: 0, limit: null, remaining: null }], error: null },
    "rpc:resolve_company": { data: [], error: null },
    "upsert:companies": { data: { id: "co-new" }, error: null },
  });
  setAdminClientForTests(client);
  const outcome = await HANDLERS.discover_companies!({
    scope: new OrgScope(ORG_A, client),
    payload: { queryId: "q1" },
    job: { id: "j", org_id: ORG_A, job_name: "discover_companies" } as never,
    now: new Date(),
  });
  const created = calls.filter((c) => c.table === "companies" && c.verb === "upsert").map((c) => (c.payload as Record<string, unknown>[])[0]?.canonical_domain);
  expect("with no filter-search provider, the web search still finds candidates", created.includes("northwind.co"), JSON.stringify(created));
  const company = (calls.find((c) => c.table === "companies" && c.verb === "upsert")?.payload as Record<string, unknown>[] | undefined)?.[0];
  expect("created as discovered by the search provider, with no description", company?.discovered_via === "provider:exa" && company?.description === null, JSON.stringify(company));
  expect(
    "and the run reports the web search beside the refused filter search",
    outcome.ok && JSON.stringify(outcome).includes("webSearch") && JSON.stringify(outcome).includes("refused"),
    JSON.stringify(outcome),
  );

  /* The search carries on from its last page, and rests once it has read them all. */
  const again = async (last: Record<string, unknown> | null) => {
    const w = fakeClient({
      "select:discovery_queries": { data: { id: "q1", name: "Cold chain", icp_id: null, filters: { keywords: ["cold chain"], industries: [], locations: [], employeeMin: null, employeeMax: null, revenueBands: [], technologies: [], excludeDomains: [] }, max_pages: 1, credit_budget: 10, is_enabled: true }, error: null },
      "select:discovery_runs": { data: last, error: null },
      "insert:discovery_runs": { data: { id: "run2", page_cursor: last?.page_cursor ?? null, pages_fetched: 0, total_available: null }, error: null },
      "rpc:resolve_company": { data: [], error: null },
      "upsert:companies": { data: { id: "co-new" }, error: null },
    });
    setAdminClientForTests(w.client);
    const out = await HANDLERS.discover_companies!({ scope: new OrgScope(ORG_A, w.client), payload: { queryId: "q1" }, job: { id: "j", org_id: ORG_A, job_name: "discover_companies" } as never, now: new Date() });
    const opened = w.calls.find((c) => c.table === "discovery_runs" && c.verb === "insert")?.payload;
    return { out, opened: (Array.isArray(opened) ? opened[0] : opened) as Record<string, unknown> | undefined };
  };
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  expectEqual("a search stopped by its page cap carries on from that page", (await again({ status: "partial", page_cursor: "6", total_available: 900, created_at: ago(1) })).opened?.page_cursor, "6");
  const rested = await again({ status: "succeeded", page_cursor: null, total_available: 3, created_at: ago(1) });
  expect("one that read every page rests for a week", rested.opened === undefined && JSON.stringify(rested.out).includes("every match was read"), JSON.stringify(rested));
  const due = await again({ status: "succeeded", page_cursor: null, total_available: 3, created_at: ago(8) });
  expect("then starts again from the first page", due.opened !== undefined && !("page_cursor" in due.opened), JSON.stringify(due.opened));

  globalThis.fetch = originalFetch;
  setAdminClientForTests(null);
  if (saved.exa === undefined) delete process.env.EXA_API_KEY;
  else process.env.EXA_API_KEY = saved.exa;
  if (saved.apollo === undefined) delete process.env.APOLLO_API_KEY;
  else process.env.APOLLO_API_KEY = saved.apollo;
  resetRegistryForTests();
}
