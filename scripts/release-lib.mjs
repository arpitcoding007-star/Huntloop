/**
 * Releases: CHANGELOG.md's [Unreleased] section becomes a numbered, dated
 * version, by Semantic Versioning (https://semver.org), on every deployment
 * that carries a change (`scripts/release.mjs`, run by .github/workflows/release.yml).
 *
 * ── Categories ───────────────────────────────────────────────────────────
 *
 * An Unreleased entry goes under one of these headings, and only these
 * (`audit:site` DOC-RELEASE fails otherwise). The heading decides the bump:
 *
 *   Breaking changes     MAJOR   something that worked stops working, or needs action
 *   Removed              MAJOR   a feature or interface is gone
 *   Added                MINOR   a new feature
 *   Deprecated           MINOR   still works, will be removed (say when)
 *   Changed              PATCH   an enhancement to something that exists
 *   UI and UX            PATCH   layout, wording, accessibility, theming
 *   Performance          PATCH   faster or lighter, same behaviour
 *   Security             PATCH   a security fix or hardening
 *   Fixed                PATCH   a bug fix
 *   Documentation        PATCH   for the people building it (not shown on the site)
 *   Engineering          PATCH   ditto
 *   Database             PATCH   ditto
 *
 * While the major version is 0 the public interface is not yet stable
 * (semver §4), so a MAJOR-level change bumps the minor version instead;
 * 1.0.0 is a decision someone makes, with `--major`.
 */

export const CATEGORIES = [
  { title: "Breaking changes", bump: "major", public: true },
  { title: "Removed", bump: "major", public: true },
  { title: "Added", bump: "minor", public: true },
  { title: "Deprecated", bump: "minor", public: true },
  { title: "Changed", bump: "patch", public: true },
  { title: "UI and UX", bump: "patch", public: true },
  { title: "Performance", bump: "patch", public: true },
  { title: "Security", bump: "patch", public: true },
  { title: "Fixed", bump: "patch", public: true },
  { title: "Documentation", bump: "patch", public: false },
  { title: "Engineering", bump: "patch", public: false },
  { title: "Database", bump: "patch", public: false },
];

