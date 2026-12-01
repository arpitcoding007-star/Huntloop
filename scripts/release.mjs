/**
 * Cut a release from CHANGELOG.md's [Unreleased] section (rules in
 * scripts/release-lib.mjs).
 *
 *   node scripts/release.mjs                 release today (UTC), if there is anything to release
 *   node scripts/release.mjs --dry-run       say what would be released, change nothing
 *   node scripts/release.mjs --date 2026-12-01
 *   node scripts/release.mjs --major         the deliberate step to the next major (e.g. 1.0.0)
 *   node scripts/release.mjs --notes out.md  also write the release's notes, for a GitHub release
 *
 * It rewrites CHANGELOG.md, sets the version in package.json, apps/web's
 * package.json and package-lock.json, and regenerates the What's new data
 * (apps/web/lib/changelog.generated.ts). Committing and tagging are left to
 * the caller (.github/workflows/release.yml does both on every deployment).
 *
 * In GitHub Actions it writes `released`, `version` and `level` to
 * $GITHUB_OUTPUT.
 */
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cutRelease } from "./release-lib.mjs";
import { CHANGELOG_MODULE, parseChangelog, renderChangelogModule } from "./changelog-data.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? undefined : (process.argv[i + 1] ?? "");
};
const has = (name) => process.argv.includes(`--${name}`);

const output = (pairs) => {
  if (!process.env.GITHUB_OUTPUT) return;
  appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(pairs).map(([k, v]) => `${k}=${v}\n`).join(""));
};

const changelogPath = path.join(root, "CHANGELOG.md");
const original = readFileSync(changelogPath, "utf8");
const eol = original.includes("\r\n") ? "\r\n" : "\n";
const pkgPath = path.join(root, "package.json");
const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
const date = arg("date") ?? new Date().toISOString().slice(0, 10);

const result = cutRelease(original, pkg.version, date, { major: has("major") });
if (!result) {
  console.log(`Nothing to release: [Unreleased] is empty. Still ${pkg.version}.`);
  output({ released: "false", version: pkg.version });
  process.exit(0);
}

console.log(`${pkg.version} → ${result.version} (${result.level}), ${date}`);
if (has("dry-run")) process.exit(0);

writeFileSync(changelogPath, result.markdown.replace(/\n/g, eol));

/** Sets "version" without reformatting the rest of a JSON file. */
const setVersion = (file, edit) => {
  const p = path.join(root, file);
  const raw = readFileSync(p, "utf8");
  const json = JSON.parse(raw);
  edit(json);
  const fileEol = raw.includes("\r\n") ? "\r\n" : "\n";
  writeFileSync(p, (JSON.stringify(json, null, 2) + "\n").replace(/\n/g, fileEol));
};
setVersion("package.json", (j) => (j.version = result.version));
setVersion("apps/web/package.json", (j) => (j.version = result.version));
setVersion("package-lock.json", (j) => {
  j.version = result.version;
  if (j.packages?.[""]) j.packages[""].version = result.version;
  if (j.packages?.["apps/web"]) j.packages["apps/web"].version = result.version;
});

writeFileSync(CHANGELOG_MODULE, renderChangelogModule());

const notes = arg("notes");
if (notes) {
  const release = parseChangelog(result.markdown).find((r) => r.version === result.version);
  const md = (release?.sections ?? [])
    .map((s) => `### ${s.title}\n${s.entries.map((e) => `- ${e}`).join("\n")}`)
    .join("\n\n");
  writeFileSync(notes, md || "Internal changes only.");
}

output({ released: "true", version: result.version, level: result.level });
