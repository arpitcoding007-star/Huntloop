/* node --test scripts/release-lib.test.mjs — run by the root `npm test`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { bumpVersion, changelogProblems, cutRelease, levelFor } from "./release-lib.mjs";

const doc = (unreleased, rest = "## [0.2.0] — 2026-11-26\n\n### Added\n- Old thing.\n") =>
  `# Changelog\n\nIntro.\n\n## [Unreleased]\n\n${unreleased}\n${rest}`;

test("semantic versioning: the highest heading decides the bump", () => {
  assert.equal(bumpVersion("1.4.2", "patch"), "1.4.3");
  assert.equal(bumpVersion("1.4.2", "minor"), "1.5.0");
  assert.equal(bumpVersion("1.4.2", "major"), "2.0.0");
  assert.equal(levelFor([{ title: "Fixed", entries: ["x"] }, { title: "Added", entries: ["y"] }]), "minor");
  assert.equal(levelFor([{ title: "Security", entries: ["x"] }]), "patch");
  assert.equal(levelFor([{ title: "Removed", entries: ["x"] }]), "major");
  assert.equal(levelFor([{ title: "Added", entries: [] }]), null);
});

test("before 1.0.0 a breaking change bumps the minor version; --major is the deliberate step", () => {
  assert.equal(bumpVersion("0.2.0", "major"), "0.3.0");
  assert.equal(bumpVersion("0.9.3", "patch", { major: true }), "1.0.0");
});

test("a release dates the section, merges repeated headings in a fixed order, and opens a new Unreleased", () => {
  const md = doc("### Fixed\n- Bug one.\n\n### Added\n- **Feature.** Two\n  lines.\n\n### Fixed\n- Bug two.\n");
  const r = cutRelease(md, "0.2.0", "2026-12-01");
  assert.equal(r.version, "0.3.0");
  assert.equal(r.level, "minor");
  assert.match(r.markdown, /## \[Unreleased\]\n\n## \[0\.3\.0\] — 2026-12-01\n\n### Added\n- \*\*Feature\.\*\* Two\n {2}lines\.\n\n### Fixed\n- Bug one\.\n- Bug two\.\n\n## \[0\.2\.0\]/);
  assert.deepEqual(changelogProblems(r.markdown, "0.3.0"), []);
});

test("an intro paragraph under Unreleased stays with its release", () => {
  const r = cutRelease(doc("Needs migration 0077.\n\n### Security\n- Hardened.\n"), "0.3.0", "2026-12-02");
  assert.equal(r.version, "0.3.1");
  assert.match(r.markdown, /## \[0\.3\.1\] — 2026-12-02\n\nNeeds migration 0077\.\n\n### Security/);
});

test("nothing recorded, nothing released", () => {
  assert.equal(cutRelease(doc(""), "0.2.0", "2026-12-01"), null);
  assert.equal(cutRelease(doc("### Added\n"), "0.2.0", "2026-12-01"), null);
});

test("a heading the release cannot classify is refused, and reported by the audit", () => {
  assert.throws(() => cutRelease(doc("### Misc\n- Something.\n"), "0.2.0", "2026-12-01"), /unknown changelog heading/);
  assert.match(changelogProblems(doc("### Misc\n- Something.\n"), "0.2.0").join("\n"), /cannot classify: "Misc"/);
});

test("the audit catches an out-of-order release, a missing date and a stale package version", () => {
  const md = doc("", "## [0.1.0] — 2026-10-08\n\n## [0.2.0]\n\n");
  const problems = changelogProblems(md, "0.0.9").join("\n");
  assert.match(problems, /not newest first/);
  assert.match(problems, /\[0\.2\.0\] has no YYYY-MM-DD date/);
  assert.match(problems, /package\.json says 0\.0\.9, the newest release is 0\.1\.0/);
});

test("a malformed date is refused", () => {
  assert.throws(() => cutRelease(doc("### Fixed\n- x\n"), "0.2.0", "1 Dec"), /YYYY-MM-DD/);
});
