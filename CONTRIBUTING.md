# Contributing

Written down because it is currently one developer's habit, and a habit is not
a process. The point of writing it now is that the second
person should not have to reverse-engineer it from the commit log.

---

## Branching

`main` is the only branch, and it is always deployable: every push to it
deploys to production. Since 29 Nov 2026 all work is committed directly to
`main`. There are no feature branches, release branches or pull requests;
a dozen parallel branches kept conflicting in `CHANGELOG.md` and the live test
suite, and one person does not need them.

Before every push:

- `git pull --rebase origin main`: the Release workflow pushes
  `chore(release): vX.Y.Z` commits to `main` after CI.
- `npm run verify` (typecheck, lint, tests, site audit, build, bundle budget).
- `npm run test:e2e:live` as well when the change touches a database query.
- A `CHANGELOG.md` entry under `[Unreleased]` for anything that ships.

## Commits

Present tense, describing what the change does to the system rather than what
you did to the files:

> `Refuse when the limiter cannot run, and say so as a limit not a failure`

Not `updated rate-limit.ts`. The commit log is the only place the *reasoning*
survives at the granularity of a change, so a message that restates the diff
wastes the one slot where "why" fits.

**One concern per commit.** A migration and the screen that reads it can share
a commit; a migration and an unrelated lint fix cannot.

## The changelog

Every shipped change gets an entry under `## [Unreleased]` in `CHANGELOG.md`,
under one of these headings; the heading decides the version bump, and
`npm run audit:site` (DOC-RELEASE) fails on any other.

| Heading | What goes there | Bump |
|---|---|---|
| `Breaking changes`, `Removed` | Something stops working, or a feature is gone | MAJOR (MINOR before 1.0) |
| `Added`, `Deprecated` | A new feature; something that will be removed | MINOR |
| `Changed`, `UI and UX`, `Performance`, `Security`, `Fixed` | Improvements and fixes | PATCH |
| `Documentation`, `Engineering`, `Database` | For the people building Huntloop; not shown on the site | PATCH |

The rest is published at `/changelog` and in What's new (internal ids and file
paths are stripped automatically). Write for customers, and never name a
missing production secret, an open vulnerability or a cost.

## Changes that need the owner first

- **Migrations** (`packages/db/migrations/**`). A push to `main` applies them
  to production (see Migrations below), so a commit that adds one is pushed only
  after the owner says so, each time.
- Anything that commits money (new paid providers, AI routes that spend more)
  or changes the security boundary (`proxy.ts`, `next.config.ts`, RLS
  policies, the ESLint tenant-boundary rule) is described to the owner before it
  is pushed.

## What CI enforces

`.github/workflows/ci.yml` runs on every push to `main` and every pull request:

| Step | Fails the build on |
|---|---|
| `npm run typecheck` | Type errors, all four workspaces |
| `npm run lint` | ESLint, including the ban on importing the service-role client into `apps/` and the `jsx-a11y` rules |
| `npm test` | Migrations against real Postgres (PGlite), schema constraints, **tenant isolation**, and a scan for admin-client imports |
| `npm run audit:site` | The mechanized audit findings. A nav link onto a 404, a missing security header, a Server Action without input validation, a model-calling path that does not resolve its org |
| `npm audit --audit-level=high` | Reports only. A new advisory against an unchanged tree must not redden an unrelated PR |
| `npm run build` | Production build, deliberately with **empty** Supabase credentials, to prove nothing reads the database at build time |
| `npm run audit:bundle` | Gzipped shared client JS over budget. Next 16 stopped printing a First Load JS column, so this is the only place the number is visible |
| `npx playwright test` | The browser suites across desktop and mobile, in a separate job so a browser download does not delay typecheck feedback |

Run the whole set locally before pushing:

```bash
npm run verify && npx playwright test
```

`verify` is typecheck → lint → tests → audit → build → bundle budget, in that
order, stopping at the first failure.

## Branch protection

`main` is protected (checked 17 Dec 2026): force pushes and deletion are
blocked, and the rules apply to administrators too. No status check is required
before a push, so CI reports after the fact rather than before; a red CI on
`main` must be fixed first. Check it after each push with
`gh run list --workflow ci.yml -L 3`.

## Migrations

Numbered, ordered, and **never edited once applied anywhere**. Add `0007_…`
rather than changing `0006_…`, even if `0006` is a day old, a migration that
has run somewhere and then changes is a schema that differs per environment
with nothing detecting it.

Every migration runs against PGlite in `npm test`. If it needs an extension
PGlite does not have, guard it the way `0006_prune_schedule.sql` does and say
plainly in the file which half is therefore unverified.

**They are applied to production by the pipeline.** The *Migrate database*
workflow (`.github/workflows/migrate.yml`) runs after CI passes on a push to
`main` and applies, each in its own transaction, only the files that
`public.schema_migrations` does not already list. That is why a commit with a
migration waits for the owner: pushing it changes the production schema.

- Run `npm run db:doctor` against any other project before assuming its
  schema is current. It infers the state from what each file creates.
- When you add a migration, add its probe to the list in
  `packages/db/scripts/doctor.ts` (the *last* object the file creates, so a
  half-run file reports as missing rather than as applied), and a verification
  block under `packages/db/scripts/verify-migrations/`; `audit:site` fails
  without one.

## Seeding

`npm run db:seed` writes one organisation with three worked opportunities, and
`-- --reset` removes it. It is a development tool, not a fixture loader: the
unit suites run against PGlite and stay self-contained.

Keep it idempotent, and keep it scoped to the organisation it names, it runs
on the service-role client, which bypasses RLS entirely, so that scoping is the
only thing preventing it from reaching another tenant. Rule 3 in
`packages/db/src/admin.ts` applies to every statement in it.

Add rows that exercise a *state the interface must distinguish*, not rows that
look impressive. The seed's third company has no buyer and three unmeasured
score dimensions precisely because a dataset where every column is populated
proves nothing about the NULL path, which is the one that ships.

## The standard the codebase holds itself to

Read a few files before writing new ones. The conventions are visible and
consistent. Two that are not optional:

**Never present the unverified as established.** This is the product's central
rule (§7) and it applies to the app's claims about itself, not just to prospect
data. A nav item that 404s, a Feedback link pointing at `"#"`, a query written
blind against a database nobody has run it on. Each is the same failure, and
the audit found all three. If something is not built, say so in the UI.

**Comments explain why, and record the alternative that was rejected.** The
"what" is in the code already. When you make a decision that a reasonable
person would make differently, write down what you considered and why you
landed where you did. That is what makes the next change safe to reason about.
