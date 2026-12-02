/**
 * The in-app "What's new" page reads CHANGELOG.md through a generated module
 * (design/navigation/PLAN.md D-7), because a deployed app cannot rely on a
 * file outside its own package being on disk at run time.
 *
 *   node scripts/changelog-data.mjs        writes apps/web/lib/changelog.generated.ts
 *
 * `audit:site` DOC-CHANGELOG fails when the module and CHANGELOG.md differ.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export const CHANGELOG_MODULE = path.join(root, "apps", "web", "lib", "changelog.generated.ts");

/** CHANGELOG.md → releases, each with its sections and their entries. */
export function parseChangelog(md) {
  const releases = [];
  let release = null;
  let section = null;
  let entry = null;
  for (const line of md.replace(/\r\n/g, "\n").split("\n")) {
    const r = line.match(/^## \[([^\]]+)\](?:\s*[—–-]\s*(\S+))?/);
    if (r) {
      release = { version: r[1], date: r[2] ?? null, sections: [] };
      releases.push(release);
      section = entry = null;
      continue;
    }
    if (!release) continue;
    const h = line.match(/^### (.+)/);
    if (h) {
      section = { title: h[1].trim(), entries: [] };
      release.sections.push(section);
      entry = null;
      continue;
    }
    if (!section) continue;
    if (/^- /.test(line)) {
      entry = line.slice(2).trim();
      section.entries.push(entry);
    } else if (entry !== null && /^\s+\S/.test(line)) {
      section.entries[section.entries.length - 1] = `${section.entries[section.entries.length - 1]} ${line.trim()}`;
    } else if (!line.trim()) {
      entry = null;
    }
  }
  /* Engineering and documentation notes are for the people building it. */
  for (const rel of releases) {
    rel.sections = rel.sections.filter((s) => !/engineering|documentation|database/i.test(s.title) && s.entries.length);
  }
  return releases.filter((r) => r.sections.length);
}

export function renderChangelogModule() {
  const releases = parseChangelog(readFileSync(path.join(root, "CHANGELOG.md"), "utf8"));
  /* The released version, as package.json carries it (scripts/release.mjs sets both). */
  const version = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")).version;
  const latest = releases.find((r) => r.version === version);
  return (
    "// Generated from CHANGELOG.md by scripts/changelog-data.mjs. Do not edit by hand.\n" +
    "// audit:site DOC-CHANGELOG fails when this and CHANGELOG.md differ.\n\n" +
    "/** The current release (MAJOR.MINOR.PATCH), and the day it was cut. */\n" +
    `export const VERSION = ${JSON.stringify(version)};\n` +
    `export const RELEASED_ON: string | null = ${JSON.stringify(latest?.date ?? null)};\n\n` +
    "export interface ChangelogRelease {\n  version: string;\n  date: string | null;\n  sections: { title: string; entries: string[] }[];\n}\n\n" +
    `export const CHANGELOG: readonly ChangelogRelease[] = ${JSON.stringify(releases, null, 2)};\n`
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  writeFileSync(CHANGELOG_MODULE, renderChangelogModule());
  console.log(`wrote ${CHANGELOG_MODULE}`);
}
