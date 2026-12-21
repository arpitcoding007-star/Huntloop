import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/**
 * Every workspace screen, read from the page files (TEST-102).
 *
 * The smoke and accessibility specs each used to carry a hand-kept list, and
 * fourteen screens added after those lists were written were never checked.
 * The list is now whatever `app/(app)/[org]/**\/page.tsx` holds. A dynamic
 * route needs a demo fixture id in `FIXTURE_IDS`, or a reason in `SKIPPED`;
 * a page with neither fails the run, so a new screen cannot be left out
 * quietly again.
 */

const ORG_DIR = path.join(__dirname, "..", "apps", "web", "app", "(app)", "[org]");

/** The demo fixture each dynamic route opens. */
const FIXTURE_IDS: Record<string, string> = {
  "opportunities/[id]": "opportunities/alphio-ai",
  "companies/[id]": "companies/demo-company-1",
  "competitors/[id]": "competitors/demo-competitor-1",
};

/** Routes not opened in demo mode, each with its reason. */
export const SKIPPED: Record<string, string> = {
  "contacts/duplicates": "demo mode has no people; the live suite reviews a pair",
  "contacts/[id]": "demo mode has no people; the live suite opens a real one",
  "contacts/lists/[id]": "demo mode has no lists; the live suite makes one and opens it",
  "exchange/intros/[id]": "demo mode has no Exchange data; exchange.spec.ts checks the not-found state",
  "exchange/requests/[id]": "demo mode has no Exchange data; exchange.spec.ts checks the not-found state",
  "exchange/requests/[id]/compare": "demo mode has no Exchange data",
};

function pages(dir: string, prefix = ""): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      /* Route groups and private folders add no URL segment. */
      const segment = /^\(.*\)$/.test(name) ? "" : name;
      if (name.startsWith("_")) continue;
      out.push(...pages(full, segment ? (prefix ? `${prefix}/${segment}` : segment) : prefix));
    } else if (name === "page.tsx" && prefix) {
      out.push(prefix);
    }
  }
  return out;
}

function routes(): string[] {
  const out: string[] = [];
  const unmapped: string[] = [];
  for (const page of pages(ORG_DIR).sort()) {
    if (SKIPPED[page]) continue;
    if (!page.includes("[")) out.push(page);
    else if (FIXTURE_IDS[page]) out.push(FIXTURE_IDS[page]!);
    else unmapped.push(page);
  }
  if (unmapped.length) {
    throw new Error(
      `org-routes: ${unmapped.join(", ")} need a demo fixture id in FIXTURE_IDS or a reason in SKIPPED (e2e/org-routes.ts).`,
    );
  }
  return out;
}

/** Workspace routes relative to `/{org}/`, e.g. `settings/usage`. */
export const ORG_ROUTES: readonly string[] = routes();

/**
 * Routes whose page only redirects (old links kept working). The smoke test
 * still opens them; a per-theme scan would only scan their target again.
 */
export const REDIRECT_ROUTES: ReadonlySet<string> = new Set(
  ORG_ROUTES.filter((route) => {
    let src: string;
    try {
      src = readFileSync(path.join(ORG_DIR, ...route.split("/"), "page.tsx"), "utf8");
    } catch {
      return false; // a dynamic route opened with a fixture id
    }
    return /\b(permanentRedirect|redirect)\(/.test(src) && !/return\s*\(?\s*</.test(src);
  }),
);
