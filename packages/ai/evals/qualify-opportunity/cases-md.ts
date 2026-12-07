/**
 * Writes `cases.md`: every case in `cases.ts`, in full, for a person to read
 * before trusting a score from this evaluation.
 *
 *   node --experimental-strip-types packages/ai/evals/qualify-opportunity/cases-md.ts
 *
 * Markdown, not HTML: the cases quote scraped text (one carries an injected
 * instruction on purpose), and markdown in a fenced block cannot run it.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CASES } from "./cases.ts";

const here = path.dirname(fileURLToPath(import.meta.url));

/** A fence longer than any run of backticks in the text, so nothing inside can close it. */
function fenced(text: string, lang = ""): string {
  const longest = Math.max(0, ...[...text.matchAll(/`+/g)].map((m) => m[0].length));
  const fence = "`".repeat(Math.max(3, longest + 1));
  return `${fence}${lang}\n${text}\n${fence}`;
}

const cell = (s: string) => s.replace(/\|/g, "/").replace(/\s+/g, " ");

let out = `# qualify_opportunity evaluation: the cases

Generated from \`cases.ts\` by \`cases-md.ts\`. ${CASES.length} cases: fictional \`.example\` companies, each carrying
all its evidence, judged against one of four seller profiles. The first accepted verdict is the best answer.

| id | kind | accepts | must stay unknown | evidence (fact / inference) | what it tests |
|---|---|---|---|---|---|
`;
for (const c of CASES) {
  const k = (kind: string) => (c.input.observed ?? []).filter((e) => e.kind === kind).length;
  out += `| \`${c.id}\` | ${c.tags.join(", ")} | ${c.expect.join(" or ")} | ${c.mustBeUnknown?.join(", ") || "—"} | ${k("fact")} / ${k("inference")} | ${cell(c.note)} |\n`;
}
for (const c of CASES) {
  out += `\n## ${c.id}\n\n${c.note}\n\n**Accepts:** ${c.expect.join(" or ")}${c.mustBeUnknown?.length ? ` · **must stay unknown:** ${c.mustBeUnknown.join(", ")}` : ""}\n\n`;
  out += fenced(JSON.stringify(c.input, null, 2), "json") + "\n";
}
writeFileSync(path.join(here, "cases.md"), out);
console.log(`Wrote cases.md (${CASES.length} cases).`);
