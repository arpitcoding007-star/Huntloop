/**
 * Writes docs/product/features.md from the capability catalogue.
 *
 *   node scripts/features-doc.mjs           write the page
 *   node scripts/features-doc.mjs --check   exit 1 if the page is out of date
 *
 * ── Why the page is generated ────────────────────────────────────────────
 *
 * The feature reference was written by hand on 2026-09-16 and then left
 * alone while the code moved on. By November it said four jobs had no caller
 * (three had one), that the email quota was counted and never checked (it is
 * checked before every send), and that nothing read the audit log (Settings →
 * Activity does). Meanwhile `brochure/catalogue.mjs` was being kept current,
 * because the Product Overview PDFs and audit pass 22 are built from it. Two
 * lists of the same capabilities, one maintained and one not, is how a reader
 * ends up believing the stale one.
 *
 * So the catalogue is the one list, and this page is a view of it.
 * `audit:site` (DOC-FEATURES) fails when the two disagree, which turns
 * "remember to update the doc" into a red build.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CATS, NEEDS, STATUS, count, items } from "../brochure/catalogue.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export const FEATURES_PAGE = path.join(root, "docs", "product", "features.md");

/** Markdown table cells cannot hold a pipe or a line break. */
const cell = (s) => String(s ?? "").replace(/\|/g, "/").replace(/\s+/g, " ").trim();

const needs = (letters) =>
  [...(letters ?? "")]
    .filter((k) => NEEDS[k])
    .map((k) => NEEDS[k])
    .join("; ");

/** The page, as a string. Deterministic: no dates, no environment. */
export function renderFeatures() {
  const totals = count(items);
  let o = `---
description: >-
  Every capability Huntloop has built, is building or is weighing, with its
  status and what it still needs. Generated from the capability catalogue.
---

# Feature reference

> **Layer:** Product / Internal · **Audience:** product, engineering, leadership

{% hint style="info" %}
**Generated. Do not edit by hand.** This page is written by
\`node scripts/features-doc.mjs\` from \`brochure/catalogue.mjs\`, the same list
the Product Overview PDFs and audit pass 22 are built from. \`npm run
audit:site\` fails (DOC-FEATURES) when the two disagree. To change a status,
change the catalogue, then regenerate this page.
{% endhint %}

The code outranks this page on the question of what exists. Each row's
evidence (a recorded end-to-end check, a test suite, a production probe or a
code search) is listed in [audit pass 22's results](../../audit/pass-22/RESULTS.md).

## Summary

${items.length} capabilities.

| Status | Count |
|---|---|
${Object.keys(STATUS)
  .map((k) => `| ${STATUS[k]} | ${totals[k] ?? 0} |`)
  .join("\n")}

## How to read it

| Status | Meaning |
|---|---|
| Live | Works in production today |
| Built and tested | The code is complete and passes its tests; it is not live until what it needs is configured |
| Partial | Some of it works; the gap is named |
| Not working | Built, and fails where it runs |
| Not implemented | No code |
| Planned | Committed to, not started |
| Under consideration | An idea, not a commitment |

**Needs** names what must be configured before a built capability runs in
production. It is empty when nothing further is needed.

`;
  for (const [cat, desc] of CATS) {
    o += `## ${cat}\n\n${desc}.\n\n| Capability | Status | Needs | Gap |\n|---|---|---|---|\n`;
    o += items
      .filter((i) => i.cat === cat)
      .map((i) => `| ${cell(i.name)} | ${STATUS[i.st] ?? i.st} | ${cell(needs(i.needs))} | ${cell(i.gap)} |`)
      .join("\n");
    o += "\n\n";
  }
  o += `## Related

* [Status](../status/README.md): where Huntloop stands and what only the owner can unblock
* [Audit pass 22: plan](../../audit/pass-22/PLAN.md) and [findings](../../audit/pass-22/FINDINGS.md)
* [Plans, quotas and billing](plans-and-quotas.md)
`;
  return o;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const want = renderFeatures();
  if (process.argv.includes("--check")) {
    let have = "";
    try {
      have = readFileSync(FEATURES_PAGE, "utf8").replace(/\r\n/g, "\n");
    } catch {
      /* missing reads as out of date */
    }
    if (have !== want) {
      console.error("docs/product/features.md is out of date. Run: node scripts/features-doc.mjs");
      process.exit(1);
    }
    console.log(`docs/product/features.md matches the catalogue (${items.length} capabilities).`);
  } else {
    writeFileSync(FEATURES_PAGE, want);
    console.log(`Wrote docs/product/features.md (${items.length} capabilities).`);
  }
}
