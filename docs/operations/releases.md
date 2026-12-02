# Releases and the changelog

Huntloop is versioned with [Semantic Versioning](https://semver.org)
(`MAJOR.MINOR.PATCH`). `CHANGELOG.md` is the single source: the public
[/changelog](https://huntloop.pro/changelog) page, the in-app **What's new**,
the version in the site footer and `/api/health`, and each GitHub release are
all generated from it.

## Writing an entry

Every change that ships adds an entry under `## [Unreleased]`, in the same
commit, under one of these headings. The heading decides the version bump.

| Heading | What goes there | Bump |
|---|---|---|
| `Breaking changes` | Something that worked stops working, or needs action from users | MAJOR |
| `Removed` | A feature or interface is gone | MAJOR |
| `Added` | A new feature | MINOR |
| `Deprecated` | Still works, will be removed (say when) | MINOR |
| `Changed` | An enhancement to something that exists | PATCH |
| `UI and UX` | Layout, wording, accessibility, theming | PATCH |
| `Performance` | Faster or lighter, same behaviour | PATCH |
| `Security` | A security fix or hardening | PATCH |
| `Fixed` | A bug fix | PATCH |
| `Documentation`, `Engineering`, `Database` | For the people building Huntloop; not shown on the site | PATCH |

The highest bump among the headings with entries wins. While the major version
is 0, a MAJOR-level change bumps the minor version instead (semver §4); going
to 1.0.0 is a deliberate step (below).

A paragraph directly under `## [Unreleased]`, before the first heading, stays
with the release, which is the place for "needs migration 0077".

`npm run audit:site` (DOC-RELEASE) fails on an unknown heading, an undated or
non-semver release, releases out of order, or a `package.json` version that
does not match the newest release. The rules live in `scripts/release-lib.mjs`
and are tested by `scripts/release-lib.test.mjs` (part of `npm test`).

## How a release happens

Automatically, on every deployment that carries a change:

1. A push to `main` runs CI.
2. When CI passes, `.github/workflows/release.yml` runs `scripts/release.mjs`:
   - `[Unreleased]` becomes `## [X.Y.Z] – YYYY-MM-DD` (UTC), with repeated
     headings merged in the order above, and a new empty `[Unreleased]`;
   - the version is set in `package.json`, `apps/web/package.json` and
     `package-lock.json`;
   - `apps/web/lib/changelog.generated.ts` is regenerated.
3. The job commits `chore(release): vX.Y.Z`, tags `vX.Y.Z`, pushes, and opens a
   GitHub release with the public notes.
4. Vercel deploys the release commit, so the site shows the version it runs.

Nothing under `[Unreleased]` means no release. A commit pushed by the release
job starts no workflow, so it does not release itself again. If someone pushes
while a release is being cut, the job stands down and the next CI run releases
both pushes' entries together.

**Before you push**, pull: the release job adds commits to `main`.

```
git pull --rebase origin main
```

## By hand

```
npm run release -- --dry-run          # what would be released
npm run release                       # cut it locally (then commit and tag yourself)
npm run release -- --date 2026-12-01
```

To release now from GitHub, or to step to the next major version: Actions →
**Release** → Run workflow (tick **major** for 1.0.0).

## Needs

- The workflow pushes to `main` with `GITHUB_TOKEN` (`contents: write`). If
  branch protection is turned on for `main`, allow GitHub Actions to push, or
  the job will warn and stand down without releasing.