const RANK = { patch: 0, minor: 1, major: 2 };
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export function parseVersion(v) {
  const m = SEMVER.exec(v);
  if (!m) throw new Error(`not a MAJOR.MINOR.PATCH version: ${JSON.stringify(v)}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function compareVersions(a, b) {
  const x = parseVersion(a);
  const y = parseVersion(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

/** The next version after `current` for a change of `level`. */
export function bumpVersion(current, level, { major = false } = {}) {
  const [M, m, p] = parseVersion(current);
  if (major) return `${M + 1}.0.0`;
  const effective = level === "major" && M === 0 ? "minor" : level;
  if (effective === "major") return `${M + 1}.0.0`;
  if (effective === "minor") return `${M}.${m + 1}.0`;
  return `${M}.${m}.${p + 1}`;
}

/** The highest level among the headings that have entries. */
export function levelFor(sections) {
  let level = null;
  for (const s of sections) {
    if (!s.entries.length) continue;
    const c = CATEGORIES.find((k) => k.title === s.title);
    if (!c) throw new Error(`unknown changelog heading under [Unreleased]: "${s.title}"`);
    if (level === null || RANK[c.bump] > RANK[level]) level = c.bump;
  }
  return level;
}

/**
 * Splits CHANGELOG.md into the preamble, the Unreleased body, and the rest.
 * Line endings are normalised to \n; callers write back what they read.
 */
export function splitChangelog(md) {
  const text = md.replace(/\r\n/g, "\n");
  const start = text.indexOf("\n## [Unreleased]");
  if (start < 0) throw new Error("CHANGELOG.md has no ## [Unreleased] heading");
  const bodyStart = text.indexOf("\n", start + 1) + 1;
  const next = text.slice(bodyStart).search(/^## \[/m);
  const bodyEnd = next < 0 ? text.length : bodyStart + next;
  return { head: text.slice(0, start + 1), body: text.slice(bodyStart, bodyEnd), rest: text.slice(bodyEnd) };
}

/**
 * The Unreleased body as sections of raw entries (each entry keeps its
 * continuation lines). Text before the first heading is an intro paragraph.
 */
export function parseUnreleased(body) {
  const intro = [];
  const sections = [];
  let section = null;
  let entry = null;
  for (const line of body.split("\n")) {
    const h = /^### (.+)$/.exec(line);
    if (h) {
      section = { title: h[1].trim(), entries: [] };
      sections.push(section);
      entry = null;
      continue;
    }
    if (!section) {
      intro.push(line);
      continue;
    }
    if (/^- /.test(line)) {
      entry = [line];
      section.entries.push(entry);
    } else if (entry && /^\s+\S/.test(line)) {
      entry.push(line);
    } else if (!line.trim()) {
      entry = null;
    } else if (entry) {
      entry.push(line);
    }
  }
  return {
    intro: intro.join("\n").trim(),
    sections: sections.map((s) => ({ title: s.title, entries: s.entries.map((e) => e.join("\n")) })),
  };
}

/** Same-titled sections merged, in the canonical order. */
export function mergeSections(sections) {
  return CATEGORIES.map((c) => ({
    title: c.title,
    entries: sections.filter((s) => s.title === c.title).flatMap((s) => s.entries),
  })).filter((s) => s.entries.length);
}

/**
 * The release itself. Returns null when Unreleased holds nothing, so a
 * deployment with no recorded change makes no release.
 */
export function cutRelease(md, currentVersion, date, options = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`release date must be YYYY-MM-DD: ${date}`);
  const { head, body, rest } = splitChangelog(md);
  const { intro, sections } = parseUnreleased(body);
  const level = levelFor(sections);
  if (level === null && !options.major) return null;
  const version = bumpVersion(currentVersion, level ?? "major", options);
  const merged = mergeSections(sections);
  const released =
    `## [${version}] – ${date}\n\n` +
    (intro ? `${intro}\n\n` : "") +
    merged.map((s) => `### ${s.title}\n${s.entries.join("\n")}\n`).join("\n") +
    "\n";
  return { version, level: level ?? "major", markdown: `${head}## [Unreleased]\n\n${released}${rest}` };
}

/** Problems with CHANGELOG.md that would make a release wrong. Empty when sound. */
export function changelogProblems(md, packageVersion) {
  const problems = [];
  let unreleased;
  try {
    unreleased = parseUnreleased(splitChangelog(md).body);
  } catch (e) {
    return [String(e.message ?? e)];
  }
  for (const s of unreleased.sections) {
    if (s.entries.length && !CATEGORIES.some((c) => c.title === s.title)) {
      problems.push(`[Unreleased] has a heading the release cannot classify: "${s.title}" (use one of: ${CATEGORIES.map((c) => c.title).join(", ")})`);
    }
  }
  const versions = [...md.replace(/\r\n/g, "\n").matchAll(/^## \[([^\]]+)\](?:\s*[—–-]\s*(\S+))?/gm)]
    .map((m) => ({ version: m[1], date: m[2] ?? null }))
    .filter((r) => r.version !== "Unreleased");
  for (const r of versions) {
    if (!SEMVER.test(r.version)) problems.push(`release heading is not MAJOR.MINOR.PATCH: [${r.version}]`);
    if (!r.date || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) problems.push(`release [${r.version}] has no YYYY-MM-DD date`);
  }
  for (let i = 1; i < versions.length; i++) {
    if (SEMVER.test(versions[i - 1].version) && SEMVER.test(versions[i].version) && compareVersions(versions[i - 1].version, versions[i].version) <= 0) {
      problems.push(`releases are not newest first: [${versions[i - 1].version}] above [${versions[i].version}]`);
    }
  }
  if (versions[0] && packageVersion !== versions[0].version) {
    problems.push(`package.json says ${packageVersion}, the newest release is ${versions[0].version}`);
  }
  return problems;
}
